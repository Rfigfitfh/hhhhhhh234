import {
  ATTIC_STAIR,
  ATTIC_Y,
  BASEMENT_STAIR,
  BASEMENT_Y,
  FLOOR_SLABS,
  FURNITURE_COLLIDERS,
  GROUND_Y,
  MAIN_STAIR,
  ROOF_STAIR,
  ROOF_YARD_LIFT,
  ROOFTOP_Y,
  SECOND_FLOOR_Y,
  SECOND_STAIR,
  StaticCollider,
  THIRD_FLOOR_Y,
  THIRD_STAIR,
  UPPER_Y,
  WALL_BOXES,
} from './houseLayout';
import { DoorDef, RoomId, StairDef, SurfaceMaterial, Vec3 } from './types';

export interface ActiveStairInfo {
  stair: StairDef;
  lowY: number;
  highY: number;
  bottomWpId: string;
  topWpId: string;
  midRamp: boolean;
}

const STAIR_WAYPOINT_MAP: Record<string, { bottomWpId: string; topWpId: string }> = {
  main_stair: { bottomWpId: 'wp_stair_bot', topWpId: 'UpperStairTop' },
  basement_stair: { bottomWpId: 'wp_bs_stair_bot', topWpId: 'wp_bs_stair_top' },
  second_stair: { bottomWpId: 'wp_second_bot', topWpId: 'wp_second_top' },
  third_stair: { bottomWpId: 'wp_third_bot', topWpId: 'wp_third_top' },
  attic_stair: { bottomWpId: 'wp_attic_bot', topWpId: 'wp_attic_top' },
  roof_stair: { bottomWpId: 'wp_roof_bot', topWpId: 'wp_roof_top' },
};

const ALL_STAIRS: StairDef[] = [
  MAIN_STAIR,
  BASEMENT_STAIR,
  SECOND_STAIR,
  THIRD_STAIR,
  ATTIC_STAIR,
  ROOF_STAIR,
];

export function getActiveStairAtPosition(
  x: number,
  y: number,
  z: number
): ActiveStairInfo | null {
  for (const stair of ALL_STAIRS) {
    const lowY = Math.min(stair.startY, stair.endY);
    const highY = Math.max(stair.startY, stair.endY);
    if (y < lowY - 0.5 || y > highY + 0.5) continue;
    const xMargin = y > lowY + 0.25 && y < highY - 0.25 ? 0.35 : 0.22;
    if (
      x >= stair.minX - xMargin &&
      x <= stair.maxX + xMargin &&
      z <= stair.startZ + 0.25 &&
      z >= stair.endZ - 0.25
    ) {
      const wpPair = STAIR_WAYPOINT_MAP[stair.id];
      if (!wpPair) continue;
      const midRamp = y > lowY + 0.25 && y < highY - 0.25;
      return {
        stair,
        lowY,
        highY,
        bottomWpId: wpPair.bottomWpId,
        topWpId: wpPair.topWpId,
        midRamp,
      };
    }
  }
  return null;
}

function isOnRoofStairFootprint(x: number, z: number, margin = 0.15): boolean {
  return (
    x >= ROOF_STAIR.minX - margin &&
    x <= ROOF_STAIR.maxX + margin &&
    z <= ROOF_STAIR.startZ + margin &&
    z >= ROOF_STAIR.endZ - margin
  );
}

/**
 * Computes the walkable floor height at (x, z) given the actor's current Y elevation.
 */
