import * as THREE from 'three';
import { ROOF_YARD_LIFT } from './houseLayout';
import { MaterialLibrary } from './textures';
import { DoorDef, ItemType } from './types';

/**
 * Creates a composite 3D model for each collectible escape & survival item.
 */
export function buildItemMesh(item: ItemType, mats: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x9aa2ab,
    roughness: 0.32,
    metalness: 0.85,
  });
  const redIronMat = new THREE.MeshStandardMaterial({
    color: 0x8a251f,
    roughness: 0.44,
    metalness: 0.65,
  });

  if (item === 'crowbar') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 8), redIronMat);
    const hook = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.014, 8, 12, Math.PI * 1.15),
      redIronMat
    );
    hook.position.set(0.045, 0.21, 0);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.016, 0.032), steelMat);
    tip.position.set(0, -0.22, 0);
    tip.rotation.z = 0.3;
    group.add(shaft, hook, tip);
  } else if (item === 'fuse') {
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.12, 12),
      new THREE.MeshStandardMaterial({
        color: 0xaad4ff,
        roughness: 0.15,
        metalness: 0.1,
        transparent: true,
        opacity: 0.72,
      })
    );
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.025, 12), mats.brass);
    capTop.position.y = 0.065;
    const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.025, 12), mats.brass);
    capBot.position.y = -0.065;
    const filament = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.11, 6),
      new THREE.MeshStandardMaterial({
        color: 0xffaa44,
        emissive: 0xff7722,
        emissiveIntensity: 1.5,
      })
    );
    group.add(glass, capTop, capBot, filament);
  } else if (item === 'spark_plug') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.06, 6), steelMat);
    const ceramic = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.015, 0.075, 10),
      new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.25 })
    );
    ceramic.position.y = 0.065;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.035, 8), mats.brass);
    tip.position.y = -0.04;
    group.add(body, ceramic, tip);
  } else if (item === 'railway_lever') {
    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.028, 0.09), mats.rustedMetal);
    basePlate.position.y = -0.17;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.34, 10), steelMat);
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.022, 0.09, 10),
      new THREE.MeshStandardMaterial({ color: 0xa62a24, roughness: 0.45 })
    );
    grip.position.y = 0.18;
    group.add(basePlate, shaft, grip);
  } else if (item === 'tranquilizer_gun') {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.055), mats.woodDark);
    grip.position.set(0, -0.055, 0.07);
    grip.rotation.x = 0.28;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.046, 0.22), steelMat);
    frame.position.set(0, 0.01, -0.01);
    const suppressor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.22, 12),
      mats.fabricDark
    );
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.026, -0.18);
    const dartTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.11, 10),
      new THREE.MeshStandardMaterial({
        color: 0x4de6ff,
        emissive: 0x1aa3c4,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      })
    );
    dartTube.rotation.x = Math.PI / 2;
    dartTube.position.set(0, 0.044, -0.03);
    group.add(grip, frame, suppressor, dartTube);
  } else if (item === 'dart') {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.14, 10),
      new THREE.MeshStandardMaterial({
        color: 0x3ec5d6,
        emissive: 0x166470,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      })
    );
    const needle = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.04, 8), steelMat);
    needle.position.y = 0.09;
    const fin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.01, 0.035, 8),
      new THREE.MeshStandardMaterial({ color: 0xb82e2e, roughness: 0.45 })
    );
    fin.position.y = -0.085;
    group.add(body, needle, fin);
  } else if (item === 'bolt_cutters') {
    const jawL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.09, 0.02), steelMat);
    jawL.position.set(-0.022, 0.14, 0);
    jawL.rotation.z = -0.22;
    const jawR = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.09, 0.02), steelMat);
    jawR.position.set(0.022, 0.14, 0);
    jawR.rotation.z = 0.22;
    const pivotBolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.026, 8),
      mats.rustedMetal
    );
    pivotBolt.rotation.x = Math.PI / 2;
    pivotBolt.position.y = 0.08;
    const handleL = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.26, 8), redIronMat);
    handleL.position.set(-0.04, -0.06, 0);
    handleL.rotation.z = 0.14;
    const handleR = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.26, 8), redIronMat);
    handleR.position.set(0.04, -0.06, 0);
    handleR.rotation.z = -0.14;
    group.add(jawL, jawR, pivotBolt, handleL, handleR);
  } else if (item === 'gasoline_can') {
    const jerry = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.13), redIronMat);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.208, 0.04, 0.136), mats.rustedMetal);
    rib.position.y = -0.02;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.035), redIronMat);
    handle.position.set(-0.02, 0.16, 0);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.07, 8), mats.brass);
    spout.position.set(0.065, 0.165, 0);
    spout.rotation.z = -0.35;
    group.add(jerry, rib, handle, spout);
  } else if (item === 'bandage') {
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.085, 14),
      new THREE.MeshStandardMaterial({ color: 0xe6e3da, roughness: 0.85 })
    );
    roll.rotation.z = Math.PI / 2;
    const crossH = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.012, 0.01),
      new THREE.MeshStandardMaterial({ color: 0xb62828, roughness: 0.5 })
    );
    crossH.position.set(0, 0.043, 0);
    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.036, 0.01),
      new THREE.MeshStandardMaterial({ color: 0xb62828, roughness: 0.5 })
    );
    crossV.rotation.x = Math.PI / 2;
    crossV.position.set(0, 0.043, 0);
    group.add(roll, crossH, crossV);
  } else if (item === 'glass_bottle') {
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x3b6e4c,
      roughness: 0.14,
      metalness: 0.15,
      transparent: true,
      opacity: 0.82,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.044, 0.16, 12), glassMat);
    body.position.y = -0.02;
    const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.042, 0.055, 12), glassMat);
    shoulder.position.y = 0.085;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.075, 10), glassMat);
    neck.position.y = 0.145;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.014, 0.022, 8), mats.woodTrim);
    cork.position.y = 0.185;
    group.add(body, shoulder, neck, cork);
  } else if (item === 'brick') {
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0x7d3225,
      roughness: 0.92,
      metalness: 0.05,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.078, 0.095), brickMat);
    const mortar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.08, 8), mats.concrete);
    mortar1.position.x = -0.045;
    const mortar2 = mortar1.clone();
    mortar2.position.x = 0.045;
    group.add(body, mortar1, mortar2);
  } else if (item === 'tin_can') {
    const tinMat = new THREE.MeshStandardMaterial({
      color: 0x9aa2a8,
      roughness: 0.34,
      metalness: 0.88,
    });
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.125, 14), tinMat);
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.078, 14),
      new THREE.MeshStandardMaterial({ color: 0x7a2b22, roughness: 0.72 })
    );
    const rimTop = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.004, 6, 14), tinMat);
    rimTop.rotation.x = Math.PI / 2;
    rimTop.position.y = 0.062;
    group.add(can, label, rimTop);
  } else if (item === 'medkit') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.14, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xebe7de, roughness: 0.65, metalness: 0.08 })
    );
    const crossMat = new THREE.MeshStandardMaterial({ color: 0xb92626, roughness: 0.45 });
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.024, 0.086), crossMat);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.08, 0.086), crossMat);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.024, 0.03), mats.rustedMetal);
    handle.position.y = 0.082;
    group.add(box, crossH, crossV, handle);
  } else if (item === 'adrenaline_shot') {
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.13, 12),
      new THREE.MeshStandardMaterial({
        color: 0x7be06b,
        emissive: 0x268222,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.03, 10), redIronMat);
    cap.position.y = -0.075;
    const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.055, 6), steelMat);
    needle.position.y = 0.09;
    group.add(barrel, cap, needle);
  } else if (item === 'ghost_teddy') {
    const plushMat = new THREE.MeshStandardMaterial({
      color: 0x8d6b52,
      roughness: 0.94,
      metalness: 0.0,
    });
    const stitchMat = new THREE.MeshStandardMaterial({
      color: 0xcab093,
      roughness: 0.9,
      metalness: 0.0,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0x5da9b8,
      emissive: 0x1b4652,
      emissiveIntensity: 0.45,
      roughness: 0.72,
    });
    const buttonMat = new THREE.MeshBasicMaterial({ color: 0x121518 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), plushMat);
    body.scale.set(0.95, 1.12, 0.85);
    body.position.y = -0.02;
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), stitchMat);
    belly.position.set(0, -0.025, 0.052);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), plushMat);
    head.position.set(0, 0.13, 0.005);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), stitchMat);
    snout.position.set(0, 0.115, 0.074);
    const earL = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), plushMat);
    earL.position.set(-0.072, 0.195, 0);
    const earR = earL.clone();
    earR.position.x = 0.072;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), buttonMat);
    eyeL.position.set(-0.032, 0.145, 0.08);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.032;
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 6, 12), ribbonMat);
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.set(0, 0.058, 0);
    const armL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), plushMat);
    armL.scale.set(0.8, 1.4, 0.8);
    armL.position.set(-0.1, 0.01, 0.03);
    armL.rotation.z = 0.45;
    const armR = armL.clone();
    armR.position.x = 0.1;
    armR.rotation.z = -0.45;
    const legL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), plushMat);
    legL.scale.set(0.85, 1.25, 1.1);
    legL.position.set(-0.055, -0.125, 0.045);
    const legR = legL.clone();
    legR.position.x = 0.055;
    group.add(body, belly, head, snout, earL, earR, eyeL, eyeR, ribbon, armL, armR, legL, legR);
  } else {
    // Master Key, Start Room Key, Rusty Key, Gun Cabinet Key, Basement Secret Key, or Skeleton Key
    const keyMat =
      item === 'master_key'
        ? mats.brass
        : item === 'start_room_key'
          ? new THREE.MeshStandardMaterial({
              color: 0xe6b865,
              emissive: 0x3b2609,
              emissiveIntensity: 0.45,
              roughness: 0.28,
              metalness: 0.88,
            })
          : item === 'rusty_key'
            ? redIronMat
            : item === 'basement_secret_key'
              ? new THREE.MeshStandardMaterial({ color: 0x62b886, roughness: 0.34, metalness: 0.86 })
              : item === 'skeleton_key'
                ? new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.3, metalness: 0.9 })
                : steelMat;
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 8, 16), keyMat);
    bow.position.y = -0.07;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.11, 8), keyMat);
    shaft.position.y = 0.01;
    const teeth1 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.014, 0.008), keyMat);
    teeth1.position.set(0.013, 0.055, 0);
    const teeth2 = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.012, 0.008), keyMat);
    teeth2.position.set(0.01, 0.032, 0);
    group.add(bow, shaft, teeth1, teeth2);
  }

  group.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
    }
  });
  return group;
}

