import * as THREE from 'three';
import {
  CustomDogController,
  CustomDrawerBinding,
  loadCustomDrawers,
  loadCustomGunModel,
  loadCustomTrainModel,
  UndergroundMonsterController,
} from './customModels';
import { GhostController } from './ghostModel';
import {
  ATTIC_Y,
  BASEMENT_Y,
  BOARDED_WINDOWS,
  CONTAINERS,
  DOORS,
  EXECUTION_ROOM_CENTER,
  FLOOR_SLABS,
  GHOST_NPC_POS,
  GROUND_Y,
  GUARD_DOG_POS,
  GUARD_DOG_POST_POS,
  HIDDEN_LOCKER_DEF,
  HIDING_SPOTS,
  PAINTING_CONFIGS,
  ROOFTOP_Y,
  SECOND_FLOOR_Y,
  STAIRS,
  SWITCH_PUZZLE_POSITIONS,
  THIRD_FLOOR_Y,
  TRAIN_RAILCAR_POS,
  UNDERGROUND_MONSTER_SPAWN,
  UPPER_Y,
  WALL_BOXES,
  YARD_CELLAR_HATCH_POS,
  ZOMBIE_BED_POS,
} from './houseLayout';
import {
  buildDoorAssembly,
  buildFreightLift,
  buildHorrorPainting,
  buildTrainRailcar,
  DoorObject,
  FreightLiftObject,
  HorrorPaintingObject,
  TrainRailcarObject,
} from './models';
import { MaterialLibrary } from './textures';
import { ContainerDef, HidingSpotDef } from './types';

export interface ContainerObject {
  def: ContainerDef;
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  movingPart: THREE.Object3D;
  placeholderGroup?: THREE.Group;
  customModelAnchor?: THREE.Group;
  drawerBinding?: CustomDrawerBinding;
  lockMesh?: THREE.Group;
  isOpen: boolean;
  openProgress: number;
  isLockedByCrowbar: boolean;
  isLockedByGunKey: boolean;
  isLockedByKeypad?: boolean;
  keypadLedMat?: THREE.MeshStandardMaterial;
  itemSpawnPoint: THREE.Vector3;
}

export interface HiddenWallLockerObject {
  root: THREE.Group;
  panelHitMesh: THREE.Mesh;
  panelPivot: THREE.Group;
  bookMesh: THREE.Group;
  bookHitMesh: THREE.Mesh;
  isOpen: boolean;
  panelOpen: number;
}

export interface HidingSpotObject {
  def: HidingSpotDef;
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  doorL?: THREE.Group;
  doorR?: THREE.Group;
  doorOpen: number;
}

export interface RoomFixture {
  pos: THREE.Vector3;
  color: number;
  baseIntensity: number;
  distance: number;
  flickers: boolean;
  seed: number;
}

export interface PooledPointLight {
  light: THREE.PointLight;
  fixtureIdx: number;
}

export interface BreakerBoxObject {
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  ledMesh: THREE.Mesh;
  ledMat: THREE.MeshStandardMaterial;
  fuseMesh: THREE.Mesh;
}

export interface WallSwitchObject {
  index: number;
  id: string;
  label: string;
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  lever: THREE.Mesh;
  ledMat: THREE.MeshStandardMaterial;
  isOn: boolean;
}

export interface HouseBuildResult {
  houseGroup: THREE.Group;
  doors: DoorObject[];
  containers: ContainerObject[];
  hidingSpots: HidingSpotObject[];
  hiddenLocker: HiddenWallLockerObject;
  breakerBox: BreakerBoxObject;
  trainRailcar: TrainRailcarObject;
  freightLift: FreightLiftObject;
  guardDog: CustomDogController;
  undergroundMonster: UndergroundMonsterController;
  ghost: GhostController;
  ghostHitMesh: THREE.Mesh;
  switches: WallSwitchObject[];
  gunModelPrototype: THREE.Group | null;
  customAssetsReady: Promise<void>;
  moonDir: THREE.DirectionalLight;
  skyGroup: THREE.Group;
  paintings: HorrorPaintingObject[];
  fixtures: RoomFixture[];
  lightPool: PooledPointLight[];
  rooftopFan?: THREE.Group;
  hangingChains: THREE.Group[];
  executionLight: THREE.PointLight;
  clueNoteHitMesh: THREE.Mesh;
  interactables: THREE.Object3D[];
}