export function floorHeightAt(x: number, z: number, currentY: number, liftY?: number): number {
  if (
    liftY !== undefined &&
    Math.abs(x - ROOF_YARD_LIFT.x) <= ROOF_YARD_LIFT.halfW + 0.12 &&
    Math.abs(z - ROOF_YARD_LIFT.z) <= ROOF_YARD_LIFT.halfD + 0.12 &&
    Math.abs(currentY - liftY) <= 1.15
  ) {
    return liftY;
  }

  const roofMid = currentY > ATTIC_Y + 0.3 && currentY < ROOFTOP_Y - 0.3;
  // Roof staircase: Attic (14.6) -> Rooftop (17.8) as z goes -5.5 -> -10.5
  if (
    isOnRoofStairFootprint(x, z, roofMid ? 0.35 : 0.15) &&
    currentY >= ATTIC_Y - 1.5 &&
    currentY <= ROOFTOP_Y + 1.3
  ) {
    const t = Math.max(
      0,
      Math.min(1, (ROOF_STAIR.startZ - z) / (ROOF_STAIR.startZ - ROOF_STAIR.endZ))
    );
    return ROOF_STAIR.startY + t * (ROOF_STAIR.endY - ROOF_STAIR.startY);
  }

  const atticMid = currentY > THIRD_FLOOR_Y + 0.3 && currentY < ATTIC_Y - 0.3;
  const atticMargin = atticMid ? 0.35 : 0.15;
  // Attic staircase: 3rd Floor (10.95) -> Attic (14.6) as z goes -6.0 -> -10.5
  if (
    x >= ATTIC_STAIR.minX - atticMargin &&
    x <= ATTIC_STAIR.maxX + atticMargin &&
    z <= ATTIC_STAIR.startZ + atticMargin &&
    z >= ATTIC_STAIR.endZ - atticMargin &&
    currentY >= THIRD_FLOOR_Y - 1.4 &&
    currentY <= ATTIC_Y + 1.2
  ) {
    const t = Math.max(
      0,
      Math.min(1, (ATTIC_STAIR.startZ - z) / (ATTIC_STAIR.startZ - ATTIC_STAIR.endZ))
    );
    return ATTIC_STAIR.startY + t * (ATTIC_STAIR.endY - ATTIC_STAIR.startY);
  }

  const thirdMid = currentY > SECOND_FLOOR_Y + 0.3 && currentY < THIRD_FLOOR_Y - 0.3;
  const thirdMargin = thirdMid ? 0.35 : 0.15;
  // 3rd Floor staircase: 2nd Floor (7.3) -> 3rd Floor (10.95) as z goes -6.0 -> -10.5
  if (
    x >= THIRD_STAIR.minX - thirdMargin &&
    x <= THIRD_STAIR.maxX + thirdMargin &&
    z <= THIRD_STAIR.startZ + thirdMargin &&
    z >= THIRD_STAIR.endZ - thirdMargin &&
    currentY >= SECOND_FLOOR_Y - 1.4 &&
    currentY <= THIRD_FLOOR_Y + 1.2
  ) {
    const t = Math.max(
      0,
      Math.min(1, (THIRD_STAIR.startZ - z) / (THIRD_STAIR.startZ - THIRD_STAIR.endZ))
    );
    return THIRD_STAIR.startY + t * (THIRD_STAIR.endY - THIRD_STAIR.startY);
  }

  const secondMid = currentY > UPPER_Y + 0.3 && currentY < SECOND_FLOOR_Y - 0.3;
  const secondMargin = secondMid ? 0.35 : 0.15;
  // 2nd Floor staircase: Upper (3.65) -> 2nd Floor (7.3) as z goes -6.0 -> -10.5
  if (
    x >= SECOND_STAIR.minX - secondMargin &&
    x <= SECOND_STAIR.maxX + secondMargin &&
    z <= SECOND_STAIR.startZ + secondMargin &&
    z >= SECOND_STAIR.endZ - secondMargin &&
    currentY >= UPPER_Y - 1.4 &&
    currentY <= SECOND_FLOOR_Y + 1.2
  ) {
    const t = Math.max(
      0,
      Math.min(1, (SECOND_STAIR.startZ - z) / (SECOND_STAIR.startZ - SECOND_STAIR.endZ))
    );
    return SECOND_STAIR.startY + t * (SECOND_STAIR.endY - SECOND_STAIR.startY);
  }

  const mainMid = currentY > GROUND_Y + 0.3 && currentY < UPPER_Y - 0.3;
  const mainMargin = mainMid ? 0.35 : 0.15;
  // Main staircase: Ground (0) -> Upper (3.65) as z goes -3.5 -> -10.5
  if (
    x >= MAIN_STAIR.minX - mainMargin &&
    x <= MAIN_STAIR.maxX + mainMargin &&
    z <= MAIN_STAIR.startZ + mainMargin &&
    z >= MAIN_STAIR.endZ - mainMargin &&
    currentY >= -1.2 &&
    currentY <= 5.0
  ) {
    const t = Math.max(
      0,
      Math.min(1, (MAIN_STAIR.startZ - z) / (MAIN_STAIR.startZ - MAIN_STAIR.endZ))
    );
    return MAIN_STAIR.startY + t * (MAIN_STAIR.endY - MAIN_STAIR.startY);
  }

  const baseMid = currentY > BASEMENT_Y + 0.3 && currentY < GROUND_Y - 0.3;
  const baseMargin = baseMid ? 0.35 : 0.15;
  // Basement staircase: Ground (0) -> Basement (-3.65) as z goes -6.0 -> -10.8
  if (
    x >= BASEMENT_STAIR.minX - baseMargin &&
    x <= BASEMENT_STAIR.maxX + baseMargin &&
    z <= BASEMENT_STAIR.startZ + baseMargin &&
    z >= BASEMENT_STAIR.endZ - baseMargin &&
    currentY <= 1.8
  ) {
    const t = Math.max(
      0,
      Math.min(
        1,
        (BASEMENT_STAIR.startZ - z) / (BASEMENT_STAIR.startZ - BASEMENT_STAIR.endZ)
      )
    );
    return BASEMENT_STAIR.startY + t * (BASEMENT_STAIR.endY - BASEMENT_STAIR.startY);
  }

  if (currentY >= 16.2) return ROOFTOP_Y;
  if (currentY >= 12.8) return ATTIC_Y;
  if (currentY >= 9.15) return THIRD_FLOOR_Y;
  if (currentY >= 5.5) return SECOND_FLOOR_Y;
  if (currentY >= 1.9) return UPPER_Y;
  if (currentY <= -1.7) return BASEMENT_Y;
  return GROUND_Y;
}