export interface FirstPersonRig {
  root: THREE.Group;
  handItemPivot: THREE.Group;
  tranqPivot: THREE.Group;
  gunAnchor: THREE.Group;
  muzzleFlash: THREE.Mesh;
  muzzleLight: THREE.PointLight;
}

/**
 * Builds the first-person right-hand held item & Tranquilizer Pistol rig (no handheld flashlight).
 */
export function buildFirstPersonRig(mats: MaterialLibrary): FirstPersonRig {
  const root = new THREE.Group();

  const handItemPivot = new THREE.Group();
  handItemPivot.position.set(0.31, -0.25, -0.46);
  handItemPivot.rotation.set(0.18, -0.35, 0.12);
  root.add(handItemPivot);

  const tranqPivot = new THREE.Group();
  tranqPivot.position.set(0.24, -0.22, -0.42);
  tranqPivot.visible = false;

  const gunAnchor = new THREE.Group();
  const gunMesh = buildItemMesh('tranquilizer_gun', mats);
  gunMesh.scale.setScalar(1.32);
  gunAnchor.add(gunMesh);
  tranqPivot.add(gunAnchor);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 10),
    new THREE.MeshBasicMaterial({
      color: 0x73ecff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    })
  );
  muzzleFlash.scale.set(1, 1, 2.0);
  muzzleFlash.position.set(0, 0.032, -0.44);
  muzzleFlash.visible = false;
  tranqPivot.add(muzzleFlash);

  const muzzleLight = new THREE.PointLight(0x6fe8ff, 0, 8, 2);
  muzzleLight.position.set(0, 0.04, -0.48);
  tranqPivot.add(muzzleLight);
  root.add(tranqPivot);

  return {
    root,
    handItemPivot,
    tranqPivot,
    gunAnchor,
    muzzleFlash,
    muzzleLight,
  };
}

