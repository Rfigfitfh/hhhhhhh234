import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader, GLTFParser } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { ContainerObject } from './houseBuilder';
import type { TrainRailcarObject } from './models';
import { MaterialLibrary } from './textures';
import type {
  UndergroundMonsterAnimState,
  UndergroundMonsterRig,
} from './UndergroundMonsterAI';

const DOG_MODEL_URL = '/models/dog.fbx';
const TRAIN_MODEL_URL = '/models/train.fbx';
const UNDERGROUND_MONSTER_URL = '/models/underground_monster.glb';
const DRAWER_MODEL_URL = '/models/drawer.glb';
const GUN_MODEL_URL = '/models/gun.glb';
const DRAWER_PEAK_OPEN_TIME = 2.0416667;

export interface CustomDrawerBinding {
  mixer: THREE.AnimationMixer;
  openAction: THREE.AnimationAction;
  peakOpenTime: number;
}

function createHoundFurDataUrl(): { dataUrl: string; canvas: HTMLCanvasElement } {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#2a201b');
  grad.addColorStop(0.55, '#433024');
  grad.addColorStop(1, '#1d1715');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1800; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * 256;
    const y = (Math.cos(i * 78.233) * 19341.123 % 1 + 1) % 1 * 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(92, 62, 42, 0.38)' : 'rgba(18, 12, 10, 0.42)';
    ctx.fillRect(x, y, 2, 7);
  }
  // Muzzle & chest scars
  ctx.strokeStyle = 'rgba(120, 32, 26, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 80);
  ctx.lineTo(106, 118);
  ctx.moveTo(148, 72);
  ctx.lineTo(188, 114);
  ctx.stroke();

  return { dataUrl: canvas.toDataURL('image/png'), canvas };
}

export class CustomDogController {
  public readonly root = new THREE.Group();
  public readonly hitColliderMesh: THREE.Mesh;
  public isDead = false;
  public isBarking = false;
  public barkAnimTimer = 0;
  public barkCooldown = 0;

  private readonly modelAnchor = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private idleAction: THREE.AnimationAction | null = null;
  private barkAction: THREE.AnimationAction | null = null;
  private hitAction: THREE.AnimationAction | null = null;
  private currentClip: 'idle' | 'bark' | 'dead' = 'idle';
  private activeAction: THREE.AnimationAction | null = null;
  private deathPlayed = false;
  private disposed = false;

  constructor(mats: MaterialLibrary) {
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 18),
      new THREE.MeshBasicMaterial({
        map: mats.contactShadowTex,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.015;
    this.root.add(shadowDisc);

    this.hitColliderMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 1.05, 1.45),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitColliderMesh.position.set(0, 0.52, 0.05);
    this.root.add(this.hitColliderMesh);
    this.root.add(this.modelAnchor);
  }

