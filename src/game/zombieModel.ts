import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { getFbxBinaryVersion, parseFbx61Binary } from './fbx61Parser';
import { MaterialLibrary } from './textures';
import { ZombieAnimState } from './types';

export const ZOMBIE_TARGET_HEIGHT = 1.75;
export const ZOMBIE_BASE_MODEL_URL = '/models/character.fbx';

/**
 * Exact `.fbx` animation files present in `public/models/` mapped to each animation state.
 */
export const ZOMBIE_ANIM_FILES: Record<ZombieAnimState, string> = {
  idle: '/models/Idle.fbx',
  situp_to_idle: '/models/Standing Up.fbx',
  start_walk: '/models/Start Walking.fbx',
  walk: '/models/Walking.fbx',
  turn_left: '/models/Walking Left Turn.fbx',
  turn_right: '/models/Right Turn W_ Briefcase.fbx',
  open_door: '/models/Opening Door Inwards.fbx',
  attack: '/models/Zombie Attack.fbx',
};

/**
 * Strips any `mixamorig` / `mixamorig:` / `mixamorig9:` namespace prefix from a bone
 * or animation track node name so clips from different Mixamo exports bind cleanly.
 */
export function stripMixamoPrefix(name: string): string {
  return name.replace(/^mixamorig\d*:?/i, '');
}

/**
 * Normalizes all bone/node names inside a loaded FBX hierarchy by stripping `mixamorig` prefixes
 * and returns the set of valid target node names for track binding verification.
 */
export function normalizeSkeletonNames(root: THREE.Object3D): Set<string> {
  const validNodes = new Set<string>();
  root.traverse((obj) => {
    if (obj.name) {
      obj.name = stripMixamoPrefix(obj.name);
      validNodes.add(obj.name);
    }
  });
  return validNodes;
}

/**
 * Measures the horizontal travel distance (in meters after `rigScale`) of `Hips.position`
 * across an animation clip so playback `timeScale` can be synced to movement velocity.
 */
export function measureClipGroundSpeed(clip: THREE.AnimationClip, rigScale: number): number {
  if (clip.duration <= 0.05) return 0;
  const hipsTrack = clip.tracks.find((t) => {
    const dot = t.name.indexOf('.');
    const node = stripMixamoPrefix(dot >= 0 ? t.name.slice(0, dot) : t.name);
    const prop = dot >= 0 ? t.name.slice(dot) : '';
    return node === 'Hips' && prop === '.position';
  });
  if (!hipsTrack || hipsTrack.values.length < 6) return 0;
  const vals = hipsTrack.values;
  const dx = vals[vals.length - 3] - vals[0];
  const dz = vals[vals.length - 1] - vals[2];
  const distMeters = Math.hypot(dx, dz) * rigScale;
  return distMeters / clip.duration;
}

/**
 * Clones an animation clip, strips `mixamorig` namespace prefixes from track targets,
 * removes horizontal X/Z root motion from `Hips.position` (preserving Y height),
 * and reports any tracks that fail to bind to the target skeleton.
 */
export function prepareZombieClip(
  clip: THREE.AnimationClip,
  stateName: string,
  validNodeNames: Set<string>
): { clip: THREE.AnimationClip; unboundTracks: string[] } {
  const cloned = clip.clone();
  cloned.name = stateName;
  const unboundTracks: string[] = [];

  for (const track of cloned.tracks) {
    const dotIdx = track.name.indexOf('.');
    const rawNode = dotIdx >= 0 ? track.name.slice(0, dotIdx) : track.name;
    const propSuffix = dotIdx >= 0 ? track.name.slice(dotIdx) : '';
    const cleanNode = stripMixamoPrefix(rawNode);
    track.name = `${cleanNode}${propSuffix}`;

    if (validNodeNames.size > 0 && !validNodeNames.has(cleanNode)) {
      unboundTracks.push(track.name);
    }

    if (cleanNode === 'Hips' && propSuffix === '.position') {
      const vals = track.values;
      for (let i = 0; i < vals.length; i += 3) {
        vals[i] = 0;
        vals[i + 2] = 0;
      }
    }
  }

  return { clip: cloned, unboundTracks };
}