export interface DoorObject {
  def: DoorDef;
  pivot: THREE.Group;
  hitMesh: THREE.Mesh;
  plankMeshes: THREE.Mesh[];
  padlockMesh?: THREE.Group;
  deadboltMesh?: THREE.Mesh;
  chainMesh?: THREE.Mesh;
  openRatio: number;
  targetOpen: number;
}

/**
 * Builds an articulated door, underground tunnel gate, roof hatch, or yard rusted gate.
 */
export function buildDoorAssembly(
  def: DoorDef,
  mats: MaterialLibrary
): { container: THREE.Group; doorObj: DoorObject } {
  const container = new THREE.Group();

  const pivot = new THREE.Group();
  pivot.position.set(def.hingeX, def.hingeY, def.hingeZ);
  container.add(pivot);

  const w = def.width;
  const h = def.height;
  const thick = 0.075;

  const leaf = new THREE.Group();
  if (def.axis === 'x') {
    leaf.position.set(def.dir * (w / 2), h / 2, 0);
  } else {
    leaf.position.set(0, h / 2, def.dir * (w / 2));
    leaf.rotation.y = Math.PI / 2;
  }
  pivot.add(leaf);

  let hitMesh: THREE.Mesh;

  if (def.isTrainGate || def.isYardGate) {
    hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, thick),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    leaf.add(hitMesh);

    const barCount = def.isYardGate ? 9 : 7;
    for (let i = 0; i < barCount; i++) {
      const bx = -w * 0.44 + (i / (barCount - 1)) * (w * 0.88);
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, h, 8),
        mats.rustedMetal
      );
      bar.position.set(bx, 0, 0);
      bar.castShadow = true;
      leaf.add(bar);
    }
    const crossTop = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.06), mats.rustedMetal);
    crossTop.position.y = h * 0.34;
    const crossBot = crossTop.clone();
    crossBot.position.y = -h * 0.34;
    leaf.add(crossTop, crossBot);
  } else if (def.isRoofHatch) {
    hitMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, thick * 1.3), mats.metalSiding);
    hitMesh.castShadow = true;
    hitMesh.receiveShadow = true;
    leaf.add(hitMesh);

    for (let r = -3; r <= 3; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.07, thick * 1.6), mats.fabricDark);
      rib.position.set(0, r * (h * 0.12), 0);
      leaf.add(rib);
    }
  } else if (def.isExecutionDoor) {
    hitMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, thick * 1.35), mats.rustedMetal);
    hitMesh.castShadow = true;
    hitMesh.receiveShadow = true;
    leaf.add(hitMesh);

    const frameRim = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.88, h * 0.88, thick * 1.55),
      mats.fabricDark
    );
    leaf.add(frameRim);

    // Barred peephole slit at eye level
    const slitBg = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.22, thick * 1.75),
      new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.9 })
    );
    slitBg.position.set(0, 0.42, 0);
    leaf.add(slitBg);
    for (let b = -1; b <= 1; b++) {
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.24, 6),
        mats.rustedMetal
      );
      bar.position.set(b * 0.11, 0.42, 0);
      leaf.add(bar);
    }
    const ironHandle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.08), mats.rustedMetal);
    ironHandle.position.set(w * 0.36, -0.05, thick);
    leaf.add(ironHandle);
  } else if (def.isBasementSecretDoor) {
    hitMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, thick * 1.25), mats.woodDark);
    hitMesh.castShadow = true;
    hitMesh.receiveShadow = true;
    leaf.add(hitMesh);

    for (const bandY of [-h * 0.28, 0.04, h * 0.3]) {
      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.94, 0.11, thick * 1.48),
        mats.rustedMetal
      );
      strap.position.y = bandY;
      leaf.add(strap);
    }

    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.32, thick * 1.55),
      mats.brass
    );
    plate.position.set(w * 0.34, -0.04, 0);
    leaf.add(plate);
  } else {
    hitMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, thick), mats.woodDark);
    hitMesh.castShadow = true;
    hitMesh.receiveShadow = true;
    leaf.add(hitMesh);

    const trimTop = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, h * 0.34, thick + 0.018),
      mats.woodTrim
    );
    trimTop.position.set(0, h * 0.22, 0);
    const trimBot = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, h * 0.34, thick + 0.018),
      mats.woodTrim
    );
    trimBot.position.set(0, -h * 0.22, 0);
    leaf.add(trimTop, trimBot);

    const knobOffset = w * 0.38;
    const knob1 = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), mats.brass);
    knob1.position.set(knobOffset, -0.05, thick / 2 + 0.04);
    const knob2 = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), mats.brass);
    knob2.position.set(knobOffset, -0.05, -thick / 2 - 0.04);
    leaf.add(knob1, knob2);
  }

  const plankMeshes: THREE.Mesh[] = [];
  const plankCount = def.planksCount ?? 0;
  for (let i = 0; i < plankCount; i++) {
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.26, 0.16, 0.045),
      mats.woodTrim
    );
    plank.position.set(0, i === 0 ? 0.32 : -0.32, -thick / 2 - 0.035);
    plank.rotation.z = i === 0 ? 0.09 : -0.08;
    plank.castShadow = true;
    leaf.add(plank);
    plankMeshes.push(plank);
  }

  let padlockMesh: THREE.Group | undefined;
  let deadboltMesh: THREE.Mesh | undefined;
  let chainMesh: THREE.Mesh | undefined;
  if (def.isFrontExit) {
    const knobOffset = w * 0.38;
    deadboltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.045), mats.brass);
    deadboltMesh.position.set(knobOffset - 0.08, 0.14, -thick / 2 - 0.035);
    leaf.add(deadboltMesh);
  } else if (def.isYardGate) {
    chainMesh = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 16), mats.rustedMetal);
    chainMesh.position.set(w * 0.42, 0.02, 0.04);
    leaf.add(chainMesh);

    padlockMesh = new THREE.Group();
    padlockMesh.position.set(w * 0.42, -0.14, 0.06);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.055), mats.rustedMetal);
    const shackle = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.011, 8, 12, Math.PI),
      mats.brass
    );
    shackle.position.y = 0.07;
    padlockMesh.add(body, shackle);
    leaf.add(padlockMesh);
  } else if (def.isYardShedDoor) {
    padlockMesh = new THREE.Group();
    padlockMesh.position.set(w * 0.36, -0.12, -thick / 2 - 0.05);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.05), mats.rustedMetal);
    const shackle = new THREE.Mesh(
      new THREE.TorusGeometry(0.036, 0.01, 8, 12, Math.PI),
      mats.rustedMetal
    );
    shackle.position.y = 0.06;
    padlockMesh.add(body, shackle);
    leaf.add(padlockMesh);
  } else if (def.isBasementSecretDoor) {
    padlockMesh = new THREE.Group();
    padlockMesh.position.set(w * 0.34, -0.14, thick / 2 + 0.055);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.055), mats.brass);
    const shackle = new THREE.Mesh(
      new THREE.TorusGeometry(0.04, 0.011, 8, 12, Math.PI),
      mats.rustedMetal
    );
    shackle.position.y = 0.07;
    padlockMesh.add(body, shackle);
    leaf.add(padlockMesh);
  }

  const jambH = h + 0.06;
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.1, jambH, 0.3), mats.woodTrim);
  const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.1, jambH, 0.3), mats.woodTrim);
  if (def.axis === 'x') {
    jambL.position.set(def.hingeX, def.hingeY + jambH / 2, def.hingeZ);
    jambR.position.set(def.hingeX + def.dir * w, def.hingeY + jambH / 2, def.hingeZ);
  } else {
    jambL.rotation.y = Math.PI / 2;
    jambR.rotation.y = Math.PI / 2;
    jambL.position.set(def.hingeX, def.hingeY + jambH / 2, def.hingeZ);
    jambR.position.set(def.hingeX, def.hingeY + jambH / 2, def.hingeZ + def.dir * w);
  }
  container.add(jambL, jambR);

  return {
    container,
    doorObj: {
      def,
      pivot,
      hitMesh,
      plankMeshes,
      padlockMesh,
      deadboltMesh,
      chainMesh,
      openRatio: 0,
      targetOpen: 0,
    },
  };
}