export function buildHauntedHouse(
  scene: THREE.Scene,
  mats: MaterialLibrary,
  isSoftwareGl: boolean,
  onAssetProgress?: (progress01: number, label: string) => void
): HouseBuildResult {
  const houseGroup = new THREE.Group();
  scene.add(houseGroup);

  const doors: DoorObject[] = [];
  const containers: ContainerObject[] = [];
  const hidingSpots: HidingSpotObject[] = [];
  const fixtures: RoomFixture[] = [];
  const lightPool: PooledPointLight[] = [];
  const paintings: HorrorPaintingObject[] = [];
  const interactables: THREE.Object3D[] = [];

  // 0. Starry Midnight Sky Dome & Glowing Moon (illuminates Backyard & Rooftop naturally)
  const skyGroup = buildNightSky(mats);
  scene.add(skyGroup);

  // 1. Floor Slabs & Ceilings (slight X/Z overlap + world-space UVs prevent seam lines)
  for (let slabIdx = 0; slabIdx < FLOOR_SLABS.length; slabIdx++) {
    const slab = FLOOR_SLABS[slabIdx];
    const cx = (slab.minX + slab.maxX) / 2;
    const cy = slab.y - slab.thickness / 2 + (slabIdx % 6) * 0.0003;
    const cz = (slab.minZ + slab.maxZ) / 2;
    const w = slab.maxX - slab.minX + 0.02;
    const d = slab.maxZ - slab.minZ + 0.02;
    const mat =
      slab.material === 'oak_floor'
        ? mats.oakFloor
        : slab.material === 'tile_floor'
          ? mats.tileFloor
          : slab.material === 'grass_yard'
            ? mats.grassYard
            : slab.material === 'rooftop_deck'
              ? mats.rooftopDeck
              : mats.concrete;
    const uvScale =
      slab.material === 'grass_yard'
        ? 0.05
        : slab.material === 'rooftop_deck'
          ? 0.09
          : 0.14;
    const geo = new THREE.BoxGeometry(w, slab.thickness, d);
    applyWorldFloorUVs(geo, cx, cy, cz, uvScale);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = slab.castShadow ?? false;
    mesh.receiveShadow = true;
    houseGroup.add(mesh);
  }

  // 2. Walls & Fences
  for (const wb of WALL_BOXES) {
    const w = wb.maxX - wb.minX;
    const h = wb.maxY - wb.minY;
    const d = wb.maxZ - wb.minZ;
    const mat =
      wb.material === 'wood_trim'
        ? mats.woodTrim
        : wb.material === 'wood_dark'
          ? mats.woodDark
          : wb.material === 'tile_wall'
            ? mats.tileWall
            : wb.material === 'brick'
              ? mats.brick
              : wb.material === 'concrete'
                ? mats.concrete
                : wb.material === 'fence_wood'
                  ? mats.fenceWood
                  : wb.material === 'metal_siding'
                    ? mats.metalSiding
                    : mats.wallpaper;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(
      (wb.minX + wb.maxX) / 2,
      (wb.minY + wb.maxY) / 2,
      (wb.minZ + wb.maxZ) / 2
    );
    mesh.castShadow = wb.castShadow ?? false;
    mesh.receiveShadow = true;
    houseGroup.add(mesh);
  }

  // 3. Creaky Wooden & Steel Staircases
  for (const stair of STAIRS) {
    const stairGroup = new THREE.Group();
    const width = stair.maxX - stair.minX;
    const cx = (stair.minX + stair.maxX) / 2;
    const dz = (stair.endZ - stair.startZ) / stair.steps;
    const dy = (stair.endY - stair.startY) / stair.steps;
    const mat = stair.id === 'roof_stair' ? mats.stairMetal : mats.stairWood;

    for (let i = 0; i < stair.steps; i++) {
      const stepMesh = new THREE.Mesh(
        new THREE.BoxGeometry(width, Math.abs(dy) + 0.06, Math.abs(dz) + 0.04),
        mat
      );
      stepMesh.position.set(
        cx,
        stair.startY + (i + 0.5) * dy - Math.abs(dy) * 0.25,
        stair.startZ + (i + 0.5) * dz
      );
      stepMesh.receiveShadow = true;
      stepMesh.castShadow = true;
      stairGroup.add(stepMesh);
    }
    houseGroup.add(stairGroup);
  }

  // 4. Interactive Swinging Doors, Tunnel Gate & Yard Gate
  for (const def of DOORS) {
    const { container, doorObj } = buildDoorAssembly(def, mats);
    houseGroup.add(container);
    doorObj.hitMesh.userData.interactKind = 'door';
    doorObj.hitMesh.userData.doorObj = doorObj;
    interactables.push(doorObj.hitMesh);
    doors.push(doorObj);
  }

  // 5. Power Circuit Breaker Box beside Front Exit Door (Foyer South Wall)
  const breakerBox = buildBreakerBox(mats);
  breakerBox.root.position.set(1.9, 1.5, 11.2);
  breakerBox.root.rotation.y = Math.PI;
  breakerBox.hitMesh.userData.interactKind = 'breaker';
  interactables.push(breakerBox.hitMesh);
  houseGroup.add(breakerBox.root);

  // 6. Underground Maintenance Railcar & Tracks (Route 3)
  const trainRailcar = buildTrainRailcar(mats);
  trainRailcar.root.position.set(TRAIN_RAILCAR_POS.x, TRAIN_RAILCAR_POS.y, TRAIN_RAILCAR_POS.z);
  trainRailcar.hitMesh.userData.interactKind = 'train_railcar';
  interactables.push(trainRailcar.hitMesh);
  houseGroup.add(trainRailcar.root);

  // 6b. Rooftop-to-Backyard Steel Freight Lift Machine
  const freightLift = buildFreightLift(mats);
  for (const hm of freightLift.hitMeshes) {
    hm.userData.interactKind = 'lift_lever';
    interactables.push(hm);
  }
  houseGroup.add(freightLift.root);

  // 7. Custom 3D Chained Backyard Guard Dog (/models/dog.fbx) + Second Underground Monster (/models/underground_monster.glb)
  const guardDog = new CustomDogController(mats);
  guardDog.root.position.set(GUARD_DOG_POS.x, GUARD_DOG_POS.y, GUARD_DOG_POS.z);
  guardDog.root.rotation.y = -Math.PI / 2;
  houseGroup.add(guardDog.root);
  addGuardDogPostAndChain(houseGroup, mats);

  const undergroundMonster = new UndergroundMonsterController(mats);
  undergroundMonster.root.position.set(
    UNDERGROUND_MONSTER_SPAWN.x,
    UNDERGROUND_MONSTER_SPAWN.y,
    UNDERGROUND_MONSTER_SPAWN.z
  );
  undergroundMonster.root.rotation.y = UNDERGROUND_MONSTER_SPAWN.yaw;
  houseGroup.add(undergroundMonster.root);

  // 8. Containers (Closed Drawers, Cabinets, Wardrobe Stashes, Gun Cabinet, Nailed Crates)
  for (const cDef of CONTAINERS) {
    const cObj = buildContainer(cDef, mats);
    houseGroup.add(cObj.root);
    cObj.hitMesh.userData.interactKind = 'container';
    cObj.hitMesh.userData.containerObj = cObj;
    interactables.push(cObj.hitMesh);
    containers.push(cObj);
  }

  const ghost = new GhostController(
    new THREE.Vector3(GHOST_NPC_POS.x, GHOST_NPC_POS.y, GHOST_NPC_POS.z),
    isSoftwareGl,
    GHOST_NPC_POS.yaw
  );
  houseGroup.add(ghost.root);
  const ghostHitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 1.95, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  ghostHitMesh.position.set(0, 1.0, 0);
  ghostHitMesh.userData.interactKind = 'ghost_npc';
  ghost.root.add(ghostHitMesh);
  interactables.push(ghostHitMesh);

  let gunModelPrototype: THREE.Group | null = null;
  let customLoaded = 0;
  const bumpProgress = (label: string) => {
    customLoaded++;
    onAssetProgress?.(customLoaded / 6, label);
  };
  const customAssetsReady = Promise.all([
    guardDog.load().finally(() => bumpProgress('Guard hound ready')),
    loadCustomTrainModel(trainRailcar, mats).finally(() => bumpProgress('Subway train ready')),
    undergroundMonster.load().finally(() => bumpProgress('Tunnel stalker ready')),
    loadCustomDrawers(containers).finally(() => bumpProgress('Antique dressers ready')),
    ghost.load().finally(() => bumpProgress('Ghost room spirit ready')),
    loadCustomGunModel()
      .then((g) => {
        gunModelPrototype = g;
      })
      .finally(() => bumpProgress('Tranquilizer pistol ready')),
  ]).then(() => undefined);

  // 9. Master Bedroom Recessed Hidden Wall Locker & Book of Escape
  const hiddenLocker = buildHiddenWallLocker(mats);
  houseGroup.add(hiddenLocker.root);
  hiddenLocker.panelHitMesh.userData.interactKind = 'hidden_locker';
  hiddenLocker.bookHitMesh.userData.interactKind = 'book_of_escape';
  interactables.push(hiddenLocker.panelHitMesh, hiddenLocker.bookHitMesh);

  // 10. Hiding Spots (Wardrobes & Beds)
  for (const hDef of HIDING_SPOTS) {
    const hObj = buildHidingSpot(hDef, mats);
    houseGroup.add(hObj.root);
    hObj.hitMesh.userData.interactKind = 'hiding';
    hObj.hitMesh.userData.hidingObj = hObj;
    interactables.push(hObj.hitMesh);
    hidingSpots.push(hObj);
  }

  // 10. Mansion Furniture Props, Clue Notes, Ghost Room, Wall Switches, Basement Stairwell, Tunnel, Zombie Bed, Execution Room, Yard/Rooftop & Paintings
  addAtmosphericProps(houseGroup, mats);
  addArchitecturalDetails(houseGroup, mats);
  buildGhostRoomProps(houseGroup, mats);
  const switches = buildWallSwitches(houseGroup, mats, interactables);
  const clueNoteHitMesh = buildFoyerBasementClueTable(houseGroup, mats);
  clueNoteHitMesh.userData.interactKind = 'clue_note';
  clueNoteHitMesh.userData.clueKind = 'basement';
  interactables.push(clueNoteHitMesh);
  addExtraClueNotes(houseGroup, mats, interactables);
  addBasementStairwellDetails(houseGroup, mats);
  addSubwayTunnelArchitecture(houseGroup, mats);
  addZombieBedroomBed(houseGroup, mats);
  const { hangingChains, executionLight } = buildExecutionRoomProps(houseGroup, mats);
  const rooftopFan = addBackyardAndRooftopDetails(houseGroup, mats);
  addHauntedPaintings(houseGroup, mats, paintings);
  addCobwebs(houseGroup, mats);

  // 11. Boarded Moonlit Windows
  addBoardedMoonlitWindows(houseGroup, mats);

  // 12. Warm Room Fixtures across ALL Interior Rooms + Pooled 6-Light Budget
  const roomLampConfigs: {
    x: number;
    y: number;
    z: number;
    kind: 'ceiling' | 'sconce';
    rotY?: number;
    color?: number;
    intensity: number;
    distance: number;
    flickers: boolean;
  }[] = [
    // Ground Floor
    { x: 0.0, y: 3.15, z: 3.5, kind: 'ceiling', color: 0xffb35c, intensity: 4.2, distance: 13, flickers: false }, // Foyer
    { x: -9.2, y: 3.15, z: 5.5, kind: 'ceiling', color: 0xffa64d, intensity: 3.6, distance: 12, flickers: true }, // Dining Hall
    { x: -9.2, y: 3.15, z: -5.5, kind: 'ceiling', color: 0xffa248, intensity: 3.2, distance: 12, flickers: false }, // Library
    { x: 9.2, y: 3.15, z: 5.5, kind: 'ceiling', color: 0xffb35c, intensity: 3.8, distance: 12, flickers: false }, // Trophy Room
    { x: 9.4, y: 3.15, z: -2.6, kind: 'ceiling', color: 0xffe2a8, intensity: 3.8, distance: 11, flickers: true }, // Kitchen
    { x: 11.6, y: 3.1, z: -8.8, kind: 'ceiling', color: 0xffb86b, intensity: 2.8, distance: 9, flickers: false }, // Pantry
    { x: 7.65, y: BASEMENT_Y + 3.05, z: -11.4, kind: 'ceiling', color: 0xffa245, intensity: 3.1, distance: 11, flickers: true }, // Basement Stair Bulkhead
    // Upper Floor
    { x: 0.0, y: UPPER_Y + 3.15, z: 0.8, kind: 'ceiling', color: 0xffb35c, intensity: 3.8, distance: 13, flickers: false }, // Upper Gallery
    { x: -9.2, y: UPPER_Y + 3.15, z: 3.4, kind: 'ceiling', color: 0xffa652, intensity: 3.4, distance: 11, flickers: true }, // Master Bedroom
    { x: -9.2, y: UPPER_Y + 3.15, z: -6.0, kind: 'ceiling', color: 0xffb05c, intensity: 3.2, distance: 11, flickers: false }, // Zombie Bedroom
    { x: 9.2, y: UPPER_Y + 3.15, z: 3.8, kind: 'ceiling', color: 0xffc078, intensity: 3.2, distance: 11, flickers: true }, // Nursery
    { x: 9.2, y: UPPER_Y + 3.15, z: -5.5, kind: 'ceiling', color: 0xd4e2c8, intensity: 3.0, distance: 11, flickers: false }, // Bathroom
    // Second Floor
    { x: 0.0, y: SECOND_FLOOR_Y + 3.15, z: 0.6, kind: 'ceiling', color: 0xffb35c, intensity: 3.6, distance: 13, flickers: false }, // Second Hall
    { x: -9.2, y: SECOND_FLOOR_Y + 3.15, z: 3.4, kind: 'ceiling', color: 0x8cdbe8, intensity: 3.2, distance: 11, flickers: true }, // Ghost Room
    { x: -9.2, y: SECOND_FLOOR_Y + 3.15, z: -6.2, kind: 'ceiling', color: 0xffa852, intensity: 3.4, distance: 11, flickers: false }, // Study Room
    { x: 9.2, y: SECOND_FLOOR_Y + 3.15, z: -1.8, kind: 'ceiling', color: 0xffb86b, intensity: 3.6, distance: 12, flickers: true }, // Music Parlor
    // Third Floor
    { x: 0.0, y: THIRD_FLOOR_Y + 3.15, z: 0.6, kind: 'ceiling', color: 0xffb35c, intensity: 3.6, distance: 13, flickers: false }, // Third Hall
    { x: -9.2, y: THIRD_FLOOR_Y + 3.15, z: 3.4, kind: 'ceiling', color: 0xd4b67c, intensity: 3.2, distance: 11, flickers: true }, // Relic Chamber
    { x: -9.2, y: THIRD_FLOOR_Y + 3.15, z: -6.2, kind: 'ceiling', color: 0xffa04a, intensity: 3.2, distance: 11, flickers: false }, // Servants' Quarters
    { x: 9.2, y: THIRD_FLOOR_Y + 3.15, z: -1.8, kind: 'ceiling', color: 0xffc078, intensity: 3.4, distance: 12, flickers: false }, // Guest Suite
    // Attic & Basement / Expanded Subway Tunnel & Garden Shed
    { x: -1.5, y: ATTIC_Y + 2.55, z: -8.2, kind: 'ceiling', color: 0xffa44d, intensity: 3.0, distance: 11, flickers: true }, // Attic
    { x: 3.2, y: BASEMENT_Y + 3.1, z: -9.5, kind: 'ceiling', color: 0xd9c27e, intensity: 3.4, distance: 12, flickers: true }, // Boiler Room
    { x: -6.0, y: BASEMENT_Y + 3.1, z: -9.5, kind: 'ceiling', color: 0xff9f45, intensity: 3.0, distance: 11, flickers: false }, // Wine Cellar
    { x: -6.0, y: BASEMENT_Y + 3.05, z: -16.5, kind: 'ceiling', color: 0xffad55, intensity: 3.4, distance: 11, flickers: true }, // Hidden Lower Vault
    { x: -14.5, y: BASEMENT_Y + 3.05, z: -9.5, kind: 'ceiling', color: 0xffb85c, intensity: 3.5, distance: 13, flickers: true }, // Tunnel East
    { x: -22.5, y: BASEMENT_Y + 3.05, z: -9.5, kind: 'ceiling', color: 0xffa94d, intensity: 3.2, distance: 13, flickers: true }, // Tunnel Mid
    { x: -30.5, y: BASEMENT_Y + 3.05, z: -9.5, kind: 'ceiling', color: 0xff9c45, intensity: 3.2, distance: 13, flickers: false }, // Tunnel West
    { x: -36.0, y: BASEMENT_Y + 3.05, z: -9.5, kind: 'ceiling', color: 0xff6b38, intensity: 2.8, distance: 11, flickers: true }, // Tunnel Bulkhead
    { x: 10.2, y: GROUND_Y + 2.5, z: -21.0, kind: 'ceiling', color: 0xffa84c, intensity: 2.8, distance: 10, flickers: false }, // Garden Shed
  ];

  const bulbGeo = new THREE.SphereGeometry(0.085, 8, 8);
  const cordGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.34, 6);
  const shadeGeo = new THREE.ConeGeometry(0.24, 0.16, 10, 1, true);

  roomLampConfigs.forEach((cfg, idx) => {
    const lampGroup = new THREE.Group();
    lampGroup.position.set(cfg.x, cfg.y, cfg.z);

    const cord = new THREE.Mesh(cordGeo, mats.fabricDark);
    cord.position.y = 0.17;
    const shade = new THREE.Mesh(shadeGeo, mats.rustedMetal);
    shade.position.y = 0.04;
    const bulbMat = new THREE.MeshStandardMaterial({
      color: cfg.color ?? 0xffb85c,
      emissive: cfg.color ?? 0xff9436,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.y = -0.02;
    lampGroup.add(cord, shade, bulb);
    houseGroup.add(lampGroup);

    fixtures.push({
      pos: new THREE.Vector3(cfg.x, cfg.y - 0.15, cfg.z),
      color: cfg.color ?? 0xffb35c,
      baseIntensity: cfg.intensity,
      distance: cfg.distance,
      flickers: cfg.flickers,
      seed: idx * 13.7 + 0.9,
    });
  });

  // Pool of 6 unshadowed PointLights keeps shader fragment cost fast on standard laptop GPUs
  const poolSize = isSoftwareGl ? 3 : 6;
  for (let i = 0; i < poolSize; i++) {
    const light = new THREE.PointLight(0xffb35c, 0, 12, 1.45);
    light.castShadow = false;
    houseGroup.add(light);
    lightPool.push({ light, fixtureIdx: -1 });
  }

  // 13. Bright Cool-Blue Moonlight Directional Shadow Caster (illuminates Backyard & Rooftop)
  const moonDir = new THREE.DirectionalLight(0x88b0f0, 1.35);
  moonDir.position.set(-18, 26, -20);
  if (!isSoftwareGl) {
    moonDir.castShadow = true;
    moonDir.shadow.mapSize.set(1024, 1024);
    moonDir.shadow.camera.near = 2;
    moonDir.shadow.camera.far = 65;
    moonDir.shadow.camera.left = -22;
    moonDir.shadow.camera.right = 22;
    moonDir.shadow.camera.top = 22;
    moonDir.shadow.camera.bottom = -22;
    moonDir.shadow.bias = -0.0005;
    moonDir.shadow.normalBias = 0.02;
  }
  houseGroup.add(moonDir);

  return {
    houseGroup,
    doors,
    containers,
    hidingSpots,
    hiddenLocker,
    breakerBox,
    trainRailcar,
    freightLift,
    guardDog,
    undergroundMonster,
    ghost,
    ghostHitMesh,
    switches,
    get gunModelPrototype() {
      return gunModelPrototype;
    },
    customAssetsReady,
    moonDir,
    skyGroup,
    paintings,
    fixtures,
    lightPool,
    rooftopFan,
    hangingChains,
    executionLight,
    clueNoteHitMesh,
    interactables,
  };
}

function buildFoyerBasementClueTable(group: THREE.Group, mats: MaterialLibrary): THREE.Mesh {
  const tableGrp = new THREE.Group();
  tableGrp.position.set(3.45, GROUND_Y, 2.2);

  const top = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 1.08), mats.woodTrim);
  top.position.y = 0.78;
  top.castShadow = true;
  top.receiveShadow = true;
  tableGrp.add(top);

  for (const [lx, lz] of [
    [-0.34, -0.44],
    [0.34, -0.44],
    [-0.34, 0.44],
    [0.34, 0.44],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.76, 0.07), mats.woodDark);
    leg.position.set(lx, 0.38, lz);
    tableGrp.add(leg);
  }

  const parchment = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.012, 0.4),
    new THREE.MeshStandardMaterial({
      color: 0xd8c39b,
      emissive: 0x2a1f10,
      emissiveIntensity: 0.35,
      roughness: 0.85,
    })
  );
  parchment.position.set(-0.04, 0.818, 0.02);
  parchment.rotation.y = 0.16;
  tableGrp.add(parchment);

  const inkStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.004, 0.04),
    mats.woodDark
  );
  inkStrip.position.set(-0.04, 0.825, -0.05);
  inkStrip.rotation.y = 0.16;
  tableGrp.add(inkStrip);

  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, 0.12, 8),
    new THREE.MeshStandardMaterial({ color: 0xe8dfd0, roughness: 0.7 })
  );
  candle.position.set(0.2, 0.87, -0.24);
  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 6, 6),
    new THREE.MeshStandardMaterial({
      color: 0xffd078,
      emissive: 0xff8a24,
      emissiveIntensity: 2.2,
    })
  );
  flame.position.set(0.2, 0.945, -0.24);
  tableGrp.add(candle, flame);

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.45, 0.95),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, 0.9, 0);
  tableGrp.add(hitMesh);

  group.add(tableGrp);
  return hitMesh;
}