  public async load(): Promise<void> {
    try {
      const { dataUrl, canvas } = createHoundFurDataUrl();
      const manager = new THREE.LoadingManager();
      manager.setURLModifier((url) => {
        if (/Dog_DS\.png/i.test(url)) {
          return dataUrl;
        }
        return url;
      });
      const loader = new FBXLoader(manager);
      const dog = await loader.loadAsync(DOG_MODEL_URL);
      if (this.disposed) return;

      // Reset outer wrapper offsets (`NPCs`, `ZombieDog_2*`) baked into dog.fbx before measuring Box3
      dog.traverse((obj) => {
        if (/^NPCs$/i.test(obj.name) || /^ZombieDog_2/i.test(obj.name)) {
          obj.position.set(0, 0, 0);
          obj.rotation.set(0, 0, 0);
          obj.scale.set(1, 1, 1);
        }
      });

      dog.scale.set(1, 1, 1);
      dog.position.set(0, 0, 0);
      dog.rotation.set(0, 0, 0);
      dog.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(dog);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const targetHeight = 0.98;
      const scale = size.y > 0.01 ? targetHeight / size.y : 0.88;
      dog.scale.setScalar(scale);
      dog.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      dog.updateMatrixWorld(true);

      const furTex = new THREE.CanvasTexture(canvas);
      furTex.colorSpace = THREE.SRGBColorSpace;
      const furMat = new THREE.MeshStandardMaterial({
        map: furTex,
        roughness: 0.78,
        metalness: 0.08,
      });

      dog.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          mesh.material = furMat;
        }
      });

      this.modelAnchor.clear();
      this.modelAnchor.add(dog);

      this.mixer = new THREE.AnimationMixer(dog);
      const findClip = (pattern: RegExp) =>
        dog.animations.find((c) => pattern.test(c.name)) ?? dog.animations[0] ?? null;

      const idleClip = findClip(/^idle$/i);
      const barkClip = findClip(/attack/i) ?? findClip(/run/i);
      const hitClip = findClip(/hit/i);

      if (idleClip) {
        this.idleAction = this.mixer.clipAction(idleClip);
        this.idleAction.setLoop(THREE.LoopRepeat, Infinity);
      }
      if (barkClip) {
        this.barkAction = this.mixer.clipAction(barkClip);
        this.barkAction.setLoop(THREE.LoopRepeat, Infinity);
        this.barkAction.timeScale = 1.25;
      }
      if (hitClip) {
        this.hitAction = this.mixer.clipAction(hitClip);
        this.hitAction.setLoop(THREE.LoopOnce, 1);
        this.hitAction.clampWhenFinished = true;
      }

      if (this.idleAction) {
        this.idleAction.reset().play();
        this.activeAction = this.idleAction;
      }
      this.mixer.update(0);
    } catch (err) {
      console.error('[CustomDogController] Failed to load /models/dog.fbx:', err);
    }
  }

  private switchTo(next: 'idle' | 'bark' | 'dead'): void {
    if (this.currentClip === next || !this.mixer) return;
    this.currentClip = next;
    const action =
      next === 'dead'
        ? (this.hitAction ?? this.idleAction)
        : next === 'bark'
          ? (this.barkAction ?? this.idleAction)
          : this.idleAction;
    if (!action) return;
    action.reset().play();
    if (this.activeAction && this.activeAction !== action) {
      this.activeAction.crossFadeTo(action, 0.2, true);
    }
    this.activeAction = action;
  }

  public update(dt: number): void {
    if (this.isDead) {
      if (!this.deathPlayed) {
        this.deathPlayed = true;
        this.switchTo('dead');
      }
      this.modelAnchor.rotation.z = THREE.MathUtils.damp(this.modelAnchor.rotation.z, Math.PI * 0.48, 6, dt);
      this.modelAnchor.position.y = THREE.MathUtils.damp(this.modelAnchor.position.y, 0.14, 6, dt);
      this.mixer?.update(dt);
      return;
    }

    this.deathPlayed = false;
    this.modelAnchor.rotation.z = THREE.MathUtils.damp(this.modelAnchor.rotation.z, 0, 8, dt);
    this.modelAnchor.position.y = THREE.MathUtils.damp(this.modelAnchor.position.y, 0, 8, dt);
    this.switchTo(this.isBarking ? 'bark' : 'idle');
    this.mixer?.update(dt);
  }

  public dispose(): void {
    this.disposed = true;
    this.mixer?.stopAllAction();
  }
}

