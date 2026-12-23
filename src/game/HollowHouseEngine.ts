import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SpatialAudioEngine } from './audio';
import {
  detectInitialActiveInput,
  isSyntheticMouseMove,
  isTvRemoteKey,
  isTvUserAgent,
  readBrowserDetectionEnv,
  shouldEnableTouchOnTouchStart,
} from './inputDetection';
import {
  buildHauntedHouse,
  ContainerObject,
  HidingSpotObject,
  HouseBuildResult,
} from './houseBuilder';
import {
  CREAKY_ZONES,
  EXECUTION_ROOM_CENTER,
  GHOST_NPC_POS,
  GROUND_Y,
  GUARD_DOG_POS,
  PLAYER_EYE_CROUCH,
  PLAYER_EYE_STAND,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  ROOF_YARD_LIFT,
  ROOM_LABELS,
  TRAIN_RAILCAR_POS,
  UPPER_Y,
  ZOMBIE_SPAWN_POINTS,
} from './houseLayout';
import {
  buildFirstPersonRig,
  buildItemMesh,
  DoorObject,
  FirstPersonRig,
} from './models';
import {
  ClosedDoorBox,
  floorHeightAt,
  getClosedDoorCollider,
  getRoomAtPosition,
  getSurfaceTypeAtPosition,
  hasLineOfSightWallsAndDoors,
  resolveMovementCollision,
  resolveStepCollision,
} from './physics';
import {
  canTriggerGuardDogBark,
  computeHeartbeatPulse,
  computeSoundRadius,
  countTrainEscapeParts,
  createInitialFreightLift,
  createInitialLocks,
  createInitialTrainEscape,
  createInitialYardGate,
  distance3D,
  evaluatePaintingProximityTrigger,
  FreightLiftState,
  generateKeypadCode,
  getLiftDynamicColliders,
  getReloadedAmmoCount,
  getThrowableWorldSpawns,
  GRANNY_KNOCKOUT_DURATION,
  isFrontDoorFullyUnlocked,
  isPlayerInsideLiftCab,
  isThrowableItem,
  isTrainEscapeReady,
  isYardGateUnlocked,
  ITEM_LABELS,
  MAX_THROWABLES,
  nextDayOrGameOver,
  pickDistantZombieSpawn,
  pressSwitchPuzzle,
  randomizeItemSpawns,
  shouldDispatchRoomStayHunter,
  shouldPunishHidingPlayer,
  shouldTriggerEnrageMode,
  START_ROOM_EXIT_GRACE_SECONDS,
  stepFreightLift,
  SWITCH_PUZZLE_ORDER,
  TRANQ_MAX_AMMO,
  verifyKeypadCode,
  ZOMBIE_START_ROOM_CHECK_DELAY,
  ZOMBIE_STRIKE_RANGE,
  ZOMBIE_TENSION_MUSIC_RADIUS,
} from './rules';
import { GameSettings, loadSettings } from './settings';
import { StalkerAI } from './StalkerAI';
import { createMaterialLibrary, MaterialLibrary } from './textures';
import {
  ActiveInputDevice,
  ControlMode,
  CutsceneStage,
  EscapeRouteType,
  FrontDoorLocks,
  GameHudState,
  GameOutcome,
  GamePhase,
  InteractPrompt,
  ItemType,
  NoiseEvent,
  RoomId,
  TrainEscapeState,
  YardGateState,
} from './types';
import { UndergroundMonsterAI } from './UndergroundMonsterAI';
import { ZombieRigController } from './zombieModel';

interface WorldItem {
  id: string;
  item: ItemType;
  mesh: THREE.Group;
  hitMesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  grounded: boolean;
  bounced: boolean;
  isThrown?: boolean;
  dropNoiseEmitted?: boolean;
  containerId: string | null;
}

export interface HollowHouseEngineOptions {
  autoStartImmediately?: boolean;
  initialSettings?: GameSettings;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export class HollowHouseEngine {
  private containerEl: HTMLElement;
  private onHudUpdate: (hud: GameHudState) => void;
  private options: HollowHouseEngineOptions;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private hemiLight!: THREE.HemisphereLight;
  private titleFillLight!: THREE.PointLight;
  private titleSpotLight: THREE.SpotLight | null = null;
  private titleSpotTarget: THREE.Object3D | null = null;
  private titleRimLight: THREE.PointLight | null = null;
  private titleShowcaseState: 'idle' | 'attack' = 'idle';
  private titleShowcaseTimer = 0;
  private mats!: MaterialLibrary;
  private house!: HouseBuildResult;
  private fpRig!: FirstPersonRig;
  private zombieRig!: ZombieRigController;
  private stalkerAI!: StalkerAI;
  private undergroundAI!: UndergroundMonsterAI;
  private audio = new SpatialAudioEngine();
  private settings: GameSettings;

  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;

  private dustPoints!: THREE.Points;
  private dustPositions!: Float32Array;
  private worldItems: WorldItem[] = [];

  // Loading, Cutscene & Execution state
  private phase: GamePhase = 'loading';
  private loadingProgress = 8;
  private loadingLabel = 'Building haunted estate...';
  private zombieLoaded = false;
  private customAssetsLoaded = false;
  private zombieLoadProg = 0;
  private customAssetProg = 0;
  private cutsceneTimer = 0;
  private cutsceneStage: CutsceneStage = 'done';
  private cutsceneBlink = 0;
  private cutsceneSubtitle = '';
  private cutsceneDoorSlammed = false;
  private cutsceneBoltLocked = false;
  private cutsceneBreathPlayed = false;
  private executionTimer = 0;
  private executionAttackPlayed = false;
  private executionFlatlinePlayed = false;
  private caughtBlink = 0;
  private escapeCutsceneTimer = 0;
  private escapeSubtitle = '';
  private heartbeatPulse = 0;
  private caughtBy: 'main' | 'underground' = 'main';
  private bookOpen = false;
  private clueNoteOpen = false;
  private activeClueKind: 'basement' | 'start_room' | 'switches' | 'keypad' = 'basement';
  private hiddenLockerOpenedOnce = false;

  // Game state
  private outcome: GameOutcome = 'none';
  private escapeRoute: EscapeRouteType | null = null;
  private day = 1;
  private readonly maxDays = 5;
  private elapsedSeconds = 0;
  private locks: FrontDoorLocks = createInitialLocks();
  private trainEscape: TrainEscapeState = createInitialTrainEscape();
  private yardGate: YardGateState = createInitialYardGate();
  private liftState: FreightLiftState = createInitialFreightLift();
  private basementPlanksRemaining = 1;
  private basementSecretUnlocked = false;
  private gunCabinetUnlocked = false;
  private startRoomUnlocked = false;
  private startRoomSafeZoneActive = true;
  private startRoomUnlockGraceTimer = 0;
  private keypadOpen = false;
  private keypadUnlocked = false;
  private keypadCode = generateKeypadCode();
  private switchStep = 0;
  private switchPuzzleSolved = false;
  private ghostRequestActive = false;
  private ghostQuestDone = false;
  private ghostWhisperPlayed = false;
  private isEnraged = false;
  private discoveredEscapeItems = new Set<ItemType>();
  private lastZombieSpawnId: string | null = null;
  private currentZombieSpawnRoom: RoomId = 'boiler_room';
  private initialRoomCheckPending = false;
  private initialRoomCheckTimer = 0;
  private currentStayRoomId: RoomId | null = null;
  private roomStayTimer = 0;

  // Player state & inventory
  private playerPos = new THREE.Vector3(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
  private playerYaw = PLAYER_SPAWN.yaw;
  private playerPitch = 0;
  private eyeHeight = PLAYER_EYE_STAND;
  private isCrouching = false;
  private isSprinting = false;
  private heldItem: ItemType | null = null;
  private heldThrowables: ItemType[] = [];
  private hasTranquilizer = false;
  private tranquilizerEquipped = false;
  private dartAmmo = 0;
  private tranqRecoil = 0;
  private muzzleFlashTimer = 0;
  private hidingSpot: HidingSpotObject | null = null;
  private stepDist = 0;
  private creakCooldown = 0;
  private walkBob = 0;

  // Juice & feedback
  private noiseLevel = 0;
  private trauma = 0;
  private adrenalineTimer = 0;
  private caughtTimer = 0;
  private offlineBlocked = false;
  private clockTickTimer = 1.0;
  private dripTimer = 2.4;
  private statusMessage: string | null = null;
  private statusTimer = 0;
  private hintBeacon: THREE.Group | null = null;
  private hintBeaconTimer = 0;
  private currentPrompt: InteractPrompt | null = null;
  private currentTarget: THREE.Object3D | null = null;

  // Input state
  private keys = new Set<string>();
  private pointerLocked = false;
  private ignorePointerLockMoves = 0;
  private isDraggingLook = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchLookStickX = 0;
  private touchLookStickY = 0;
  private touchLookSensitivity = 1.0;
  private touchSprintToggle = false;
  private detectedInput: ActiveInputDevice = 'pc';
  private lastTouchMs = 0;
  private prevGamepadButtons: boolean[] = [];
  private raycaster = new THREE.Raycaster();
  private shootRaycaster = new THREE.Raycaster();
  private hudEmitAccum = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    containerEl: HTMLElement,
    onHudUpdate: (hud: GameHudState) => void,
    options: HollowHouseEngineOptions = {}
  ) {
    this.containerEl = containerEl;
    this.onHudUpdate = onHudUpdate;
    this.options = options;
    this.settings = options.initialSettings ? { ...options.initialSettings } : loadSettings();
    this.audio.applySettings(this.settings);
    this.detectedInput = this.detectInitialInputDevice();

    document.body.dataset.state = 'loading';
    this.initRendererAndScene();
    this.bindEvents();
    this.emitHud();
    this.updateTitleCamera(0, 0.016);
    this.renderer.render(this.scene, this.camera);
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private detectSoftwareGl(): boolean {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 0.75 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = this.containerEl.clientWidth || window.innerWidth;
    const height = this.containerEl.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.containerEl.appendChild(this.renderer.domElement);

    // Midnight sky/fog atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040710);
    this.scene.fog = new THREE.FogExp2(0x050811, 0.032);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.24;
    pmremGenerator.dispose();

    // Balanced moonlight + warm interior ambient hemisphere fill (no flashlight required)
    this.hemiLight = new THREE.HemisphereLight(0x3b4863, 0x1c1714, 0.45);
    this.scene.add(this.hemiLight);

    // Title-screen warm foyer chandelier fill
    this.titleFillLight = new THREE.PointLight(0xffbe78, 32, 30, 0.9);
    this.titleFillLight.position.set(0.0, 3.0, 0.6);
    this.scene.add(this.titleFillLight);

    this.camera = new THREE.PerspectiveCamera(70, width / height, 0.08, 90);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.mats = createMaterialLibrary(maxAniso);

    this.house = buildHauntedHouse(this.scene, this.mats, this.isSoftwareGl, (progress01, label) => {
      if (this.disposed) return;
      this.customAssetProg = progress01;
      if (progress01 >= 1) this.customAssetsLoaded = true;
      this.updateCombinedLoadingProgress(label);
    });
    this.undergroundAI = new UndergroundMonsterAI(this.house.undergroundMonster, this.audio);

    void this.house.customAssetsReady.then(() => {
      if (this.disposed) return;
      this.customAssetsLoaded = true;
      this.customAssetProg = 1;
      this.applyCustomGunModel();
      this.updateCombinedLoadingProgress();
    });

    this.fpRig = buildFirstPersonRig(this.mats);
    this.camera.add(this.fpRig.root);

    this.loadingProgress = 25;
    this.loadingLabel = 'Loading 3D Stalker & motion clips...';

    this.zombieRig = new ZombieRigController(this.mats, (progress01, label) => {
      if (this.disposed) return;
      this.zombieLoadProg = progress01;
      if (progress01 >= 1) this.zombieLoaded = true;
      this.updateCombinedLoadingProgress(label);
    });
    this.scene.add(this.zombieRig.root);
    this.stalkerAI = new StalkerAI(this.zombieRig, this.audio);
    this.stalkerAI.setDifficulty(this.settings.difficulty);

    this.buildDustMotes();
    this.spawnRandomizedItems();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private updateCombinedLoadingProgress(label?: string): void {
    if (this.disposed) return;
    if (label) {
      this.loadingLabel = label;
    }
    this.loadingProgress = Math.min(
      100,
      Math.round(25 + this.zombieLoadProg * 50 + this.customAssetProg * 25)
    );

    if (this.zombieLoaded && this.customAssetsLoaded && this.phase === 'loading') {
      this.loadingProgress = 100;
      if (this.options.autoStartImmediately) {
        this.enterGameplayImmediate();
      } else {
        this.phase = 'title';
        document.body.dataset.state = 'title';
        this.emitHud();
      }
    } else if (this.phase === 'loading') {
      this.emitHud();
    }
  }

  public applySettings(next: GameSettings): void {
    this.settings = { ...next };
    this.audio.applySettings(this.settings);
    this.stalkerAI?.setDifficulty(this.settings.difficulty);
    this.emitHud();
  }

  private detectInitialInputDevice(): ActiveInputDevice {
    return detectInitialActiveInput(readBrowserDetectionEnv());
  }

  private setDetectedInput(next: ActiveInputDevice): void {
    if (next === 'touch' && typeof navigator !== 'undefined' && isTvUserAgent(navigator.userAgent)) {
      return;
    }
    if (this.detectedInput !== next) {
      this.detectedInput = next;
      if (this.settings.controlMode === 'auto') {
        this.emitHud();
      }
    }
  }

  private getEffectiveControlMode(): ActiveInputDevice {
    return this.settings.controlMode === 'auto'
      ? this.detectedInput
      : this.settings.controlMode;
  }

  private buildDustMotes(): void {
    const count = 240;
    this.dustPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.dustPositions[i * 3] = (Math.random() - 0.5) * 28;
      this.dustPositions[i * 3 + 1] = -3.4 + Math.random() * 21.5;
      this.dustPositions[i * 3 + 2] = -14 + Math.random() * 25;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xcbd8ed,
      size: 0.085,
      map: this.mats.dustMoteTex,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  private clearWorldItems(): void {
    for (const wi of this.worldItems) {
      this.scene.remove(wi.mesh);
      const idx = this.house.interactables.indexOf(wi.hitMesh);
      if (idx >= 0) this.house.interactables.splice(idx, 1);
    }
    this.worldItems = [];
  }

  private spawnRandomizedItems(): void {
    this.clearWorldItems();
    const placements = randomizeItemSpawns();
    const containerMap = new Map(this.house.containers.map((c) => [c.def.id, c]));

    for (const c of this.house.containers) {
      c.isOpen = c.def.kind === 'table';
      c.openProgress = c.isOpen ? 1 : 0;
      c.isLockedByCrowbar = c.def.requiresTool === 'crowbar';
      c.isLockedByGunKey = c.def.requiresTool === 'gun_cabinet_key';
      if (c.lockMesh) c.lockMesh.visible = c.isLockedByGunKey;
      this.applyContainerAnim(c);
    }

    placements.forEach((p, idx) => {
      const c = containerMap.get(p.containerId);
      if (!c) return;
      const mesh = this.createItemVisual(p.item);
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.56, 0.62),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      mesh.add(hitMesh);

      const wi: WorldItem = {
        id: `item_${p.item}_${idx}`,
        item: p.item,
        mesh,
        hitMesh,
        pos: c.itemSpawnPoint.clone(),
        vel: new THREE.Vector3(),
        grounded: true,
        bounced: true,
        containerId: c.def.id,
      };
      mesh.position.copy(wi.pos);
      if (
        p.item !== 'tranquilizer_gun' &&
        p.item !== 'gasoline_can' &&
        p.item !== 'railway_lever'
      ) {
        mesh.rotation.x = Math.PI / 2;
      }
      mesh.visible = c.isOpen || c.def.kind === 'gun_cabinet';

      hitMesh.userData.interactKind = 'item';
      hitMesh.userData.worldItem = wi;
      this.house.interactables.push(hitMesh);

      this.scene.add(mesh);
      this.worldItems.push(wi);
    });

    // Spawn throwable distraction props (glass bottles, bricks, tin cans)
    for (const tw of getThrowableWorldSpawns()) {
      const mesh = buildItemMesh(tw.item, this.mats);
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.56, 0.62),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      mesh.add(hitMesh);

      const wi: WorldItem = {
        id: tw.id,
        item: tw.item,
        mesh,
        hitMesh,
        pos: new THREE.Vector3(tw.x, tw.y, tw.z),
        vel: new THREE.Vector3(),
        grounded: true,
        bounced: true,
        containerId: null,
      };
      mesh.position.copy(wi.pos);
      if (tw.item === 'brick') {
        mesh.rotation.y = 0.35;
      }
      mesh.visible = true;

      hitMesh.userData.interactKind = 'item';
      hitMesh.userData.worldItem = wi;
      this.house.interactables.push(hitMesh);

      this.scene.add(mesh);
      this.worldItems.push(wi);
    }
  }

  private createItemVisual(item: ItemType): THREE.Group {
    if (item === 'tranquilizer_gun' && this.house.gunModelPrototype) {
      const g = new THREE.Group();
      const gunClone = this.house.gunModelPrototype.clone();
      g.add(gunClone);
      return g;
    }
    return buildItemMesh(item, this.mats);
  }

  private applyCustomGunModel(): void {
    const proto = this.house.gunModelPrototype;
    if (!proto) return;

    // 1. Mount custom /models/gun.glb inside first-person tranqPivot gunAnchor
    this.fpRig.gunAnchor.clear();
    const fpGun = proto.clone();
    fpGun.scale.setScalar(1.15);
    this.fpRig.gunAnchor.add(fpGun);

    // 2. Replace world tranquilizer_gun item visuals while keeping hitMesh & world transforms
    for (const wi of this.worldItems) {
      if (wi.item !== 'tranquilizer_gun') continue;
      for (let i = wi.mesh.children.length - 1; i >= 0; i--) {
        const ch = wi.mesh.children[i];
        if (ch !== wi.hitMesh) {
          wi.mesh.remove(ch);
        }
      }
      wi.mesh.add(proto.clone());
    }
  }

  private updateHandItemVisual(): void {
    while (this.fpRig.handItemPivot.children.length > 0) {
      this.fpRig.handItemPivot.remove(this.fpRig.handItemPivot.children[0]);
    }

    if (this.hasTranquilizer && this.tranquilizerEquipped) {
      this.fpRig.tranqPivot.visible = true;
      this.fpRig.handItemPivot.visible = false;
      return;
    }

    this.fpRig.tranqPivot.visible = false;
    this.fpRig.handItemPivot.visible = true;
    if (this.heldItem) {
      const m = this.createItemVisual(this.heldItem);
      m.scale.setScalar(0.85);
      this.fpRig.handItemPivot.add(m);
    }
  }

  private resetWorldState(): void {
    this.day = 1;
    this.outcome = 'none';
    this.escapeRoute = null;
    this.elapsedSeconds = 0;
    this.locks = createInitialLocks();
    this.trainEscape = createInitialTrainEscape();
    this.yardGate = createInitialYardGate();
    this.liftState = createInitialFreightLift();
    this.updateFreightLiftVisuals(0.1, 0);
    this.basementPlanksRemaining = 1;
    this.basementSecretUnlocked = false;
    this.gunCabinetUnlocked = false;
    this.startRoomUnlocked = false;
    this.startRoomSafeZoneActive = true;
    this.startRoomUnlockGraceTimer = 0;
    this.clearHintBeacon();
    this.keypadOpen = false;
    this.keypadUnlocked = false;
    this.keypadCode = generateKeypadCode();
    this.switchStep = 0;
    this.switchPuzzleSolved = false;
    this.ghostRequestActive = false;
    this.ghostQuestDone = false;
    this.ghostWhisperPlayed = false;
    this.activeClueKind = 'basement';
    this.isEnraged = false;
    this.discoveredEscapeItems.clear();
    this.caughtBy = 'main';
    this.heldItem = null;
    this.heldThrowables = [];
    this.hasTranquilizer = false;
    this.tranquilizerEquipped = false;
    this.dartAmmo = 0;
    this.tranqRecoil = 0;
    this.muzzleFlashTimer = 0;
    this.isCrouching = false;
    this.isSprinting = false;
    this.touchSprintToggle = false;
    this.hidingSpot = null;
    this.noiseLevel = 0;
    this.trauma = 0;
    this.adrenalineTimer = 0;
    this.executionTimer = 0;
    this.executionAttackPlayed = false;
    this.executionFlatlinePlayed = false;
    this.caughtBlink = 0;
    this.escapeCutsceneTimer = 0;
    this.escapeSubtitle = '';
    this.heartbeatPulse = 0;
    this.bookOpen = false;
    this.clueNoteOpen = false;
    this.hiddenLockerOpenedOnce = false;
    this.initialRoomCheckPending = false;
    this.initialRoomCheckTimer = 0;
    this.currentStayRoomId = null;
    this.roomStayTimer = 0;

    this.house.hiddenLocker.isOpen = false;
    this.house.hiddenLocker.panelOpen = 0;
    this.house.hiddenLocker.panelPivot.rotation.y = 0;
    this.house.hiddenLocker.bookMesh.visible = false;

    for (const p of this.house.paintings) {
      p.falling = false;
      p.fallen = false;
      p.velY = 0;
      p.rotVelX = 0;
      p.rotVelZ = 0;
      p.group.position.copy(p.initialPos);
      p.group.rotation.set(0, p.rotY, 0);
    }

    // Reset doors, breaker, railcar, guard dog
    for (const d of this.house.doors) {
      d.openRatio = 0;
      d.targetOpen = 0;
      d.plankMeshes.forEach((pm) => {
        pm.visible = true;
      });
      if (d.padlockMesh) d.padlockMesh.visible = true;
      if (d.deadboltMesh) d.deadboltMesh.visible = true;
      if (d.chainMesh) d.chainMesh.visible = true;
    }

    this.house.breakerBox.fuseMesh.visible = false;
    this.house.breakerBox.ledMat.color.setHex(0xcc2222);
    this.house.breakerBox.ledMat.emissive.setHex(0xff1e1e);

    this.house.trainRailcar.root.position.set(
      TRAIN_RAILCAR_POS.x,
      TRAIN_RAILCAR_POS.y,
      TRAIN_RAILCAR_POS.z
    );
    this.house.trainRailcar.sparkPlugMesh.visible = false;
    this.house.trainRailcar.gasCapGlow.visible = false;
    this.house.trainRailcar.mountedLever.visible = false;
    this.house.trainRailcar.leverPivot.rotation.x = 0;
    this.house.trainRailcar.headLight.intensity = 0;

    this.house.guardDog.isDead = false;
    this.house.guardDog.isBarking = false;
    this.house.guardDog.barkAnimTimer = 0;
    this.house.guardDog.barkCooldown = 0;
    this.house.guardDog.update(0.016);

    this.house.ghost.reset();
    this.house.ghostHitMesh.visible = true;
    for (const sw of this.house.switches) {
      sw.isOn = false;
      sw.lever.rotation.x = 0.42;
      sw.ledMat.emissiveIntensity = 0.55;
    }
    const safeObj = this.house.containers.find((c) => c.def.kind === 'keypad_safe');
    if (safeObj) {
      safeObj.isLockedByKeypad = true;
      safeObj.isOpen = false;
      safeObj.openProgress = 0;
      if (safeObj.keypadLedMat) {
        safeObj.keypadLedMat.color.setHex(0xd63636);
        safeObj.keypadLedMat.emissive.setHex(0xd62424);
      }
    }

    this.spawnRandomizedItems();
    this.updateHandItemVisual();
    this.resetForDayStart();
  }

  public enterGameplayImmediate(): void {
    this.disposeTitleShowcaseLights();
    this.audio.unlock();
    this.audio.setPaused(false);
    this.resetWorldState();
    this.initialRoomCheckPending = true;
    this.initialRoomCheckTimer = ZOMBIE_START_ROOM_CHECK_DELAY;
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.updateDynamicRoomLights(performance.now() * 0.001, false);
    this.renderer.render(this.scene, this.camera);
    this.showStatus(
      `Day 1 — Escape via Front Door, Backyard Gate, or Underground Train. Zombie patrolling in ${ROOM_LABELS[this.currentZombieSpawnRoom]}.`
    );
    this.emitHud();
  }

  public startNewGame(): void {
    this.disposeTitleShowcaseLights();
    this.audio.unlock();
    this.audio.setPaused(false);
    this.resetWorldState();

    // Begin cinematic skippable Intro Cutscene waking up on Master Bedroom floorboards
    this.phase = 'cutscene';
    this.cutsceneTimer = 0;
    this.cutsceneStage = 'waking';
    this.cutsceneBlink = 1;
    this.cutsceneSubtitle = 'Cold floorboards beneath you... heavy footsteps echo nearby.';
    this.cutsceneDoorSlammed = false;
    this.cutsceneBoltLocked = false;
    this.cutsceneBreathPlayed = false;
    document.body.dataset.state = 'cutscene';

    const masterDoor = this.house.doors.find((d) => d.def.id === 'door_master');
    if (masterDoor) {
      masterDoor.openRatio = 1;
      masterDoor.targetOpen = 1;
      masterDoor.pivot.rotation.y = (Math.PI / 2) * masterDoor.def.swingSign;
    }

    this.zombieRig.root.visible = true;
    this.zombieRig.root.position.set(-5.2, UPPER_Y, 3.2);
    this.zombieRig.root.rotation.set(0, Math.PI, 0);
    this.zombieRig.playState('idle', true, 1.0);
    this.zombieRig.update(0.016, false, false);

    this.camera.position.set(-7.8, UPPER_Y + 0.34, 3.2);
    this.camera.lookAt(-5.2, UPPER_Y + 1.25, 3.2);
    this.updateDynamicRoomLights(performance.now() * 0.001, false);
    this.renderer.render(this.scene, this.camera);
    this.emitHud();
  }

  public skipCutscene(): void {
    if (this.phase === 'cutscene') {
      this.finishCutscene();
    } else if (this.phase === 'escape_cutscene') {
      this.finishEscapeCutscene();
    }
  }

  private finishCutscene(): void {
    this.cutsceneStage = 'done';
    this.cutsceneBlink = 0;
    this.cutsceneSubtitle = '';

    this.resetForDayStart();
    this.initialRoomCheckPending = this.day === 1;
    this.initialRoomCheckTimer = ZOMBIE_START_ROOM_CHECK_DELAY;
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.updateDynamicRoomLights(performance.now() * 0.001, false);
    this.renderer.render(this.scene, this.camera);
    this.showStatus(
      `Day 1 — Escape via Front Door, Backyard Gate, or Underground Train. Zombie patrolling in ${ROOM_LABELS[this.currentZombieSpawnRoom]}.`
    );
    this.emitHud();
  }

  private resetForDayStart(): void {
    this.playerPos.set(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
    this.playerYaw = PLAYER_SPAWN.yaw;
    this.playerPitch = 0;
    this.eyeHeight = PLAYER_EYE_STAND;
    this.isCrouching = false;
    this.touchSprintToggle = false;
    this.hidingSpot = null;
    this.adrenalineTimer = 0;
    this.bookOpen = false;
    this.clueNoteOpen = false;
    this.caughtBlink = 0;
    this.heartbeatPulse = 0;
    this.currentStayRoomId = null;
    this.roomStayTimer = 0;
    this.executionFlatlinePlayed = false;
    this.audio.stopAlertAudio();
    this.camera.fov = 70;
    this.camera.rotation.set(this.playerPitch, this.playerYaw, 0);
    this.camera.position.set(this.playerPos.x, this.playerPos.y + this.eyeHeight, this.playerPos.z);
    this.camera.updateProjectionMatrix();

    this.startRoomSafeZoneActive = true;
    this.startRoomUnlockGraceTimer = 0;

    const spawn = pickDistantZombieSpawn(
      ZOMBIE_SPAWN_POINTS,
      this.day === 1 ? null : this.lastZombieSpawnId
    );
    this.lastZombieSpawnId = spawn.id;
    this.currentZombieSpawnRoom = spawn.room;
    this.stalkerAI.setDifficulty(this.settings.difficulty);
    this.stalkerAI.reset(spawn, false);
    this.stalkerAI.setStartRoomSafeZone(true);
    this.zombieRig.update(0.016, false, false);
    this.undergroundAI.reset();
    this.undergroundAI.update(
      0.016,
      {
        playerPos: this.playerPos,
        playerEyeY: this.playerPos.y + this.eyeHeight,
        playerCrouching: false,
        playerRoom: 'master_bedroom',
        playerHoldingGun: false,
        playerYaw: this.playerYaw,
      },
      this.house.doors
    );
    this.keys.clear();

    const masterDoor = this.house.doors.find((d) => d.def.id === 'door_master');
    if (masterDoor) {
      masterDoor.openRatio = 0;
      masterDoor.targetOpen = 0;
      masterDoor.pivot.rotation.y = 0;
    }
    this.house.executionLight.intensity = 0;
  }

  public openBookOfEscape(): void {
    if (this.phase !== 'playing') return;
    this.bookOpen = true;
    this.clueNoteOpen = false;
    this.keys.clear();
    this.isDraggingLook = false;
    this.exitPointerLock();
    this.audio.playPickup();
    this.emitHud();
  }

  public closeBookOfEscape(): void {
    if (!this.bookOpen) return;
    this.bookOpen = false;
    this.emitHud();
  }

  public openClueNote(kind: 'basement' | 'start_room' | 'switches' | 'keypad' = 'basement'): void {
    if (this.phase !== 'playing') return;
    this.activeClueKind = kind;
    this.clueNoteOpen = true;
    this.bookOpen = false;
    this.keypadOpen = false;
    this.keys.clear();
    this.isDraggingLook = false;
    this.exitPointerLock();
    this.audio.playPickup();
    this.emitHud();
  }

  public closeClueNote(): void {
    if (!this.clueNoteOpen) return;
    this.clueNoteOpen = false;
    this.emitHud();
  }

  private getActiveClueText(): string {
    switch (this.activeClueKind) {
      case 'start_room':
        return 'The Master Bedroom door is locked from the outside. Search the antique dresser or vanity drawer inside this room for the Bedroom Key — only then can you step into the corridor.';
      case 'switches':
        return 'Three iron breaker switches line the upper wings. Flip them in order: I. Amber Switch (2F Study), III. Silver Switch (3F Relic Chamber), then II. Crimson Switch (2F Music Parlor).';
      case 'keypad':
        return `The steel safe in the 3rd-floor Relic Chamber holds the Bolt Cutters. Scratch marks beneath the brass faceplate reveal its four-digit code: ${this.keypadCode}.`;
      case 'basement':
      default:
        return 'Behind the basement stairwell stands a riveted vault door. Find the Basement Secret Key (or a Skeleton Key) hidden inside the manor to open the Lower Vault.';
    }
  }

  public openKeypad(): void {
    if (this.phase !== 'playing' || this.keypadUnlocked) return;
    this.keypadOpen = true;
    this.bookOpen = false;
    this.clueNoteOpen = false;
    this.keys.clear();
    this.isDraggingLook = false;
    this.exitPointerLock();
    this.audio.playKeypadBeep(true);
    this.emitHud();
  }

  public closeKeypad(): void {
    if (!this.keypadOpen) return;
    this.keypadOpen = false;
    this.emitHud();
  }

  public submitKeypadCode(code: string): boolean {
    if (this.keypadUnlocked) return true;
    const ok = verifyKeypadCode(code, this.keypadCode);
    this.audio.playKeypadBeep(ok);
    if (!ok) {
      this.showStatus('Wrong code — red buzzer! Check the Music Parlor note on Floor 2.');
      this.emitHud();
      return false;
    }
    this.keypadUnlocked = true;
    this.keypadOpen = false;
    const safeObj = this.house.containers.find((c) => c.def.kind === 'keypad_safe');
    if (safeObj) {
      safeObj.isLockedByKeypad = false;
      safeObj.isOpen = true;
      if (safeObj.keypadLedMat) {
        safeObj.keypadLedMat.color.setHex(0x46e06b);
        safeObj.keypadLedMat.emissive.setHex(0x1f9e3e);
      }
      this.revealItemsInContainer(safeObj.def.id);
    }
    this.audio.playUnlock({ x: -12.6, y: 11.4, z: 3.4 });
    this.showStatus('Safe unlocked! Take the Bolt Cutters inside.');
    this.emitHud();
    return true;
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.audio.setPaused(false);
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.bookOpen = false;
    this.clueNoteOpen = false;
    this.keypadOpen = false;
    this.keys.clear();
    this.exitPointerLock();
    this.audio.setPaused(true);
    this.phase = 'paused';
    document.body.dataset.state = 'paused';
    this.emitHud();
  }

  public returnToTitle(): void {
    this.bookOpen = false;
    this.clueNoteOpen = false;
    this.keypadOpen = false;
    this.keys.clear();
    this.exitPointerLock();
    this.audio.stopAlertAudio();
    this.audio.setPaused(true);
    this.clearHintBeacon();

    this.titleShowcaseState = 'idle';
    this.titleShowcaseTimer = 0;
    this.phase = 'title';
    document.body.dataset.state = 'title';
    this.emitHud();
  }

  public revivePlayer(): void {
    if (this.phase !== 'gameover' || this.outcome === 'escaped') return;
    this.outcome = 'none';
    this.day = Math.min(this.day, this.maxDays);
    this.clearHintBeacon();
    this.resetForDayStart();
    this.audio.unlock();
    this.audio.setPaused(false);
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.showStatus('Revived! Extra life granted — escape the manor.', 6.0);
    this.emitHud(0);
  }

  private clearHintBeacon(): void {
    this.hintBeaconTimer = 0;
    if (!this.hintBeacon) return;
    this.scene.remove(this.hintBeacon);
    this.hintBeacon.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mat = obj.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else {
          mat.dispose();
        }
      }
    });
    this.hintBeacon = null;
  }