function buildNightSky(mats: MaterialLibrary): THREE.Group {
  const skyGroup = new THREE.Group();

  // Starfield points high in the night dome
  const starCount = 320;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * (Math.PI * 0.44);
    const r = 46;
    starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPositions[i * 3 + 1] = 8 + Math.cos(phi) * r * 0.72;
    starPositions[i * 3 + 2] = -8 + Math.sin(phi) * Math.sin(theta) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xdce8ff,
    size: 0.42,
    map: mats.dustMoteTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    fog: false,
  });
  skyGroup.add(new THREE.Points(starGeo, starMat));

  // Glowing full moon aligned with moonDir light direction
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xe6f0ff, fog: false })
  );
  moonMesh.position.set(-22, 30, -32);
  const moonHalo = new THREE.Mesh(
    new THREE.SphereGeometry(4.8, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0x6b95d8,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      fog: false,
    })
  );
  moonHalo.position.copy(moonMesh.position);
  skyGroup.add(moonMesh, moonHalo);

  return skyGroup;
}

function addGuardDogPostAndChain(group: THREE.Group, mats: MaterialLibrary): void {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.35, 10), mats.woodDark);
  post.position.set(GUARD_DOG_POST_POS.x, 0.675, GUARD_DOG_POST_POS.z);
  post.castShadow = true;
  group.add(post);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 12), mats.rustedMetal);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(GUARD_DOG_POST_POS.x, 0.42, GUARD_DOG_POST_POS.z);
  group.add(ring);

  // Chain links stretching between post and dog collar
  const linkCount = 7;
  for (let i = 0; i < linkCount; i++) {
    const t = (i + 0.5) / linkCount;
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 10), mats.rustedMetal);
    link.position.set(
      THREE.MathUtils.lerp(GUARD_DOG_POST_POS.x, GUARD_DOG_POS.x + 0.4, t),
      0.28 + Math.sin(t * Math.PI) * -0.1,
      THREE.MathUtils.lerp(GUARD_DOG_POST_POS.z, GUARD_DOG_POS.z, t)
    );
    link.rotation.y = i % 2 === 0 ? 0 : Math.PI / 2;
    group.add(link);
  }
}

function buildBreakerBox(mats: MaterialLibrary): BreakerBoxObject {
  const root = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.12), mats.rustedMetal);
  box.castShadow = true;
  const doorLip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.03), mats.concrete);
  doorLip.position.z = 0.065;
  const conduit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8),
    mats.rustedMetal
  );
  conduit.position.set(0, 0.95, -0.02);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xcc2222,
    emissive: 0xff1e1e,
    emissiveIntensity: 2.2,
  });
  const ledMesh = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), ledMat);
  ledMesh.position.set(0.11, 0.16, 0.085);

  const fuseMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.11, 10),
    mats.brass
  );
  fuseMesh.position.set(-0.04, -0.02, 0.08);
  fuseMesh.visible = false;

  root.add(box, doorLip, conduit, ledMesh, fuseMesh);
  return { root, hitMesh: box, ledMesh, ledMat, fuseMesh };
}