/**
 * Returns the first SkinnedMesh inside a loaded FBX object, if present.
 */
export function findSkinnedMesh(root: THREE.Object3D): THREE.SkinnedMesh | null {
  let found: THREE.SkinnedMesh | null = null;
  root.traverse((obj) => {
    if (!found && (obj as THREE.SkinnedMesh).isSkinnedMesh) {
      found = obj as THREE.SkinnedMesh;
    }
  });
  return found;
}

/**
 * Automatically computes the loaded FBX bounding box height and uniformly scales the
 * character to `targetHeight` meters (default 1.75m) with feet grounded at `y = 0`.
 */
export function normalizeModelScaleAndGround(
  group: THREE.Object3D,
  targetHeight = ZOMBIE_TARGET_HEIGHT
): { scale: number; rawHeight: number; minY: number; offsetY: number } {
  group.scale.set(1, 1, 1);
  group.position.set(0, 0, 0);
  group.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty()) {
    const bonePos = new THREE.Vector3();
    group.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        obj.getWorldPosition(bonePos);
        box.expandByPoint(bonePos);
      }
    });
  }

  const size = new THREE.Vector3();
  box.getSize(size);
  const rawHeight = size.y > 0.01 ? size.y : 208.76;
  const minY = Number.isFinite(box.min.y) ? box.min.y : 0;
  const scale = targetHeight / rawHeight;
  const offsetY = -minY * scale;

  group.scale.setScalar(scale);
  group.position.set(0, offsetY, 0);
  group.updateMatrixWorld(true);

  return { scale, rawHeight, minY, offsetY };
}

/**
 * Loads an FBX ArrayBuffer via THREE.FileLoader and parses either FBX 7.x (FBXLoader)
 * or FBX 6.1 binary (`character.fbx`, FileVersion 6100) cleanly into a Three.js Group.
 */
async function loadFbxAsset(
  url: string,
  fileLoader: THREE.FileLoader,
  fbxLoader: FBXLoader
): Promise<THREE.Group> {
  const encoded = encodeURI(url);
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    fileLoader.load(
      encoded,
      (data) => {
        if (data instanceof ArrayBuffer) resolve(data);
        else reject(new Error(`Unexpected non-ArrayBuffer response for "${url}"`));
      },
      undefined,
      reject
    );
  });

  const version = getFbxBinaryVersion(buffer);
  if (version > 0 && version < 6400) {
    return parseFbx61Binary(buffer);
  }
  return fbxLoader.parse(buffer, encoded);
}

/**
 * Manages the custom 3D Zombie character (`/models/character.fbx`), uniform 1.75m scaling
 * grounded at `y = 0`, Mixamo prefix normalization, speed-synced walk playback,
 * cyan electric stun VFX, and `THREE.AnimationMixer` 0.25s crossfades across all 8 animation states.
 */
export class ZombieRigController {
  public readonly root = new THREE.Group();
  public readonly hitColliderMesh: THREE.Mesh;

  private readonly modelAnchor = new THREE.Group();
  private readonly stunEffectGroup = new THREE.Group();
  private readonly stunRings: THREE.Mesh[] = [];
  private stunPulseTime = 0;

  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<ZombieAnimState, THREE.AnimationAction>();
  private currentState: ZombieAnimState = 'idle';
  private activeAction: THREE.AnimationAction | null = null;
  private naturalWalkSpeed = 0.49;
  private naturalStartWalkSpeed = 0.58;
  private loaded = false;
  private disposed = false;
  private onProgress?: (progress01: number, label: string) => void;

  constructor(
    mats: MaterialLibrary,
    onProgress?: (progress01: number, label: string) => void
  ) {
    this.onProgress = onProgress;

    // Ground contact shadow disc
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 24),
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

    // Raycast hit collider (1.75m human height)
    this.hitColliderMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, ZOMBIE_TARGET_HEIGHT, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitColliderMesh.position.y = ZOMBIE_TARGET_HEIGHT * 0.5;
    this.root.add(this.hitColliderMesh);