export async function loadCustomTrainModel(
  trainObj: TrainRailcarObject,
  mats: MaterialLibrary
): Promise<void> {
  try {
    const loader = new FBXLoader();
    const fbx = await loader.loadAsync(TRAIN_MODEL_URL);

    // Orient locomotive along tunnel X axis before measuring bounds
    fbx.rotation.set(0, Math.PI / 2, 0);
    fbx.scale.set(1, 1, 1);
    fbx.position.set(0, 0, 0);
    fbx.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(fbx);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const targetHeight = 2.55;
    const scale = size.y > 0.01 ? targetHeight / size.y : 0.001;
    fbx.scale.setScalar(scale);
    fbx.position.set(
      -center.x * scale,
      -box.min.y * scale + 0.14,
      -center.z * scale
    );
    fbx.updateMatrixWorld(true);

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c25,
      roughness: 0.72,
      metalness: 0.58,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x22262b,
      roughness: 0.55,
      metalness: 0.78,
    });

    fbx.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((_, idx) => (idx % 2 === 0 ? hullMat : trimMat));
        } else {
          mesh.material = hullMat;
        }
      }
    });

    trainObj.customModelAnchor.clear();
    trainObj.customModelAnchor.add(fbx);
    trainObj.placeholderGroup.visible = false;

    // Subtle brass lamp housing at locomotive front
    const lampRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.18, 0.12, 12),
      mats.brass
    );
    lampRing.rotation.z = Math.PI / 2;
    lampRing.position.set(-3.45, 1.55, 0);
    trainObj.customModelAnchor.add(lampRing);
  } catch (err) {
    console.error('[loadCustomTrainModel] Failed to load /models/train.fbx:', err);
  }
}

export class UndergroundMonsterController implements UndergroundMonsterRig {
  public readonly root = new THREE.Group();
  public readonly hitColliderMesh: THREE.Mesh;

  private readonly modelAnchor = new THREE.Group();
  private readonly stunEffectGroup = new THREE.Group();
  private readonly stunRings: THREE.Mesh[] = [];
  private stunPulseTime = 0;

  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<UndergroundMonsterAnimState, THREE.AnimationAction>();
  private currentState: UndergroundMonsterAnimState = 'idle';
  private activeAction: THREE.AnimationAction | null = null;
  private disposed = false;

  // Death dissolve state (opacity fade + dark ash/smoke burst)
  private dissolveTimer = -1;
  private dissolved = false;
  private readonly dissolveDuration = 1.8;
  private dissolveMats: {
    mat: THREE.Material & { opacity: number; transparent: boolean; depthWrite: boolean };
    baseOpacity: number;
    baseTransparent: boolean;
    baseDepthWrite: boolean;
  }[] = [];
  private ashPoints: THREE.Points | null = null;
  private ashPos: Float32Array | null = null;
  private ashVel: Float32Array | null = null;
  private ashMat: THREE.PointsMaterial | null = null;