  public grantHint(): string {
    const priorityOrder: ItemType[] = [
      ...(!this.startRoomUnlocked ? (['start_room_key'] as ItemType[]) : []),
      'crowbar',
      'fuse',
      'master_key',
      'ghost_teddy',
      'rusty_key',
      'bolt_cutters',
      'spark_plug',
      'gasoline_can',
      'railway_lever',
      'gun_cabinet_key',
      'basement_secret_key',
      'skeleton_key',
    ];

    let target: WorldItem | undefined;
    for (const itemType of priorityOrder) {
      if (this.heldItem === itemType) continue;
      const found = this.worldItems.find((wi) => wi.item === itemType);
      if (found) {
        target = found;
        break;
      }
    }

    if (!target) {
      const fallback = 'Hint: All key items are in hand or used — head for an exit!';
      this.showStatus(fallback, 10.0);
      this.emitHud();
      return fallback;
    }

    const roomId = getRoomAtPosition(target.pos.x, target.pos.y, target.pos.z);
    const roomLabel = ROOM_LABELS[roomId] ?? 'the manor';
    const itemLabel = ITEM_LABELS[target.item];
    const hintText = target.containerId
      ? `Hint: ${itemLabel} is hidden inside a container in ${roomLabel}.`
      : `Hint: ${itemLabel} is located in ${roomLabel}.`;

    this.clearHintBeacon();
    const beacon = new THREE.Group();
    const beamGeo = new THREE.CylinderGeometry(0.11, 0.24, 2.8, 12, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffc864,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 1.4;
    beacon.add(beam);

    const ringGeo = new THREE.TorusGeometry(0.38, 0.035, 8, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffe09a,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.08;
    beacon.add(ring);

    beacon.position.set(target.pos.x, target.pos.y, target.pos.z);
    this.scene.add(beacon);
    this.hintBeacon = beacon;
    this.hintBeaconTimer = 14.0;

    this.showStatus(hintText, 12.0);
    this.emitHud();
    return hintText;
  }

  public setOfflineBlocked(offline: boolean): void {
    if (this.offlineBlocked === offline) return;
    this.offlineBlocked = offline;
    if (offline) {
      this.keys.clear();
      this.isDraggingLook = false;
      this.exitPointerLock();
      this.audio.setPaused(true);
    } else if (
      this.phase === 'playing' ||
      this.phase === 'cutscene' ||
      this.phase === 'escape_cutscene' ||
      this.phase === 'caught' ||
      this.phase === 'execution'
    ) {
      this.audio.setPaused(false);
    }
  }

  public requestPointerLock(): void {
    if (this.phase !== 'playing') return;
    const canvas = this.renderer.domElement;
    if (canvas.requestPointerLock) {
      try {
        const res = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch {
        // Ignore in headless/mobile
      }
    }
  }

  public exitPointerLock(): void {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    if (!next) {
      this.audio.unlock();
    }
    this.audio.setMuted(next);
    return next;
  }

  public toggleCrouch(): void {
    if (this.phase !== 'playing' || this.hidingSpot) return;
    this.isCrouching = !this.isCrouching;
    if (this.isCrouching) this.isSprinting = false;
    this.emitHud();
  }

  public toggleTranquilizerEquip(): void {
    if (this.phase !== 'playing' || !this.hasTranquilizer || this.hidingSpot) return;
    this.tranquilizerEquipped = !this.tranquilizerEquipped;
    this.audio.playPickup();
    this.updateHandItemVisual();
    this.showStatus(
      this.tranquilizerEquipped
        ? `Tranquilizer Pistol ready (${this.dartAmmo}/${TRANQ_MAX_AMMO} darts)`
        : this.heldItem
          ? `Equipped ${ITEM_LABELS[this.heldItem]}`
          : 'Holstered Tranquilizer Pistol'
    );
    this.emitHud();
  }

  public fireTranquilizer(): void {
    if (
      this.phase !== 'playing' ||
      !this.hasTranquilizer ||
      !this.tranquilizerEquipped ||
      this.hidingSpot
    ) {
      return;
    }
    this.audio.unlock();

    if (this.dartAmmo <= 0) {
      this.audio.playDryFireClick();
      this.showStatus('Click! Out of Tranquilizer Darts (0/2) — search drawers!');
      this.emitHud();
      return;
    }

    this.dartAmmo--;
    this.tranqRecoil = 1.0;
    this.muzzleFlashTimer = 0.08;
    this.trauma = Math.min(1, this.trauma + 0.35);
    this.audio.playTranqPistolShot();
    this.emitNoise(this.playerPos, 'gunshot');

    // Raycast against Main Zombie, Tunnel Monster, and Backyard Guard Dog
    this.shootRaycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    this.shootRaycaster.far = 28;
    const targets: THREE.Object3D[] = [
      this.zombieRig.hitColliderMesh,
      this.house.undergroundMonster.hitColliderMesh,
    ];
    if (!this.house.guardDog.isDead) {
      targets.push(this.house.guardDog.hitColliderMesh);
    }

    const hits = this.shootRaycaster.intersectObjects(targets, false);
    if (hits.length > 0) {
      const closedDoors: ClosedDoorBox[] = [];
      for (const d of this.house.doors) {
        const box = getClosedDoorCollider(d.def, d.openRatio);
        if (box) closedDoors.push(box);
      }
      const camPos = {
        x: this.camera.position.x,
        y: this.camera.position.y,
        z: this.camera.position.z,
      };
      const hit = hits[0];
      const hitPt = hit.point;

      if (hasLineOfSightWallsAndDoors(camPos, { x: hitPt.x, y: hitPt.y, z: hitPt.z }, closedDoors)) {
        if (hit.object === this.house.guardDog.hitColliderMesh && !this.house.guardDog.isDead) {
          this.house.guardDog.isDead = true;
          this.house.guardDog.isBarking = false;
          this.audio.playDogDeath(GUARD_DOG_POS);
          this.showStatus('Guard Dog neutralized! Backyard gate path is now quiet.');
          this.emitHud();
          return;
        }

        if (
          hit.object === this.house.undergroundMonster.hitColliderMesh &&
          !this.undergroundAI.isDeadForDay()
        ) {
          this.undergroundAI.killForDay();
          this.showStatus('DIRECT HIT! Tunnel Monster eliminated for the rest of the day!');
          this.emitHud(0);
          return;
        }

        if (hit.object === this.zombieRig.hitColliderMesh && this.stalkerAI.state !== 'KNOCKED_OUT') {
          this.stalkerAI.knockOut(GRANNY_KNOCKOUT_DURATION);
          this.audio.playElectricStunHum(this.stalkerAI.pos);
          this.showStatus('DIRECT HIT! Zombie stunned for 10 seconds!');
          this.emitHud(0);
          return;
        }
      }
    }

    this.showStatus(`Missed! (${this.dartAmmo}/${TRANQ_MAX_AMMO} darts remaining)`);
    this.emitHud();
  }

  public setTouchMove(x: number, y: number): void {
    if (Math.hypot(x, y) > 0.05) {
      this.setDetectedInput('touch');
    }
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  public setTouchLookStick(x: number, y: number): void {
    if (Math.hypot(x, y) > 0.05) {
      this.setDetectedInput('touch');
    }
    this.touchLookStickX = Math.max(-1, Math.min(1, x));
    this.touchLookStickY = Math.max(-1, Math.min(1, y));
  }

  public toggleSprint(): void {
    if (this.phase !== 'playing' || this.hidingSpot) return;
    this.setDetectedInput('touch');
    this.touchSprintToggle = !this.touchSprintToggle;
    if (this.touchSprintToggle) this.isCrouching = false;
    this.emitHud();
  }

  public setTouchLookSensitivity(value: number): void {
    const n = Number.isFinite(value) ? value : 1.0;
    this.touchLookSensitivity = Math.max(0.3, Math.min(2.5, n));
  }

  public addTouchLook(dx: number, dy: number): void {
    if (this.phase !== 'playing') return;
    this.setDetectedInput('touch');
    const sens = 0.0042 * this.settings.mouseSensitivity * this.touchLookSensitivity;
    this.playerYaw -= dx * sens;
    this.playerPitch = Math.max(-1.32, Math.min(1.32, this.playerPitch - dy * sens));
  }

  public triggerInteract(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();

    if (this.hidingSpot) {
      if (
        shouldPunishHidingPlayer({
          isHiding: true,
          zombieSearchingNearby: this.stalkerAI.isSearchingNear(this.playerPos),
          playerMoved: false,
          exitedEarly: true,
          playerMadeNoise: false,
        })
      ) {
        this.punishHidingPlayer();
        return;
      }
      const spot = this.hidingSpot;
      this.playerPos.set(spot.def.entryX, spot.def.entryY, spot.def.entryZ);
      this.hidingSpot = null;
      this.isCrouching = spot.def.kind === 'bed';
      this.audio.playDoorCreak(this.playerPos, false, spot.def.kind === 'locker');
      this.emitHud();
      return;
    }

    this.updateRayInteraction();
    if (!this.currentTarget) {
      const activeTool = this.tranquilizerEquipped ? null : this.heldItem;
      if (activeTool === 'bandage') {
        this.trauma = 0;
        this.noiseLevel = 0;
        this.heldItem = null;
        this.updateHandItemVisual();
        this.audio.playPickup();
        this.showStatus('Applied Bandage — wounds dressed and breathing steadied.');
        this.emitHud();
      } else if (activeTool === 'medkit') {
        this.trauma = 0;
        this.noiseLevel = 0;
        this.heldItem = null;
        this.updateHandItemVisual();
        this.audio.playPickup();
        this.showStatus('Used First Aid Kit — trauma cleared and heart rate stabilized.');
        this.emitHud();
      } else if (activeTool === 'adrenaline_shot') {
        this.trauma = 0;
        this.adrenalineTimer = 15.0;
        this.heldItem = null;
        this.updateHandItemVisual();
        this.audio.playPickup();
        this.showStatus('Injected Adrenaline Syringe — +25% movement speed for 15 seconds!');
        this.emitHud();
      }
      return;
    }

    const kind = this.currentTarget.userData.interactKind as string;

    if (kind === 'item') {
      const wi = this.currentTarget.userData.worldItem as WorldItem;
      this.pickupWorldItem(wi);
      return;
    }

    if (kind === 'container') {
      const c = this.currentTarget.userData.containerObj as ContainerObject;
      this.interactContainer(c);
      return;
    }

    if (kind === 'door') {
      const d = this.currentTarget.userData.doorObj as DoorObject;
      this.interactDoor(d);
      return;
    }

    if (kind === 'breaker') {
      this.interactBreaker();
      return;
    }

    if (kind === 'train_railcar') {
      this.interactTrainRailcar();
      return;
    }

    if (kind === 'lift_lever') {
      this.interactLift();
      return;
    }

    if (kind === 'book_of_escape') {
      if (this.house.hiddenLocker.isOpen) {
        this.openBookOfEscape();
      }
      return;
    }

    if (kind === 'clue_note') {
      const ck = (this.currentTarget.userData.clueKind as 'basement' | 'start_room' | 'switches' | 'keypad') ?? 'basement';
      this.openClueNote(ck);
      return;
    }

    if (kind === 'wall_switch') {
      const idx = this.currentTarget.userData.switchIndex as number;
      this.interactWallSwitch(idx);
      return;
    }

    if (kind === 'ghost_npc') {
      this.interactGhost();
      return;
    }

    if (kind === 'hidden_locker') {
      const hl = this.house.hiddenLocker;
      hl.isOpen = !hl.isOpen;
      hl.bookMesh.visible = hl.isOpen || hl.panelOpen > 0.25;
      this.audio.playDoorCreak(hl.root.position, hl.isOpen, false);
      this.emitNoise(hl.root.position, 'door');
      if (hl.isOpen && !this.hiddenLockerOpenedOnce) {
        this.hiddenLockerOpenedOnce = true;
        this.showStatus('Hidden wall cubby opened! Press [E] to read the Book of Escape.');
      }
      this.updateRayInteraction();
      this.emitHud();
      return;
    }

    if (kind === 'hiding') {
      const h = this.currentTarget.userData.hidingObj as HidingSpotObject;
      this.enterHidingSpot(h);
    }
  }

  public triggerDrop(): void {
    if (this.phase !== 'playing' || this.hidingSpot) return;
    const item = this.heldItem ?? (this.heldThrowables.length > 0 ? this.heldThrowables.shift()! : null);
    if (!item) return;
    this.audio.unlock();
    if (this.heldItem === item) {
      this.heldItem = null;
    }
    this.updateHandItemVisual();

    const mesh = buildItemMesh(item, this.mats);
    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.56, 0.62),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    mesh.add(hitMesh);

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const startPos = new THREE.Vector3(
      this.playerPos.x + fwdX * 0.55,
      this.playerPos.y + this.eyeHeight - 0.25,
      this.playerPos.z + fwdZ * 0.55
    );
    const dropFloorY = floorHeightAt(startPos.x, startPos.z, this.playerPos.y) + 0.06;

    const wi: WorldItem = {
      id: `drop_${item}_${performance.now()}`,
      item,
      mesh,
      hitMesh,
      pos: startPos,
      vel: new THREE.Vector3(fwdX * 2.1, 0.6, fwdZ * 2.1),
      grounded: false,
      bounced: false,
      dropNoiseEmitted: true,
      containerId: null,
    };
    mesh.position.copy(startPos);
    hitMesh.userData.interactKind = 'item';
    hitMesh.userData.worldItem = wi;
    this.house.interactables.push(hitMesh);
    this.scene.add(mesh);
    this.worldItems.push(wi);

    this.audio.playItemClatter({ x: startPos.x, y: dropFloorY, z: startPos.z }, item);
    this.emitNoise({ x: startPos.x, y: dropFloorY, z: startPos.z }, 'drop');
    this.showStatus(`Dropped ${ITEM_LABELS[item]} — Zombie heard the sound and is coming!`);
    this.emitHud();
  }

  private pickupWorldItem(wi: WorldItem): void {
    // Tranquilizer Pistol & Darts go to dedicated slot (max 2 bullets)
    if (wi.item === 'tranquilizer_gun') {
      this.hasTranquilizer = true;
      this.tranquilizerEquipped = true;
      this.dartAmmo = TRANQ_MAX_AMMO;
      this.removeWorldItem(wi);
      this.updateHandItemVisual();
      this.audio.playPickup();
      this.showStatus(
        `Picked up Tranquilizer Pistol (${this.dartAmmo}/${TRANQ_MAX_AMMO} darts)! Press [1] to swap, Click/Shoot to fire.`
      );
      this.emitHud();
      return;
    }

    if (wi.item === 'dart') {
      if (this.dartAmmo >= TRANQ_MAX_AMMO) {
        this.showStatus(`Tranquilizer Pistol already full (${TRANQ_MAX_AMMO}/${TRANQ_MAX_AMMO} darts)`);
        this.emitHud();
        return;
      }
      this.dartAmmo = getReloadedAmmoCount(this.dartAmmo, 1, TRANQ_MAX_AMMO);
      this.removeWorldItem(wi);
      this.audio.playPickup();
      this.showStatus(`Loaded Tranquilizer Dart (${this.dartAmmo}/${TRANQ_MAX_AMMO})`);
      this.emitHud();
      return;
    }

    if (this.heldThrowables.length > 0 && isThrowableItem(wi.item)) {
      // Fall through cleanly to throwable pickup below
    }

    if (isThrowableItem(wi.item)) {
      if (this.heldThrowables.length >= MAX_THROWABLES) {
        this.showStatus(
          `Distraction pouch full (${MAX_THROWABLES}/${MAX_THROWABLES}) — [G] or Right-Click to throw.`
        );
        this.emitHud();
        return;
      }
      this.heldThrowables.push(wi.item);
      this.removeWorldItem(wi);
      this.audio.playPickup();
      this.showStatus(
        `Picked up ${ITEM_LABELS[wi.item]} (${this.heldThrowables.length}/${MAX_THROWABLES}) — [G] or Right-Click to throw`
      );
      this.emitHud();
      return;
    }

    if (this.heldItem) {
      const prev = this.heldItem;
      const prevContainerId = wi.containerId;
      const prevPos = wi.pos.clone();
      const restInsideOpenContainer =
        prevContainerId !== null && !prevContainerId.startsWith('crate_');
      this.heldItem = wi.item;
      this.tranquilizerEquipped = false;
      this.removeWorldItem(wi);
      this.updateHandItemVisual();

      const dropMesh = buildItemMesh(prev, this.mats);
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.56, 0.62),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      dropMesh.add(hitMesh);
      const swapped: WorldItem = {
        id: `swap_${prev}_${performance.now()}`,
        item: prev,
        mesh: dropMesh,
        hitMesh,
        pos: prevPos,
        vel: restInsideOpenContainer ? new THREE.Vector3() : new THREE.Vector3(0, 0.2, 0),
        grounded: restInsideOpenContainer,
        bounced: restInsideOpenContainer,
        dropNoiseEmitted: true,
        containerId: prevContainerId,
      };
      dropMesh.position.copy(swapped.pos);
      hitMesh.userData.interactKind = 'item';
      hitMesh.userData.worldItem = swapped;
      this.house.interactables.push(hitMesh);
      this.scene.add(dropMesh);
      this.worldItems.push(swapped);
    } else {
      this.heldItem = wi.item;
      this.tranquilizerEquipped = false;
      this.removeWorldItem(wi);
      this.updateHandItemVisual();
    }
    const justPicked = this.heldItem;
    this.audio.playPickup();
    if (
      !this.isEnraged &&
      shouldTriggerEnrageMode(
        justPicked,
        this.locks,
        this.yardGate,
        this.trainEscape,
        this.discoveredEscapeItems
      )
    ) {
      this.isEnraged = true;
      this.audio.playEnrageStinger();
      this.showStatus('THE ZOMBIE IS ENRAGED! Movement speed increased +25%!');
    } else {
      this.showStatus(`Picked up ${ITEM_LABELS[justPicked]}`);
    }
    this.discoveredEscapeItems.add(justPicked);
    this.emitHud();
  }

  public throwDistraction(): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();

    if (this.hidingSpot) {
      if (
        shouldPunishHidingPlayer({
          isHiding: true,
          zombieSearchingNearby: this.stalkerAI.isSearchingNear(this.playerPos),
          playerMoved: false,
          exitedEarly: false,
          playerMadeNoise: true,
        })
      ) {
        this.punishHidingPlayer();
      } else {
        this.showStatus('Leave your hiding spot before throwing.');
      }
      return;
    }

    if (this.heldThrowables.length === 0) return;

    const item = this.heldThrowables.shift()!;
    this.audio.playThrowWhoosh();

    const mesh = buildItemMesh(item, this.mats);
    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.56, 0.62),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    mesh.add(hitMesh);

    this.camera.getWorldDirection(_vec3A);
    const startPos = new THREE.Vector3(
      this.camera.position.x + _vec3A.x * 0.5,
      this.camera.position.y - 0.12 + _vec3A.y * 0.4,
      this.camera.position.z + _vec3A.z * 0.5
    );
    const vel = new THREE.Vector3(
      _vec3A.x * 11.2,
      Math.max(1.8, _vec3A.y * 10.5 + 2.6),
      _vec3A.z * 11.2
    );

    const wi: WorldItem = {
      id: `thrown_${item}_${performance.now()}`,
      item,
      mesh,
      hitMesh,
      pos: startPos,
      vel,
      grounded: false,
      bounced: false,
      isThrown: true,
      containerId: null,
    };
    mesh.position.copy(startPos);
    hitMesh.userData.interactKind = 'item';
    hitMesh.userData.worldItem = wi;
    this.house.interactables.push(hitMesh);
    this.scene.add(mesh);
    this.worldItems.push(wi);

    this.showStatus(`Threw ${ITEM_LABELS[item]}! (${this.heldThrowables.length} left)`);
    this.emitHud();
  }