function buildContainer(def: ContainerDef, mats: MaterialLibrary): ContainerObject {
  const root = new THREE.Group();
  root.position.set(def.x, def.y, def.z);
  root.rotation.y = def.rotY;

  if (def.kind === 'gun_cabinet') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.78, 0.58), mats.woodDark);
    body.position.y = 0.89;
    body.castShadow = true;
    body.receiveShadow = true;

    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.48), mats.woodTrim);
    shelf.position.set(0, 0.96, -0.02);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.42, 0.92, 0.3);

    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.05), mats.woodTrim);
    frameTop.position.set(0.42, 0.72, 0);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.05), mats.woodTrim);
    frameBot.position.set(0.42, -0.72, 0);
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.52, 0.05), mats.woodTrim);
    frameL.position.set(0.045, 0, 0);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.52, 0.05), mats.woodTrim);
    frameR.position.set(0.795, 0, 0);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 1.36),
      new THREE.MeshStandardMaterial({
        color: 0x7cb0c4,
        roughness: 0.15,
        metalness: 0.3,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
      })
    );
    glass.position.set(0.42, 0, 0);

    const lockMesh = new THREE.Group();
    lockMesh.position.set(0.76, -0.05, 0.05);
    const lockBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.04), mats.brass);
    const lockShackle = new THREE.Mesh(
      new THREE.TorusGeometry(0.028, 0.008, 6, 10, Math.PI),
      mats.rustedMetal
    );
    lockShackle.position.y = 0.05;
    lockMesh.add(lockBody, lockShackle);

    doorPivot.add(frameTop, frameBot, frameL, frameR, glass, lockMesh);
    root.add(body, shelf, doorPivot);

    const offset = new THREE.Vector3(0, 1.04, 0.08).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      def.rotY
    );
    return {
      def,
      root,
      hitMesh: body,
      movingPart: doorPivot,
      lockMesh,
      isOpen: false,
      openProgress: 0,
      isLockedByCrowbar: false,
      isLockedByGunKey: true,
      itemSpawnPoint: new THREE.Vector3(def.x + offset.x, def.y + offset.y, def.z + offset.z),
    };
  }

  if (def.kind === 'keypad_safe') {
    const steelBodyMat = new THREE.MeshStandardMaterial({
      color: 0x262a2e,
      roughness: 0.48,
      metalness: 0.78,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.02, 0.74), steelBodyMat);
    body.position.y = 0.51;
    body.castShadow = true;
    body.receiveShadow = true;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 0.8), mats.rustedMetal);
    plinth.position.y = 0.04;

    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.42, 0.51, 0.37);
    const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.9, 0.06), steelBodyMat);
    doorSlab.position.x = 0.42;
    doorSlab.castShadow = true;

    // Keypad faceplate + tiny buttons
    const padPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.028), mats.fabricDark);
    padPlate.position.set(0.62, 0.14, 0.04);
    const keypadLedMat = new THREE.MeshStandardMaterial({
      color: 0xd63636,
      emissive: 0xd62424,
      emissiveIntensity: 1.8,
    });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.022, 0.032), keypadLedMat);
    led.position.set(0.62, 0.23, 0.044);

    // Brass spoke wheel handle
    const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10), mats.brass);
    wheelHub.rotation.x = Math.PI / 2;
    wheelHub.position.set(0.32, 0.0, 0.045);
    const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.014, 6, 14), mats.brass);
    wheelRing.position.set(0.32, 0.0, 0.058);

    doorPivot.add(doorSlab, padPlate, led, wheelHub, wheelRing);

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 1.12, 0.88),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 0.56;

    root.add(body, plinth, doorPivot, hitMesh);

    const offset = new THREE.Vector3(0, 0.48, 0.16).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      def.rotY
    );
    return {
      def,
      root,
      hitMesh,
      movingPart: doorPivot,
      isOpen: false,
      openProgress: 0,
      isLockedByCrowbar: false,
      isLockedByGunKey: false,
      isLockedByKeypad: true,
      keypadLedMat,
      itemSpawnPoint: new THREE.Vector3(def.x + offset.x, def.y + offset.y, def.z + offset.z),
    };
  }

  if (def.kind === 'crate') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.72, 0.82), mats.woodDark);
    base.position.y = 0.36;
    base.castShadow = true;
    base.receiveShadow = true;

    const band1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.85), mats.rustedMetal);
    band1.position.y = 0.14;
    const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.85), mats.rustedMetal);
    band2.position.y = 0.58;

    const lidGroup = new THREE.Group();
    lidGroup.position.y = 0.74;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.07, 0.86), mats.woodTrim);
    const nailPlank = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.16), mats.woodDark);
    nailPlank.position.y = 0.045;
    nailPlank.rotation.y = 0.25;
    lidGroup.add(lid, nailPlank);

    root.add(base, band1, band2, lidGroup);
    return {
      def,
      root,
      hitMesh: base,
      movingPart: lidGroup,
      isOpen: false,
      openProgress: 0,
      isLockedByCrowbar: true,
      isLockedByGunKey: false,
      itemSpawnPoint: new THREE.Vector3(def.x, def.y + 0.82, def.z),
    };
  }

  if (def.kind === 'cabinet' || def.kind === 'wardrobe_stash') {
    const isTall = def.kind === 'wardrobe_stash';
    const h = isTall ? 2.08 : 1.56;
    const w = isTall ? 1.04 : 0.94;
    const d = isTall ? 0.62 : 0.54;

    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), mats.woodDark);
    back.position.set(0, h * 0.5, -d * 0.45);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, d), mats.woodDark);
    sideL.position.set(-w * 0.47, h * 0.5, 0);
    sideL.castShadow = true;
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, d), mats.woodDark);
    sideR.position.set(w * 0.47, h * 0.5, 0);
    sideR.castShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.06), mats.woodTrim);
    top.position.set(0, h + 0.02, 0);
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.05, d - 0.08), mats.woodTrim);
    shelf.position.set(0, isTall ? 0.96 : 0.82, -0.02);
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), mats.woodDark);
    base.position.set(0, 0.04, 0);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(-w * 0.44, h * 0.5, d * 0.46);
    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.88, h - 0.14, 0.045),
      mats.woodTrim
    );
    doorPanel.position.x = w * 0.44;
    doorPanel.castShadow = true;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), mats.brass);
    knob.position.set(w * 0.8, 0.04, 0.04);
    doorPivot.add(doorPanel, knob);

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.08, h + 0.1, d + 0.12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = h * 0.5;

    root.add(back, sideL, sideR, top, shelf, base, doorPivot, hitMesh);

    const spawnLocalY = isTall ? 1.05 : 0.91;
    const offset = new THREE.Vector3(0, spawnLocalY, 0.05).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      def.rotY
    );
    return {
      def,
      root,
      hitMesh,
      movingPart: doorPivot,
      isOpen: false,
      openProgress: 0,
      isLockedByCrowbar: false,
      isLockedByGunKey: false,
      itemSpawnPoint: new THREE.Vector3(def.x + offset.x, def.y + offset.y, def.z + offset.z),
    };
  }

  if (def.kind === 'table') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.78), mats.woodTrim);
    top.position.y = 0.74;
    top.castShadow = true;
    top.receiveShadow = true;
    root.add(top);

    const legPositions = [
      [-0.46, -0.3],
      [0.46, -0.3],
      [-0.46, 0.3],
      [0.46, 0.3],
    ];
    for (const [lx, lz] of legPositions) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), mats.woodDark);
      leg.position.set(lx, 0.36, lz);
      leg.castShadow = true;
      root.add(leg);
    }

    return {
      def,
      root,
      hitMesh: top,
      movingPart: top,
      isOpen: true,
      openProgress: 1,
      isLockedByCrowbar: false,
      isLockedByGunKey: false,
      itemSpawnPoint: new THREE.Vector3(def.x, def.y + 0.84, def.z),
    };
  }

  // Drawer Cabinet (custom /models/drawer.glb mounted in customModelAnchor)
  const customModelAnchor = new THREE.Group();
  const placeholderGroup = new THREE.Group();

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.78, 0.56), mats.woodDark);
  body.position.y = 0.39;
  body.castShadow = true;
  body.receiveShadow = true;

  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 0.62), mats.woodTrim);
  topTrim.position.y = 0.8;

  const drawerGroup = new THREE.Group();
  drawerGroup.position.set(0, 0.56, 0);
  const drawerFront = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.24, 0.54), mats.woodTrim);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 8), mats.brass);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 0, 0.29);
  drawerGroup.add(drawerFront, handle);
  placeholderGroup.add(body, topTrim, drawerGroup);

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.86, 0.68),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.43;

  root.add(placeholderGroup, customModelAnchor, hitMesh);

  const offset = new THREE.Vector3(0, 0.56, 0.44).applyAxisAngle(
    new THREE.Vector3(0, 1, 0),
    def.rotY
  );
  return {
    def,
    root,
    hitMesh,
    movingPart: drawerGroup,
    placeholderGroup,
    customModelAnchor,
    isOpen: false,
    openProgress: 0,
    isLockedByCrowbar: false,
    isLockedByGunKey: false,
    itemSpawnPoint: new THREE.Vector3(def.x + offset.x, def.y + offset.y, def.z + offset.z),
  };
}