  constructor(mats: MaterialLibrary) {
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 20),
      new THREE.MeshBasicMaterial({
        map: mats.contactShadowTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.015;
    this.root.add(shadowDisc);

    this.hitColliderMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 1.9, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitColliderMesh.position.y = 0.95;
    this.root.add(this.hitColliderMesh);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x5eeeff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5 + i * 0.08, 0.02, 8, 22), ringMat);
      ring.position.y = 0.5 + i * 0.42;
      ring.rotation.x = Math.PI / 2 + (i === 0 ? 0.25 : -0.25);
      this.stunEffectGroup.add(ring);
      this.stunRings.push(ring);
    }
    this.stunEffectGroup.visible = false;
    this.root.add(this.stunEffectGroup);
    this.root.add(this.modelAnchor);
  }

  public async load(): Promise<void> {
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(UNDERGROUND_MONSTER_URL);
      if (this.disposed) return;

      const model = gltf.scene;
      model.scale.set(1, 1, 1);
      model.position.set(0, 0, 0);
      model.rotation.set(0, 0, 0);
      model.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const targetHeight = 1.9;
      const scale = size.y > 0.01 ? targetHeight / size.y : 1.0;
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      model.updateMatrixWorld(true);

      model.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
        }
      });

      this.modelAnchor.clear();
      this.modelAnchor.add(model);

      this.mixer = new THREE.AnimationMixer(model);
      const findClip = (pattern: RegExp) =>
        gltf.animations.find((c) => pattern.test(c.name)) ?? gltf.animations[0] ?? null;

      const clipMap: Record<UndergroundMonsterAnimState, THREE.AnimationClip | null> = {
        idle: findClip(/^idle01$/i) ?? findClip(/idle/i),
        walk: findClip(/^walk01$/i) ?? findClip(/walk/i),
        run: findClip(/^run$/i) ?? findClip(/on_all_four/i),
        attack: findClip(/^attack01$/i) ?? findClip(/attack/i),
        down: findClip(/^down$/i) ?? findClip(/damage/i),
      };

      (Object.entries(clipMap) as [UndergroundMonsterAnimState, THREE.AnimationClip | null][]).forEach(
        ([state, clip]) => {
          if (!clip || !this.mixer) return;
          const action = this.mixer.clipAction(clip);
          if (state === 'attack' || state === 'down') {
            action.setLoop(THREE.LoopOnce, 1);
            action.clampWhenFinished = true;
          } else {
            action.setLoop(THREE.LoopRepeat, Infinity);
          }
          this.actions.set(state, action);
        }
      );

      const initial = this.currentState;
      this.currentState = 'idle';
      this.activeAction = null;
      this.playState(initial, true);
      this.mixer.update(0);
    } catch (err) {
      console.error('[UndergroundMonsterController] Failed to load /models/underground_monster.glb:', err);
    }
  }

  public getNaturalWalkSpeed(): number {
    return 1.45;
  }

  public playState(next: UndergroundMonsterAnimState, force = false, timeScale = 1.0): void {
    if (this.currentState === next && !force && this.activeAction) {
      this.activeAction.timeScale = timeScale;
      return;
    }
    this.currentState = next;
    if (!this.mixer) return;

    const action = this.actions.get(next) ?? this.actions.get('idle') ?? null;
    if (!action) return;

    action.enabled = true;
    action.timeScale = timeScale;
    if (next === 'attack' || next === 'down') {
      action.reset();
    }
    if (this.activeAction && this.activeAction !== action && !force) {
      action.play();
      this.activeAction.crossFadeTo(action, 0.22, true);
    } else {
      action.reset().play();
    }
    this.activeAction = action;
  }

  public isDissolved(): boolean {
    return this.dissolved;
  }

  public startDeathDissolve(): void {
    if (this.dissolveTimer >= 0 || this.dissolved) return;
    this.dissolveTimer = 0;

    // Collect materials lazily and enable transparency for smooth fade
    if (this.dissolveMats.length === 0) {
      const seen = new Set<THREE.Material>();
      this.modelAnchor.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (seen.has(m)) continue;
          if ('opacity' in m && 'transparent' in m && 'depthWrite' in m) {
            const fm = m as THREE.Material & {
              opacity: number;
              transparent: boolean;
              depthWrite: boolean;
            };
            seen.add(m);
            this.dissolveMats.push({
              mat: fm,
              baseOpacity: fm.opacity,
              baseTransparent: fm.transparent,
              baseDepthWrite: fm.depthWrite,
            });
          }
        }
      });
    }
    for (const s of this.dissolveMats) {
      s.mat.transparent = true;
      s.mat.depthWrite = false;
    }

    // Lazily create dark ash/smoke Points burst once and reuse on subsequent runs
    const count = 84;
    if (!this.ashPoints || !this.ashPos || !this.ashVel || !this.ashMat) {
      this.ashPos = new Float32Array(count * 3);
      this.ashVel = new Float32Array(count * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(this.ashPos, 3));
      this.ashMat = new THREE.PointsMaterial({
        color: 0x3b3330,
        size: 0.28,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      this.ashPoints = new THREE.Points(geo, this.ashMat);
      this.ashPoints.frustumCulled = false;
      this.root.add(this.ashPoints);
    }

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = 0.08 + Math.random() * 0.52;
      this.ashPos[i * 3] = Math.cos(ang) * r;
      this.ashPos[i * 3 + 1] = 0.1 + Math.random() * 1.45;
      this.ashPos[i * 3 + 2] = Math.sin(ang) * r;

      this.ashVel[i * 3] = Math.cos(ang) * (0.3 + Math.random() * 0.7);
      this.ashVel[i * 3 + 1] = 0.65 + Math.random() * 1.5;
      this.ashVel[i * 3 + 2] = Math.sin(ang) * (0.3 + Math.random() * 0.7);
    }
    const attr = this.ashPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    attr.needsUpdate = true;
    this.ashPoints.visible = true;
    this.ashMat.opacity = 0.9;
  }

  public resetVisuals(): void {
    this.dissolveTimer = -1;
    this.dissolved = false;
    this.root.visible = true;
    this.modelAnchor.position.set(0, 0, 0);
    this.modelAnchor.rotation.set(0, 0, 0);
    this.modelAnchor.scale.set(1, 1, 1);
    for (const s of this.dissolveMats) {
      s.mat.opacity = s.baseOpacity;
      s.mat.transparent = s.baseTransparent;
      s.mat.depthWrite = s.baseDepthWrite;
    }
    if (this.ashPoints) {
      this.ashPoints.visible = false;
    }
    if (this.ashMat) {
      this.ashMat.opacity = 0;
    }
  }

  public update(dt: number, knockedOut: boolean): void {
    if (this.dissolved) return;

    if (this.dissolveTimer >= 0) {
      this.dissolveTimer += dt;
      const t = Math.min(1, this.dissolveTimer / this.dissolveDuration);
      const fade = 1 - t;
      const smooth = fade * fade;

      this.modelAnchor.position.y = -t * 0.22;
      this.modelAnchor.scale.set(1 + t * 0.08, Math.max(0.72, 1 - t * 0.14), 1 + t * 0.08);
      for (const s of this.dissolveMats) {
        s.mat.opacity = s.baseOpacity * smooth;
      }

      if (this.ashPoints && this.ashPos && this.ashVel && this.ashMat) {
        const count = this.ashPos.length / 3;
        for (let i = 0; i < count; i++) {
          this.ashPos[i * 3] += this.ashVel[i * 3] * dt;
          this.ashPos[i * 3 + 1] += this.ashVel[i * 3 + 1] * dt;
          this.ashPos[i * 3 + 2] += this.ashVel[i * 3 + 2] * dt;
          this.ashVel[i * 3 + 1] *= 0.98;
        }
        const attr = this.ashPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        attr.needsUpdate = true;
        this.ashMat.opacity = Math.max(0, 0.9 * (1 - t));
      }

      this.stunEffectGroup.visible = false;
      this.mixer?.update(dt * Math.max(0.08, 1 - t));

      if (t >= 1) {
        this.dissolved = true;
        if (this.ashPoints) this.ashPoints.visible = false;
        this.root.visible = false;
      }
      return;
    }

    if (knockedOut) {
      this.stunEffectGroup.visible = true;
      this.stunPulseTime += dt;
      this.stunRings.forEach((ring, idx) => {
        ring.rotation.z = this.stunPulseTime * (idx === 0 ? 4.2 : -3.4);
        const s = 1 + Math.sin(this.stunPulseTime * 11 + idx * 2) * 0.08;
        ring.scale.set(s, s, 1);
      });
      this.mixer?.update(dt * 0.55);
      return;
    }

    this.stunEffectGroup.visible = false;
    this.mixer?.update(dt);
  }

  public dispose(): void {
    this.disposed = true;
    this.mixer?.stopAllAction();
    this.ashPoints?.geometry.dispose();
    this.ashMat?.dispose();
  }
}