  private removeWorldItem(wi: WorldItem): void {
    this.scene.remove(wi.mesh);
    const idx = this.house.interactables.indexOf(wi.hitMesh);
    if (idx >= 0) this.house.interactables.splice(idx, 1);
    const wIdx = this.worldItems.indexOf(wi);
    if (wIdx >= 0) this.worldItems.splice(wIdx, 1);
  }

  private interactContainer(c: ContainerObject): void {
    const activeTool = this.tranquilizerEquipped ? null : this.heldItem;

    if (c.isLockedByGunKey) {
      if (activeTool === 'gun_cabinet_key' || activeTool === 'skeleton_key') {
        c.isLockedByGunKey = false;
        c.isOpen = true;
        this.gunCabinetUnlocked = true;
        if (c.lockMesh) c.lockMesh.visible = false;
        this.heldItem = null;
        this.updateHandItemVisual();
        this.audio.playUnlock(c.def);
        this.revealItemsInContainer(c.def.id);
        this.showStatus('Unlocked Gun Cabinet! Take the Tranquilizer Pistol inside.');
      } else {
        this.showStatus('Gun Cabinet locked — requires Gun Cabinet Key');
      }
      this.emitHud();
      return;
    }

    if (c.isLockedByCrowbar) {
      if (activeTool === 'crowbar') {
        c.isLockedByCrowbar = false;
        c.isOpen = true;
        this.audio.playWoodBreak(c.def);
        this.emitNoise(c.def, 'break');
        this.revealItemsInContainer(c.def.id);
        this.showStatus('Pried open the nailed crate!');
      } else {
        this.showStatus('Nailed shut — requires Iron Crowbar');
      }
      this.emitHud();
      return;
    }

    if (c.isLockedByKeypad) {
      this.openKeypad();
      return;
    }

    if (
      c.def.kind === 'drawer' ||
      c.def.kind === 'cabinet' ||
      c.def.kind === 'wardrobe_stash' ||
      c.def.kind === 'gun_cabinet' ||
      c.def.kind === 'keypad_safe'
    ) {
      c.isOpen = !c.isOpen;
      if (c.def.kind === 'gun_cabinet' || c.def.kind === 'keypad_safe') {
        this.audio.playDoorCreak(c.def, c.isOpen);
      } else {
        this.audio.playDrawerOpen(c.def);
      }
      this.emitNoise(c.def, 'door');
      if (c.isOpen) {
        this.revealItemsInContainer(c.def.id);
      }
      this.emitHud();
    }
  }

  private interactWallSwitch(switchIndex: number): void {
    if (this.switchPuzzleSolved) {
      this.showStatus('All three breaker switches are already aligned.');
      this.emitHud();
      return;
    }
    const res = pressSwitchPuzzle(this.switchStep, switchIndex, SWITCH_PUZZLE_ORDER);
    this.switchStep = res.nextStep;
    const sw = this.house.switches[switchIndex];
    if (sw) {
      this.audio.playSwitchClick(sw.root.position, !res.reset);
    }
    if (res.reset) {
      for (const s of this.house.switches) {
        s.isOn = false;
        s.lever.rotation.x = 0.42;
        s.ledMat.emissiveIntensity = 0.55;
      }
      this.showStatus('Wrong switch order! Breaker reset. Read the Study clue on Floor 2.');
    } else if (res.solved) {
      this.switchPuzzleSolved = true;
      for (const s of this.house.switches) {
        s.isOn = true;
        s.lever.rotation.x = -0.45;
        s.ledMat.emissiveIntensity = 2.4;
      }
      this.audio.playUnlock(sw ? sw.root.position : this.playerPos);
      this.showStatus(`Breaker aligned! Safe whisper heard: code ${this.keypadCode}.`);
    } else if (sw) {
      sw.isOn = true;
      sw.lever.rotation.x = -0.45;
      sw.ledMat.emissiveIntensity = 2.2;
      this.showStatus(`${sw.label} engaged (${this.switchStep}/3).`);
    }
    this.emitHud();
  }

  private interactGhost(): void {
    if (this.ghostQuestDone || this.house.ghost.isVanishing() || this.house.ghost.isVanished()) {
      return;
    }
    this.ghostRequestActive = true;
    const activeTool = this.tranquilizerEquipped ? null : this.heldItem;
    if (activeTool === 'ghost_teddy') {
      this.ghostQuestDone = true;
      this.house.ghostHitMesh.visible = false;
      this.heldItem = 'master_key';
      this.updateHandItemVisual();
      this.audio.playGhostVanish(GHOST_NPC_POS);
      this.house.ghost.startVanish();
      this.discoveredEscapeItems.add('master_key');
      this.showStatus('The weeping spirit vanished in peace and left you the Master Exit Key!');
    } else {
      if (!this.ghostWhisperPlayed) {
        this.ghostWhisperPlayed = true;
      }
      this.audio.playGhostWhisper(GHOST_NPC_POS);
      this.showStatus('Bring me my tattered Teddy Bear... and the Front Exit Key is yours.');
    }
    this.emitHud();
  }

  private revealItemsInContainer(containerId: string): void {
    for (const wi of this.worldItems) {
      if (wi.containerId === containerId) {
        wi.mesh.visible = true;
      }
    }
  }