function buildHiddenWallLocker(mats: MaterialLibrary): HiddenWallLockerObject {
  const root = new THREE.Group();
  root.position.set(HIDDEN_LOCKER_DEF.x, HIDDEN_LOCKER_DEF.y, HIDDEN_LOCKER_DEF.z);
  root.rotation.y = HIDDEN_LOCKER_DEF.rotY;

  // Recessed dark timber cubby built into the Master Bedroom north wall
  const nicheBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.92, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x100c0a, roughness: 0.92 })
  );
  nicheBack.position.set(0, 1.38, -0.02);

  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 0.24), mats.woodDark);
  sideL.position.set(-0.37, 1.38, 0.06);
  const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 0.24), mats.woodDark);
  sideR.position.set(0.37, 1.38, 0.06);
  const shelfBot = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.24), mats.woodTrim);
  shelfBot.position.set(0, 0.92, 0.06);
  const shelfTop = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.24), mats.woodTrim);
  shelfTop.position.set(0, 1.84, 0.06);

  // Subtle seam-matched hinged wall panel door + tarnished brass keyhole latch
  const panelPivot = new THREE.Group();
  panelPivot.position.set(-0.34, 1.38, 0.16);
  const panelDoor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.86, 0.035), mats.wallpaper);
  panelDoor.position.set(0.34, 0, 0);
  const panelTrim = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.84, 0.04), mats.woodTrim);
  panelTrim.position.set(0.34, 0, -0.008);
  const latchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.09, 0.02), mats.brass);
  latchPlate.position.set(0.61, 0, 0.024);
  const latchRing = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 6, 12), mats.brass);
  latchRing.position.set(0.61, -0.015, 0.04);
  panelPivot.add(panelTrim, panelDoor, latchPlate, latchRing);

  const panelHitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 1.04, 0.34),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  panelHitMesh.position.set(0, 1.38, 0.12);

  // Weathered leather-bound Book of Escape resting upright inside cubby
  const bookMesh = new THREE.Group();
  bookMesh.position.set(0, 1.22, 0.1);
  bookMesh.rotation.set(-0.18, 0.12, 0);
  const cover = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.32, 0.055),
    new THREE.MeshStandardMaterial({ color: 0x451b14, roughness: 0.82 })
  );
  const pages = new THREE.Mesh(
    new THREE.BoxGeometry(0.21, 0.29, 0.045),
    new THREE.MeshStandardMaterial({ color: 0xd8c8a4, roughness: 0.9 })
  );
  pages.position.x = 0.015;
  const spineBand1 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.325, 0.062), mats.brass);
  spineBand1.position.x = -0.09;
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.01, 10), mats.brass);
  seal.rotation.x = Math.PI / 2;
  seal.position.set(0.02, 0.02, 0.03);
  bookMesh.add(cover, pages, spineBand1, seal);
  bookMesh.visible = false;

  const bookHitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.86, 0.48),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  bookHitMesh.position.set(0, 1.34, 0.14);

  root.add(nicheBack, sideL, sideR, shelfBot, shelfTop, panelPivot, panelHitMesh, bookMesh, bookHitMesh);
  return {
    root,
    panelHitMesh,
    panelPivot,
    bookMesh,
    bookHitMesh,
    isOpen: false,
    panelOpen: 0,
  };
}

function buildHidingSpot(def: HidingSpotDef, mats: MaterialLibrary): HidingSpotObject {
  const root = new THREE.Group();
  root.position.set(def.x, def.y, def.z);
  root.rotation.y = def.rotY;

  if (def.kind === 'wardrobe') {
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.18, 0.08), mats.woodDark);
    back.position.set(0, 1.09, -0.38);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.18, 0.82), mats.woodDark);
    sideL.position.set(-0.55, 1.09, 0);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.18, 0.82), mats.woodDark);
    sideR.position.set(0.55, 1.09, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 0.88), mats.woodTrim);
    roof.position.set(0, 2.22, 0);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.82), mats.woodDark);
    floor.position.set(0, 0.04, 0);

    const doorL = new THREE.Group();
    doorL.position.set(-0.51, 1.1, 0.39);
    const panelL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.04, 0.05), mats.woodTrim);
    panelL.position.x = 0.25;
    const knobL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), mats.brass);
    knobL.position.set(0.44, 0, 0.04);
    doorL.add(panelL, knobL);

    const doorR = new THREE.Group();
    doorR.position.set(0.51, 1.1, 0.39);
    const panelR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.04, 0.05), mats.woodTrim);
    panelR.position.x = -0.25;
    const knobR = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), mats.brass);
    knobR.position.set(-0.44, 0, 0.04);
    doorR.add(panelR, knobR);

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 2.2, 0.9),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 1.1;

    root.add(back, sideL, sideR, roof, floor, doorL, doorR, hitMesh);
    return { def, root, hitMesh, doorL, doorR, doorOpen: 0 };
  }

  if (def.kind === 'locker') {
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x3b4248,
      roughness: 0.45,
      metalness: 0.78,
    });
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.08, 0.06), steelMat);
    back.position.set(0, 1.04, -0.34);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.08, 0.74), steelMat);
    sideL.position.set(-0.39, 1.04, 0);
    sideL.castShadow = true;
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.08, 0.74), steelMat);
    sideR.position.set(0.39, 1.04, 0);
    sideR.castShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.07, 0.76), mats.rustedMetal);
    top.position.set(0, 2.1, 0);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.74), mats.rustedMetal);
    floor.position.set(0, 0.03, 0);

    const doorL = new THREE.Group();
    doorL.position.set(-0.36, 1.04, 0.35);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.98, 0.045), steelMat);
    panel.position.x = 0.36;
    panel.castShadow = true;
    doorL.add(panel);

    // Louvered vent slits on upper locker door
    for (let v = 0; v < 4; v++) {
      const vent = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.035, 0.055),
        mats.fabricDark
      );
      vent.position.set(0.36, 0.65 - v * 0.08, 0.01);
      doorL.add(vent);
    }
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.05), mats.brass);
    handle.position.set(0.64, 0, 0.04);
    doorL.add(handle);

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 2.15, 0.82),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 1.08;

    root.add(back, sideL, sideR, top, floor, doorL, hitMesh);
    return { def, root, hitMesh, doorL, doorOpen: 0 };
  }

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 2.15), mats.woodDark);
  frame.position.set(0, 0.44, 0);
  frame.castShadow = true;
  const mattressMesh = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.2, 2.04), mats.mattress);
  mattressMesh.position.set(0, 0.6, 0);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 1.35), mats.fabricDark);
  blanket.position.set(0, 0.65, 0.34);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.05, 0.1), mats.woodTrim);
  headboard.position.set(0, 0.54, -1.06);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.36), mats.mattress);
  pillow.position.set(0, 0.74, -0.78);

  const legOffsets = [
    [-0.6, -0.98],
    [0.6, -0.98],
    [-0.6, 0.98],
    [0.6, 0.98],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 0.09), mats.woodDark);
    leg.position.set(lx, 0.21, lz);
    root.add(leg);
  }

  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.85, 2.18),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.45;

  root.add(frame, mattressMesh, blanket, headboard, pillow, hitMesh);
  return { def, root, hitMesh, doorOpen: 0 };
}

function addAtmosphericProps(group: THREE.Group, mats: MaterialLibrary): void {
  const rugMat = new THREE.MeshStandardMaterial({
    color: 0x3b1517,
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.06,
  });
  const foyerRug = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.02, 10.8), rugMat);
  foyerRug.position.set(0, GROUND_Y + 0.02, 3.2);
  foyerRug.receiveShadow = true;
  group.add(foyerRug);

  const upperRug = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.02, 7.2), rugMat);
  upperRug.position.set(0, UPPER_Y + 0.02, 0.5);
  group.add(upperRug);

  for (const sx of [-1.55, 1.55]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.08, 0.18), mats.woodTrim);
    post.position.set(sx, GROUND_Y + 0.54, -3.45);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), mats.brass);
    finial.position.set(sx, GROUND_Y + 1.15, -3.45);
    group.add(post, finial);
  }

  const clockGroup = new THREE.Group();
  clockGroup.position.set(-3.65, GROUND_Y, 9.0);
  clockGroup.rotation.y = Math.PI / 2;
  const clockBody = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.45, 0.44), mats.woodDark);
  clockBody.position.y = 1.225;
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.18, 16),
    new THREE.MeshStandardMaterial({ color: 0xc8bfa6, roughness: 0.6 })
  );
  clockFace.position.set(0, 1.98, 0.23);
  clockGroup.add(clockBody, clockFace);
  group.add(clockGroup);

  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.7, 4.8), mats.woodDark);
  shelf.position.set(-14.0, GROUND_Y + 1.35, -5.0);
  group.add(shelf);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.92, 4.6), mats.woodDark);
  counter.position.set(13.7, GROUND_Y + 0.46, -2.5);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.06, 4.66), mats.concrete);
  counterTop.position.set(13.7, GROUND_Y + 0.94, -2.5);
  group.add(counter, counterTop);

  const hearth = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.2, 1.8), mats.brick);
  hearth.position.set(14.0, GROUND_Y + 1.1, 7.9);
  const mantel = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 2.05), mats.woodTrim);
  mantel.position.set(14.0, GROUND_Y + 1.5, 7.9);
  group.add(hearth, mantel);

  const tub = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.68, 1.35),
    new THREE.MeshStandardMaterial({ color: 0x9fa39d, roughness: 0.35 })
  );
  tub.position.set(11.6, UPPER_Y + 0.36, -10.3);
  group.add(tub);

  const boiler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.85, 2.4, 14),
    mats.rustedMetal
  );
  boiler.position.set(4.2, BASEMENT_Y + 1.2, -12.1);
  const pipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 10.5, 10),
    mats.rustedMetal
  );
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(-1.0, BASEMENT_Y + 2.85, -11.6);
  group.add(boiler, pipe);

  for (let i = 0; i < 3; i++) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.96, 12), mats.woodTrim);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(-4.2 - i * 1.3, BASEMENT_Y + 0.44, -6.3);
    group.add(barrel);
  }

  // Dining Hall Banquet Table, 4 Chairs & Brass Candelabrum
  const banquetTop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.09, 1.45), mats.woodTrim);
  banquetTop.position.set(-9.2, GROUND_Y + 0.76, 5.6);
  banquetTop.castShadow = true;
  banquetTop.receiveShadow = true;
  group.add(banquetTop);
  for (const [lx, lz] of [[-1.08, -0.58], [1.08, -0.58], [-1.08, 0.58], [1.08, 0.58]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.74, 0.09), mats.woodDark);
    leg.position.set(-9.2 + lx, GROUND_Y + 0.37, 5.6 + lz);
    group.add(leg);
  }
  for (const [cx, cz, ry] of [
    [-9.9, 4.75, 0],
    [-8.5, 4.75, 0],
    [-9.9, 6.45, Math.PI],
    [-8.5, 6.45, Math.PI],
  ]) {
    const chair = new THREE.Group();
    chair.position.set(cx, GROUND_Y, cz);
    chair.rotation.y = ry;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), mats.woodDark);
    seat.position.y = 0.46;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.06), mats.woodTrim);
    back.position.set(0, 0.75, -0.2);
    chair.add(seat, back);
    group.add(chair);
  }
  const candBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.24, 10), mats.brass);
  candBase.position.set(-9.2, GROUND_Y + 0.92, 5.6);
  group.add(candBase);

  // Kitchen Table & Trophy Living Room Sofa + Coffee Table + Fireplace Embers
  const kitTable = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.07, 0.92), mats.woodTrim);
  kitTable.position.set(9.6, GROUND_Y + 0.74, -2.8);
  kitTable.castShadow = true;
  group.add(kitTable);
  for (const [lx, lz] of [[-0.52, -0.36], [0.52, -0.36], [-0.52, 0.36], [0.52, 0.36]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), mats.woodDark);
    leg.position.set(9.6 + lx, GROUND_Y + 0.36, -2.8 + lz);
    group.add(leg);
  }

  const troTable = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.07, 0.9), mats.woodTrim);
  troTable.position.set(9.0, GROUND_Y + 0.62, 6.2);
  group.add(troTable);
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x42171b, roughness: 0.92 });
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.38, 0.95), sofaMat);
  sofaBase.position.set(8.3, GROUND_Y + 0.3, 9.8);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.58, 0.22), sofaMat);
  sofaBack.position.set(8.3, GROUND_Y + 0.68, 10.16);
  group.add(sofaBase, sofaBack);

  const emberMat = new THREE.MeshStandardMaterial({
    color: 0x3b120c,
    emissive: 0xc23814,
    emissiveIntensity: 0.9,
    roughness: 0.85,
  });
  const embers = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.9), emberMat);
  embers.position.set(13.9, GROUND_Y + 0.16, 7.9);
  group.add(embers);

  // Nursery Baby Crib & Toy Blocks
  const cribGrp = new THREE.Group();
  cribGrp.position.set(7.5, UPPER_Y, 1.0);
  const cribMattress = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.76), mats.mattress);
  cribMattress.position.y = 0.44;
  const cribRailF = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.55, 0.05), mats.woodTrim);
  cribRailF.position.set(0, 0.68, 0.4);
  const cribRailB = cribRailF.clone();
  cribRailB.position.z = -0.4;
  cribGrp.add(cribMattress, cribRailF, cribRailB);
  group.add(cribGrp);

  // Bathroom Vanity Mirror & Porcelain Toilet
  const mirror = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x7a858c, roughness: 0.14, metalness: 0.75 })
  );
  mirror.position.set(13.42, UPPER_Y + 1.52, -6.5);
  mirror.rotation.y = -Math.PI / 2;
  const toiletBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.2, 0.46, 12),
    new THREE.MeshStandardMaterial({ color: 0xc8cbc6, roughness: 0.28 })
  );
  toiletBase.position.set(12.75, UPPER_Y + 0.23, -1.25);
  const toiletTank = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.54, 0.48),
    new THREE.MeshStandardMaterial({ color: 0xc8cbc6, roughness: 0.28 })
  );
  toiletTank.position.set(13.15, UPPER_Y + 0.68, -1.25);
  group.add(mirror, toiletBase, toiletTank);

  // Attic structural beams seated flush against underside of rooftop deck, clear of roof stairwell hatch (z: -10.5..-5.5)
  for (const z of [-11.5, -4.65]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.22, 0.24), mats.woodDark);
    beam.position.set(-1.0, ROOFTOP_Y - 0.24 - 0.11, z);
    group.add(beam);
  }
}