export interface TrainRailcarObject {
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  placeholderGroup: THREE.Group;
  customModelAnchor: THREE.Group;
  sparkPlugMesh: THREE.Group;
  gasCapGlow: THREE.Mesh;
  leverPivot: THREE.Group;
  mountedLever: THREE.Group;
  headLight: THREE.SpotLight;
}

/**
 * Builds the Underground Maintenance Railcar & Extended Railway Tracks along the X axis.
 */
export function buildTrainRailcar(mats: MaterialLibrary): TrainRailcarObject {
  const root = new THREE.Group();

  // Steel tracks & wooden sleepers extending across the full subway tunnel (-37.8..-10.4 world X)
  for (let rx = -12.6; rx <= 14.4; rx += 0.9) {
    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 1.95), mats.woodDark);
    sleeper.position.set(rx, 0.04, 0);
    sleeper.receiveShadow = true;
    root.add(sleeper);
  }
  for (const rz of [-0.68, 0.68]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(27.2, 0.09, 0.09), mats.rustedMetal);
    rail.position.set(0.9, 0.11, rz);
    root.add(rail);
  }

  const customModelAnchor = new THREE.Group();
  root.add(customModelAnchor);

  const placeholderGroup = new THREE.Group();
  root.add(placeholderGroup);

  // Fallback flatbed & chassis (hidden automatically once /models/train.fbx finishes loading)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 1.65), mats.rustedMetal);
  deck.position.y = 0.56;
  deck.castShadow = true;
  deck.receiveShadow = true;
  placeholderGroup.add(deck);

  for (const wx of [-2.2, 0, 2.2]) {
    for (const wz of [-0.68, 0.68]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 14), mats.fabricDark);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.34, wz);
      placeholderGroup.add(wheel);
    }
  }

  const motorBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 1.05, 1.35),
    new THREE.MeshStandardMaterial({ color: 0x4b2f21, roughness: 0.68, metalness: 0.42 })
  );
  motorBox.position.set(-1.9, 1.22, 0);
  motorBox.castShadow = true;
  placeholderGroup.add(motorBox);

  // Generous invisible raycast collider covering the full train locomotive
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 2.35, 2.05),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, 1.22, 0);
  root.add(hitMesh);

  // Interactive train escape attachments positioned beside cab & engine bay
  const leverPivot = new THREE.Group();
  leverPivot.position.set(1.4, 1.48, 0.92);
  const mountedLever = buildItemMesh('railway_lever', mats);
  mountedLever.position.set(0, 0.14, 0);
  mountedLever.visible = false;
  leverPivot.add(mountedLever);
  root.add(leverPivot);

  const sparkPlugMesh = buildItemMesh('spark_plug', mats);
  sparkPlugMesh.scale.setScalar(1.65);
  sparkPlugMesh.position.set(-1.6, 1.48, 0.92);
  sparkPlugMesh.visible = false;
  root.add(sparkPlugMesh);

  const gasCapGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.14, 10),
    new THREE.MeshStandardMaterial({
      color: 0xb8382e,
      emissive: 0x7a1f16,
      emissiveIntensity: 0.85,
    })
  );
  gasCapGlow.position.set(-2.2, 1.32, -0.92);
  gasCapGlow.visible = false;
  root.add(gasCapGlow);

  const headLight = new THREE.SpotLight(0xffe7a8, 0, 24, Math.PI / 4.2, 0.55);
  headLight.position.set(-3.55, 1.55, 0);
  const hlTarget = new THREE.Object3D();
  hlTarget.position.set(-12.5, 0.6, 0);
  root.add(headLight, hlTarget);
  headLight.target = hlTarget;

  return {
    root,
    hitMesh,
    placeholderGroup,
    customModelAnchor,
    sparkPlugMesh,
    gasCapGlow,
    leverPivot,
    mountedLever,
    headLight,
  };
}

