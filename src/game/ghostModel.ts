import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Resolves the relative URL for the Ghost Room spirit model (`public/models/ghoul.glb`).
 * Uses Vite's `import.meta.env.BASE_URL` (set to `'./'` in `vite.config.ts`) so the path
 * resolves to `'./models/ghoul.glb'` across AI Studio preview, web builds, and Capacitor/Android.
 */
const VITE_BASE_URL: string | undefined =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.BASE_URL
    : undefined;

export function resolveGhostModelUrl(baseUrl?: string): string {
  const rawBase = typeof baseUrl === 'string' ? baseUrl : VITE_BASE_URL ?? './';
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${normalizedBase}models/ghoul.glb`;
}

export const GHOST_MODEL_URL = resolveGhostModelUrl();

/** Target scaled height in meters (~1.8m-2.1m). */
export const GHOST_TARGET_HEIGHT = 1.95;
/** Hover clearance above the Ghost Room floor in meters (~0.1m-0.2m). */
export const GHOST_HOVER_CLEARANCE = 0.15;

const PARTICLE_COUNT = 112;
const VANISH_DURATION = 1.95;
const GHOST_RIM_COLOR = new THREE.Color(0xbef8ff);
const GHOST_EMISSIVE_COLOR = new THREE.Color(0x7fd8e8);
const GHOST_BASE_RIM_STRENGTH = 0.85;
const GHOST_BASE_EMISSIVE_INTENSITY = 0.28;
const GHOST_BASE_OPACITY = 0.9;

interface MaterialFadeState {
  mat: THREE.Material & { opacity: number; transparent: boolean; depthWrite: boolean };
  baseOpacity: number;
  baseTransparent: boolean;
  baseDepthWrite: boolean;
  baseEmissiveIntensity?: number;
  rimUniform?: { value: number };
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(225, 254, 255, 1)');
    grad.addColorStop(0.35, 'rgba(135, 228, 245, 0.72)');
    grad.addColorStop(1, 'rgba(65, 145, 180, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function isMaterialFadeable(
  mat: THREE.Material
): mat is THREE.Material & { opacity: number; transparent: boolean; depthWrite: boolean } {
  return 'opacity' in mat && 'transparent' in mat && 'depthWrite' in mat;
}

function applyEtherealRimShader(
  mat: THREE.MeshStandardMaterial,
  rimUniform: { value: number }
): void {
  mat.customProgramCacheKey = () => 'ghost-ethereal-rim-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGhostRimColor = { value: GHOST_RIM_COLOR };
    shader.uniforms.uGhostRimStrength = rimUniform;
    shader.fragmentShader =
      `uniform vec3 uGhostRimColor;\nuniform float uGhostRimStrength;\n` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 ghostN = normalize( vNormal );
        vec3 ghostV = normalize( vViewPosition );
        float ghostFresnel = pow( clamp( 1.0 - abs( dot( ghostN, ghostV ) ), 0.0, 1.0 ), 2.35 );
        totalEmissiveRadiance += uGhostRimColor * ghostFresnel * uGhostRimStrength;`
      );
  };
  mat.needsUpdate = true;
}