export async function loadCustomDrawers(containers: ContainerObject[]): Promise<void> {
  const drawerContainers = containers.filter((c) => c.def.kind === 'drawer');
  if (drawerContainers.length === 0) return;

  try {
    const loader = new GLTFLoader();
    loader.register((parser: GLTFParser) => ({
      name: 'KHR_materials_pbrSpecularGlossiness',
      getMaterialType: (materialIndex: number) => {
        const matDef = parser.json.materials?.[materialIndex];
        if (matDef?.extensions?.KHR_materials_pbrSpecularGlossiness) {
          return THREE.MeshStandardMaterial;
        }
        return null;
      },
      extendMaterialParams: (materialIndex: number, materialParams: { [key: string]: any }) => {
        const matDef = parser.json.materials?.[materialIndex];
        const ext = matDef?.extensions?.KHR_materials_pbrSpecularGlossiness;
        if (!ext) return null;

        materialParams.roughness = 0.84;
        materialParams.metalness = 0.05;
        if (Array.isArray(ext.diffuseFactor)) {
          materialParams.color = new THREE.Color().fromArray(ext.diffuseFactor);
        }
        if (ext.diffuseTexture) {
          return parser.assignTexture(
            materialParams,
            'map',
            ext.diffuseTexture,
            THREE.SRGBColorSpace
          );
        }
        return Promise.resolve();
      },
    }));

    const gltf = await loader.loadAsync(DRAWER_MODEL_URL);
    const templateRoot = gltf.scene;
    templateRoot.scale.set(1, 1, 1);
    templateRoot.position.set(0, 0, 0);
    templateRoot.rotation.set(0, 0, 0);
    templateRoot.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(templateRoot);
    const rawSize = new THREE.Vector3();
    const rawCenter = new THREE.Vector3();
    rawBox.getSize(rawSize);
    rawBox.getCenter(rawCenter);

    // Scale uniformly to realistic ~0.85m cabinet height and fit footprint within 1.05m
    const heightScale = rawSize.y > 0.01 ? 0.85 / rawSize.y : 0.004;
    const maxHoriz = Math.max(rawSize.x, rawSize.z);
    const spanScale = maxHoriz > 0.01 ? 1.05 / maxHoriz : heightScale;
    const scale = Math.min(heightScale, spanScale);

    const clip = gltf.animations[0] ?? null;

    for (const c of drawerContainers) {
      if (!c.customModelAnchor) continue;
      const cloned = SkeletonUtils.clone(templateRoot);

      // Wrap in pivot rotated PI around Y so Bone.001_01 (-Z motion) pulls OUT toward local +Z
      const orientPivot = new THREE.Group();
      orientPivot.rotation.y = Math.PI;
      cloned.scale.setScalar(scale);
      cloned.position.set(
        -rawCenter.x * scale,
        -rawBox.min.y * scale,
        -rawCenter.z * scale
      );
      cloned.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
        }
      });
      orientPivot.add(cloned);

      c.customModelAnchor.clear();
      c.customModelAnchor.add(orientPivot);
      if (c.placeholderGroup) {
        c.placeholderGroup.visible = false;
      }

      if (clip) {
        const mixer = new THREE.AnimationMixer(cloned);
        const openAction = mixer.clipAction(clip);
        openAction.setLoop(THREE.LoopOnce, 1);
        openAction.clampWhenFinished = true;
        openAction.play();
        openAction.paused = true;
        openAction.time = c.openProgress * DRAWER_PEAK_OPEN_TIME;
        mixer.update(0);
        c.drawerBinding = {
          mixer,
          openAction,
          peakOpenTime: Math.min(DRAWER_PEAK_OPEN_TIME, clip.duration * 0.5),
        };
      }
    }
  } catch (err) {
    console.error('[loadCustomDrawers] Failed to load /models/drawer.glb:', err);
  }
}

export async function loadCustomGunModel(): Promise<THREE.Group | null> {
  try {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(GUN_MODEL_URL);
    const raw = gltf.scene;
    raw.scale.set(1, 1, 1);
    raw.position.set(0, 0, 0);
    raw.rotation.set(0, 0, 0);
    raw.updateMatrixWorld(true);

    const preBox = new THREE.Box3().setFromObject(raw);
    const preSize = new THREE.Vector3();
    preBox.getSize(preSize);
    if (preSize.x > preSize.z * 1.15) {
      raw.rotation.y = Math.PI / 2;
      raw.updateMatrixWorld(true);
    }

    const box = new THREE.Box3().setFromObject(raw);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.01);
    const scale = 0.36 / maxDim;
    raw.scale.setScalar(scale);
    raw.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    raw.updateMatrixWorld(true);

    raw.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            const std = m as THREE.MeshStandardMaterial;
            std.roughness = Math.max(0.38, std.roughness);
            std.metalness = Math.min(0.82, std.metalness);
          }
        }
      }
    });

    const wrapper = new THREE.Group();
    wrapper.add(raw);
    return wrapper;
  } catch (err) {
    console.error('[loadCustomGunModel] Failed to load /models/gun.glb:', err);
    return null;
  }
}