export interface GuardDogObject {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  tailMesh: THREE.Mesh;
  hitColliderMesh: THREE.Mesh;
  isDead: boolean;
  isBarking: boolean;
  barkAnimTimer: number;
  barkCooldown: number;
}

/**
 * Builds the chained 3D Guard Dog near the Backyard Shed / Yard Exit Gate.
 */
export function buildGuardDogRig(mats: MaterialLibrary): GuardDogObject {
  const root = new THREE.Group();

  const furDark = new THREE.MeshStandardMaterial({ color: 0x1b191a, roughness: 0.88 });
  const furTan = new THREE.MeshStandardMaterial({ color: 0x724f31, roughness: 0.85 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xffb84d,
    emissive: 0xff6e1a,
    emissiveIntensity: 2.0,
  });

  // Ground contact shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 18),
    new THREE.MeshBasicMaterial({
      map: mats.contactShadowTex,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.82), furDark);
  torso.position.set(0, 0.46, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.34), furTan);
  chest.position.set(0, 0.47, 0.25);
  bodyGroup.add(chest);

  // 4 Legs
  const legCoords: [number, number][] = [
    [-0.14, 0.28],
    [0.14, 0.28],
    [-0.14, -0.28],
    [0.14, -0.28],
  ];
  for (const [lx, lz] of legCoords) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.36, 8), furDark);
    leg.position.set(lx, 0.18, lz);
    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.11), furTan);
    paw.position.set(lx, 0.025, lz + 0.02);
    bodyGroup.add(leg, paw);
  }

  // Collar + metal chain ring
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.028, 8, 14),
    new THREE.MeshStandardMaterial({ color: 0x7c1d18, roughness: 0.5 })
  );
  collar.position.set(0, 0.62, 0.4);
  collar.rotation.x = 0.4;
  bodyGroup.add(collar);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.68, 0.45);
  bodyGroup.add(headGroup);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.32), furDark);
  skull.position.set(0, 0.05, 0.08);
  const snoutTop = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.2), furTan);
  snoutTop.position.set(0, 0.01, 0.28);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.05), mats.fabricDark);
  nose.position.set(0, 0.04, 0.38);

  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 6), furDark);
  earL.position.set(-0.1, 0.22, 0.04);
  earL.rotation.z = 0.25;
  const earR = earL.clone();
  earR.position.x = 0.1;
  earR.rotation.z = -0.25;

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), eyeMat);
  eyeL.position.set(-0.075, 0.1, 0.23);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.075;

  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.04, 0.14);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.18), furTan);
  jaw.position.set(0, -0.02, 0.09);
  jawGroup.add(jaw);

  headGroup.add(skull, snoutTop, nose, earL, earR, eyeL, eyeR, jawGroup);

  const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.32, 6), furDark);
  tailMesh.position.set(0, 0.64, -0.46);
  tailMesh.rotation.x = -0.65;
  bodyGroup.add(tailMesh);

  // Invisible raycast target for Tranquilizer Pistol
  const hitColliderMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.95, 1.35),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitColliderMesh.position.set(0, 0.48, 0.05);
  root.add(hitColliderMesh);

  return {
    root,
    bodyGroup,
    headGroup,
    jawGroup,
    tailMesh,
    hitColliderMesh,
    isDead: false,
    isBarking: false,
    barkAnimTimer: 0,
    barkCooldown: 0,
  };
}