function createFloorMistRing(): THREE.Mesh {
  const mistGeo = new THREE.RingGeometry(0.36, 0.96, 28);
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0x92eaf8,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(mistGeo, mistMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  ring.name = 'ghost_floor_mist_ring';
  return ring;
}

export class GhostController {
  public readonly root = new THREE.Group();
  private readonly modelHolder = new THREE.Group();
  private readonly baseAnchor = new THREE.Vector3();
  private readonly baseYaw: number;
  private readonly tmpDir = new THREE.Vector3();

  private mixer: THREE.AnimationMixer | null = null;
  private loadedModel: THREE.Object3D | null = null;
  private mistRing: THREE.Mesh | null = null;
  private leftArm: THREE.Object3D | null = null;
  private rightArm: THREE.Object3D | null = null;
  private ribbons: THREE.Object3D[] = [];
  private glowLight: THREE.PointLight | null = null;
  private baseLightIntensity = 1.9;

  private vanishParticles: THREE.Points;
  private particlePos: Float32Array;
  private particleVel: Float32Array;
  private particleMat: THREE.PointsMaterial;
  private particleTex: THREE.CanvasTexture;

  private fadeStates: MaterialFadeState[] = [];
  private rimUniforms: { value: number }[] = [];
  private fadePrepared = false;
  private loaded = false;
  private usingCustomModel = false;
  private disposed = false;

  private elapsed = 0;
  private vanishTimer = -1;
  private vanished = false;
  private isSoftwareGl: boolean;

  constructor(anchorPos: THREE.Vector3, isSoftwareGl = false, initialYaw = Math.PI / 2) {
    this.isSoftwareGl = isSoftwareGl;
    this.baseAnchor.copy(anchorPos);
    this.baseYaw = initialYaw;
    this.root.name = 'ghost_npc_root';
    this.root.position.copy(anchorPos);
    this.modelHolder.rotation.y = initialYaw;
    this.root.add(this.modelHolder);

    // Pre-allocate spectral vanish particle system (zero per-frame allocations)
    this.particlePos = new Float32Array(PARTICLE_COUNT * 3);
    this.particleVel = new Float32Array(PARTICLE_COUNT * 3);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.particlePos, 3));
    this.particleTex = createSoftGlowTexture();
    this.particleMat = new THREE.PointsMaterial({
      size: 0.26,
      map: this.particleTex,
      color: 0xc5f8ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.vanishParticles = new THREE.Points(geom, this.particleMat);
    this.vanishParticles.visible = false;
    this.vanishParticles.frustumCulled = false;
    this.root.add(this.vanishParticles);

    if (!this.isSoftwareGl) {
      this.glowLight = new THREE.PointLight(0xa2f0ff, this.baseLightIntensity, 7.0, 1.7);
      this.glowLight.position.set(0, 1.55, 0.35);
      this.root.add(this.glowLight);
    }

    // Build immediate procedural fallback so the Ghost Room is never empty
    this.buildProceduralGhost();
  }

  public isCustomModelLoaded(): boolean {
    return this.usingCustomModel;
  }

  public getLoadedModel(): THREE.Object3D | null {
    return this.loadedModel;
  }

  public isVanishing(): boolean {
    return this.vanishTimer >= 0 && !this.vanished;
  }

  public isVanished(): boolean {
    return this.vanished;
  }

  public async load(): Promise<void> {
    if (this.loaded || this.disposed) return;
    this.loaded = true;
    THREE.Cache.enabled = true;

    const url = resolveGhostModelUrl();
    try {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(url);

      if (this.disposed || this.vanished) return;
      const loadedRoot = gltf.scene;
      if (!loadedRoot) {
        throw new Error('GLTF scene is empty');
      }

      // Compute Box3 after world matrix update and auto-scale to ~1.95m tall
      loadedRoot.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(loadedRoot);
      const size = new THREE.Vector3();
      box.getSize(size);
      const referenceHeight = size.y > 0.01 ? size.y : Math.max(size.x, size.y, size.z, 1);
      const scale = GHOST_TARGET_HEIGHT / referenceHeight;
      loadedRoot.scale.setScalar(scale);

      // Recompute scaled bounds to center XZ and hover ~0.15m above floor
      loadedRoot.updateMatrixWorld(true);
      const scaledBox = new THREE.Box3().setFromObject(loadedRoot);
      const center = new THREE.Vector3();
      scaledBox.getCenter(center);
      loadedRoot.position.x -= center.x;
      loadedRoot.position.z -= center.z;
      loadedRoot.position.y -= scaledBox.min.y - GHOST_HOVER_CLEARANCE;

      const rimUniforms: { value: number }[] = [];
      loadedRoot.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        child.castShadow = false;
        child.receiveShadow = false;
        child.frustumCulled = false;

        const srcMats = Array.isArray(child.material) ? child.material : [child.material];
        const clonedMats = srcMats.map((srcMat) => {
          const cloned = srcMat.clone();
          if (cloned instanceof THREE.MeshStandardMaterial) {
            cloned.emissive.copy(GHOST_EMISSIVE_COLOR);
            cloned.emissiveIntensity = GHOST_BASE_EMISSIVE_INTENSITY;
            cloned.side = THREE.DoubleSide;
            cloned.transparent = true;
            cloned.opacity = GHOST_BASE_OPACITY;
            cloned.depthWrite = true;
            cloned.roughness = Math.min(cloned.roughness, 0.78);
            const rimUniform = { value: GHOST_BASE_RIM_STRENGTH };
            rimUniforms.push(rimUniform);
            cloned.userData.ghostRimUniform = rimUniform;
            applyEtherealRimShader(cloned, rimUniform);
          } else if (isMaterialFadeable(cloned)) {
            cloned.transparent = true;
            cloned.opacity = GHOST_BASE_OPACITY;
          }
          return cloned;
        });

        child.material = Array.isArray(child.material) ? clonedMats : clonedMats[0];
      });

      // Replace procedural fallback with loaded ghoul.glb and subtle floor mist ring
      this.clearModelHolder();
      this.loadedModel = loadedRoot;
      this.loadedModel.name = 'ghost_ghoul_glb';
      this.modelHolder.add(loadedRoot);
      this.mistRing = createFloorMistRing();
      this.modelHolder.add(this.mistRing);
      this.modelHolder.rotation.y = this.baseYaw;

      this.usingCustomModel = true;
      this.rimUniforms = rimUniforms;
      this.fadePrepared = false;
      this.fadeStates = [];
      this.leftArm = null;
      this.rightArm = null;
      this.ribbons = [];

      // Play embedded idle animation if present
      if (gltf.animations && gltf.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(loadedRoot);
        const clip = gltf.animations[0];
        const action = this.mixer.clipAction(clip);
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.play();
      }
    } catch (err) {
      console.error(`[GhostController] Failed to load ghost model from "${url}":`, err);
    }
  }

  private clearModelHolder(): void {
    this.mixer?.stopAllAction();
    this.mixer = null;
    this.loadedModel = null;
    this.mistRing = null;
    this.leftArm = null;
    this.rightArm = null;
    this.ribbons = [];
    this.rimUniforms = [];
    this.fadeStates = [];
    this.fadePrepared = false;

    while (this.modelHolder.children.length > 0) {
      const child = this.modelHolder.children[0];
      this.modelHolder.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.dispose();
        }
      });
    }
  }

  private buildProceduralGhost(): void {
    this.clearModelHolder();

    const gownMat = new THREE.MeshStandardMaterial({
      color: 0xd9edf2,
      emissive: 0x3b8698,
      emissiveIntensity: 0.65,
      roughness: 0.72,
      metalness: 0.0,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const veilMat = new THREE.MeshStandardMaterial({
      color: 0xc2dfe8,
      emissive: 0x2c6f82,
      emissiveIntensity: 0.55,
      roughness: 0.8,
      metalness: 0.0,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const faceMat = new THREE.MeshStandardMaterial({
      color: 0xe6f4f7,
      emissive: 0x4ca3b8,
      emissiveIntensity: 0.45,
      roughness: 0.6,
      metalness: 0.0,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    });

    const eyeMat = new THREE.MeshBasicMaterial({
      color: 0xbefbff,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });

    const hollowMat = new THREE.MeshBasicMaterial({
      color: 0x0b1a20,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });

    const gownProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 1.38),
      new THREE.Vector2(0.18, 1.32),
      new THREE.Vector2(0.24, 1.12),
      new THREE.Vector2(0.22, 0.88),
      new THREE.Vector2(0.32, 0.56),
      new THREE.Vector2(0.46, 0.28),
      new THREE.Vector2(0.54, 0.08),
    ];
    const gown = new THREE.Mesh(new THREE.LatheGeometry(gownProfile, 20), gownMat);
    gown.position.y = 0.08 + GHOST_HOVER_CLEARANCE;
    this.modelHolder.add(gown);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 18), veilMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.41 + GHOST_HOVER_CLEARANCE;
    this.modelHolder.add(collar);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), faceMat);
    head.scale.set(0.9, 1.12, 0.92);
    head.position.set(0, 1.62 + GHOST_HOVER_CLEARANCE, 0.02);
    this.modelHolder.add(head);

    for (const side of [-1, 1]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), hollowMat);
      socket.scale.set(1.0, 1.25, 0.6);
      socket.position.set(side * 0.058, 1.64 + GHOST_HOVER_CLEARANCE, 0.142);
      this.modelHolder.add(socket);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), eyeMat);
      glint.position.set(side * 0.058, 1.64 + GHOST_HOVER_CLEARANCE, 0.162);
      this.modelHolder.add(glint);
    }

    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.225, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
      veilMat
    );
    hood.position.set(0, 1.64 + GHOST_HOVER_CLEARANCE, -0.02);
    hood.rotation.x = -0.25;
    this.modelHolder.add(hood);

    const backVeil = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.35, 4, 8), veilMat);
    backVeil.position.set(0, 0.98 + GHOST_HOVER_CLEARANCE, -0.21);
    backVeil.rotation.x = 0.08;
    this.modelHolder.add(backVeil);
    this.ribbons.push(backVeil);

    const armGeo = new THREE.CylinderGeometry(0.048, 0.068, 0.62, 10);
    const makeArm = (side: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.2, 1.33 + GHOST_HOVER_CLEARANCE, 0.04);
      const sleeve = new THREE.Mesh(armGeo, gownMat);
      sleeve.position.set(side * 0.06, -0.02, 0.26);
      sleeve.rotation.x = Math.PI * 0.42;
      sleeve.rotation.z = side * -0.18;
      pivot.add(sleeve);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), faceMat);
      hand.scale.set(0.85, 0.65, 1.35);
      hand.position.set(side * 0.12, -0.08, 0.56);
      pivot.add(hand);

      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 6, 12), veilMat);
      cuff.position.set(side * 0.1, -0.06, 0.48);
      pivot.add(cuff);
      return pivot;
    };
    this.leftArm = makeArm(-1);
    this.rightArm = makeArm(1);
    this.modelHolder.add(this.leftArm);
    this.modelHolder.add(this.rightArm);

    const ribbonGeo = new THREE.PlaneGeometry(0.16, 0.72, 2, 5);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const rib = new THREE.Mesh(ribbonGeo, veilMat);
      rib.position.set(
        Math.cos(ang) * 0.36,
        0.42 + GHOST_HOVER_CLEARANCE,
        Math.sin(ang) * 0.36
      );
      rib.rotation.y = -ang + Math.PI / 2;
      this.modelHolder.add(rib);
      this.ribbons.push(rib);
    }

    this.mistRing = createFloorMistRing();
    this.modelHolder.add(this.mistRing);
  }

  private prepareFadeStates(): void {
    if (this.fadePrepared) return;
    this.fadePrepared = true;
    this.fadeStates = [];

    const seen = new Set<THREE.Material>();
    this.modelHolder.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (seen.has(m) || !isMaterialFadeable(m)) continue;
        seen.add(m);
        const rimUniform = m.userData?.ghostRimUniform as { value: number } | undefined;
        this.fadeStates.push({
          mat: m,
          baseOpacity: m.opacity,
          baseTransparent: m.transparent,
          baseDepthWrite: m.depthWrite,
          baseEmissiveIntensity:
            m instanceof THREE.MeshStandardMaterial ? m.emissiveIntensity : undefined,
          rimUniform,
        });
        m.transparent = true;
        m.depthWrite = false;
      }
    });
  }

  public startVanish(): void {
    if (this.vanishTimer >= 0 || this.vanished) return;
    this.prepareFadeStates();
    this.vanishTimer = 0;

    // Seed upward spectral particle burst
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = 0.08 + Math.random() * 0.56;
      this.particlePos[i * 3] = Math.cos(ang) * r;
      this.particlePos[i * 3 + 1] = 0.14 + Math.random() * 1.75;
      this.particlePos[i * 3 + 2] = Math.sin(ang) * r;

      const radial = 0.24 + Math.random() * 0.55;
      this.particleVel[i * 3] = Math.cos(ang) * radial;
      this.particleVel[i * 3 + 1] = 1.15 + Math.random() * 2.1;
      this.particleVel[i * 3 + 2] = Math.sin(ang) * radial;
    }
    const attr = this.vanishParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
    attr.needsUpdate = true;
    this.vanishParticles.visible = true;
    this.particleMat.opacity = 0.96;
  }

  public reset(): void {
    this.vanishTimer = -1;
    this.vanished = false;
    this.elapsed = 0;
    this.root.visible = true;
    this.root.position.copy(this.baseAnchor);
    this.modelHolder.position.set(0, 0, 0);
    this.modelHolder.scale.set(1, 1, 1);
    this.modelHolder.rotation.y = this.baseYaw;
    this.vanishParticles.visible = false;
    this.particleMat.opacity = 0;

    if (this.modelHolder.children.length === 0) {
      this.usingCustomModel = false;
      this.loaded = false;
      this.buildProceduralGhost();
      void this.load();
    } else {
      for (const s of this.fadeStates) {
        s.mat.opacity = s.baseOpacity;
        s.mat.transparent = s.baseTransparent;
        s.mat.depthWrite = s.baseDepthWrite;
        if (s.mat instanceof THREE.MeshStandardMaterial && s.baseEmissiveIntensity !== undefined) {
          s.mat.emissiveIntensity = s.baseEmissiveIntensity;
        }
        if (s.rimUniform) {
          s.rimUniform.value = GHOST_BASE_RIM_STRENGTH;
        }
      }
    }

    if (this.glowLight) {
      this.glowLight.intensity = this.baseLightIntensity;
    }
  }

  public update(dt: number, playerPos: THREE.Vector3): void {
    if (this.disposed || this.vanished) return;
    this.elapsed += dt;

    if (this.mixer) {
      this.mixer.update(dt);
    }

    // Gentle floating bob while idle
    const hoverY = Math.sin(this.elapsed * 1.9) * 0.08 + 0.04;
    if (this.vanishTimer < 0) {
      this.modelHolder.position.y = hoverY;
    }

    // Smoothly turn to face the player entering the Ghost Room
    this.tmpDir.set(
      playerPos.x - this.root.position.x,
      0,
      playerPos.z - this.root.position.z
    );
    if (this.tmpDir.lengthSq() > 0.04) {
      const targetYaw = Math.atan2(this.tmpDir.x, this.tmpDir.z);
      let diff = targetYaw - this.modelHolder.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.modelHolder.rotation.y += diff * Math.min(1, dt * 3.0);
    }

    // Gentle ethereal pulse on rim lighting & aura light while idle
    if (this.vanishTimer < 0) {
      const pulse = 0.88 + Math.sin(this.elapsed * 2.8) * 0.14;
      for (const u of this.rimUniforms) {
        u.value = GHOST_BASE_RIM_STRENGTH * pulse;
      }
      if (this.glowLight) {
        this.glowLight.intensity = this.baseLightIntensity * pulse;
      }
    }

    if (this.leftArm && this.rightArm) {
      const sway = Math.sin(this.elapsed * 2.3) * 0.09;
      this.leftArm.rotation.x = sway;
      this.rightArm.rotation.x = -sway * 0.85;
    }
    for (let i = 0; i < this.ribbons.length; i++) {
      this.ribbons[i].rotation.z = Math.sin(this.elapsed * 2.4 + i * 1.1) * 0.08;
    }
    if (this.mistRing) {
      this.mistRing.rotation.z = this.elapsed * 0.65;
    }

    // Smooth opacity fade-out, upward drift, particle burst, then full scene removal
    if (this.vanishTimer >= 0) {
      this.vanishTimer += dt;
      const t = Math.min(1, this.vanishTimer / VANISH_DURATION);
      const fade = 1 - t;
      const smoothFade = fade * fade;

      this.modelHolder.position.y = hoverY + t * 1.45;
      this.modelHolder.scale.set(1 + t * 0.14, 1 + t * 0.18, 1 + t * 0.14);

      for (const s of this.fadeStates) {
        s.mat.opacity = s.baseOpacity * smoothFade;
        if (s.mat instanceof THREE.MeshStandardMaterial && s.baseEmissiveIntensity !== undefined) {
          s.mat.emissiveIntensity = s.baseEmissiveIntensity * smoothFade;
        }
        if (s.rimUniform) {
          s.rimUniform.value = GHOST_BASE_RIM_STRENGTH * smoothFade;
        }
      }
      if (this.glowLight) {
        this.glowLight.intensity = this.baseLightIntensity * smoothFade;
      }

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        this.particlePos[i * 3] += this.particleVel[i * 3] * dt;
        this.particlePos[i * 3 + 1] += this.particleVel[i * 3 + 1] * dt;
        this.particlePos[i * 3 + 2] += this.particleVel[i * 3 + 2] * dt;
        this.particleVel[i * 3] *= 0.985;
        this.particleVel[i * 3 + 2] *= 0.985;
      }
      const attr = this.vanishParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      attr.needsUpdate = true;
      this.particleMat.opacity = Math.max(0, 1 - t * 1.05);

      if (t >= 1) {
        this.vanished = true;
        this.vanishParticles.visible = false;
        // Remove ghoul.glb completely from the scene graph so it cannot be re-triggered
        this.clearModelHolder();
        this.root.visible = false;
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.clearModelHolder();
    this.vanishParticles.geometry.dispose();
    this.particleMat.dispose();
    this.particleTex.dispose();
  }
}