  private interactDoor(door: DoorObject): void {
    const def = door.def;
    const activeTool = this.tranquilizerEquipped ? null : this.heldItem;

    // Locked Starting Room Door (requires Start Room Key from Master Bedroom drawer)
    if (def.isStartRoomDoor && !this.startRoomUnlocked) {
      if (activeTool === 'start_room_key' || activeTool === 'skeleton_key') {
        this.startRoomUnlocked = true;
        if (door.padlockMesh) door.padlockMesh.visible = false;
        door.targetOpen = 1;
        this.heldItem = null;
        this.updateHandItemVisual();
        this.audio.playUnlock({ x: def.hingeX, y: def.hingeY + 1, z: def.hingeZ });
        this.showStatus('Master Bedroom unlocked! Quietly explore the manor.');
      } else {
        this.showStatus('Locked — search the drawers inside this bedroom for the Bedroom Key.');
      }
      this.emitHud();
      return;
    }

    // Basement door plank (pried with Iron Crowbar)
    if (def.id === 'door_basement' && this.basementPlanksRemaining > 0) {
      if (activeTool === 'crowbar') {
        this.basementPlanksRemaining = 0;
        door.plankMeshes.forEach((m) => (m.visible = false));
        this.audio.playWoodBreak({ x: def.hingeX, y: def.hingeY + 1, z: def.hingeZ });
        this.emitNoise({ x: def.hingeX, y: def.hingeY, z: def.hingeZ }, 'break');
        this.showStatus('Pried off the plank blocking the basement stairs!');
      } else {
        this.showStatus('Boarded shut — requires Iron Crowbar');
      }
      this.emitHud();
      return;
    }

    // Underground Train Tunnel Gate (pried with Iron Crowbar)
    if (def.isTrainGate && !this.trainEscape.tunnelGatePried) {
      if (activeTool === 'crowbar') {
        this.trainEscape.tunnelGatePried = true;
        door.targetOpen = 1;
        this.audio.playWoodBreak({ x: def.hingeX, y: def.hingeY + 1, z: def.hingeZ });
        this.emitNoise({ x: def.hingeX, y: def.hingeY, z: def.hingeZ }, 'break');
        this.showStatus('Pried open the Underground Train Tunnel gate!');
      } else {
        this.showStatus('Heavy iron bars sealed — requires Iron Crowbar');
      }
      this.emitHud();
      return;
    }

    // Garden Shed Door (requires Rusty Key or Skeleton Key; keep Rusty Key for Yard Gate padlock)
    if (def.isYardShedDoor && !this.yardGate.shedUnlocked) {
      if (activeTool === 'rusty_key' || activeTool === 'skeleton_key') {
        this.yardGate.shedUnlocked = true;
        if (door.padlockMesh) door.padlockMesh.visible = false;
        door.targetOpen = 1;
        if (activeTool === 'skeleton_key') {
          this.heldItem = null;
          this.updateHandItemVisual();
        }
        this.audio.playUnlock({ x: def.hingeX, y: def.hingeY + 1, z: def.hingeZ });
        this.showStatus(
          activeTool === 'skeleton_key'
            ? 'Skeleton Key picked the Garden Shed lock!'
            : 'Unlocked Garden Shed! Keep Rusty Key for the Yard Gate padlock.'
        );
      } else {
        this.showStatus('Garden Shed locked — requires Rusty Key');
      }
      this.emitHud();
      return;
    }

    // Backyard Rusted Exit Gate (Bolt Cutters + Rusty Key or Skeleton Key)
    if (def.isYardGate) {
      if (!this.yardGate.chainCut) {
        if (activeTool === 'bolt_cutters') {
          this.yardGate.chainCut = true;
          if (door.chainMesh) door.chainMesh.visible = false;
          this.heldItem = null;
          this.updateHandItemVisual();
          this.audio.playUnlock({ x: def.hingeX, y: def.hingeY + 1, z: def.hingeZ });
          this.emitNoise({ x: def.hingeX, y: def.hingeY, z: def.hingeZ }, 'break');
          this.showStatus('Cut the rusted gate chain! Now unlock the padlock with Rusty Key.');
        } else {
          this.showStatus('Heavy chain on Yard Gate — requires Bolt Cutters');
        }
        this.emitHud();
        return;
      }

      if (!this.yardGate.padlockUnlocked) {
        if (activeTool === 'rusty_key' || activeTool === 'skeleton_key') {
          this.yardGate.padlockUnlocked = true;
          if (door.padlockMesh) door.padlockMesh.visible = false;
          this.heldItem = null;
          this.updateHandItemVisual();
          this.audio.playUnlock({ x: def.hingeX, y: def.hingeY + 1, z: def.hingeZ });
          this.showStatus('Yard Gate unlocked! Push it open to escape!');
        } else {
          this.showStatus('Padlock locked — requires Rusty Key');
        }
        this.emitHud();
        return;
      }

      if (isYardGateUnlocked(this.yardGate)) {
        door.targetOpen = 1;
        this.audio.playDoorCreak({ x: def.hingeX, y: def.hingeY + 1, z: def.hingeZ }, true);
        this.triggerVictory('yard_gate');
        return;
      }
    }

    // Front Exit Door puzzle chain (Crowbar planks + Breaker Power + Master Key)
    if (def.isFrontExit) {
      if (this.locks.planksRemaining > 0) {
        if (activeTool === 'crowbar') {
          this.locks.planksRemaining--;
          const plank = door.plankMeshes[this.locks.planksRemaining];
          if (plank) plank.visible = false;
          this.audio.playWoodBreak({ x: 0, y: 1.3, z: 12.0 });
          this.emitNoise({ x: 0, y: 0, z: 12.0 }, 'break');
          this.showStatus(
            this.locks.planksRemaining === 0
              ? 'All front exit planks pried off!'
              : 'Removed 1 wooden plank (1 remaining)'
          );
        } else {
          this.showStatus('Front door is boarded — requires Iron Crowbar');
        }
        this.emitHud();
        return;
      }

      if (this.locks.masterLocked) {
        if (activeTool === 'master_key') {
          this.locks.masterLocked = false;
          if (door.deadboltMesh) door.deadboltMesh.visible = false;
          this.heldItem = null;
          this.updateHandItemVisual();
          this.audio.playUnlock({ x: 0, y: 1.3, z: 12.0 });
          this.showStatus('Master deadbolt unlocked!');
        } else {
          this.showStatus('Deadbolt locked — requires Master Exit Key');
        }
        this.emitHud();
        return;
      }

      if (!this.locks.breakerPowered) {
        this.showStatus('Electronic maglock active — insert Power Fuse in Breaker Box');
        this.emitHud();
        return;
      }

      if (isFrontDoorFullyUnlocked(this.locks)) {
        door.targetOpen = 1;
        this.audio.playDoorCreak({ x: 0, y: 1.2, z: 12.0 }, true);
        this.triggerVictory('front_door');
        return;
      }
    }

    // Locked Basement Secret Door (Basement Secret Key or Skeleton Key)
    if (def.isBasementSecretDoor && !this.basementSecretUnlocked) {
      if (activeTool === 'basement_secret_key' || activeTool === 'skeleton_key') {
        this.basementSecretUnlocked = true;
        if (door.padlockMesh) door.padlockMesh.visible = false;
        door.targetOpen = 1;
        this.heldItem = null;
        this.updateHandItemVisual();
        this.audio.playUnlock({ x: def.hingeX, y: def.hingeY + 1, z: def.hingeZ });
        this.showStatus(
          activeTool === 'skeleton_key'
            ? 'Skeleton Key picked the Basement Secret Door! Hidden Lower Vault opened.'
            : 'Unlocked the Basement Secret Door! Hidden Lower Vault is open.'
        );
      } else {
        this.showStatus(
          'Heavy iron-strapped vault door — requires Basement Secret Key (or Skeleton Key)'
        );
      }
      this.emitHud();
      return;
    }

    // Locked Basement Execution Room Door
    if (def.isExecutionDoor) {
      this.showStatus('Heavy iron cell door — bolted shut from the other side.');
      this.emitHud();
      return;
    }

    // Standard interior door or roof hatch
    const isMetal = Boolean(def.isRoofHatch || def.isExecutionDoor);
    door.targetOpen = door.targetOpen > 0.5 ? 0 : 1;
    this.audio.playDoorCreak(
      { x: door.def.hingeX, y: door.def.hingeY + 1.1, z: door.def.hingeZ },
      door.targetOpen > 0.5,
      isMetal
    );
    this.emitNoise(
      { x: door.def.hingeX, y: door.def.hingeY, z: door.def.hingeZ },
      'door'
    );
  }

  private interactBreaker(): void {
    const activeTool = this.tranquilizerEquipped ? null : this.heldItem;
    if (this.locks.breakerPowered) {
      this.showStatus('Circuit breaker already powered.');
      return;
    }
    if (activeTool === 'fuse') {
      this.locks.breakerPowered = true;
      this.heldItem = null;
      this.updateHandItemVisual();
      this.house.breakerBox.fuseMesh.visible = true;
      this.house.breakerBox.ledMat.color.setHex(0x28d16c);
      this.house.breakerBox.ledMat.emissive.setHex(0x1ee86b);
      this.audio.playBreakerPowerOn({ x: 1.9, y: 1.5, z: 11.2 });
      this.showStatus('Power restored to the Front Exit maglock!');
    } else {
      this.showStatus('Missing Power Fuse — find the Fuse to restore power');
    }
    this.emitHud();
  }

  private interactTrainRailcar(): void {
    const activeTool = this.tranquilizerEquipped ? null : this.heldItem;

    if (activeTool === 'spark_plug' && !this.trainEscape.sparkPlugInstalled) {
      this.trainEscape.sparkPlugInstalled = true;
      this.heldItem = null;
      this.updateHandItemVisual();
      this.house.trainRailcar.sparkPlugMesh.visible = true;
      this.audio.playUnlock(TRAIN_RAILCAR_POS);
      this.showStatus('Spark Plug installed in railcar motor!');
      this.emitHud();
      return;
    }

    if (activeTool === 'gasoline_can' && !this.trainEscape.gasolineAdded) {
      this.trainEscape.gasolineAdded = true;
      this.heldItem = null;
      this.updateHandItemVisual();
      this.house.trainRailcar.gasCapGlow.visible = true;
      this.audio.playUnlock(TRAIN_RAILCAR_POS);
      this.showStatus('Gasoline poured into railcar tank!');
      this.emitHud();
      return;
    }

    if (activeTool === 'railway_lever' && !this.trainEscape.leverInstalled) {
      this.trainEscape.leverInstalled = true;
      this.heldItem = null;
      this.updateHandItemVisual();
      this.house.trainRailcar.mountedLever.visible = true;
      this.audio.playUnlock(TRAIN_RAILCAR_POS);
      this.showStatus('Railway Lever mounted! Interact with the railcar to pull the throttle!');
      this.emitHud();
      return;
    }

    if (isTrainEscapeReady(this.trainEscape)) {
      this.trainEscape.trainStarted = true;
      this.house.trainRailcar.leverPivot.rotation.x = -0.45;
      this.house.trainRailcar.headLight.intensity = 14;
      this.audio.playRailcarStart();
      this.showStatus('Railcar motor roaring! Escaping down the underground tracks!');
      this.triggerVictory('train_tunnel');
      return;
    }

    const parts = countTrainEscapeParts(this.trainEscape);
    this.showStatus(`Railcar needs Spark Plug, Gasoline Can & Railway Lever (${parts}/3 installed)`);
    this.emitHud();
  }

  private interactLift(): void {
    const midY = (ROOF_YARD_LIFT.topY + ROOF_YARD_LIFT.bottomY) * 0.5;
    const goingDown = this.liftState.targetY > midY;
    this.liftState.targetY = goingDown ? ROOF_YARD_LIFT.bottomY : ROOF_YARD_LIFT.topY;
    this.liftState.moving = true;
    const leverPos = {
      x: ROOF_YARD_LIFT.x,
      y: this.liftState.currentY + 1.1,
      z: ROOF_YARD_LIFT.z,
    };
    this.audio.playLiftOperateSound(leverPos, 'start');
    this.emitNoise({ x: ROOF_YARD_LIFT.x, y: this.liftState.currentY, z: ROOF_YARD_LIFT.z }, 'door');
    this.showStatus(
      goingDown
        ? 'Freight lift descending to the Backyard...'
        : 'Freight lift ascending to the Rooftop...'
    );
    this.emitHud();
  }

  private updateFreightLiftVisuals(dt: number, deltaY: number): void {
    const lift = this.house.freightLift;
    const span = Math.max(0.01, ROOF_YARD_LIFT.topY - ROOF_YARD_LIFT.bottomY);
    const normY = THREE.MathUtils.clamp((this.liftState.currentY - ROOF_YARD_LIFT.bottomY) / span, 0, 1);

    lift.cabGroup.position.y = this.liftState.currentY;
    lift.counterweightGroup.position.y = THREE.MathUtils.lerp(
      ROOF_YARD_LIFT.topY - 0.85,
      ROOF_YARD_LIFT.bottomY + 1.05,
      normY
    );
    lift.pulleyWheelL.rotation.z += deltaY * 2.2;
    lift.pulleyWheelR.rotation.z += deltaY * 2.2;

    const midY = (ROOF_YARD_LIFT.topY + ROOF_YARD_LIFT.bottomY) * 0.5;
    const leverAngle = this.liftState.targetY < midY ? -0.45 : 0.45;
    lift.cabLeverPivot.rotation.x = THREE.MathUtils.damp(lift.cabLeverPivot.rotation.x, leverAngle, 9, dt);
    lift.roofCallLeverPivot.rotation.x = THREE.MathUtils.damp(
      lift.roofCallLeverPivot.rotation.x,
      leverAngle,
      9,
      dt
    );
    lift.yardCallLeverPivot.rotation.x = THREE.MathUtils.damp(
      lift.yardCallLeverPivot.rotation.x,
      leverAngle,
      9,
      dt
    );

    const roofGateTarget =
      this.liftState.currentY >= ROOF_YARD_LIFT.topY - 0.14
        ? ROOF_YARD_LIFT.topY + 1.25
        : ROOF_YARD_LIFT.topY;
    const yardGateTarget =
      this.liftState.currentY <= ROOF_YARD_LIFT.bottomY + 0.14
        ? ROOF_YARD_LIFT.bottomY + 1.25
        : ROOF_YARD_LIFT.bottomY;
    lift.rooftopGateGroup.position.y = THREE.MathUtils.damp(
      lift.rooftopGateGroup.position.y,
      roofGateTarget,
      8,
      dt
    );
    lift.yardGateGroup.position.y = THREE.MathUtils.damp(
      lift.yardGateGroup.position.y,
      yardGateTarget,
      8,
      dt
    );
  }

  private enterHidingSpot(h: HidingSpotObject): void {
    // If zombie is already within immediate strike/grab range on the same floor, cannot escape by hiding
    if (
      this.stalkerAI.state !== 'KNOCKED_OUT' &&
      Math.abs(this.stalkerAI.pos.y - this.playerPos.y) < 1.35 &&
      distance3D(this.stalkerAI.pos, this.playerPos) <= ZOMBIE_STRIKE_RANGE
    ) {
      this.triggerCaughtOrExecution('main');
      return;
    }
    this.hidingSpot = h;
    this.isSprinting = false;
    this.touchSprintToggle = false;
    this.isCrouching = h.def.kind === 'bed';
    this.playerPos.set(h.def.x, h.def.y, h.def.z);
    this.playerYaw = h.def.viewYaw;
    this.playerPitch = 0;
    this.audio.stopAlertAudio();
    this.stalkerAI.onPlayerHidden();
    this.audio.playDoorCreak(h.def, true, h.def.kind === 'locker');
    this.emitHud();
  }

  private punishHidingPlayer(): void {
    const spot = this.hidingSpot;
    if (!spot) return;
    spot.doorOpen = 1.0;
    const entryPos = { x: spot.def.entryX, y: spot.def.entryY, z: spot.def.entryZ };
    this.stalkerAI.forceRipOpenCapture(spot.def, entryPos);
    this.playerPos.set(spot.def.entryX, spot.def.entryY, spot.def.entryZ);
    this.hidingSpot = null;
    this.isCrouching = false;
    this.isSprinting = false;
    this.showStatus('You moved while the Zombie was searching!');
    this.triggerCaughtOrExecution();
  }

  private emitNoise(
    pos: { x: number; y: number; z: number },
    source: NoiseEvent['source'],
    sprinting = false
  ): boolean {
    const { radius, intensity } = computeSoundRadius(source, this.isCrouching, sprinting);
    if (radius <= 0) return false;
    this.noiseLevel = Math.max(this.noiseLevel, intensity);
    const ev: NoiseEvent = {
      x: pos.x,
      y: pos.y,
      z: pos.z,
      radius,
      intensity,
      source,
    };
    const heardByMain =
      this.startRoomSafeZoneActive &&
      getRoomAtPosition(pos.x, pos.y, pos.z) === 'master_bedroom'
        ? false
        : this.stalkerAI.onNoiseHeard(ev);
    this.undergroundAI.onNoiseHeard(ev);
    return heardByMain;
  }

  private showStatus(msg: string, duration = 3.6): void {
    this.statusMessage = msg;
    this.statusTimer = duration;
  }

  private triggerVictory(route: EscapeRouteType): void {
    this.exitPointerLock();
    this.keys.clear();
    this.hidingSpot = null;
    this.isSprinting = false;
    this.fpRig.root.visible = false;
    this.escapeRoute = route;
    this.escapeCutsceneTimer = 0;
    this.phase = 'escape_cutscene';
    document.body.dataset.state = 'escape_cutscene';

    if (route === 'front_door') {
      this.escapeSubtitle =
        'You break through the front doors into the moonlit drive while it watches helplessly from the threshold.';
      this.zombieRig.root.visible = true;
      this.zombieRig.root.position.set(0, GROUND_Y, 10.6);
      this.zombieRig.root.rotation.set(0, 0, 0);
      this.zombieRig.playState('idle', true, 1.0);
    } else if (route === 'yard_gate') {
      this.escapeSubtitle =
        'You slip beyond the rusted yard gate into the pine trees as it stares from behind the iron fence.';
      this.zombieRig.root.visible = true;
      this.zombieRig.root.position.set(0, GROUND_Y, -23.6);
      this.zombieRig.root.rotation.set(0, Math.PI, 0);
      this.zombieRig.playState('idle', true, 1.0);
    } else {
      this.escapeSubtitle =
        'The maintenance railcar thunders down the dark tracks, leaving the hollow estate far behind.';
      this.zombieRig.root.visible = true;
      this.zombieRig.root.position.set(-19.5, -3.6, -11.4);
      this.zombieRig.root.rotation.set(0, 0, 0);
      this.zombieRig.playState('idle', true, 1.0);
    }
    this.emitHud(0);
  }

  private finishEscapeCutscene(): void {
    this.exitPointerLock();
    this.audio.stopAlertAudio();
    this.audio.setPaused(true);
    this.clearHintBeacon();

    this.phase = 'gameover';
    this.outcome = 'escaped';
    document.body.dataset.state = 'gameover';
    this.emitHud(0);
  }