export interface HorrorPaintingObject {
  id: string;
  group: THREE.Group;
  pupils: THREE.Mesh[];
  worldPos: THREE.Vector3;
  facingNormal: THREE.Vector3;
  floorY: number;
  w: number;
  h: number;
  rotY: number;
  initialPos: THREE.Vector3;
  falling: boolean;
  fallen: boolean;
  velY: number;
  rotVelX: number;
  rotVelZ: number;
  eyeBaseX: number;
  eyeBaseY: number;
}

/**
 * Builds an ornate framed weathered Victorian oil painting with eye-tracking pupils.
 */
export function buildHorrorPainting(
  tex: THREE.CanvasTexture,
  width: number,
  height: number,
  mats: MaterialLibrary,
  hasTrackingEyes: boolean
): HorrorPaintingObject {
  const group = new THREE.Group();

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.16, height + 0.16, 0.052),
    mats.woodDark
  );
  frame.castShadow = true;
  group.add(frame);

  const giltMat = new THREE.MeshStandardMaterial({
    color: 0x6b532b,
    roughness: 0.54,
    metalness: 0.64,
  });
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.065, height + 0.065, 0.058),
    giltMat
  );
  group.add(trim);

  const canvas = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.82,
      metalness: 0.02,
    })
  );
  canvas.position.z = 0.031;
  group.add(canvas);

  const eyeBaseY = height * 0.11;
  const eyeBaseX = width * 0.072;
  const pupils: THREE.Mesh[] = [];
  if (hasTrackingEyes) {
    const pupilMat = new THREE.MeshStandardMaterial({
      color: 0xe6dec2,
      emissive: 0xffe49e,
      emissiveIntensity: 0.65,
      roughness: 0.28,
    });
    for (const sx of [-1, 1]) {
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), pupilMat);
      pupil.position.set(sx * eyeBaseX, eyeBaseY, 0.035);
      group.add(pupil);
      pupils.push(pupil);
    }
  }

  return {
    id: '',
    group,
    pupils,
    worldPos: new THREE.Vector3(),
    facingNormal: new THREE.Vector3(0, 0, 1),
    floorY: 0,
    w: width,
    h: height,
    rotY: 0,
    initialPos: new THREE.Vector3(),
    falling: false,
    fallen: false,
    velY: 0,
    rotVelX: 0,
    rotVelZ: 0,
    eyeBaseX,
    eyeBaseY,
  };
}