export function getRoomAtPosition(x: number, y: number, z: number): RoomId {
  if (y >= 16.2) return 'rooftop';
  if (y >= 12.8) {
    if (isOnRoofStairFootprint(x, z)) return 'roof_stairs';
    return 'attic';
  }

  if (y >= 9.15) {
    if (x < -4.6) {
      return z >= -1.0 ? 'relic_room' : 'servants_quarters';
    }
    if (x > 4.6) return 'guest_suite';
    if (x >= 2.25 && z <= -6.0 && z >= -10.8) return 'attic_stairs';
    return 'third_hall';
  }

  if (y >= 5.5) {
    if (x < -4.6) {
      return z >= -1.0 ? 'ghost_room' : 'study_room';
    }
    if (x > 4.6) return 'music_parlor';
    if (x <= -2.15 && z <= -6.0 && z >= -10.8) return 'third_stairs';
    return 'second_hall';
  }

  if (y >= 1.9) {
    if (x < -4.6) {
      return z >= -1.0 ? 'master_bedroom' : 'zombie_bedroom';
    }
    if (x > 4.6) {
      return z >= 0.0 ? 'nursery' : 'bathroom';
    }
    if (x >= 2.25 && z <= -6.0 && z >= -10.8) return 'second_stairs';
    return 'upper_hall';
  }

  if (y <= -1.7) {
    if (x < -10.2 && z >= -15.0 && z <= -4.0) return 'train_tunnel';
    if (z < -13.5 && x < -1.8) return 'secret_vault';
    if (z < -13.5) return 'execution_room';
    if (x < -10.2) return 'train_tunnel';
    if (x < -2.0) return 'wine_cellar';
    return 'boiler_room';
  }

  // Backyard & Garden Shed (north of the house)
  if (z < -11.5) {
    if (x >= 7.5 && x <= 12.8 && z >= -23.8 && z <= -18.5) {
      return 'yard_shed';
    }
    return 'yard';
  }

  // Ground floor interior
  if (x < -4.2) {
    return z >= 1.0 ? 'dining_hall' : 'library';
  }
  if (x > 4.2) {
    if (z >= 1.0) return 'trophy_room';
    if (z >= -6.0) return 'kitchen';
    if (x >= 9.0) return 'pantry';
    return 'basement_stairs';
  }
  if (z <= -3.5 && z >= -10.6 && x >= -1.6 && x <= 1.6) return 'main_stairs';
  return 'foyer';
}

export function getSurfaceTypeAtPosition(x: number, y: number, z: number): SurfaceMaterial {
  const room = getRoomAtPosition(x, y, z);
  if (room === 'rooftop' || room === 'roof_stairs') return 'rooftop';
  if (room === 'yard') return 'yard';
  if (
    room === 'boiler_room' ||
    room === 'wine_cellar' ||
    room === 'secret_vault' ||
    room === 'train_tunnel' ||
    room === 'kitchen' ||
    room === 'pantry' ||
    room === 'bathroom'
  ) {
    return 'concrete';
  }
  return 'wood';
}

export interface ClosedDoorBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export function getClosedDoorCollider(door: DoorDef, openRatio: number): ClosedDoorBox | null {
  if (openRatio > 0.55) return null;
  const thickness = 0.16;
  const x0 = door.hingeX;
  const z0 = door.hingeZ;
  if (door.axis === 'x') {
    const x1 = x0 + door.dir * door.width;
    return {
      id: door.id,
      minX: Math.min(x0, x1),
      maxX: Math.max(x0, x1),
      minY: door.hingeY,
      maxY: door.hingeY + door.height,
      minZ: z0 - thickness,
      maxZ: z0 + thickness,
    };
  }
  const z1 = z0 + door.dir * door.width;
  return {
    id: door.id,
    minX: x0 - thickness,
    maxX: x0 + thickness,
    minY: door.hingeY,
    maxY: door.hingeY + door.height,
    minZ: Math.min(z0, z1),
    maxZ: Math.max(z0, z1),
  };
}