function addBasementStairwellDetails(group: THREE.Group, mats: MaterialLibrary): void {
  const railSpan = Math.hypot(4.8, 3.65);
  const railPitch = Math.atan2(3.65, 4.8);
  const mossyBrickMat = new THREE.MeshStandardMaterial({
    color: 0x2f3b2e,
    roughness: 0.92,
    metalness: 0.0,
  });
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x0b1015,
    roughness: 0.35,
    metalness: 0.05,
  });

  // Diagonal rusted iron pipe handrails along both 2.4m-wide basement stairwell walls
  for (const rx of [6.5, 8.8]) {
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, railSpan, 8),
      mats.rustedMetal
    );
    rail.rotation.x = Math.PI / 2 - railPitch;
    rail.position.set(rx, (GROUND_Y + BASEMENT_Y) / 2 + 0.92, -8.4);
    group.add(rail);

    for (const [by, bz] of [
      [GROUND_Y + 0.85, -6.5],
      [(GROUND_Y + BASEMENT_Y) / 2 + 0.88, -8.4],
      [BASEMENT_Y + 0.88, -10.3],
    ]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6),
        mats.rustedMetal
      );
      post.position.set(rx, by - 0.15, bz);
      group.add(post);
    }
  }

  // Mossy brick arch lintel framing the basement bottom landing (>= 3.0m vertical clearance)
  const archLintel = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.32, 0.34), mossyBrickMat);
  archLintel.position.set(7.65, BASEMENT_Y + 3.25, -10.85);
  group.add(archLintel);

  // Caged bulkhead lamp cage on north shaft wall above landing
  const cage = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.16), mats.rustedMetal);
  cage.position.set(7.65, BASEMENT_Y + 3.05, -10.98);
  group.add(cage);

  // Small floor damp water puddles on bottom basement stair landing
  for (const [px, pz, r] of [
    [7.65, -11.55, 0.72],
    [6.95, -12.35, 0.54],
  ]) {
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(r, 14), puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(px, BASEMENT_Y + 0.012, pz);
    group.add(puddle);
  }
}

function addSubwayTunnelArchitecture(group: THREE.Group, mats: MaterialLibrary): void {
  const tunnelArchMat = new THREE.MeshStandardMaterial({
    color: 0x352520,
    roughness: 0.92,
    metalness: 0.0,
  });
  const ballastMat = new THREE.MeshStandardMaterial({
    color: 0x262626,
    roughness: 0.92,
    metalness: 0.0,
  });
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x0b1015,
    roughness: 0.35,
    metalness: 0.05,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    color: 0xc29225,
    roughness: 0.65,
    metalness: 0.15,
  });

  // Crushed gravel ballast bed beneath railway sleepers (matte roughness 0.92)
  const ballast = new THREE.Mesh(new THREE.BoxGeometry(27.2, 0.04, 2.55), ballastMat);
  ballast.position.set(-24.1, BASEMENT_Y + 0.02, -9.5);
  ballast.receiveShadow = true;
  group.add(ballast);

  // Curved brick tunnel vault ribs every 4.0m along x: -36.5..-12.5
  for (let rx = -36.5; rx <= -12.5; rx += 4.0) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(3.15, 0.17, 6, 16, Math.PI),
      tunnelArchMat
    );
    rib.position.set(rx, BASEMENT_Y + 0.42, -9.5);
    rib.rotation.y = Math.PI / 2;
    group.add(rib);

    for (const pz of [-12.42, -6.58]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.3, 0.24), tunnelArchMat);
      pilaster.position.set(rx, BASEMENT_Y + 1.65, pz);
      group.add(pilaster);
    }
  }

  // Long rusted overhead & dripping water pipes running down the subway tunnel
  for (const [py, pz] of [
    [BASEMENT_Y + 2.35, -12.3],
    [BASEMENT_Y + 2.05, -12.3],
    [BASEMENT_Y + 2.35, -6.7],
  ]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 27.4, 8), mats.rustedMetal);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-24.1, py, pz);
    group.add(pipe);
  }
  for (const dx of [-16.2, -26.5, -34.0]) {
    const dripSpout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.022, 0.28, 6),
      mats.rustedMetal
    );
    dripSpout.position.set(dx, BASEMENT_Y + 2.86, -11.2);
    group.add(dripSpout);
  }

  // Yellow & rusted iron hazard warning plaques mounted on tunnel walls
  for (const [hx, hz, ry] of [
    [-12.5, -12.4, 0],
    [-24.5, -6.6, Math.PI],
    [-32.5, -12.4, 0],
  ]) {
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.04), hazardMat);
    plaque.position.set(hx, BASEMENT_Y + 1.85, hz);
    plaque.rotation.y = ry;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.05), mats.fabricDark);
    stripe.position.set(hx, BASEMENT_Y + 1.85, hz);
    stripe.rotation.y = ry;
    group.add(plaque, stripe);
  }

  // Concrete maintenance station platform beside /models/train.fbx (clear of alcove & waypoints)
  const platform = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.24, 1.35), mats.concrete);
  platform.position.set(-26.5, BASEMENT_Y + 0.12, -11.82);
  platform.receiveShadow = true;
  const safetyEdge = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.04, 0.14), hazardMat);
  safetyEdge.position.set(-26.5, BASEMENT_Y + 0.23, -11.22);
  group.add(platform, safetyEdge);

  // Damp standing water puddles along tracks & alcoves (roughness 0.35 on puddles only)
  for (const [px, pz, r] of [
    [-16.2, -11.2, 1.05],
    [-21.2, -13.4, 0.9],
    [-26.5, -7.4, 1.15],
    [-30.0, -5.6, 0.85],
    [-34.0, -9.8, 1.2],
  ]) {
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(r, 14), puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(px, BASEMENT_Y + 0.014, pz);
    group.add(puddle);
  }
}

function addZombieBedroomBed(group: THREE.Group, mats: MaterialLibrary): void {
  const bed = new THREE.Group();
  bed.position.set(ZOMBIE_BED_POS.x, ZOMBIE_BED_POS.y, ZOMBIE_BED_POS.z);
  bed.rotation.y = ZOMBIE_BED_POS.yaw;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 2.28), mats.woodDark);
  frame.position.set(0, 0.44, 0);
  frame.castShadow = true;
  frame.receiveShadow = true;

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.24, 2.16), mats.mattress);
  mattress.position.set(0, 0.62, 0);
  mattress.castShadow = true;
  mattress.receiveShadow = true;

  const stainedSheet = new THREE.Mesh(
    new THREE.BoxGeometry(1.44, 0.14, 1.48),
    new THREE.MeshStandardMaterial({ color: 0x3b1a18, roughness: 0.92 })
  );
  stainedSheet.position.set(0, 0.69, 0.32);

  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.24, 0.12), mats.woodTrim);
  headboard.position.set(0, 0.62, -1.14);
  headboard.castShadow = true;

  const footboard = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.72, 0.1), mats.woodTrim);
  footboard.position.set(0, 0.36, 1.14);

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.14, 0.4), mats.mattress);
  pillow.position.set(0, 0.79, -0.82);

  const postOffsets: [number, number][] = [
    [-0.7, -1.06],
    [0.7, -1.06],
    [-0.7, 1.06],
    [0.7, 1.06],
  ];
  for (const [px, pz] of postOffsets) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.11), mats.woodDark);
    leg.position.set(px, 0.22, pz);
    bed.add(leg);
  }

  bed.add(frame, mattress, stainedSheet, headboard, footboard, pillow);
  group.add(bed);
}