export interface FreightLiftObject {
  root: THREE.Group;
  cabGroup: THREE.Group;
  counterweightGroup: THREE.Group;
  pulleyWheelL: THREE.Group;
  pulleyWheelR: THREE.Group;
  cabLeverPivot: THREE.Group;
  roofCallLeverPivot: THREE.Group;
  yardCallLeverPivot: THREE.Group;
  rooftopGateGroup: THREE.Group;
  yardGateGroup: THREE.Group;
  hitMeshes: THREE.Mesh[];
}

/**
 * Builds the Rooftop-to-Backyard Steel Freight Elevator / Pulley Lift Machine.
 */
export function buildFreightLift(mats: MaterialLibrary): FreightLiftObject {
  const root = new THREE.Group();
  root.position.set(ROOF_YARD_LIFT.x, 0, ROOF_YARD_LIFT.z);

  const shaftTop = ROOF_YARD_LIFT.topY + 3.25;
  const hw = ROOF_YARD_LIFT.halfW;
  const hd = ROOF_YARD_LIFT.halfD;

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0x9b7a38,
    roughness: 0.44,
    metalness: 0.72,
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0x9e2a22,
    roughness: 0.55,
    metalness: 0.2,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x2a2d33,
    roughness: 0.5,
    metalness: 0.78,
  });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd796,
    emissive: 0xff9f3b,
    emissiveIntensity: 1.75,
    roughness: 0.25,
  });

  // 1. Backyard concrete landing pad + threshold ramp
  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.08, 3.6), mats.concrete);
  pad.position.set(0, 0.03, -0.5);
  pad.receiveShadow = true;
  root.add(pad);

  // 2. Four vertical structural I-beam corner towers + horizontal side struts
  for (const cx of [-hw - 0.05, hw + 0.05]) {
    for (const cz of [-hd - 0.05, hd + 0.05]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.14, shaftTop, 0.14), mats.rustedMetal);
      col.position.set(cx, shaftTop * 0.5, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      root.add(col);
    }
  }

  for (let y = 1.6; y <= shaftTop - 1.2; y += 2.25) {
    for (const sx of [-hw - 0.06, hw + 0.06]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, hd * 2 + 0.16), mats.rustedMetal);
      strut.position.set(sx, y, 0);
      root.add(strut);
    }
    if (y <= ROOF_YARD_LIFT.topY - 0.9) {
      const southBar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.1, 0.07, 0.06), mats.rustedMetal);
      southBar.position.set(0, y, hd + 0.06);
      root.add(southBar);
    }
    if (y >= 2.35) {
      const northBar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.1, 0.07, 0.06), mats.rustedMetal);
      northBar.position.set(0, y, -hd - 0.06);
      root.add(northBar);
    }
  }

  // 3. Top Pulley Gantry Frame & Spinning Sheave Wheels
  const gantryDeck = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.34, 0.16, hd * 2 + 0.34), mats.rustedMetal);
  gantryDeck.position.set(0, shaftTop, 0);
  gantryDeck.castShadow = true;
  root.add(gantryDeck);

  const crossAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, hw * 2 + 0.2, 10), mats.fabricDark);
  crossAxle.rotation.z = Math.PI / 2;
  crossAxle.position.set(0, shaftTop + 0.34, 0);
  root.add(crossAxle);

  const makePulleyWheel = (px: number): THREE.Group => {
    const wg = new THREE.Group();
    wg.position.set(px, shaftTop + 0.34, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 18), mats.rustedMetal);
    rim.rotation.y = Math.PI / 2;
    wg.add(rim);
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.62, 0.04), mats.rustedMetal);
      spoke.rotation.x = (i * Math.PI) / 4;
      wg.add(spoke);
    }
    root.add(wg);
    return wg;
  };
  const pulleyWheelL = makePulleyWheel(-0.55);
  const pulleyWheelR = makePulleyWheel(0.55);

  // Full-height hoist guide cables
  for (const cx of [-0.55, 0.55]) {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, shaftTop, 6), cableMat);
    cable.position.set(cx, shaftTop * 0.5 + 0.2, 0);
    root.add(cable);
  }

  // 4. Counterweight Block riding along East shaft rails
  const counterweightGroup = new THREE.Group();
  counterweightGroup.position.set(hw + 0.14, ROOF_YARD_LIFT.topY - ROOF_YARD_LIFT.topY + 1.2, 0);
  const cwBlock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 0.58), mats.fabricDark);
  cwBlock.castShadow = true;
  const cwCollar = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.62), brassMat);
  cwCollar.position.y = 0.42;
  counterweightGroup.add(cwBlock, cwCollar);
  root.add(counterweightGroup);

  // 5. Moving Lift Cab Platform (top surface flush at local y = 0)
  const cabGroup = new THREE.Group();
  cabGroup.position.set(0, ROOF_YARD_LIFT.topY, 0);

  const floorPlate = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.96, 0.14, hd * 1.96), mats.oakFloor);
  floorPlate.position.y = -0.07;
  floorPlate.castShadow = true;
  floorPlate.receiveShadow = true;
  const steelTrim = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.0, 0.12, hd * 2.0), mats.rustedMetal);
  steelTrim.position.y = -0.09;
  cabGroup.add(floorPlate, steelTrim);

  for (const px of [-hw + 0.06, hw - 0.06]) {
    for (const pz of [-hd + 0.06, hd - 0.06]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.25, 0.08), mats.rustedMetal);
      post.position.set(px, 1.125, pz);
      cabGroup.add(post);
    }
    // Waist safety side rail & bottom kickboard on East/West
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, hd * 1.88), mats.rustedMetal);
    rail.position.set(px, 1.02, 0);
    const kick = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, hd * 1.88), mats.rustedMetal);
    kick.position.set(px, 0.16, 0);
    cabGroup.add(rail, kick);
  }

  const cabHeader = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.96, 0.12, 0.18), mats.rustedMetal);
  cabHeader.position.set(0, 2.25, 0);
  const cabLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 10), lampGlowMat);
  cabLamp.position.set(0, 2.16, 0);
  cabGroup.add(cabHeader, cabLamp);

  const makeLeverBox = (
    lx: number,
    ly: number,
    lz: number,
    rotY: number,
    withPost = false
  ): { pivot: THREE.Group; hitMesh: THREE.Mesh } => {
    const holder = new THREE.Group();
    holder.position.set(lx, ly, lz);
    holder.rotation.y = rotY;
    if (withPost) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.1), mats.rustedMetal);
      stand.position.y = -0.575;
      holder.add(stand);
    }
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.16), mats.rustedMetal);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.02), brassMat);
    plate.position.z = 0.085;
    holder.add(box, plate);

    const pivot = new THREE.Group();
    pivot.position.set(0, 0, 0.09);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), brassMat);
    arm.position.set(0, 0.15, 0.07);
    arm.rotation.x = 0.45;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), handleMat);
    knob.position.set(0, 0.31, 0.14);
    pivot.add(arm, knob);
    holder.add(pivot);

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.72, 0.56),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(0, 0.08, 0.12);
    holder.add(hitMesh);

    if (withPost) {
      root.add(holder);
    } else {
      cabGroup.add(holder);
    }
    return { pivot, hitMesh };
  };

  const cabLever = makeLeverBox(-hw + 0.14, 1.18, 0.12, Math.PI / 2, false);
  root.add(cabGroup);

  // 6. Rooftop & Backyard Call Lever Posts outside the shaft gates
  const roofCall = makeLeverBox(-hw - 0.26, ROOF_YARD_LIFT.topY + 1.15, hd + 0.52, 0, true);
  const yardCall = makeLeverBox(-hw - 0.26, ROOF_YARD_LIFT.bottomY + 1.15, -hd - 0.34, Math.PI, true);

  // 7. Animated Safety Gates for Rooftop (South edge) and Backyard (North edge)
  const makeSafetyGate = (gy: number, gz: number): THREE.Group => {
    const gate = new THREE.Group();
    gate.position.set(0, gy, gz);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.94, 0.07, 0.06), brassMat);
    topRail.position.y = 0.96;
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.94, 0.05, 0.05), mats.rustedMetal);
    midRail.position.y = 0.52;
    gate.add(topRail, midRail);
    for (let bx = -0.8; bx <= 0.81; bx += 0.32) {
      const picket = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.96, 6), mats.rustedMetal);
      picket.position.set(bx, 0.48, 0);
      gate.add(picket);
    }
    root.add(gate);
    return gate;
  };
  const rooftopGateGroup = makeSafetyGate(ROOF_YARD_LIFT.topY, hd + 0.18);
  const yardGateGroup = makeSafetyGate(ROOF_YARD_LIFT.bottomY, -hd - 0.1);

  return {
    root,
    cabGroup,
    counterweightGroup,
    pulleyWheelL,
    pulleyWheelR,
    cabLeverPivot: cabLever.pivot,
    roofCallLeverPivot: roofCall.pivot,
    yardCallLeverPivot: yardCall.pivot,
    rooftopGateGroup,
    yardGateGroup,
    hitMeshes: [cabLever.hitMesh, roofCall.hitMesh, yardCall.hitMesh],
  };
}