  private triggerCaughtOrExecution(source: 'main' | 'underground' = 'main'): void {
    this.caughtBy = source;
    this.caughtBlink = 0;
    this.executionFlatlinePlayed = false;
    this.initialRoomCheckPending = false;
    this.initialRoomCheckTimer = 0;
    this.hidingSpot = null;
    this.isSprinting = false;
    this.keys.clear();
    this.trauma = 1.0;
    this.audio.stopAlertAudio();

    if (this.day >= this.maxDays) {
      this.phase = 'execution';
      this.executionTimer = 0;
      this.executionAttackPlayed = false;
      document.body.dataset.state = 'execution';

      const execDoor = this.house.doors.find((d) => d.def.id === 'door_execution');
      if (execDoor) {
        execDoor.openRatio = 0;
        execDoor.targetOpen = 0;
      }

      this.zombieRig.root.visible = true;
      this.zombieRig.root.position.set(
        EXECUTION_ROOM_CENTER.x,
        EXECUTION_ROOM_CENTER.y,
        EXECUTION_ROOM_CENTER.z + 1.6
      );
      this.zombieRig.root.rotation.set(0, Math.PI, 0);
      this.zombieRig.playState('walk', true, 1.25);

      this.audio.playDoorSlam({
        x: EXECUTION_ROOM_CENTER.x,
        y: EXECUTION_ROOM_CENTER.y + 1.2,
        z: EXECUTION_ROOM_CENTER.z + 3.8,
      });
      this.audio.playZombieSnarl(EXECUTION_ROOM_CENTER);
      this.emitHud(1);
      return;
    }

    if (source === 'underground') {
      const dx = this.playerPos.x - this.undergroundAI.pos.x;
      const dz = this.playerPos.z - this.undergroundAI.pos.z;
      if (Math.hypot(dx, dz) > 0.05) {
        this.undergroundAI.yaw = Math.atan2(dx, dz);
        this.house.undergroundMonster.root.rotation.set(0, this.undergroundAI.yaw, 0);
      }
      this.caughtTimer = 2.15;
      this.phase = 'caught';
      document.body.dataset.state = 'caught';
      this.house.undergroundMonster.playState('attack', true, 1.15);
      this.audio.playZombieAttackRoar();
      this.emitHud(1);
      return;
    }

    const dx = this.playerPos.x - this.stalkerAI.pos.x;
    const dz = this.playerPos.z - this.stalkerAI.pos.z;
    if (Math.hypot(dx, dz) > 0.05) {
      this.stalkerAI.yaw = Math.atan2(dx, dz);
      this.zombieRig.root.rotation.set(0, this.stalkerAI.yaw, 0);
    }

    this.caughtTimer = Math.max(2.35, this.zombieRig.getClipDuration('attack'));
    this.phase = 'caught';
    document.body.dataset.state = 'caught';
    this.zombieRig.playState('attack', true, 1.0);
    this.audio.playZombieAttackRoar();
    this.emitHud(1);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('touchstart', this.onTouchStart, { passive: true });
    window.addEventListener('gamepadconnected', this.onGamepadConnected);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('mousemove', this.onMouseMove);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.onCanvasMouseDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('mouseup', this.onWindowMouseUp);

    this.resizeObserver = new ResizeObserver(() => this.onResize());
    this.resizeObserver.observe(this.containerEl);
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.containerEl.clientWidth || window.innerWidth;
    const h = this.containerEl.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.phase === 'title' || this.phase === 'loading') {
      this.updateTitleCamera(performance.now() * 0.001, 0.016);
    }
    if (!this.isSoftwareGl || this.phase === 'paused' || this.phase === 'gameover') {
      this.renderer.render(this.scene, this.camera);
    }
  };

  private onTouchStart = (e: TouchEvent): void => {
    if (e.touches.length === 0) return;
    this.lastTouchMs = performance.now();
    if (shouldEnableTouchOnTouchStart(readBrowserDetectionEnv())) {
      this.setDetectedInput('touch');
    }
  };

  private onGamepadConnected = (): void => {
    this.setDetectedInput('gamepad');
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (isTvRemoteKey(e.key)) {
      this.setDetectedInput('fire_tv');
    } else if (
      e.code === 'KeyW' ||
      e.code === 'KeyA' ||
      e.code === 'KeyS' ||
      e.code === 'KeyD' ||
      e.code === 'ShiftLeft' ||
      e.code === 'ShiftRight'
    ) {
      this.setDetectedInput('pc');
    } else if (this.detectedInput === 'touch') {
      this.setDetectedInput(
        typeof navigator !== 'undefined' && isTvUserAgent(navigator.userAgent) ? 'fire_tv' : 'pc'
      );
    }

    if (this.phase === 'cutscene' || this.phase === 'escape_cutscene') {
      if (
        (e.code === 'Escape' ||
          e.code === 'Space' ||
          e.key === 'Select' ||
          e.key === 'BrowserBack') &&
        !e.repeat
      ) {
        this.skipCutscene();
      }
      return;
    }

    if (this.phase === 'playing') {
      if (this.bookOpen || this.clueNoteOpen || this.keypadOpen) {
        if (
          (e.code === 'Escape' ||
            e.key === 'Backspace' ||
            e.key === 'BrowserBack' ||
            (!this.keypadOpen && (e.code === 'KeyE' || e.code === 'Enter' || e.key === 'Select'))) &&
          !e.repeat
        ) {
          e.preventDefault();
          if (this.bookOpen) this.closeBookOfEscape();
          else if (this.keypadOpen) this.closeKeypad();
          else this.closeClueNote();
        }
        return;
      }
      if (
        this.getEffectiveControlMode() === 'fire_tv' &&
        (e.code === 'ArrowUp' ||
          e.code === 'ArrowDown' ||
          e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight')
      ) {
        e.preventDefault();
      }
      if ((e.code === 'KeyE' || e.code === 'Enter' || e.key === 'Select') && !e.repeat) {
        this.triggerInteract();
      } else if (e.code === 'KeyQ' && !e.repeat) {
        this.triggerDrop();
      } else if (e.code === 'KeyG' && !e.repeat) {
        this.throwDistraction();
      } else if (e.code === 'KeyC' && !e.repeat) {
        this.toggleCrouch();
      } else if (e.code === 'Digit1' && !e.repeat) {
        this.toggleTranquilizerEquip();
      } else if (
        (e.code === 'KeyP' ||
          e.code === 'Escape' ||
          e.key === 'MediaPlayPause' ||
          e.key === 'BrowserBack' ||
          e.key === 'Backspace') &&
        !e.repeat
      ) {
        e.preventDefault();
        this.pauseGame();
      }
      this.keys.add(e.code);
    } else if (
      this.phase === 'paused' &&
      (e.code === 'KeyP' ||
        e.code === 'Escape' ||
        e.key === 'MediaPlayPause' ||
        e.key === 'BrowserBack') &&
      !e.repeat
    ) {
      e.preventDefault();
      this.resumeGame();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onWindowBlur = (): void => {
    this.keys.clear();
    this.isDraggingLook = false;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.isDraggingLook = false;
    }
  };

  private onPointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (locked && !this.pointerLocked) {
      this.ignorePointerLockMoves = 2;
    }
    this.pointerLocked = locked;
    this.emitHud();
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onCanvasMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.bookOpen || this.clueNoteOpen || this.keypadOpen) return;
    const caps = (e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } })
      .sourceCapabilities;
    if (
      !isSyntheticMouseMove(
        performance.now(),
        this.lastTouchMs,
        Boolean(caps?.firesTouchEvents)
      )
    ) {
      this.setDetectedInput('pc');
    }
    this.audio.unlock();
    if (e.button === 2) {
      e.preventDefault();
      this.throwDistraction();
      return;
    }
    if (e.button === 0) {
      if (this.pointerLocked) {
        if (this.hasTranquilizer && this.tranquilizerEquipped) {
          this.fireTranquilizer();
        } else {
          this.triggerInteract();
        }
      } else {
        this.isDraggingLook = true;
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    }
  };

  private onWindowMouseUp = (e: MouseEvent): void => {
    if (this.isDraggingLook) {
      this.isDraggingLook = false;
      if (
        e.button === 0 &&
        this.phase === 'playing' &&
        !this.bookOpen &&
        !this.clueNoteOpen &&
        !this.keypadOpen &&
        !this.pointerLocked &&
        Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) < 6
      ) {
        this.requestPointerLock();
      }
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    const caps = (e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } })
      .sourceCapabilities;
    if (
      !isSyntheticMouseMove(
        performance.now(),
        this.lastTouchMs,
        Boolean(caps?.firesTouchEvents)
      ) &&
      (e.movementX !== 0 || e.movementY !== 0)
    ) {
      this.setDetectedInput('pc');
    }
    if (this.phase !== 'playing' || this.bookOpen || this.clueNoteOpen || this.keypadOpen) return;
    const sens = 0.0022 * this.settings.mouseSensitivity;
    if (this.pointerLocked) {
      if (this.ignorePointerLockMoves > 0) {
        this.ignorePointerLockMoves--;
        return;
      }
      if (Math.abs(e.movementX) > 180 || Math.abs(e.movementY) > 180) {
        return;
      }
      const mx = Math.max(-120, Math.min(120, e.movementX));
      const my = Math.max(-120, Math.min(120, e.movementY));
      this.playerYaw -= mx * sens;
      this.playerPitch = Math.max(-1.32, Math.min(1.32, this.playerPitch - my * sens));
    } else if (this.isDraggingLook) {
      const dx = Math.max(-120, Math.min(120, e.clientX - this.lastPointerX));
      const dy = Math.max(-120, Math.min(120, e.clientY - this.lastPointerY));
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.playerYaw -= dx * sens * 1.4;
      this.playerPitch = Math.max(-1.32, Math.min(1.32, this.playerPitch - dy * sens * 1.4));
    }
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const start = performance.now();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED && performance.now() - start < 3000) {
        this.frameId = window.setTimeout(poll, 8);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 90);
      }
    };
    this.frameId = window.setTimeout(poll, 8);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    const timeSec = now * 0.001;

    if (this.isSoftwareGl && (this.phase === 'loading' || this.phase === 'paused' || this.phase === 'gameover')) {
      this.frameId = window.setTimeout(() => this.tick(), 120);
      return;
    }

    if (this.offlineBlocked) {
      this.scheduleNextFrame();
      return;
    }

    this.updateSceneEffects(dt, timeSec);

    if (this.phase === 'title' || this.phase === 'loading') {
      const titleDt = Math.min(Math.max(rawDt, 0.001), 0.25);
      this.updateTitleCamera(timeSec, titleDt);
    } else if (this.phase === 'cutscene') {
      this.updateCutscene(dt);
    } else if (this.phase === 'escape_cutscene') {
      this.updateEscapeCutscene(dt);
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt);
    } else if (this.phase === 'caught') {
      this.updateCaughtTransition(dt);
    } else if (this.phase === 'execution') {
      this.updateExecutionCutscene(dt);
    }

    this.updateDynamicRoomLights(timeSec, this.phase === 'title' || this.phase === 'loading');

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateDynamicRoomLights(timeSec: number, isTitle: boolean): void {
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (fog) {
      fog.density = isTitle ? 0.048 : 0.032;
    }

    if (isTitle) {
      this.hemiLight.color.setHex(0x425274);
      this.hemiLight.groundColor.setHex(0x1b1411);
      this.hemiLight.intensity = 0.92;
      this.titleFillLight.intensity = 22;
      this.house.moonDir.intensity = 0;
      this.house.executionLight.intensity = 0;
    } else if (this.phase === 'execution') {
      this.hemiLight.color.setHex(0x2b1312);
      this.hemiLight.groundColor.setHex(0x0b0506);
      this.hemiLight.intensity = 0.28;
      this.titleFillLight.intensity = 0;
      this.house.moonDir.intensity = 0;
      this.house.executionLight.intensity = 7.2 + Math.sin(timeSec * 15) * 0.95;
    } else {
      const currentRoom = getRoomAtPosition(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      const isOutdoors = currentRoom === 'yard' || currentRoom === 'rooftop';
      // Moonlight illuminates Backyard & Rooftop ONLY — never interior rooms
      this.house.moonDir.intensity = isOutdoors ? 1.45 : 0;
      this.house.executionLight.intensity = 0;
      this.hemiLight.color.setHex(isOutdoors ? 0x527cc4 : 0x38312a);
      this.hemiLight.groundColor.setHex(isOutdoors ? 0x172133 : 0x16120f);
      this.hemiLight.intensity = isOutdoors ? 0.68 : 0.42;
      this.titleFillLight.intensity = 0;
    }

    // Bind pooled PointLights dynamically to nearest ceiling fixtures
    const camPos = this.camera.position;
    const ranked = this.house.fixtures
      .map((f, idx) => ({ idx, distSq: camPos.distanceToSquared(f.pos) }))
      .sort((a, b) => a.distSq - b.distSq);

    for (let i = 0; i < this.house.lightPool.length; i++) {
      const slot = this.house.lightPool[i];
      const target = ranked[i];
      if (!target) {
        slot.light.intensity = 0;
        continue;
      }
      const f = this.house.fixtures[target.idx];
      slot.fixtureIdx = target.idx;
      slot.light.position.copy(f.pos);
      slot.light.color.setHex(f.color);
      slot.light.distance = f.distance;

      const flicker = f.flickers
        ? Math.sin(timeSec * 12 + f.seed) * 0.25 + Math.sin(timeSec * 29 + f.seed * 2) * 0.14
        : 0;
      slot.light.intensity = Math.max(0.4, f.baseIntensity + flicker);
    }
  }

  private ensureTitleShowcaseLights(): void {
    if (!this.titleSpotTarget) {
      this.titleSpotTarget = new THREE.Object3D();
      this.titleSpotTarget.position.set(1.18, 1.35, 2.95);
      this.scene.add(this.titleSpotTarget);
    }
    if (!this.titleSpotLight) {
      this.titleSpotLight = new THREE.SpotLight(0xffdcb2, 24, 15, Math.PI / 5, 0.55, 1.2);
      this.titleSpotLight.position.set(0.35, 3.25, 5.1);
      this.titleSpotLight.target = this.titleSpotTarget;
      this.scene.add(this.titleSpotLight);
    }
    if (!this.titleRimLight) {
      this.titleRimLight = new THREE.PointLight(0xc92528, 9.0, 8.5, 1.4);
      this.titleRimLight.position.set(2.35, 1.95, 1.65);
      this.scene.add(this.titleRimLight);
    }
  }

  private disposeTitleShowcaseLights(): void {
    if (this.titleSpotLight) {
      this.scene.remove(this.titleSpotLight);
      this.titleSpotLight.dispose();
      this.titleSpotLight = null;
    }
    if (this.titleSpotTarget) {
      this.scene.remove(this.titleSpotTarget);
      this.titleSpotTarget = null;
    }
    if (this.titleRimLight) {
      this.scene.remove(this.titleRimLight);
      this.titleRimLight.dispose();
      this.titleRimLight = null;
    }
    delete document.body.dataset.titleZombieAnim;
  }

  private updateTitleCamera(t: number, dt: number): void {
    this.fpRig.root.visible = false;
    this.camera.position.set(
      -0.95 + Math.sin(t * 0.25) * 0.16,
      1.78 + Math.sin(t * 0.45) * 0.03,
      6.4 + Math.cos(t * 0.2) * 0.14
    );
    _vec3A.set(-0.15 + Math.sin(t * 0.18) * 0.08, 1.48, 1.4);
    this.camera.lookAt(_vec3A);

    if (!this.zombieLoaded || this.phase !== 'title') {
      this.zombieRig.root.visible = false;
      return;
    }

    this.ensureTitleShowcaseLights();
    this.zombieRig.root.visible = true;

    const attackDur = Math.max(2.1, this.zombieRig.getClipDuration('attack'));
    const idleDur = 1.8;
    this.titleShowcaseTimer += dt;
    if (this.titleShowcaseState === 'idle' && this.titleShowcaseTimer >= idleDur) {
      this.titleShowcaseState = 'attack';
      this.titleShowcaseTimer = 0;
    } else if (this.titleShowcaseState === 'attack' && this.titleShowcaseTimer >= attackDur) {
      this.titleShowcaseState = 'idle';
      this.titleShowcaseTimer = 0;
    }

    const lunge =
      this.titleShowcaseState === 'attack'
        ? Math.sin(Math.min(1, this.titleShowcaseTimer / attackDur) * Math.PI)
        : 0;
    const zomX = 1.18 - lunge * 0.3;
    const zomZ = 2.95 + lunge * 0.65;
    const zomYaw = Math.atan2(this.camera.position.x - zomX, this.camera.position.z - zomZ);

    this.zombieRig.root.position.set(zomX, GROUND_Y, zomZ);
    this.zombieRig.root.rotation.set(0, zomYaw, 0);
    this.zombieRig.playState(
      this.titleShowcaseState === 'attack' ? 'attack' : 'idle',
      false,
      this.titleShowcaseState === 'attack' ? 1.05 : 1.0
    );
    this.zombieRig.update(dt, false, false);
    document.body.dataset.titleZombieAnim = this.titleShowcaseState;

    if (this.titleSpotTarget) {
      this.titleSpotTarget.position.set(zomX, 1.38, zomZ);
    }
    if (this.titleSpotLight) {
      const flicker = Math.sin(t * 17) * 3.5 + (Math.sin(t * 43) > 0.72 ? -7.5 : 0);
      this.titleSpotLight.intensity = Math.max(11, 24 + flicker);
    }
    if (this.titleRimLight) {
      this.titleRimLight.intensity = 8.5 + Math.sin(t * 4.5) * 1.6;
    }
  }

  private updateCutscene(dt: number): void {
    this.cutsceneTimer += dt;
    this.fpRig.root.visible = false;
    this.zombieRig.root.visible = true;

    const t = this.cutsceneTimer;
    const masterDoor = this.house.doors.find((d) => d.def.id === 'door_master');
    if (masterDoor) {
      masterDoor.openRatio = THREE.MathUtils.damp(masterDoor.openRatio, masterDoor.targetOpen, 14, dt);
      masterDoor.pivot.rotation.y = masterDoor.openRatio * (Math.PI / 2) * masterDoor.def.swingSign;
    }

    if (!this.cutsceneBreathPlayed) {
      this.cutsceneBreathPlayed = true;
      this.audio.playWakeupBreathing();
    }

    let camX = -7.8;
    let camY = UPPER_Y + 0.34;
    let camZ = 3.2;
    let zomX = -5.2;
    let zomYaw = Math.PI;
    let rollZ = 0;
    let fov = 70;
    let lookY = UPPER_Y + 1.48;

    if (t < 2.2) {
      this.cutsceneStage = 'waking';
      this.cutsceneSubtitle = 'Cold floorboards beneath you... heavy footsteps echo nearby.';
      // Cinematic half-lidded awakening with one crisp blink so room & stalker stay visible
      if (t < 0.35) {
        this.cutsceneBlink = 0.45 * (1 - t / 0.35) + 0.14;
      } else if (t < 0.95) {
        this.cutsceneBlink = 0.12 + Math.sin(((t - 0.4) / 0.5) * Math.PI) * 0.45;
      } else if (t < 1.55) {
        this.cutsceneBlink = 0.08 + Math.sin(((t - 1.0) / 0.5) * Math.PI) * 0.32;
      } else {
        this.cutsceneBlink = Math.max(0, 0.12 * (1 - (t - 1.55) / 0.65));
      }

      const wRatio = t / 2.2;
      camX = -7.8 + Math.sin(t * 2.2) * 0.04;
      camY = UPPER_Y + 0.34 + wRatio * 0.24 + Math.sin(t * 5.2) * 0.02;
      camZ = 3.2 + Math.sin(t * 1.9) * 0.04;
      rollZ = Math.sin(t * 2.4) * 0.055 * (1 - wRatio * 0.4);
      fov = 70 + Math.sin(t * 3.1) * 2.8;
      lookY = UPPER_Y + 1.2 + wRatio * 0.24;
      this.zombieRig.playState('idle', false, 1.0);
    } else if (t < 4.2) {
      this.cutsceneStage = 'turning';
      this.cutsceneSubtitle = 'It turns slowly toward you... pale eyes locked on yours.';
      this.cutsceneBlink = Math.max(0, 0.12 * Math.sin((t - 2.2) * 2.4));

      const turnT = (t - 2.2) / 2.0;
      const ease = turnT * turnT * (3 - 2 * turnT);
      camX = THREE.MathUtils.lerp(-7.8, PLAYER_SPAWN.x, ease);
      camY =
        THREE.MathUtils.lerp(UPPER_Y + 0.56, UPPER_Y + PLAYER_EYE_STAND, ease) +
        Math.sin(t * 9.5) * (1 - ease) * 0.025;
      camZ = 3.2 + Math.sin(t * 2.8) * (1 - ease) * 0.03;
      rollZ = Math.sin(t * 2.5) * 0.03 * (1 - ease);
      fov = 70 + Math.sin(t * 3.0) * 1.6 * (1 - ease);
      zomYaw = THREE.MathUtils.lerp(Math.PI, -Math.PI / 2, ease);
      this.zombieRig.playState(turnT < 0.65 ? 'turn_right' : 'idle', false, 0.95);
    } else if (t < 6.5) {
      this.cutsceneStage = 'exiting';
      this.cutsceneSubtitle = 'Slowly backing out of the doorway without breaking eye contact...';
      this.cutsceneBlink = 0;

      const exitT = (t - 4.2) / 2.3;
      camX = PLAYER_SPAWN.x;
      camY = UPPER_Y + PLAYER_EYE_STAND + Math.sin(t * 3.5) * 0.008;
      zomX = THREE.MathUtils.lerp(-5.2, -3.25, exitT);
      zomYaw = -Math.PI / 2;
      this.zombieRig.playState('walk', false, 0.9);
    } else {
      this.cutsceneStage = 'slamming';
      this.cutsceneSubtitle = 'The heavy oak door slams shut. An iron deadbolt slides locked.';
      this.cutsceneBlink = 0;

      camX = PLAYER_SPAWN.x;
      camY = UPPER_Y + PLAYER_EYE_STAND;
      zomX = -3.25;
      zomYaw = -Math.PI / 2;
      this.zombieRig.playState('open_door', false, 1.25);

      if (t >= 6.8 && !this.cutsceneDoorSlammed) {
        this.cutsceneDoorSlammed = true;
        if (masterDoor) masterDoor.targetOpen = 0;
        this.audio.playDoorSlam({ x: -4.8, y: UPPER_Y + 1.2, z: 3.2 });
        this.trauma = 0.9;
      }
      if (t >= 7.35 && !this.cutsceneBoltLocked) {
        this.cutsceneBoltLocked = true;
        this.audio.playBoltLockSlam({ x: -4.8, y: UPPER_Y + 1.2, z: 3.2 });
        this.trauma = Math.max(this.trauma, 0.65);
      }
    }

    this.zombieRig.root.position.set(zomX, UPPER_Y, 3.2);
    this.zombieRig.root.rotation.set(0, zomYaw, 0);
    this.zombieRig.update(dt, false, false);

    this.trauma = Math.max(0, this.trauma - dt * 1.45);
    const shake = this.trauma * this.trauma * 0.055;
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.set(
      camX + (Math.random() - 0.5) * shake,
      camY + (Math.random() - 0.5) * shake,
      camZ + (Math.random() - 0.5) * shake * 0.5
    );
    this.camera.lookAt(zomX, lookY, 3.2);
    this.camera.rotation.z = rollZ;

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud(0);
    }

    if (this.cutsceneTimer >= 8.2) {
      this.finishCutscene();
    }
  }

  private updateGuardDog(dt: number, _timeSec: number): void {
    const dog = this.house.guardDog;
    if (dog.isDead) {
      dog.isBarking = false;
      dog.update(dt);
      return;
    }

    dog.barkCooldown = Math.max(0, dog.barkCooldown - dt);
    const dx = this.playerPos.x - GUARD_DOG_POS.x;
    const dz = this.playerPos.z - GUARD_DOG_POS.z;
    const dist = Math.hypot(dx, dz);
    const sameLevel = Math.abs(this.playerPos.y - GROUND_Y) < 1.5;

    if (sameLevel && dist < 14) {
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - dog.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      dog.root.rotation.y += diff * Math.min(1, dt * 5.0);
    }

    if (sameLevel && canTriggerGuardDogBark(dist, this.isCrouching, dog.isDead)) {
      dog.isBarking = true;
      if (dog.barkCooldown <= 0) {
        dog.barkCooldown = 4.2;
        this.audio.playDogBark(GUARD_DOG_POS);
        this.noiseLevel = 1.0;
        const heard = this.stalkerAI.alertToYardPosition(GUARD_DOG_POS);
        this.showStatus(
          heard
            ? 'Guard Dog barking! Zombie heard it and is coming!'
            : 'Guard Dog barking!'
        );
      }
    } else {
      dog.isBarking = false;
    }

    dog.update(dt);
  }

  private updatePlaying(dt: number): void {
    const timeSec = performance.now() * 0.001;
    this.fpRig.root.visible = true;
    this.zombieRig.root.visible = true;
    this.elapsedSeconds += dt;

    if (this.statusTimer > 0) {
      this.statusTimer -= dt;
      if (this.statusTimer <= 0) {
        this.statusMessage = null;
      }
    }
    if (this.hintBeaconTimer > 0 && this.hintBeacon) {
      this.hintBeaconTimer -= dt;
      const pulse = 0.72 + Math.sin(timeSec * 5.0) * 0.28;
      this.hintBeacon.scale.set(pulse, 1, pulse);
      if (this.hintBeaconTimer <= 0) {
        this.clearHintBeacon();
      }
    }
    this.creakCooldown = Math.max(0, this.creakCooldown - dt);
    this.noiseLevel = Math.max(0, this.noiseLevel - dt * 0.65);
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    this.adrenalineTimer = Math.max(0, this.adrenalineTimer - dt);
    this.tranqRecoil = THREE.MathUtils.damp(this.tranqRecoil, 0, 12, dt);

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      this.fpRig.muzzleFlash.visible = this.muzzleFlashTimer > 0;
      this.fpRig.muzzleLight.intensity = this.muzzleFlashTimer > 0 ? 7.5 : 0;
    }

    // 1. Update Doors, Containers, Hidden Wall Locker & Hiding Spots animations
    for (const d of this.house.doors) {
      d.openRatio = THREE.MathUtils.damp(d.openRatio, d.targetOpen, 7.5, dt);
      d.pivot.rotation.y = d.openRatio * (Math.PI / 2) * d.def.swingSign;
    }
    for (const c of this.house.containers) {
      const target = c.isOpen ? 1 : 0;
      c.openProgress = THREE.MathUtils.damp(c.openProgress, target, 9, dt);
      this.applyContainerAnim(c);
    }
    for (const wi of this.worldItems) {
      if (!wi.containerId) continue;
      const c = this.house.containers.find((entry) => entry.def.id === wi.containerId);
      if (c && c.def.kind === 'drawer') {
        const localZ = THREE.MathUtils.lerp(0.06, 0.44, c.openProgress);
        const offset = _vec3A.set(0, 0.56, localZ).applyAxisAngle(_up, c.def.rotY);
        wi.pos.set(c.def.x + offset.x, c.def.y + offset.y, c.def.z + offset.z);
        wi.mesh.position.copy(wi.pos);
      }
    }
    const hl = this.house.hiddenLocker;
    hl.panelOpen = THREE.MathUtils.damp(hl.panelOpen, hl.isOpen ? 1 : 0, 8.5, dt);
    hl.panelPivot.rotation.y = -hl.panelOpen * 1.55;
    hl.bookMesh.visible = hl.isOpen || hl.panelOpen > 0.25;

    for (const h of this.house.hidingSpots) {
      const target = this.hidingSpot === h ? 0.18 : 0;
      h.doorOpen = THREE.MathUtils.damp(h.doorOpen, target, 8, dt);
      if (h.doorL && h.doorR) {
        h.doorL.rotation.y = -h.doorOpen * 1.2;
        h.doorR.rotation.y = h.doorOpen * 1.2;
      }
    }

    if (this.bookOpen || this.clueNoteOpen || this.keypadOpen) {
      return;
    }

    const gp = this.pollGamepadGameplay(dt);

    // Apply touch look virtual thumbstick rotation smoothly
    if (Math.hypot(this.touchLookStickX, this.touchLookStickY) > 0.05) {
      const stickSens = 2.4 * this.settings.mouseSensitivity * this.touchLookSensitivity;
      this.playerYaw -= this.touchLookStickX * stickSens * dt;
      this.playerPitch = Math.max(
        -1.32,
        Math.min(1.32, this.playerPitch + this.touchLookStickY * stickSens * 0.78 * dt)
      );
    }

    // 1b. Update Rooftop-to-Yard Freight Lift & ride passenger smoothly
    const ridingLift =
      !this.hidingSpot &&
      isPlayerInsideLiftCab(
        this.playerPos.x,
        this.playerPos.y,
        this.playerPos.z,
        this.liftState.currentY,
        0.95
      );
    const liftStep = stepFreightLift(this.liftState, dt);
    if (ridingLift) {
      this.playerPos.y = this.liftState.currentY;
    }
    if (liftStep.arrived) {
      this.audio.playLiftOperateSound(
        { x: ROOF_YARD_LIFT.x, y: this.liftState.currentY + 1.0, z: ROOF_YARD_LIFT.z },
        'stop'
      );
      this.showStatus(
        this.liftState.currentY > (ROOF_YARD_LIFT.topY + ROOF_YARD_LIFT.bottomY) * 0.5
          ? 'Freight lift arrived at the Rooftop.'
          : 'Freight lift arrived at the Backyard.'
      );
    }
    this.updateFreightLiftVisuals(dt, this.liftState.currentY - liftStep.prevY);

    // 2. Player movement or Hiding Spot punishment check
    let moveSpeed = 0;
    if (this.hidingSpot) {
      this.isSprinting = false;
      this.touchSprintToggle = false;
      const playerMoved =
        this.keys.has('KeyW') ||
        this.keys.has('KeyS') ||
        this.keys.has('KeyA') ||
        this.keys.has('KeyD') ||
        this.keys.has('ArrowUp') ||
        this.keys.has('ArrowDown') ||
        this.keys.has('ArrowLeft') ||
        this.keys.has('ArrowRight') ||
        Math.hypot(this.touchMoveX, this.touchMoveY) > 0.2 ||
        Math.hypot(gp.moveX, gp.moveY) > 0.2;

      if (
        shouldPunishHidingPlayer({
          isHiding: true,
          zombieSearchingNearby: this.stalkerAI.isSearchingNear(this.playerPos),
          playerMoved,
          exitedEarly: false,
          playerMadeNoise: this.noiseLevel > 0.25,
        })
      ) {
        this.punishHidingPlayer();
        return;
      }
    } else {
      const effectiveMode = this.getEffectiveControlMode();
      let forwardInput = 0;
      let strafeInput = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forwardInput += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forwardInput -= 1;

      if (effectiveMode === 'fire_tv') {
        if (this.keys.has('KeyD')) strafeInput += 1;
        if (this.keys.has('KeyA')) strafeInput -= 1;
        let turnDir = 0;
        if (this.keys.has('ArrowLeft')) turnDir += 1;
        if (this.keys.has('ArrowRight')) turnDir -= 1;
        if (turnDir !== 0) {
          this.playerYaw += turnDir * 2.1 * this.settings.mouseSensitivity * dt;
        }
      } else {
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafeInput += 1;
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafeInput -= 1;
      }

      forwardInput += this.touchMoveY + gp.moveY;
      strafeInput += this.touchMoveX + gp.moveX;

      const len = Math.hypot(forwardInput, strafeInput);
      if (len > 1) {
        forwardInput /= len;
        strafeInput /= len;
      }

      const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      if (this.isCrouching || len <= 0.05) {
        this.touchSprintToggle = false;
      }
      this.isSprinting =
        !this.isCrouching && (shiftHeld || gp.sprint || this.touchSprintToggle) && len > 0.05;
      const speedBoost = this.adrenalineTimer > 0 ? 1.25 : 1.0;
      const speed = (this.isCrouching ? 2.05 : this.isSprinting ? 4.85 : 3.45) * speedBoost;

      if (len > 0.05) {
        const sinY = Math.sin(this.playerYaw);
        const cosY = Math.cos(this.playerYaw);
        const vx = (-sinY * forwardInput + cosY * strafeInput) * speed;
        const vz = (-cosY * forwardInput - sinY * strafeInput) * speed;

        const closedDoors = [];
        for (const d of this.house.doors) {
          const box = getClosedDoorCollider(d.def, d.openRatio);
          if (box) closedDoors.push(box);
        }
        closedDoors.push(...getLiftDynamicColliders(this.liftState.currentY));

        const resolved = resolveStepCollision(
          this.playerPos.x,
          this.playerPos.z,
          this.playerPos.x + vx * dt,
          this.playerPos.z + vz * dt,
          this.playerPos.y,
          this.isCrouching ? 1.15 : 1.72,
          PLAYER_RADIUS,
          closedDoors,
          this.liftState.currentY
        );

        const movedDist = Math.hypot(resolved.x - this.playerPos.x, resolved.z - this.playerPos.z);
        this.playerPos.set(resolved.x, resolved.y, resolved.z);
        moveSpeed = movedDist / dt;

        this.stepDist += movedDist;
        const stride = this.isCrouching ? 1.05 : this.isSprinting ? 1.52 : 1.32;
        if (this.stepDist >= stride) {
          this.stepDist = 0;
          const surface = getSurfaceTypeAtPosition(this.playerPos.x, this.playerPos.y, this.playerPos.z);
          this.audio.playFootstep(this.isCrouching, surface, this.isSprinting);
          this.emitNoise(this.playerPos, 'footstep', this.isSprinting);

          if (this.creakCooldown <= 0) {
            for (const cz of CREAKY_ZONES) {
              if (
                Math.abs(cz.y - this.playerPos.y) < 0.8 &&
                Math.hypot(cz.x - this.playerPos.x, cz.z - this.playerPos.z) < cz.radius
              ) {
                this.creakCooldown = 2.5;
                this.audio.playFloorCreak(this.playerPos);
                this.emitNoise(this.playerPos, 'creak');
                break;
              }
            }
          }
        }
      }
    }

    // 3. Smooth Crouch Height & Camera/Hand/Tranquilizer Sway
    const targetEye = this.hidingSpot
      ? this.hidingSpot.def.kind === 'bed'
        ? 0.34
        : 1.48
      : this.isCrouching
        ? PLAYER_EYE_CROUCH
        : PLAYER_EYE_STAND;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 10, dt);

    this.walkBob += dt * (moveSpeed > 0.3 ? (this.isCrouching ? 6 : this.isSprinting ? 13 : 9.5) : 1.8);
    const bobAmp = moveSpeed > 0.3 ? (this.isSprinting ? 0.045 : 0.032) : 0.004;
    const shake = this.trauma * this.trauma * 0.06;

    this.camera.position.set(
      this.playerPos.x + (Math.random() - 0.5) * shake,
      this.playerPos.y + this.eyeHeight + Math.sin(this.walkBob * 2) * bobAmp,
      this.playerPos.z + (Math.random() - 0.5) * shake
    );
    this.camera.rotation.y = this.playerYaw;
    this.camera.rotation.x = this.playerPitch + this.tranqRecoil * 0.08;

    this.fpRig.handItemPivot.position.x = 0.31 - Math.cos(this.walkBob) * (bobAmp * 0.5);
    this.fpRig.handItemPivot.position.y = -0.25 + Math.sin(this.walkBob * 2) * (bobAmp * 0.7);
    this.fpRig.tranqPivot.position.x = 0.24 - Math.cos(this.walkBob) * (bobAmp * 0.45);
    this.fpRig.tranqPivot.position.y = -0.22 + Math.sin(this.walkBob * 2) * (bobAmp * 0.6);
    this.fpRig.tranqPivot.position.z = -0.42 + this.tranqRecoil * 0.12;
    this.fpRig.tranqPivot.rotation.x = this.tranqRecoil * 0.22;

    // 4. Dropped & Thrown Item Physics (20m distraction sound on thrown impact)
    const shatteredItems: WorldItem[] = [];
    for (const wi of this.worldItems) {
      if (wi.grounded) continue;
      wi.vel.y -= 9.8 * dt;
      const nextX = wi.pos.x + wi.vel.x * dt;
      const nextY = wi.pos.y + wi.vel.y * dt;
      const nextZ = wi.pos.z + wi.vel.z * dt;
      const resolved = resolveMovementCollision(nextX, nextZ, wi.pos.y, 0.3, 0.14, []);
      const floorY = floorHeightAt(resolved.x, resolved.z, wi.pos.y) + 0.06;

      wi.pos.set(resolved.x, nextY, resolved.z);
      if (wi.pos.y <= floorY) {
        wi.pos.y = floorY;
        if (!wi.bounced) {
          wi.bounced = true;
          if (wi.isThrown) {
            this.audio.playThrowableImpact(wi.pos, wi.item);
            const heard = this.emitNoise(wi.pos, 'throw');
            this.showStatus(
              heard
                ? `${ITEM_LABELS[wi.item]} crash! Zombie heard the sound nearby!`
                : `${ITEM_LABELS[wi.item]} crash!`
            );
            if (wi.item === 'glass_bottle') {
              shatteredItems.push(wi);
              continue;
            }
            wi.vel.set(wi.vel.x * 0.22, 1.15, wi.vel.z * 0.22);
          } else {
            wi.vel.y = 1.85;
            wi.vel.x *= 0.45;
            wi.vel.z *= 0.45;
            if (!wi.dropNoiseEmitted) {
              this.audio.playItemClatter(wi.pos, wi.item);
              this.emitNoise(wi.pos, 'drop');
              wi.dropNoiseEmitted = true;
            }
          }
        } else {
          wi.vel.set(0, 0, 0);
          wi.grounded = true;
        }
      }
      wi.mesh.position.copy(wi.pos);
      wi.mesh.rotation.x += dt * (wi.isThrown ? 7 : 4);
      wi.mesh.rotation.z += dt * (wi.isThrown ? 5 : 2.5);
    }
    for (const dead of shatteredItems) {
      this.removeWorldItem(dead);
    }

    // 5. Update Guard Dog, Haunted Portrait Eyes, Falling Paintings + Clock / Water Drip
    this.updateGuardDog(dt, timeSec);
    this.updatePaintingEyes();
    this.updateFallingPaintings(dt);

    this.clockTickTimer -= dt;
    if (this.clockTickTimer <= 0) {
      this.clockTickTimer = 1.0;
      if (this.playerPos.y > -1.0 && this.playerPos.y < 3.0) {
        this.audio.playClockTick({ x: -3.45, y: 1.5, z: 8.8 });
      }
    }
    this.dripTimer -= dt;
    if (this.dripTimer <= 0) {
      this.dripTimer = 2.6 + Math.random() * 2.2;
      if (this.playerPos.y < -1.0) {
        this.audio.playWaterDrip({ x: -10.0, y: -2.0, z: -9.5 });
      }
    }

    // 6. Update Spatial Audio Listener
    this.camera.getWorldDirection(_forward);
    this.audio.updateListener(this.camera.position, _forward, _up);

    // 7. Starting Room Safe Zone Release, 5-Second Check, 7.5s Room-Stay Hunter, Main Zombie AI & Tunnel Monster AI
    const currentRoom = getRoomAtPosition(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    if (this.startRoomSafeZoneActive && this.startRoomUnlocked) {
      if (currentRoom !== 'master_bedroom') {
        this.startRoomSafeZoneActive = false;
        this.startRoomUnlockGraceTimer = 0;
      } else {
        this.startRoomUnlockGraceTimer += dt;
        if (this.startRoomUnlockGraceTimer >= START_ROOM_EXIT_GRACE_SECONDS) {
          this.startRoomSafeZoneActive = false;
        }
      }
    }

    if (this.initialRoomCheckPending) {
      if (this.stalkerAI.state !== 'PATROL') {
        this.initialRoomCheckPending = false;
      } else if (!this.startRoomSafeZoneActive) {
        this.initialRoomCheckTimer -= dt;
        if (this.initialRoomCheckTimer <= 0) {
          this.initialRoomCheckPending = false;
          this.stalkerAI.triggerInitialRoomCheck(PLAYER_SPAWN);
          this.showStatus('Heavy footsteps outside... The Zombie is coming to check your room!');
        }
      }
    }

    if (
      this.startRoomSafeZoneActive ||
      this.hidingSpot !== null ||
      currentRoom === 'execution_room' ||
      this.stalkerAI.state === 'CHASE' ||
      this.stalkerAI.state === 'KNOCKED_OUT'
    ) {
      this.currentStayRoomId = currentRoom;
      this.roomStayTimer = 0;
    } else if (currentRoom !== this.currentStayRoomId) {
      this.currentStayRoomId = currentRoom;
      this.roomStayTimer = 0;
    } else {
      this.roomStayTimer += dt;
      if (
        shouldDispatchRoomStayHunter(
          this.roomStayTimer,
          true,
          this.stalkerAI.state,
          false
        )
      ) {
        this.stalkerAI.silentlyDispatchToRoom(this.playerPos);
        this.roomStayTimer = -4.5;
      }
    }

    const aiRes = this.stalkerAI.update(
      dt,
      {
        playerPos: this.playerPos,
        playerEyeY: this.playerPos.y + this.eyeHeight,
        playerYaw: this.playerYaw,
        playerPitch: this.playerPitch,
        playerCrouching: this.isCrouching,
        playerHidingSpotId: this.hidingSpot ? this.hidingSpot.def.id : null,
        day: this.day,
        difficulty: this.settings.difficulty,
        yardShedUnlocked: this.yardGate.shedUnlocked,
        tunnelGatePried: this.trainEscape.tunnelGatePried,
        basementSecretUnlocked: this.basementSecretUnlocked,
        startRoomUnlocked: this.startRoomUnlocked,
        startRoomSafeZoneActive: this.startRoomSafeZoneActive,
        enraged: this.isEnraged,
      },
      this.house.doors,
      (door) => {
        door.targetOpen = 1;
        this.audio.playDoorCreak(
          { x: door.def.hingeX, y: door.def.hingeY + 1.1, z: door.def.hingeZ },
          true,
          Boolean(door.def.isRoofHatch || door.def.isExecutionDoor)
        );
      }
    );

    const underRes = this.undergroundAI.update(
      dt,
      {
        playerPos: this.playerPos,
        playerEyeY: this.playerPos.y + this.eyeHeight,
        playerCrouching: this.isCrouching,
        playerRoom: currentRoom,
        playerHoldingGun: this.hasTranquilizer && this.tranquilizerEquipped,
        playerYaw: this.playerYaw,
      },
      this.house.doors
    );

    this.house.ghost.update(dt, this.playerPos);
    if (
      !this.ghostQuestDone &&
      !this.ghostRequestActive &&
      currentRoom === 'ghost_room' &&
      distance3D(this.playerPos, GHOST_NPC_POS) < 5.5
    ) {
      this.ghostRequestActive = true;
      if (!this.ghostWhisperPlayed) {
        this.ghostWhisperPlayed = true;
        this.audio.playGhostWhisper(GHOST_NPC_POS);
      }
      this.showStatus('The spirit whispers: bring me my tattered Teddy Bear...');
      this.emitHud();
    }

    const stalkerDist =
      aiRes.state === 'KNOCKED_OUT' ? Infinity : distance3D(this.stalkerAI.pos, this.playerPos);
    const underDist =
      underRes.deadForDay || underRes.state === 'KNOCKED_OUT'
        ? Infinity
        : distance3D(this.undergroundAI.pos, this.playerPos);
    const closestThreatDist = Math.min(stalkerDist, underDist);
    const hb = computeHeartbeatPulse(
      this.elapsedSeconds,
      closestThreatDist,
      closestThreatDist === Infinity,
      ZOMBIE_TENSION_MUSIC_RADIUS
    );
    this.heartbeatPulse = hb.pulse;

    const combinedProximity = Math.max(aiRes.proximity, underRes.proximity);
    const anyChasing = aiRes.state === 'CHASE' || underRes.state === 'CHASE';
    const closestMonsterPos =
      underRes.proximity > aiRes.proximity ? this.undergroundAI.pos : this.stalkerAI.pos;
    const allKnockedOut =
      aiRes.state === 'KNOCKED_OUT' &&
      (underRes.proximity <= 0 || underRes.state === 'KNOCKED_OUT');

    this.audio.tick(
      dt,
      combinedProximity,
      anyChasing,
      this.playerPos,
      closestMonsterPos,
      allKnockedOut
    );

    if (aiRes.caught) {
      this.triggerCaughtOrExecution('main');
      return;
    }
    if (underRes.caught) {
      this.triggerCaughtOrExecution('underground');
      return;
    }

    // 8. Raycast Center Interaction Prompt
    this.updateRayInteraction();

    // 9. Throttled HUD state emission (10 Hz, 20 Hz when heartbeat is active)
    this.hudEmitAccum += dt;
    const hudInterval = this.heartbeatPulse > 0.02 ? 0.05 : 0.1;
    if (this.hudEmitAccum >= hudInterval) {
      this.hudEmitAccum = 0;
      this.emitHud(combinedProximity);
    }
  }

  private pollGamepadGameplay(dt: number): { moveX: number; moveY: number; sprint: boolean } {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads?.[0];
    if (!pad) return { moveX: 0, moveY: 0, sprint: false };

    const deadzone = 0.18;
    const lx = Math.abs(pad.axes[0] ?? 0) > deadzone ? (pad.axes[0] ?? 0) : 0;
    const ly = Math.abs(pad.axes[1] ?? 0) > deadzone ? -(pad.axes[1] ?? 0) : 0;
    const rx = Math.abs(pad.axes[2] ?? 0) > deadzone ? (pad.axes[2] ?? 0) : 0;
    const ry = Math.abs(pad.axes[3] ?? 0) > deadzone ? (pad.axes[3] ?? 0) : 0;

    if (
      Math.abs(lx) > 0.2 ||
      Math.abs(ly) > 0.2 ||
      Math.abs(rx) > 0.2 ||
      Math.abs(ry) > 0.2 ||
      pad.buttons.some((b) => b.pressed)
    ) {
      this.setDetectedInput('gamepad');
    }

    if (rx !== 0 || ry !== 0) {
      const gpSens = 2.6 * this.settings.mouseSensitivity;
      this.playerYaw -= rx * gpSens * dt;
      this.playerPitch = Math.max(-1.32, Math.min(1.32, this.playerPitch - ry * gpSens * 0.78 * dt));
    }

    const pressed = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
    const justPressed = (idx: number) => pressed(idx) && !this.prevGamepadButtons[idx];

    if (justPressed(0)) this.triggerInteract(); // A / Cross
    if (justPressed(1)) this.toggleCrouch(); // B / Circle
    if (justPressed(2)) this.triggerDrop(); // X / Square
    if (justPressed(3)) this.throwDistraction(); // Y / Triangle
    if (justPressed(4) || justPressed(5)) this.toggleTranquilizerEquip(); // LB / RB
    if (justPressed(7)) this.fireTranquilizer(); // RT
    if (justPressed(9)) this.pauseGame(); // Start / Options

    for (let i = 0; i < pad.buttons.length; i++) {
      this.prevGamepadButtons[i] = Boolean(pad.buttons[i]?.pressed);
    }

    return {
      moveX: lx,
      moveY: ly,
      sprint: pressed(6) || pressed(10), // LT or L3 click
    };
  }

  private updateFallingPaintings(dt: number): void {
    for (const p of this.house.paintings) {
      if (!p.fallen && !p.falling && !this.hidingSpot) {
        const hit = evaluatePaintingProximityTrigger(
          this.playerPos,
          {
            x: p.initialPos.x,
            floorY: p.floorY,
            z: p.initialPos.z,
            rotY: p.rotY,
            w: p.w,
            fallen: p.fallen,
            falling: p.falling,
          },
          0.65
        );
        if (hit) {
          p.falling = true;
          p.velY = -0.35;
          p.rotVelX = 2.1 + Math.random() * 0.8;
          p.rotVelZ = (Math.random() - 0.5) * 2.4;
          this.emitNoise(p.worldPos, 'painting');
        }
      }

      if (p.falling) {
        p.velY -= 12.5 * dt;
        p.group.position.y += p.velY * dt;
        p.group.rotation.x += p.rotVelX * dt;
        p.group.rotation.z += p.rotVelZ * dt;

        const minRestY = p.floorY + 0.05;
        if (p.group.position.y <= minRestY) {
          p.group.position.y = minRestY;
          p.group.rotation.x = Math.PI * 0.48;
          p.falling = false;
          p.fallen = true;
          p.velY = 0;
          this.audio.playPaintingCrash(p.worldPos);
          const heard = this.emitNoise(p.worldPos, 'painting');
          this.showStatus(
            heard
              ? 'A painting crashed to the floor! The Zombie heard it!'
              : 'A painting crashed to the floor!'
          );
        }
      }
    }
  }

  private updatePaintingEyes(): void {
    for (const p of this.house.paintings) {
      if (p.pupils.length === 0) continue;
      const dx = this.playerPos.x - p.worldPos.x;
      const dz = this.playerPos.z - p.worldPos.z;
      const dy = this.playerPos.y + this.eyeHeight - p.worldPos.y;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 14 || Math.abs(dy) > 2.5) continue;

      const dot = (dx * p.facingNormal.x + dz * p.facingNormal.z) / Math.max(0.1, dist);
      if (dot < 0.05) continue;

      const rightX = p.facingNormal.z;
      const rightZ = -p.facingNormal.x;
      const sideAmt = THREE.MathUtils.clamp((dx * rightX + dz * rightZ) / dist, -1, 1) * 0.016;
      const upAmt = THREE.MathUtils.clamp(dy / dist, -1, 1) * 0.012;
      p.pupils.forEach((pupil, i) => {
        const baseX = (i === 0 ? -1 : 1) * p.eyeBaseX;
        pupil.position.x = baseX + sideAmt;
        pupil.position.y = p.eyeBaseY + upAmt;
      });
    }
  }

  private updateEscapeCutscene(dt: number): void {
    this.escapeCutsceneTimer += dt;
    this.fpRig.root.visible = false;
    this.zombieRig.root.visible = true;
    this.zombieRig.playState('idle', false, 1.0);
    this.zombieRig.update(dt, false, false);

    const t = Math.min(1, this.escapeCutsceneTimer / 3.6);
    const ease = t * t * (3 - 2 * t);

    if (this.escapeRoute === 'front_door') {
      const door = this.house.doors.find((d) => d.def.isFrontExit);
      if (door) {
        door.openRatio = THREE.MathUtils.damp(door.openRatio, 1, 10, dt);
        door.pivot.rotation.y = door.openRatio * (Math.PI / 2) * door.def.swingSign;
      }
      this.camera.position.set(1.8 + ease * 2.1, 2.25 + ease * 0.65, 16.5 + ease * 5.5);
      this.camera.lookAt(0, GROUND_Y + 1.35, 10.6);
    } else if (this.escapeRoute === 'yard_gate') {
      const gate = this.house.doors.find((d) => d.def.isYardGate);
      if (gate) {
        gate.openRatio = THREE.MathUtils.damp(gate.openRatio, 1, 10, dt);
        gate.pivot.rotation.y = gate.openRatio * (Math.PI / 2) * gate.def.swingSign;
      }
      this.camera.position.set(-2.0 + ease * 1.4, 2.2 + ease * 0.7, -30.5 - ease * 5.0);
      this.camera.lookAt(0, GROUND_Y + 1.3, -23.6);
    } else {
      const trainX = TRAIN_RAILCAR_POS.x - ease * 14.0;
      this.house.trainRailcar.root.position.set(
        trainX,
        TRAIN_RAILCAR_POS.y,
        TRAIN_RAILCAR_POS.z
      );
      this.camera.position.set(trainX + 6.8, TRAIN_RAILCAR_POS.y + 2.35, TRAIN_RAILCAR_POS.z + 2.2);
      this.camera.lookAt(trainX - 1.5, TRAIN_RAILCAR_POS.y + 1.25, TRAIN_RAILCAR_POS.z);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud(0);
    }

    if (this.escapeCutsceneTimer >= 3.6) {
      this.finishEscapeCutscene();
    }
  }

  private updateCaughtTransition(dt: number): void {
    this.caughtTimer -= dt;
    this.fpRig.root.visible = false;
    this.trauma = Math.max(0.18, Math.min(1, this.caughtTimer * 0.55));
    const shake = this.trauma * this.trauma * 0.045;
    const totalDur = Math.max(2.35, this.zombieRig.getClipDuration('attack'));
    const progress = Math.max(0, Math.min(1, 1 - this.caughtTimer / totalDur));
    this.caughtBlink = Math.max(
      0,
      Math.min(1, Math.abs(Math.sin(progress * Math.PI * 3.2)) * 0.55 + progress * 0.45)
    );

    if (this.caughtBy === 'underground') {
      this.house.undergroundMonster.playState('attack', false, 1.15);
      this.house.undergroundMonster.update(dt, false);
      _vec3A.set(this.undergroundAI.pos.x, this.undergroundAI.pos.y + 1.48, this.undergroundAI.pos.z);
      _vec3B.set(
        this.undergroundAI.pos.x +
          Math.sin(this.undergroundAI.yaw) * 0.96 +
          (Math.random() - 0.5) * shake,
        this.undergroundAI.pos.y + 1.48 + (Math.random() - 0.5) * shake,
        this.undergroundAI.pos.z + Math.cos(this.undergroundAI.yaw) * 0.96
      );
    } else {
      this.zombieRig.root.visible = true;
      this.zombieRig.playState('attack', false, 1.0);
      this.zombieRig.update(dt, false, false);
      _vec3A.set(this.stalkerAI.pos.x, this.stalkerAI.pos.y + 1.48, this.stalkerAI.pos.z);
      _vec3B.set(
        this.stalkerAI.pos.x + Math.sin(this.stalkerAI.yaw) * 0.96 + (Math.random() - 0.5) * shake,
        this.stalkerAI.pos.y + 1.48 + (Math.random() - 0.5) * shake,
        this.stalkerAI.pos.z + Math.cos(this.stalkerAI.yaw) * 0.96
      );
    }
    this.camera.position.lerp(_vec3B, Math.min(1, dt * 10.0));
    this.camera.lookAt(_vec3A);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.04) {
      this.hudEmitAccum = 0;
      this.emitHud(1);
    }

    if (this.caughtTimer <= 0) {
      this.caughtBlink = 0;
      const next = nextDayOrGameOver(this.day, this.maxDays);
      if (next.isFinalCapture) {
        this.exitPointerLock();
        this.audio.setPaused(true);
        this.phase = 'gameover';
        this.outcome = 'captured';
        document.body.dataset.state = 'gameover';
        this.emitHud(1);
      } else {
        this.day = next.nextDay;
        this.resetForDayStart();
        this.audio.setPaused(false);
        this.phase = 'playing';
        document.body.dataset.state = 'playing';
        this.showStatus(
          `Day ${this.day} — Wake up. Zombie spotted near ${ROOM_LABELS[this.currentZombieSpawnRoom]}.`
        );
        this.emitHud(0);
      }
    }
  }

  private updateExecutionCutscene(dt: number): void {
    this.executionTimer += dt;
    this.fpRig.root.visible = false;
    this.zombieRig.root.visible = true;

    const dragDuration = 2.7;
    const attackDur = Math.max(2.35, this.zombieRig.getClipDuration('attack'));

    if (this.executionTimer < dragDuration) {
      const t = this.executionTimer / dragDuration;
      const camX = EXECUTION_ROOM_CENTER.x + Math.sin(this.executionTimer * 4.5) * 0.08;
      const camY = EXECUTION_ROOM_CENTER.y + 0.72 + Math.sin(this.executionTimer * 7) * 0.04;
      const camZ = THREE.MathUtils.lerp(
        EXECUTION_ROOM_CENTER.z + 2.4,
        EXECUTION_ROOM_CENTER.z + 0.65,
        t
      );

      this.zombieRig.root.position.set(
        EXECUTION_ROOM_CENTER.x,
        EXECUTION_ROOM_CENTER.y,
        THREE.MathUtils.lerp(EXECUTION_ROOM_CENTER.z + 1.5, EXECUTION_ROOM_CENTER.z - 0.15, t)
      );
      this.zombieRig.root.rotation.set(0, Math.PI, 0);
      this.zombieRig.playState('walk', false, 1.2);
      this.zombieRig.update(dt, false, false);

      this.camera.position.set(camX, camY, camZ);
      // Gaze upward toward the hanging noose & gallows frame above the zombie
      this.camera.lookAt(
        EXECUTION_ROOM_CENTER.x,
        EXECUTION_ROOM_CENTER.y + 1.95,
        EXECUTION_ROOM_CENTER.z - 0.95
      );
      return;
    }

    if (!this.executionAttackPlayed) {
      this.executionAttackPlayed = true;
      this.trauma = 1.0;
      this.zombieRig.root.position.set(
        EXECUTION_ROOM_CENTER.x,
        EXECUTION_ROOM_CENTER.y,
        EXECUTION_ROOM_CENTER.z - 0.15
      );
      this.zombieRig.root.rotation.set(0, 0, 0);
      this.zombieRig.playState('attack', true, 1.0);
      this.audio.playZombieAttackRoar();
    }

    if (!this.executionFlatlinePlayed && this.executionTimer >= dragDuration + 0.35) {
      this.executionFlatlinePlayed = true;
      this.audio.playFlatlineAudio();
    }

    this.zombieRig.playState('attack', false, 1.0);
    this.zombieRig.update(dt, false, false);

    this.trauma = Math.max(0.25, this.trauma - dt * 0.35);
    const shake = this.trauma * this.trauma * 0.055;
    _vec3A.set(
      EXECUTION_ROOM_CENTER.x,
      EXECUTION_ROOM_CENTER.y + 1.48,
      EXECUTION_ROOM_CENTER.z - 0.15
    );
    _vec3B.set(
      EXECUTION_ROOM_CENTER.x + (Math.random() - 0.5) * shake,
      EXECUTION_ROOM_CENTER.y + 1.44 + (Math.random() - 0.5) * shake,
      EXECUTION_ROOM_CENTER.z + 0.88
    );
    this.camera.position.lerp(_vec3B, Math.min(1, dt * 8.0));
    this.camera.lookAt(_vec3A);

    if (this.executionTimer >= dragDuration + attackDur) {
      this.exitPointerLock();
      this.audio.setPaused(true);
      this.phase = 'gameover';
      this.outcome = 'captured';
      document.body.dataset.state = 'gameover';
      this.emitHud(1);
    }
  }

  private updateSceneEffects(dt: number, timeSec: number): void {
    if (this.house.rooftopFan) {
      this.house.rooftopFan.rotation.z += dt * 4.5;
    }

    for (let i = 0; i < this.house.hangingChains.length; i++) {
      const chain = this.house.hangingChains[i];
      chain.rotation.z = Math.sin(timeSec * 1.45 + i * 1.7) * 0.075;
    }

    const count = this.dustPositions.length / 3;
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      this.dustPositions[idx + 1] += Math.sin(timeSec * 0.7 + i) * 0.04 * dt;
      this.dustPositions[idx] += Math.cos(timeSec * 0.5 + i * 0.3) * 0.03 * dt;
    }
    this.dustPoints.geometry.attributes.position.needsUpdate = true;
  }

  private applyContainerAnim(c: ContainerObject): void {
    if (c.def.kind === 'drawer') {
      if (c.drawerBinding) {
        c.drawerBinding.openAction.time = c.openProgress * c.drawerBinding.peakOpenTime;
        c.drawerBinding.mixer.update(0);
      } else {
        c.movingPart.position.z = c.openProgress * 0.36;
      }
    } else if (c.def.kind === 'crate') {
      c.movingPart.rotation.x = -c.openProgress * 1.15;
      c.movingPart.position.y = 0.74 + c.openProgress * 0.14;
      c.movingPart.position.z = -c.openProgress * 0.28;
    } else if (c.def.kind === 'gun_cabinet') {
      c.movingPart.rotation.y = -c.openProgress * 1.75;
    } else if (c.def.kind === 'cabinet' || c.def.kind === 'wardrobe_stash') {
      c.movingPart.rotation.y = -c.openProgress * 1.65;
    }
  }

  private updateRayInteraction(): void {
    if (this.hidingSpot) {
      this.currentTarget = null;
      const spotName =
        this.hidingSpot.def.kind === 'bed'
          ? 'Under Bed'
          : this.hidingSpot.def.kind === 'locker'
            ? 'Steel Locker'
            : 'Wardrobe';
      this.currentPrompt = {
        icon: 'eye',
        label: `Leave ${spotName}`,
        sublabel: 'Press E or Tap Use',
      };
      return;
    }

    const activeTool = this.tranquilizerEquipped ? null : this.heldItem;

    // Check if aiming directly at Zombie, Tunnel Monster, or Guard Dog with Tranquilizer Pistol
    if (this.hasTranquilizer && this.tranquilizerEquipped) {
      this.shootRaycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
      this.shootRaycaster.far = 24;
      const targets: THREE.Object3D[] = [];
      if (this.stalkerAI.state !== 'KNOCKED_OUT') {
        targets.push(this.zombieRig.hitColliderMesh);
      }
      if (!this.undergroundAI.isDeadForDay() && this.undergroundAI.state !== 'KNOCKED_OUT') {
        targets.push(this.house.undergroundMonster.hitColliderMesh);
      }
      if (!this.house.guardDog.isDead) {
        targets.push(this.house.guardDog.hitColliderMesh);
      }

      if (targets.length > 0) {
        const gHits = this.shootRaycaster.intersectObjects(targets, false);
        if (gHits.length > 0) {
          const isDog = gHits[0].object === this.house.guardDog.hitColliderMesh;
          const isUnderground =
            gHits[0].object === this.house.undergroundMonster.hitColliderMesh;
          this.currentTarget = null;
          this.currentPrompt = {
            icon: 'shoot',
            label:
              this.dartAmmo > 0
                ? isDog
                  ? 'Eliminate Guard Dog'
                  : isUnderground
                    ? 'Eliminate Tunnel Monster'
                    : 'Stun Zombie (10s)'
                : 'Out of Darts',
            sublabel:
              this.dartAmmo > 0
                ? `${this.dartAmmo}/${TRANQ_MAX_AMMO} darts loaded`
                : 'Search drawers for darts',
            locked: this.dartAmmo === 0,
          };
          return;
        }
      }
    }

    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    this.raycaster.far = 3.5;
    const hits = this.raycaster.intersectObjects(this.house.interactables, false);

    if (hits.length === 0) {
      this.currentTarget = null;
      if (activeTool === 'bandage') {
        this.currentPrompt = {
          icon: 'tool',
          label: '[E] Apply Bandage',
          sublabel: '[Q] Drop Bandage',
        };
      } else if (activeTool === 'medkit') {
        this.currentPrompt = {
          icon: 'tool',
          label: '[E] Use First Aid Kit',
          sublabel: '[Q] Drop First Aid Kit',
        };
      } else if (activeTool === 'adrenaline_shot') {
        this.currentPrompt = {
          icon: 'tool',
          label: '[E] Inject Adrenaline (+25% Speed)',
          sublabel: '[Q] Drop Syringe',
        };
      } else {
        this.currentPrompt = null;
      }
      return;
    }

    // Prioritize visible items & the open Book of Escape inside open drawers/cabinets/lockers
    let hitObj: THREE.Object3D | null = null;
    for (const h of hits) {
      if (h.distance > 2.55) break;
      const k = h.object.userData.interactKind as string;
      if (k === 'item') {
        const wi = h.object.userData.worldItem as WorldItem;
        if (wi.mesh.visible) {
          hitObj = h.object;
          break;
        }
      } else if (k === 'book_of_escape') {
        if (this.house.hiddenLocker.isOpen && this.house.hiddenLocker.bookMesh.visible) {
          hitObj = h.object;
          break;
        }
      }
    }

    if (!hitObj) {
      for (const h of hits) {
        const k = h.object.userData.interactKind as string;
        if (k === 'item') {
          const wi = h.object.userData.worldItem as WorldItem;
          if (!wi.mesh.visible) continue;
        } else if (k === 'book_of_escape') {
          if (!this.house.hiddenLocker.isOpen || !this.house.hiddenLocker.bookMesh.visible) {
            continue;
          }
        }
        hitObj = h.object;
        break;
      }
    }

    if (!hitObj) {
      this.currentTarget = null;
      this.currentPrompt = null;
      return;
    }

    this.currentTarget = hitObj;
    const kind = hitObj.userData.interactKind as string;

    if (kind === 'item') {
      const wi = hitObj.userData.worldItem as WorldItem;
      this.currentPrompt = {
        icon: 'hand',
        label: `[E] Pick Up ${ITEM_LABELS[wi.item]}`,
        sublabel:
          wi.item === 'tranquilizer_gun' || wi.item === 'dart'
            ? undefined
            : this.heldItem
              ? `Swaps with ${ITEM_LABELS[this.heldItem]}`
              : undefined,
      };
    } else if (kind === 'book_of_escape') {
      this.currentPrompt = {
        icon: 'eye',
        label: '[E] Read Book of Escape',
        sublabel: 'Estate escape routes & notes',
      };
    } else if (kind === 'clue_note') {
      const ck = (hitObj.userData.clueKind as 'basement' | 'start_room' | 'switches' | 'keypad') ?? 'basement';
      const titleMap: Record<typeof ck, [string, string]> = {
        basement: ['[E] Read Basement Note', 'Clue about the Hidden Lower Vault'],
        start_room: ['[E] Read Bedroom Note', 'How to unlock the starting room'],
        switches: ['[E] Read Switch Note', 'Order of the three wall switches'],
        keypad: ['[E] Read Safe Note', '4-digit code for the Relic Chamber safe'],
      };
      this.currentPrompt = {
        icon: 'eye',
        label: titleMap[ck][0],
        sublabel: titleMap[ck][1],
      };
    } else if (kind === 'wall_switch') {
      const idx = hitObj.userData.switchIndex as number;
      const sw = this.house.switches[idx];
      this.currentPrompt = {
        icon: this.switchPuzzleSolved ? 'hand' : 'tool',
        label: this.switchPuzzleSolved
          ? `${sw?.label ?? 'Switch'} (Aligned)`
          : `[E] Flip ${sw?.label ?? 'Switch'}`,
        sublabel: this.switchPuzzleSolved ? undefined : `Sequence: ${this.switchStep}/3`,
      };
    } else if (kind === 'ghost_npc') {
      if (this.ghostQuestDone || this.house.ghost.isVanishing() || this.house.ghost.isVanished()) {
        this.currentTarget = null;
        this.currentPrompt = null;
      } else {
        const hasTeddy = activeTool === 'ghost_teddy';
        this.currentPrompt = {
          icon: hasTeddy ? 'tool' : 'eye',
          label: hasTeddy ? '[E] Give Teddy Bear to Ghost' : '[E] Speak to Weeping Ghost',
          sublabel: hasTeddy ? 'Receives Master Exit Key' : 'She wants her tattered Teddy Bear',
          locked: !hasTeddy,
        };
      }
    } else if (kind === 'hidden_locker') {
      const hl = this.house.hiddenLocker;
      this.currentPrompt = {
        icon: 'hand',
        label: hl.isOpen ? 'Close Hidden Wall Locker' : '[E] Open Hidden Wall Locker',
      };
    } else if (kind === 'container') {
      const c = hitObj.userData.containerObj as ContainerObject;
      if (c.isLockedByKeypad) {
        this.currentPrompt = {
          icon: 'lock',
          label: '[E] Enter 4-Digit Safe Code',
          sublabel: 'Clue hidden in 2F Music Parlor',
          locked: true,
        };
      } else if (c.isLockedByGunKey) {
        const hasGunKey = activeTool === 'gun_cabinet_key' || activeTool === 'skeleton_key';
        this.currentPrompt = {
          icon: hasGunKey ? 'tool' : 'lock',
          label: hasGunKey ? 'Unlock Gun Cabinet' : 'Locked Gun Cabinet',
          sublabel: hasGunKey ? undefined : 'Requires Gun Cabinet Key',
          locked: !hasGunKey,
        };
      } else if (c.isLockedByCrowbar) {
        this.currentPrompt = {
          icon: activeTool === 'crowbar' ? 'tool' : 'lock',
          label: activeTool === 'crowbar' ? 'Pry Crate (Crowbar)' : 'Nailed Crate',
          sublabel: activeTool === 'crowbar' ? undefined : 'Requires Iron Crowbar',
          locked: activeTool !== 'crowbar',
        };
      } else if (
        c.def.kind === 'drawer' ||
        c.def.kind === 'cabinet' ||
        c.def.kind === 'wardrobe_stash' ||
        c.def.kind === 'gun_cabinet' ||
        c.def.kind === 'keypad_safe'
      ) {
        const noun =
          c.def.kind === 'keypad_safe'
            ? 'Safe'
            : c.def.kind === 'gun_cabinet'
              ? 'Gun Cabinet'
              : c.def.kind === 'wardrobe_stash'
                ? 'Closet'
                : c.def.kind === 'cabinet'
                  ? 'Cabinet'
                  : 'Drawer';
        this.currentPrompt = {
          icon: 'hand',
          label: c.isOpen ? `Close ${noun}` : `Open ${noun}`,
        };
      } else {
        this.currentTarget = null;
        this.currentPrompt = null;
      }
    } else if (kind === 'door') {
      const d = hitObj.userData.doorObj as DoorObject;
      if (d.def.isStartRoomDoor && !this.startRoomUnlocked) {
        const hasKey = activeTool === 'start_room_key' || activeTool === 'skeleton_key';
        this.currentPrompt = {
          icon: hasKey ? 'tool' : 'lock',
          label: hasKey ? '[E] Unlock Bedroom Door' : 'Locked Bedroom Door',
          sublabel: hasKey ? undefined : 'Search drawers inside this room',
          locked: !hasKey,
        };
      } else if (d.def.id === 'door_basement' && this.basementPlanksRemaining > 0) {
        this.currentPrompt = {
          icon: activeTool === 'crowbar' ? 'tool' : 'lock',
          label: activeTool === 'crowbar' ? 'Pry Basement Plank' : 'Boarded Basement Door',
          sublabel: activeTool === 'crowbar' ? undefined : 'Requires Iron Crowbar',
          locked: activeTool !== 'crowbar',
        };
      } else if (d.def.isTrainGate) {
        if (!this.trainEscape.tunnelGatePried) {
          this.currentPrompt = {
            icon: activeTool === 'crowbar' ? 'tool' : 'lock',
            label: activeTool === 'crowbar' ? 'Pry Train Tunnel Gate' : 'Locked Train Tunnel Gate',
            sublabel: activeTool === 'crowbar' ? undefined : 'Requires Iron Crowbar',
            locked: activeTool !== 'crowbar',
          };
        } else {
          this.currentPrompt = {
            icon: 'hand',
            label: d.targetOpen > 0.5 ? 'Close Tunnel Gate' : 'Open Tunnel Gate',
          };
        }
      } else if (d.def.isFrontExit) {
        if (this.locks.planksRemaining > 0) {
          this.currentPrompt = {
            icon: activeTool === 'crowbar' ? 'tool' : 'lock',
            label:
              activeTool === 'crowbar'
                ? `Pry Plank (${this.locks.planksRemaining} left)`
                : `Front Door Boarded (${this.locks.planksRemaining} planks)`,
            sublabel: activeTool === 'crowbar' ? undefined : 'Requires Iron Crowbar',
            locked: activeTool !== 'crowbar',
          };
        } else if (this.locks.masterLocked) {
          this.currentPrompt = {
            icon: activeTool === 'master_key' ? 'tool' : 'lock',
            label: activeTool === 'master_key' ? 'Unlock Deadbolt' : 'Master Deadbolt Locked',
            sublabel: activeTool === 'master_key' ? undefined : 'Requires Master Exit Key',
            locked: activeTool !== 'master_key',
          };
        } else if (!this.locks.breakerPowered) {
          this.currentPrompt = {
            icon: 'lock',
            label: 'Maglock Powered Off',
            sublabel: 'Insert Power Fuse in Breaker Box',
            locked: true,
          };
        } else {
          this.currentPrompt = {
            icon: 'exit',
            label: 'Open Front Exit & Escape',
          };
        }
      } else if (d.def.isYardShedDoor && !this.yardGate.shedUnlocked) {
        const hasShedKey = activeTool === 'rusty_key' || activeTool === 'skeleton_key';
        this.currentPrompt = {
          icon: hasShedKey ? 'tool' : 'lock',
          label: hasShedKey ? 'Unlock Garden Shed' : 'Locked Garden Shed',
          sublabel: hasShedKey ? undefined : 'Requires Rusty Key',
          locked: !hasShedKey,
        };
      } else if (d.def.isYardGate) {
        if (!this.yardGate.chainCut) {
          this.currentPrompt = {
            icon: activeTool === 'bolt_cutters' ? 'tool' : 'lock',
            label: activeTool === 'bolt_cutters' ? 'Cut Gate Chain' : 'Chained Yard Gate',
            sublabel: activeTool === 'bolt_cutters' ? undefined : 'Requires Bolt Cutters',
            locked: activeTool !== 'bolt_cutters',
          };
        } else if (!this.yardGate.padlockUnlocked) {
          const hasPadlockKey = activeTool === 'rusty_key' || activeTool === 'skeleton_key';
          this.currentPrompt = {
            icon: hasPadlockKey ? 'tool' : 'lock',
            label: hasPadlockKey ? 'Unlock Gate Padlock' : 'Padlocked Yard Gate',
            sublabel: hasPadlockKey ? undefined : 'Requires Rusty Key',
            locked: !hasPadlockKey,
          };
        } else {
          this.currentPrompt = {
            icon: 'exit',
            label: 'Open Yard Gate & Escape',
          };
        }
      } else if (d.def.isRoofHatch) {
        this.currentPrompt = {
          icon: 'hand',
          label: d.targetOpen > 0.5 ? 'Close Roof Hatch' : 'Open Roof Hatch',
        };
      } else if (d.def.isBasementSecretDoor && !this.basementSecretUnlocked) {
        const hasSecretKey =
          activeTool === 'basement_secret_key' || activeTool === 'skeleton_key';
        this.currentPrompt = {
          icon: hasSecretKey ? 'tool' : 'lock',
          label: hasSecretKey ? 'Unlock Basement Secret Door' : 'Locked Basement Secret Door',
          sublabel: hasSecretKey
            ? 'Opens Hidden Lower Vault'
            : 'Requires Basement Secret Key',
          locked: !hasSecretKey,
        };
      } else if (d.def.isExecutionDoor) {
        this.currentPrompt = {
          icon: 'lock',
          label: 'Bolted Iron Cell Door',
          sublabel: 'Locked from the inside',
          locked: true,
        };
      } else {
        this.currentPrompt = {
          icon: 'hand',
          label: d.targetOpen > 0.5 ? 'Close Door' : 'Open Door',
        };
      }
    } else if (kind === 'breaker') {
      if (this.locks.breakerPowered) {
        this.currentPrompt = {
          icon: 'hand',
          label: 'Circuit Breaker (Powered)',
        };
      } else {
        this.currentPrompt = {
          icon: activeTool === 'fuse' ? 'tool' : 'lock',
          label: activeTool === 'fuse' ? 'Insert Power Fuse' : 'Circuit Breaker (No Power)',
          sublabel: activeTool === 'fuse' ? undefined : 'Requires Power Fuse',
          locked: activeTool !== 'fuse',
        };
      }
    } else if (kind === 'train_railcar') {
      if (activeTool === 'spark_plug' && !this.trainEscape.sparkPlugInstalled) {
        this.currentPrompt = { icon: 'tool', label: 'Install Spark Plug' };
      } else if (activeTool === 'gasoline_can' && !this.trainEscape.gasolineAdded) {
        this.currentPrompt = { icon: 'tool', label: 'Pour Gasoline' };
      } else if (activeTool === 'railway_lever' && !this.trainEscape.leverInstalled) {
        this.currentPrompt = { icon: 'tool', label: 'Mount Railway Lever' };
      } else if (isTrainEscapeReady(this.trainEscape)) {
        this.currentPrompt = { icon: 'exit', label: 'Start Railcar & Escape Tunnel' };
      } else {
        const parts = countTrainEscapeParts(this.trainEscape);
        this.currentPrompt = {
          icon: 'lock',
          label: `Maintenance Railcar (${parts}/3 Parts)`,
          sublabel: 'Needs Spark Plug, Gasoline Can & Railway Lever',
          locked: true,
        };
      }
    } else if (kind === 'lift_lever') {
      const midY = (ROOF_YARD_LIFT.topY + ROOF_YARD_LIFT.bottomY) * 0.5;
      if (this.liftState.moving) {
        this.currentPrompt = {
          icon: 'hand',
          label:
            this.liftState.targetY < midY
              ? '[E] Reverse Lift to Rooftop'
              : '[E] Reverse Lift to Backyard',
          sublabel: 'Freight Lift in motion',
        };
      } else if (this.liftState.currentY > midY) {
        this.currentPrompt = {
          icon: 'hand',
          label:
            this.playerPos.y > midY
              ? '[E] Ride Lift Down to Backyard'
              : '[E] Call Lift to Backyard',
          sublabel: 'Rooftop ↔ Backyard Freight Lift',
        };
      } else {
        this.currentPrompt = {
          icon: 'hand',
          label:
            this.playerPos.y < midY
              ? '[E] Ride Lift Up to Rooftop'
              : '[E] Call Lift to Rooftop',
          sublabel: 'Rooftop ↔ Backyard Freight Lift',
        };
      }
    } else if (kind === 'hiding') {
      const h = hitObj.userData.hidingObj as HidingSpotObject;
      this.currentPrompt = {
        icon: 'eye',
        label:
          h.def.kind === 'bed'
            ? '[E] Hide Under Bed'
            : h.def.kind === 'locker'
              ? '[E] Hide in Locker'
              : '[E] Hide in Wardrobe',
      };
    }
  }

  private emitHud(stalkerProximity?: number): void {
    const prox =
      this.stalkerAI.state === 'KNOCKED_OUT'
        ? 0
        : (stalkerProximity ??
          Math.max(0, Math.min(1, 1 - distance3D(this.stalkerAI.pos, this.playerPos) / 16)));
    const roomId = getRoomAtPosition(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    const zombieAnim = this.stalkerAI.getAnimState();
    const zombieSearchingNearby =
      this.hidingSpot !== null && this.stalkerAI.isSearchingNear(this.playerPos);

    document.body.dataset.room = roomId;
    document.body.dataset.simTime = this.elapsedSeconds.toFixed(2);
    document.body.dataset.playerY = this.playerPos.y.toFixed(2);
    document.body.dataset.zombieState = this.stalkerAI.state;
    document.body.dataset.zombieAnim = zombieAnim;
    document.body.dataset.zombieRoutine = this.stalkerAI.getRoutinePhase();
    document.body.dataset.zombieRoom = getRoomAtPosition(
      this.stalkerAI.pos.x,
      this.stalkerAI.pos.y,
      this.stalkerAI.pos.z
    );
    document.body.dataset.zombieY = this.stalkerAI.pos.y.toFixed(2);
    document.body.dataset.enraged = String(this.isEnraged);

    this.onHudUpdate({
      phase: this.phase,
      loadingProgress: this.loadingProgress,
      loadingLabel: this.loadingLabel,
      cutsceneStage: this.cutsceneStage,
      cutsceneBlink: this.cutsceneBlink,
      cutsceneSubtitle: this.cutsceneSubtitle,
      caughtBlink: this.caughtBlink,
      escapeSubtitle: this.escapeSubtitle,
      heartbeatPulse: this.heartbeatPulse,
      undergroundKilledToday: this.undergroundAI.isDeadForDay(),
      outcome: this.outcome,
      escapeRoute: this.escapeRoute,
      day: this.day,
      maxDays: this.maxDays,
      heldItem: this.heldItem,
      heldThrowable: this.heldThrowables[0] ?? null,
      throwableCount: this.heldThrowables.length,
      maxThrowables: MAX_THROWABLES,
      hasTranquilizer: this.hasTranquilizer,
      tranquilizerEquipped: this.tranquilizerEquipped,
      dartAmmo: this.dartAmmo,
      maxDartAmmo: TRANQ_MAX_AMMO,
      zombieStunSeconds: this.stalkerAI.getKnockoutRemaining(),
      undergroundStunSeconds: this.undergroundAI.getKnockoutRemaining(),
      gunCabinetUnlocked: this.gunCabinetUnlocked,
      guardDogAlive: !this.house.guardDog.isDead,
      guardDogBarking: this.house.guardDog.isBarking,
      isEnraged: this.isEnraged,
      isCrouching: this.isCrouching,
      isSprinting: this.isSprinting,
      isHiding: this.hidingSpot !== null,
      hidingLabel: this.hidingSpot
        ? this.hidingSpot.def.kind === 'bed'
          ? 'Hiding Under Bed'
          : this.hidingSpot.def.kind === 'locker'
            ? 'Hiding in Steel Locker'
            : 'Hiding in Wardrobe'
        : '',
      zombieSearchingNearby,
      currentRoomLabel: ROOM_LABELS[roomId],
      noiseLevel: this.noiseLevel,
      stalkerProximity: prox,
      stalkerState: this.stalkerAI.state,
      zombieAnim,
      zombieSpawnRoom: ROOM_LABELS[this.currentZombieSpawnRoom],
      locks: { ...this.locks },
      trainEscape: { ...this.trainEscape },
      yardGate: { ...this.yardGate },
      basementPlanksRemaining: this.basementPlanksRemaining,
      prompt: this.currentPrompt,
      elapsedSeconds: this.elapsedSeconds,
      pointerLocked: this.pointerLocked,
      statusMessage: this.statusMessage,
      bookOpen: this.bookOpen,
      clueNoteOpen: this.clueNoteOpen,
      activeClueKind: this.activeClueKind,
      activeClueText: this.getActiveClueText(),
      startRoomUnlocked: this.startRoomUnlocked,
      keypadOpen: this.keypadOpen,
      keypadUnlocked: this.keypadUnlocked,
      switchPuzzleCount: this.switchStep,
      switchPuzzleSolved: this.switchPuzzleSolved,
      ghostRequestActive: this.ghostRequestActive,
      ghostQuestDone: this.ghostQuestDone,
      basementSecretUnlocked: this.basementSecretUnlocked,
      difficulty: this.settings.difficulty,
      controlMode: this.settings.controlMode,
      detectedInput: this.getEffectiveControlMode(),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('touchstart', this.onTouchStart);
    window.removeEventListener('gamepadconnected', this.onGamepadConnected);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('mousemove', this.onMouseMove);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.onCanvasMouseDown);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('mouseup', this.onWindowMouseUp);
    this.resizeObserver?.disconnect();

    this.clearHintBeacon();
    this.disposeTitleShowcaseLights();
    this.zombieRig.dispose();
    this.house.guardDog.dispose();
    this.house.undergroundMonster.dispose();
    this.house.ghost.dispose();
    this.audio.dispose();
    this.mats.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.containerEl) {
      this.containerEl.removeChild(this.renderer.domElement);
    }
  }
}