function buildExecutionRoomProps(
  group: THREE.Group,
  mats: MaterialLibrary
): { hangingChains: THREE.Group[]; executionLight: THREE.PointLight } {
  const execGroup = new THREE.Group();
  execGroup.position.set(
    EXECUTION_ROOM_CENTER.x,
    EXECUTION_ROOM_CENTER.y,
    EXECUTION_ROOM_CENTER.z
  );

  // Heavy timber gallows frame + overhead crossbeam
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.15, 0.22), mats.woodDark);
  postL.position.set(-1.35, 1.575, -0.95);
  postL.castShadow = true;
  const postR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.15, 0.22), mats.woodDark);
  postR.position.set(1.35, 1.575, -0.95);
  postR.castShadow = true;
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 0.26), mats.woodTrim);
  crossBeam.position.set(0, 3.05, -0.95);
  crossBeam.castShadow = true;
  const platform = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.24, 2.0), mats.woodDark);
  platform.position.set(0, 0.12, -0.95);
  platform.receiveShadow = true;
  execGroup.add(postL, postR, crossBeam, platform);

  // Twisted hemp rope & hanging noose silhouette
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x70583c, roughness: 0.94 });
  const ropeDrop = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.18, 8), ropeMat);
  ropeDrop.position.set(0, 2.38, -0.95);
  const nooseRing = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.024, 8, 18), ropeMat);
  nooseRing.position.set(0, 1.66, -0.95);
  execGroup.add(ropeDrop, nooseRing);

  // 4 swaying iron chains suspended from ceiling beams
  const hangingChains: THREE.Group[] = [];
  const chainCoords: [number, number][] = [
    [-2.4, -1.6],
    [2.4, -1.6],
    [-2.2, 1.4],
    [2.2, 1.4],
  ];
  for (const [cx, cz] of chainCoords) {
    const chainRoot = new THREE.Group();
    chainRoot.position.set(cx, 3.35, cz);
    for (let i = 0; i < 8; i++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 6, 10), mats.rustedMetal);
      link.position.y = -0.1 - i * 0.18;
      link.rotation.y = i % 2 === 0 ? 0 : Math.PI / 2;
      chainRoot.add(link);
    }
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 6, 12, Math.PI * 1.4), mats.rustedMetal);
    hook.position.y = -1.6;
    chainRoot.add(hook);
    execGroup.add(chainRoot);
    hangingChains.push(chainRoot);
  }

  // Dramatic blood-amber overhead execution spot (off unless execution cutscene active)
  const executionLight = new THREE.PointLight(0xff4a2b, 0, 14, 1.4);
  executionLight.position.set(0, 2.95, 0.25);
  execGroup.add(executionLight);

  group.add(execGroup);
  return { hangingChains, executionLight };
}

function addBackyardAndRooftopDetails(group: THREE.Group, mats: MaterialLibrary): THREE.Group {
  const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.16, 5.9), mats.rooftopDeck);
  shedRoof.position.set(10.15, GROUND_Y + 2.98, -21.15);
  shedRoof.rotation.z = -0.08;
  shedRoof.castShadow = true;
  shedRoof.receiveShadow = true;
  group.add(shedRoof);

  const cellarGrp = new THREE.Group();
  cellarGrp.position.set(
    YARD_CELLAR_HATCH_POS.x,
    YARD_CELLAR_HATCH_POS.y,
    YARD_CELLAR_HATCH_POS.z
  );
  const curb = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.34, 2.2), mats.concrete);
  curb.position.y = 0.17;
  const hatchL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 2.15), mats.rustedMetal);
  hatchL.position.set(-0.46, 0.44, 0);
  hatchL.rotation.z = 0.22;
  const hatchR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 2.15), mats.rustedMetal);
  hatchR.position.set(0.46, 0.44, 0);
  hatchR.rotation.z = -0.22;
  cellarGrp.add(curb, hatchL, hatchR);
  group.add(cellarGrp);

  const gravelPath = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.03, 15.5), mats.concrete);
  gravelPath.position.set(0.0, GROUND_Y + 0.015, -19.5);
  gravelPath.receiveShadow = true;
  group.add(gravelPath);

  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(110, 90), mats.grassYard);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, GROUND_Y - 0.14, -22);
  outerGround.receiveShadow = true;
  group.add(outerGround);

  const treeSpots: [number, number, number][] = [
    [-20.5, -18.0, 5.4],
    [-19.8, -29.0, 6.4],
    [-8.0, -32.5, 5.8],
    [7.5, -32.0, 6.1],
    [19.5, -25.5, 5.5],
    [20.5, -15.0, 4.9],
  ];
  for (const [tx, tz, th] of treeSpots) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, th, 7), mats.woodDark);
    trunk.position.set(tx, th * 0.5 - 0.1, tz);
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 2.2, 6), mats.woodDark);
    b1.position.set(tx + 0.55, th * 0.72, tz);
    b1.rotation.z = -0.65;
    const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 1.9, 6), mats.woodDark);
    b2.position.set(tx - 0.5, th * 0.64, tz + 0.35);
    b2.rotation.z = 0.7;
    group.add(trunk, b1, b2);
  }

  const headRoof = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.16, 5.4), mats.metalSiding);
  headRoof.position.set(-5.6, ROOFTOP_Y + 2.73, -8.0);
  group.add(headRoof);

  const acGroup = new THREE.Group();
  acGroup.position.set(2.4, ROOFTOP_Y, -10.0);
  const acBox = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.45, 1.4), mats.metalSiding);
  acBox.position.y = 0.725;
  acBox.castShadow = true;
  const acDuct = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.65, 1.4), mats.rustedMetal);
  acDuct.position.set(1.2, 0.45, 0);
  const fanHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.48, 0.16, 16),
    mats.fabricDark
  );
  fanHousing.rotation.x = Math.PI / 2;
  fanHousing.position.set(-0.35, 0.8, 0.71);

  const rooftopFan = new THREE.Group();
  rooftopFan.position.set(-0.35, 0.8, 0.78);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.38, 0.025), mats.rustedMetal);
    blade.rotation.z = (i * Math.PI) / 2;
    blade.position.set(Math.sin(blade.rotation.z) * 0.18, Math.cos(blade.rotation.z) * 0.18, 0);
    rooftopFan.add(blade);
  }
  acGroup.add(acBox, acDuct, fanHousing, rooftopFan);
  group.add(acGroup);

  const antGroup = new THREE.Group();
  antGroup.position.set(-9.7, ROOFTOP_Y, -9.7);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.9), mats.concrete);
  base.position.y = 0.225;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 5.4, 8), mats.rustedMetal);
  mast.position.y = 2.9;
  const cross1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.06), mats.rustedMetal);
  cross1.position.y = 4.2;
  const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.06), mats.rustedMetal);
  cross2.position.y = 4.95;
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 10),
    new THREE.MeshStandardMaterial({
      color: 0xff2b2b,
      emissive: 0xff1a1a,
      emissiveIntensity: 3.2,
    })
  );
  beacon.position.y = 5.65;
  antGroup.add(base, mast, cross1, cross2, beacon);
  group.add(antGroup);

  return rooftopFan;
}

function addHauntedPaintings(
  group: THREE.Group,
  mats: MaterialLibrary,
  out: HorrorPaintingObject[]
): void {
  for (const cfg of PAINTING_CONFIGS) {
    const tex = mats.paintingTextures[cfg.texIdx % mats.paintingTextures.length];
    const p = buildHorrorPainting(tex, cfg.w, cfg.h, mats, cfg.track);
    p.id = cfg.id;
    p.floorY = cfg.floorY;
    p.w = cfg.w;
    p.h = cfg.h;
    p.rotY = cfg.rotY;
    p.initialPos.set(cfg.x, cfg.y, cfg.z);
    p.group.position.set(cfg.x, cfg.y, cfg.z);
    p.group.rotation.y = cfg.rotY;
    p.worldPos.set(cfg.x, cfg.y, cfg.z);
    p.facingNormal.set(Math.sin(cfg.rotY), 0, Math.cos(cfg.rotY));
    group.add(p.group);
    out.push(p);
  }
}