function resolveCircleVsBox2D(
  x: number,
  z: number,
  radius: number,
  box: StaticCollider
): { x: number; z: number } {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x, z };
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return {
      x: x + (dx / dist) * push,
      z: z + (dz / dist) * push,
    };
  }

  const leftPen = x - box.minX;
  const rightPen = box.maxX - x;
  const topPen = z - box.minZ;
  const botPen = box.maxZ - z;
  const minPen = Math.min(leftPen, rightPen, topPen, botPen);

  if (minPen === leftPen) return { x: box.minX - radius, z };
  if (minPen === rightPen) return { x: box.maxX + radius, z };
  if (minPen === topPen) return { x, z: box.minZ - radius };
  return { x, z: box.maxZ + radius };
}

export function resolveMovementCollision(
  nextX: number,
  nextZ: number,
  currentY: number,
  actorHeight: number,
  radius: number,
  closedDoors: ClosedDoorBox[],
  liftY?: number
): Vec3 {
  let x = nextX;
  let z = nextZ;
  const torsoMinY = currentY + 0.14;
  const torsoMaxY = currentY + actorHeight;

  const overlapsY = (b: StaticCollider) => b.maxY > torsoMinY && b.minY < torsoMaxY;

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < WALL_BOXES.length; i++) {
      const w = WALL_BOXES[i];
      if (!overlapsY(w)) continue;
      const res = resolveCircleVsBox2D(x, z, radius, w);
      x = res.x;
      z = res.z;
    }

    for (let i = 0; i < FURNITURE_COLLIDERS.length; i++) {
      const f = FURNITURE_COLLIDERS[i];
      if (!overlapsY(f)) continue;
      const res = resolveCircleVsBox2D(x, z, radius, f);
      x = res.x;
      z = res.z;
    }

    for (let i = 0; i < closedDoors.length; i++) {
      const d = closedDoors[i];
      if (!overlapsY(d)) continue;
      const res = resolveCircleVsBox2D(x, z, radius, d);
      x = res.x;
      z = res.z;
    }
  }

  const y = floorHeightAt(x, z, currentY, liftY);
  return { x, y, z };
}

export function resolveStepCollision(
  curX: number,
  curZ: number,
  nextX: number,
  nextZ: number,
  currentY: number,
  actorHeight: number,
  radius: number,
  closedDoors: ClosedDoorBox[],
  liftY?: number
): Vec3 {
  const dx = nextX - curX;
  const dz = nextZ - curZ;
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / 0.08));

  let x = curX;
  let y = currentY;
  let z = curZ;
  for (let i = 1; i <= steps; i++) {
    const stepX = x + dx / steps;
    const stepZ = z + dz / steps;
    const res = resolveMovementCollision(stepX, stepZ, y, actorHeight, radius, closedDoors, liftY);
    x = res.x;
    y = res.y;
    z = res.z;
  }
  return { x, y, z };
}

export function hasLineOfSightWalls(a: Vec3, b: Vec3): boolean {
  return hasLineOfSightWallsAndDoors(a, b, []);
}

export function hasLineOfSightWallsAndDoors(
  a: Vec3,
  b: Vec3,
  closedDoors: ClosedDoorBox[]
): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;

  for (let i = 0; i < WALL_BOXES.length; i++) {
    const w = WALL_BOXES[i];
    if (segmentIntersectsAABB(a.x, a.y, a.z, dx, dy, dz, w)) {
      return false;
    }
  }

  for (let i = 0; i < FLOOR_SLABS.length; i++) {
    const s = FLOOR_SLABS[i];
    if (
      segmentIntersectsAABB(a.x, a.y, a.z, dx, dy, dz, {
        id: s.id,
        minX: s.minX,
        maxX: s.maxX,
        minY: s.y - s.thickness,
        maxY: s.y,
        minZ: s.minZ,
        maxZ: s.maxZ,
      })
    ) {
      return false;
    }
  }

  for (let i = 0; i < closedDoors.length; i++) {
    const d = closedDoors[i];
    if (segmentIntersectsAABB(a.x, a.y, a.z, dx, dy, dz, d)) {
      return false;
    }
  }

  return true;
}

function segmentIntersectsAABB(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  box: StaticCollider
): boolean {
  let tmin = 0;
  let tmax = 1;

  const axes: [number, number, number, number][] = [
    [ox, dx, box.minX, box.maxX],
    [oy, dy, box.minY, box.maxY],
    [oz, dz, box.minZ, box.maxZ],
  ];

  for (let i = 0; i < 3; i++) {
    const [o, d, bmin, bmax] = axes[i];
    if (Math.abs(d) < 1e-8) {
      if (o < bmin || o > bmax) return false;
    } else {
      let t1 = (bmin - o) / d;
      let t2 = (bmax - o) / d;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }
  }
  return true;
}