    // Blue electric stun rings & sparks shown during the 10-second tranquilizer freeze
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x5eeeff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48 + i * 0.08, 0.02, 8, 24), ringMat);
      ring.position.y = 0.45 + i * 0.38;
      ring.rotation.x = Math.PI / 2 + (i === 0 ? 0.25 : -0.25);
      this.stunEffectGroup.add(ring);
      this.stunRings.push(ring);
    }
    this.stunEffectGroup.visible = false;
    this.root.add(this.stunEffectGroup);

    this.root.add(this.modelAnchor);
    void this.loadFbxAssets();
  }

  private async loadFbxAssets(): Promise<void> {
    const fileLoader = new THREE.FileLoader();
    fileLoader.setResponseType('arraybuffer');
    const fbxLoader = new FBXLoader();

    const animEntries = Object.entries(ZOMBIE_ANIM_FILES) as [ZombieAnimState, string][];
    const totalAssets = 1 + animEntries.length;
    let completed = 0;

    const loadSafe = async (url: string, label: string): Promise<THREE.Group | null> => {
      try {
        const res = await loadFbxAsset(url, fileLoader, fbxLoader);
        completed++;
        if (!this.disposed) {
          this.onProgress?.(completed / totalAssets, label);
        }
        return res;
      } catch (err) {
        completed++;
        if (!this.disposed) {
          this.onProgress?.(completed / totalAssets, label);
        }
        console.error(`[ZombieRigController] Failed to load FBX "${url}":`, err);
        return null;
      }
    };

    try {
      const [charGroup, ...animGroups] = await Promise.all([
        loadSafe(ZOMBIE_BASE_MODEL_URL, 'Loading Stalker character mesh...'),
        ...animEntries.map(([state, url]) => loadSafe(url, `Loading animation: ${state}...`)),
      ]);

      if (this.disposed) return;

      let baseGroup = charGroup;
      let skinnedMesh = baseGroup ? findSkinnedMesh(baseGroup) : null;

      if (!skinnedMesh) {
        for (const candidate of animGroups) {
          if (!candidate) continue;
          const sm = findSkinnedMesh(candidate);
          if (sm) {
            baseGroup = candidate;
            skinnedMesh = sm;
            break;
          }
        }
      }

      if (!baseGroup) {
        console.error(
          `[ZombieRigController] Failed to load base character mesh "${ZOMBIE_BASE_MODEL_URL}".`
        );
        this.loaded = true;
        this.onProgress?.(1, 'Ready');
        return;
      }

      if (!skinnedMesh) {
        console.error(
          `[ZombieRigController] Loaded "${ZOMBIE_BASE_MODEL_URL}" without SkinnedMesh geometry.`
        );
      }

      const validBoneNames = normalizeSkeletonNames(baseGroup);

      baseGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
        }
      });

      const { scale } = normalizeModelScaleAndGround(baseGroup, ZOMBIE_TARGET_HEIGHT);

      this.modelAnchor.clear();
      this.modelAnchor.add(baseGroup);

      this.mixer = new THREE.AnimationMixer(baseGroup);

      animEntries.forEach(([state, url], idx) => {
        if (!this.mixer) return;
        const rawGroup = animGroups[idx];
        if (!rawGroup) return;
        if (rawGroup.animations.length === 0) {
          console.error(
            `[ZombieRigController] Animation FBX "${url}" contains zero animation clips for "${state}".`
          );
          return;
        }

        const rawClip = rawGroup.animations[0];
        if (state === 'walk') {
          const measured = measureClipGroundSpeed(rawClip, scale);
          if (measured > 0.1) this.naturalWalkSpeed = measured;
        } else if (state === 'start_walk') {
          const measured = measureClipGroundSpeed(rawClip, scale);
          if (measured > 0.1) this.naturalStartWalkSpeed = measured;
        }

        const { clip, unboundTracks } = prepareZombieClip(rawClip, state, validBoneNames);
        if (unboundTracks.length > 0) {
          console.error(
            `[ZombieRigController] Bone-binding error in "${url}" (${state}): ${unboundTracks.join(', ')}`
          );
        }

        const action = this.mixer.clipAction(clip);
        if (
          state === 'situp_to_idle' ||
          state === 'start_walk' ||
          state === 'open_door' ||
          state === 'attack'
        ) {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
        } else {
          action.setLoop(THREE.LoopRepeat, Infinity);
        }
        this.actions.set(state, action);
      });

      this.loaded = true;
      const initial = this.currentState;
      this.currentState = 'idle';
      this.activeAction = null;
      this.playState(initial, true);
      this.mixer.update(0);
      this.onProgress?.(1, 'Ready');
    } catch (err) {
      console.error('[ZombieRigController] Unexpected error initializing FBX zombie:', err);
      this.loaded = true;
      this.onProgress?.(1, 'Ready');
    }
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public getState(): ZombieAnimState {
    return this.currentState;
  }

  public getNaturalWalkSpeed(): number {
    return this.naturalWalkSpeed;
  }

  public getNaturalStartWalkSpeed(): number {
    return this.naturalStartWalkSpeed;
  }

  public getClipDuration(state: ZombieAnimState): number {
    const action = this.actions.get(state);
    return action ? action.getClip().duration : 2.4;
  }

  public playState(next: ZombieAnimState, immediate = false, timeScale = 1.0): void {
    if (this.currentState === next && !immediate && this.activeAction) {
      this.activeAction.timeScale = timeScale;
      return;
    }
    this.currentState = next;
    if (!this.mixer) return;

    const nextAction = this.actions.get(next) ?? this.actions.get('idle') ?? null;
    if (!nextAction) {
      console.error(`[ZombieRigController] Missing AnimationAction for state "${next}".`);
      return;
    }

    nextAction.enabled = true;
    nextAction.timeScale = timeScale;

    if (next === 'open_door') {
      nextAction.reset();
      nextAction.time = 1.6;
    } else if (
      next === 'situp_to_idle' ||
      next === 'start_walk' ||
      next === 'attack' ||
      next === 'turn_left' ||
      next === 'turn_right'
    ) {
      nextAction.reset();
    }

    if (this.activeAction && this.activeAction !== nextAction && !immediate) {
      nextAction.play();
      this.activeAction.crossFadeTo(nextAction, 0.2, true);
    } else {
      nextAction.reset().play();
    }
    this.activeAction = nextAction;
  }

  public setEyeGlow(_intensity: number): void {
    // Character mesh uses baked skin & normal textures from character.fbx
  }

  public update(dt: number, knockedOut: boolean, sleepingOnBed = false): void {
    if (knockedOut) {
      this.modelAnchor.position.y = THREE.MathUtils.damp(this.modelAnchor.position.y, 0.2, 8, dt);
      this.modelAnchor.position.z = THREE.MathUtils.damp(this.modelAnchor.position.z, 0, 8, dt);
      this.modelAnchor.rotation.x = THREE.MathUtils.damp(this.modelAnchor.rotation.x, -Math.PI / 2, 7, dt);
      this.stunEffectGroup.visible = true;
      this.stunPulseTime += dt;
      this.stunRings.forEach((ring, idx) => {
        ring.rotation.z = this.stunPulseTime * (idx === 0 ? 4.2 : -3.4);
        const s = 1 + Math.sin(this.stunPulseTime * 11 + idx * 2) * 0.08;
        ring.scale.set(s, s, 1);
      });
      return;
    }

    this.stunEffectGroup.visible = false;

    if (sleepingOnBed) {
      this.modelAnchor.position.y = THREE.MathUtils.damp(this.modelAnchor.position.y, 0.88, 7, dt);
      this.modelAnchor.position.z = THREE.MathUtils.damp(this.modelAnchor.position.z, 0.65, 7, dt);
      this.modelAnchor.rotation.x = THREE.MathUtils.damp(this.modelAnchor.rotation.x, -Math.PI / 2, 7, dt);
      if (this.mixer) {
        this.mixer.update(dt * 0.45);
      }
      return;
    }

    this.modelAnchor.position.y = THREE.MathUtils.damp(this.modelAnchor.position.y, 0, 8, dt);
    this.modelAnchor.position.z = THREE.MathUtils.damp(this.modelAnchor.position.z, 0, 8, dt);
    this.modelAnchor.rotation.x = THREE.MathUtils.damp(this.modelAnchor.rotation.x, 0, 8, dt);

    if (this.mixer) {
      this.mixer.update(dt);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.mixer?.stopAllAction();
  }
}