function addArchitecturalDetails(group: THREE.Group, mats: MaterialLibrary): void {
  const floorLevels = [GROUND_Y, UPPER_Y, SECOND_FLOOR_Y, THIRD_FLOOR_Y];
  const rugMat = new THREE.MeshStandardMaterial({
    color: 0x3b1517,
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.06,
  });
  const rugBorderMat = new THREE.MeshStandardMaterial({
    color: 0x6b4f2d,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.05,
  });
  const trimMat = mats.woodDark;

  // Victorian hall rugs & gold-trim borders on 2nd and 3rd floors
  for (const fy of [SECOND_FLOOR_Y, THIRD_FLOOR_Y]) {
    const runner = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.02, 7.6), rugMat);
    runner.position.set(0, fy + 0.015, 0.8);
    const border = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.012, 7.82), rugBorderMat);
    border.position.set(0, fy + 0.01, 0.8);
    group.add(border, runner);
  }

  // Baseboards and crown moldings derived strictly from full-height interior manor WALL_BOXES
  // so trim always hugs solid wall faces and never crosses open rooms, Pantry furniture, doorways, or stairwells.
  for (const wb of WALL_BOXES) {
    if (
      wb.material !== 'wallpaper' &&
      wb.material !== 'tile_wall' &&
      wb.material !== 'wood_dark'
    ) {
      continue;
    }
    if (
      wb.id.startsWith('shed_') ||
      wb.id.startsWith('yard_') ||
      wb.id.startsWith('bs_') ||
      wb.id.startsWith('at_') ||
      wb.id.startsWith('rf_') ||
      wb.id.startsWith('stair_shaft_')
    ) {
      continue;
    }
    const onManorFloor = floorLevels.some((fy) => Math.abs(wb.minY - fy) < 0.05);
    if (!onManorFloor || wb.maxY - wb.minY < 3.4) continue;

    const dx = wb.maxX - wb.minX;
    const dz = wb.maxZ - wb.minZ;
    const cx = (wb.minX + wb.maxX) / 2;
    const cz = (wb.minZ + wb.maxZ) / 2;
    const alongX = dx >= dz;
    const baseW = alongX ? dx : dx + 0.03;
    const baseD = alongX ? dz + 0.03 : dz;
    const crownW = alongX ? dx : dx + 0.05;
    const crownD = alongX ? dz + 0.05 : dz;

    const base = new THREE.Mesh(new THREE.BoxGeometry(baseW, 0.12, baseD), trimMat);
    base.position.set(cx, wb.minY + 0.06, cz);
    base.receiveShadow = true;

    const crown = new THREE.Mesh(new THREE.BoxGeometry(crownW, 0.1, crownD), trimMat);
    crown.position.set(cx, wb.maxY - 0.22 - 0.05, cz);
    group.add(base, crown);
  }

  // Second floor Study desk & bookshelves + Music Parlor grand upright piano
  const studyShelf = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.55, 3.8), mats.woodDark);
  studyShelf.position.set(-13.15, SECOND_FLOOR_Y + 1.275, -3.5);
  const pianoBody = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.22, 0.68), mats.woodDark);
  pianoBody.position.set(9.2, SECOND_FLOOR_Y + 0.61, -10.8);
  const pianoKeys = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.07, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.4 })
  );
  pianoKeys.position.set(9.2, SECOND_FLOOR_Y + 0.78, -10.4);
  group.add(studyShelf, pianoBody, pianoKeys);

  // Third floor Relic Room pedestal & Guest Suite rug
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.15, 0.62), mats.brick);
  pedestal.position.set(-9.6, THIRD_FLOOR_Y + 0.575, 5.2);
  const guestRug = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.02, 2.6), rugMat);
  guestRug.position.set(9.2, THIRD_FLOOR_Y + 0.015, 1.4);
  group.add(pedestal, guestRug);
}

function buildGhostRoomProps(group: THREE.Group, mats: MaterialLibrary): void {
  const gx = GHOST_NPC_POS.x;
  const gy = GHOST_NPC_POS.y;
  const gz = GHOST_NPC_POS.z;

  // Spectral mist floor circle
  const circle = new THREE.Mesh(
    new THREE.CircleGeometry(1.65, 28),
    new THREE.MeshBasicMaterial({
      color: 0x5ab8cb,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
  );
  circle.rotation.x = -Math.PI / 2;
  circle.position.set(gx, gy + 0.025, gz);
  group.add(circle);

  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.52, 1.66, 28),
    new THREE.MeshBasicMaterial({
      color: 0xa2f2ff,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.set(gx, gy + 0.03, gz);
  group.add(outerRing);

  // Candle ring around the Ghost anchor
  const waxMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.72 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0x9ef6ff,
    emissive: 0x45c4da,
    emissiveIntensity: 2.2,
  });
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.25;
    const cx = gx + Math.cos(ang) * 1.45;
    const cz = gz + Math.sin(ang) * 1.45;
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.04, 0.18 + (i % 2) * 0.07, 8),
      waxMat
    );
    candle.position.set(cx, gy + 0.1, cz);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), flameMat);
    flame.position.set(cx, gy + 0.22 + (i % 2) * 0.07, cz);
    group.add(candle, flame);
  }

  // Cracked vanity mirror on south wall of Ghost Room
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.65, 0.08), mats.woodDark);
  frame.position.set(-9.2, gy + 1.55, 7.62);
  const mirror = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 1.42),
    new THREE.MeshStandardMaterial({ color: 0x5c7c88, roughness: 0.18, metalness: 0.8 })
  );
  mirror.position.set(-9.2, gy + 1.55, 7.56);
  mirror.rotation.y = Math.PI;
  group.add(frame, mirror);
}

function buildWallSwitches(
  group: THREE.Group,
  mats: MaterialLibrary,
  interactables: THREE.Object3D[]
): WallSwitchObject[] {
  const colors = [0xe8a83c, 0xc83a3a, 0xc5d2de];
  const out: WallSwitchObject[] = [];

  SWITCH_PUZZLE_POSITIONS.forEach((def, index) => {
    const root = new THREE.Group();
    root.position.set(def.x, def.y, def.z);
    root.rotation.y = def.rotY;

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.08), mats.rustedMetal);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.12), mats.brass);
    lever.position.set(0, -0.04, 0.07);
    lever.rotation.x = 0.42;

    const ledMat = new THREE.MeshStandardMaterial({
      color: colors[index % colors.length],
      emissive: colors[index % colors.length],
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), ledMat);
    led.position.set(0, 0.14, 0.055);

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.68, 0.36),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.z = 0.08;
    hitMesh.userData.interactKind = 'wall_switch';
    hitMesh.userData.switchIndex = index;
    interactables.push(hitMesh);

    root.add(plate, lever, led, hitMesh);
    group.add(root);

    out.push({
      index,
      id: def.id,
      label: def.label,
      root,
      hitMesh,
      lever,
      ledMat,
      isOn: false,
    });
  });

  return out;
}

function addExtraClueNotes(
  group: THREE.Group,
  mats: MaterialLibrary,
  interactables: THREE.Object3D[]
): void {
  const notes: {
    kind: 'start_room' | 'switches' | 'keypad';
    x: number;
    y: number;
    z: number;
    rotY: number;
  }[] = [
    // Start-room clue note right on a small side stool inside Master Bedroom
    { kind: 'start_room', x: -10.8, y: UPPER_Y, z: 5.5, rotY: 0.2 },
    // 3-Switch order clue inside 2nd-floor Study
    { kind: 'switches', x: -8.1, y: SECOND_FLOOR_Y, z: -8.6, rotY: -0.35 },
    // 4-Digit keypad code clue inside 2nd-floor Music Parlor
    { kind: 'keypad', x: 10.6, y: SECOND_FLOOR_Y, z: -8.8, rotY: 0.18 },
  ];

  const parchmentMat = new THREE.MeshStandardMaterial({
    color: 0xdcc69e,
    emissive: 0x352512,
    emissiveIntensity: 0.42,
    roughness: 0.85,
  });

  for (const n of notes) {
    const grp = new THREE.Group();
    grp.position.set(n.x, n.y, n.z);
    grp.rotation.y = n.rotY;

    const stool = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.56), mats.woodDark);
    stool.position.y = 0.36;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.66), mats.woodTrim);
    top.position.y = 0.74;
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.012, 0.38), parchmentMat);
    paper.position.set(0, 0.78, 0);
    paper.rotation.y = 0.14;

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.58, 0.76),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 0.86;
    hit.userData.interactKind = 'clue_note';
    hit.userData.clueKind = n.kind;
    interactables.push(hit);

    grp.add(stool, top, paper, hit);
    group.add(grp);
  }
}

function addCobwebs(group: THREE.Group, mats: MaterialLibrary): void {
  const spots = [
    { x: -3.8, y: GROUND_Y + 3.05, z: 10.8, ry: 0 },
    { x: 3.8, y: GROUND_Y + 3.05, z: 10.8, ry: Math.PI / 2 },
    { x: -13.9, y: GROUND_Y + 3.05, z: -10.9, ry: 0 },
    { x: -13.1, y: SECOND_FLOOR_Y + 3.05, z: 7.2, ry: Math.PI / 2 },
    { x: 13.1, y: SECOND_FLOOR_Y + 3.05, z: -10.9, ry: 0 },
    { x: -13.1, y: THIRD_FLOOR_Y + 3.05, z: 7.2, ry: Math.PI / 2 },
    { x: 13.1, y: THIRD_FLOOR_Y + 3.05, z: -10.9, ry: 0 },
    { x: 8.7, y: BASEMENT_Y + 2.9, z: -12.9, ry: Math.PI / 2 },
    { x: -9.7, y: BASEMENT_Y + 2.9, z: -12.9, ry: 0 },
    { x: -7.0, y: ATTIC_Y + 2.45, z: -11.8, ry: 0 },
    { x: 5.0, y: ATTIC_Y + 2.45, z: -4.6, ry: Math.PI },
  ];
  for (const s of spots) {
    const web = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), mats.cobwebMat);
    web.position.set(s.x, s.y, s.z);
    web.rotation.y = s.ry;
    web.rotation.x = 0.25;
    group.add(web);
  }
}

function addBoardedMoonlitWindows(group: THREE.Group, mats: MaterialLibrary): void {
  const paneMat = new THREE.MeshStandardMaterial({
    color: 0x202d42,
    emissive: 0x0e1828,
    emissiveIntensity: 0.28,
    roughness: 0.35,
  });

  for (const w of BOARDED_WINDOWS) {
    const win = new THREE.Group();
    win.position.set(w.x, w.y, w.z);
    win.rotation.y = w.rotY;

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.55), paneMat);
    glass.position.z = 0.04;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.7, 0.06), mats.woodTrim);
    frame.position.z = 0.01;

    const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 0.05), mats.woodDark);
    b1.position.set(0, 0.28, 0.07);
    b1.rotation.z = 0.14;
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 0.05), mats.woodDark);
    b2.position.set(0, -0.28, 0.07);
    b2.rotation.z = -0.11;

    win.add(frame, glass, b1, b2);
    group.add(win);
  }
}

function applyWorldFloorUVs(
  geo: THREE.BoxGeometry,
  cx: number,
  cy: number,
  cz: number,
  uvScale: number
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const wx = cx + pos.getX(i);
    const wy = cy + pos.getY(i);
    const wz = cz + pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    if (ny > 0.5) {
      uv.setXY(i, wx * uvScale, wz * uvScale);
    } else if (nx > 0.5) {
      uv.setXY(i, wz * uvScale, wy * uvScale);
    } else {
      uv.setXY(i, wx * uvScale, wy * uvScale);
    }
  }
  uv.needsUpdate = true;
}
