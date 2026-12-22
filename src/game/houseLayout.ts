import {
  ContainerDef,
  DoorDef,
  FloorSlab,
  HidingSpotDef,
  RoomId,
  StairDef,
  WallBox,
  WaypointNode,
  ZombieSpawnPoint,
} from './types';

export const BASEMENT_Y = -3.65;
export const GROUND_Y = 0;
export const UPPER_Y = 3.65;
export const SECOND_FLOOR_Y = 7.3;
export const THIRD_FLOOR_Y = 10.95;
export const ATTIC_Y = 14.6;
export const ROOFTOP_Y = 17.8;

export const PLAYER_EYE_STAND = 1.68;
export const PLAYER_EYE_CROUCH = 0.96;
export const PLAYER_RADIUS = 0.34;

export const ROOF_YARD_LIFT = {
  x: 6.0,
  z: -13.95,
  halfW: 1.04,
  halfD: 1.04,
  bottomY: GROUND_Y,
  topY: ROOFTOP_Y,
  speed: 3.1,
} as const;

export const ROOM_LABELS: Record<RoomId, string> = {
  foyer: 'Grand Foyer',
  dining_hall: 'Dining Hall',
  library: 'Library',
  trophy_room: 'Trophy Room',
  kitchen: 'Kitchen',
  pantry: 'Pantry',
  main_stairs: 'Grand Staircase',
  basement_stairs: 'Basement Stairs',
  boiler_room: 'Boiler Room',
  wine_cellar: 'Wine Cellar',
  secret_vault: 'Hidden Lower Vault',
  train_tunnel: 'Underground Train Tunnel',
  execution_room: 'Basement Execution Room',
  upper_hall: 'Upper Gallery',
  master_bedroom: 'Master Bedroom',
  zombie_bedroom: 'Zombie Bedroom',
  nursery: 'Nursery',
  bathroom: 'Bathroom',
  second_stairs: '2nd Floor Stairs',
  second_hall: '2nd Floor Landing',
  ghost_room: 'The Ghost Room',
  study_room: 'Antique Study',
  music_parlor: 'Music Parlor',
  third_stairs: '3rd Floor Stairs',
  third_hall: '3rd Floor Gallery',
  relic_room: 'Relic Chamber',
  servants_quarters: "Servants' Quarters",
  guest_suite: 'Guest Suite',
  attic_stairs: 'Attic Stairs',
  attic: 'Secret Attic',
  roof_stairs: 'Roof Access Stairs',
  rooftop: 'Mansion Rooftop',
  yard: 'Backyard',
  yard_shed: 'Garden Shed',
};

export const MAIN_STAIR: StairDef = {
  id: 'main_stair',
  minX: -1.55,
  maxX: 1.55,
  startZ: -3.5,
  endZ: -10.5,
  startY: GROUND_Y,
  endY: UPPER_Y,
  steps: 18,
};

export const BASEMENT_STAIR: StairDef = {
  id: 'basement_stair',
  minX: 6.45,
  maxX: 8.85,
  startZ: -6.0,
  endZ: -10.8,
  startY: GROUND_Y,
  endY: BASEMENT_Y,
  steps: 16,
};

export const SECOND_STAIR: StairDef = {
  id: 'second_stair',
  minX: 2.3,
  maxX: 4.3,
  startZ: -6.0,
  endZ: -10.5,
  startY: UPPER_Y,
  endY: SECOND_FLOOR_Y,
  steps: 16,
};

export const THIRD_STAIR: StairDef = {
  id: 'third_stair',
  minX: -4.2,
  maxX: -2.2,
  startZ: -6.0,
  endZ: -10.5,
  startY: SECOND_FLOOR_Y,
  endY: THIRD_FLOOR_Y,
  steps: 16,
};

export const ATTIC_STAIR: StairDef = {
  id: 'attic_stair',
  minX: 2.3,
  maxX: 4.3,
  startZ: -6.0,
  endZ: -10.5,
  startY: THIRD_FLOOR_Y,
  endY: ATTIC_Y,
  steps: 16,
};

export const ROOF_STAIR: StairDef = {
  id: 'roof_stair',
  minX: -6.6,
  maxX: -4.6,
  startZ: -5.5,
  endZ: -10.5,
  startY: ATTIC_Y,
  endY: ROOFTOP_Y,
  steps: 15,
};

export const STAIRS: StairDef[] = [
  MAIN_STAIR,
  BASEMENT_STAIR,
  SECOND_STAIR,
  THIRD_STAIR,
  ATTIC_STAIR,
  ROOF_STAIR,
];

export const FLOOR_SLABS: FloorSlab[] = [
  // === GROUND FLOOR (y = 0) ===
  { id: 'gf_foyer', minX: -4.2, maxX: 4.2, y: GROUND_Y, thickness: 0.22, minZ: -12.5, maxZ: 11.4, material: 'oak_floor' },
  { id: 'gf_dining', minX: -14.6, maxX: -4.2, y: GROUND_Y, thickness: 0.22, minZ: 1.0, maxZ: 10.8, material: 'oak_floor' },
  { id: 'gf_library', minX: -14.6, maxX: -4.2, y: GROUND_Y, thickness: 0.22, minZ: -11.5, maxZ: 1.0, material: 'oak_floor' },
  { id: 'gf_trophy', minX: 4.2, maxX: 14.6, y: GROUND_Y, thickness: 0.22, minZ: 1.0, maxZ: 10.8, material: 'oak_floor' },
  { id: 'gf_kitchen', minX: 4.2, maxX: 14.6, y: GROUND_Y, thickness: 0.22, minZ: -6.0, maxZ: 1.0, material: 'tile_floor' },
  { id: 'gf_pantry', minX: 9.0, maxX: 14.6, y: GROUND_Y, thickness: 0.22, minZ: -11.5, maxZ: -6.0, material: 'tile_floor' },

  // === BACKYARD & GARDEN SHED (y = 0) ===
  { id: 'yard_main', minX: -17.5, maxX: 17.5, y: GROUND_Y, thickness: 0.24, minZ: -27.5, maxZ: -11.5, material: 'grass_yard' },
  { id: 'yard_shed_floor', minX: 7.5, maxX: 12.8, y: GROUND_Y + 0.02, thickness: 0.16, minZ: -23.8, maxZ: -18.5, material: 'oak_floor' },

  // === 1ST UPPER WING (y = 3.65, 3.43m ground floor clear height) ===
  { id: 'uf_north', minX: -4.6, maxX: 2.25, y: UPPER_Y, thickness: 0.22, minZ: -12.5, maxZ: -10.5, material: 'oak_floor', castShadow: true },
  { id: 'uf_second_top_pad', minX: 2.25, maxX: 4.6, y: UPPER_Y, thickness: 0.22, minZ: -12.5, maxZ: -10.8, material: 'oak_floor', castShadow: true },
  { id: 'uf_west_corr', minX: -4.6, maxX: -1.55, y: UPPER_Y, thickness: 0.22, minZ: -10.5, maxZ: -3.5, material: 'oak_floor', castShadow: true },
  { id: 'uf_east_corr', minX: 1.55, maxX: 2.25, y: UPPER_Y, thickness: 0.22, minZ: -10.5, maxZ: -3.5, material: 'oak_floor', castShadow: true },
  { id: 'uf_east_approach', minX: 2.25, maxX: 4.6, y: UPPER_Y, thickness: 0.22, minZ: -6.0, maxZ: -3.5, material: 'oak_floor', castShadow: true },
  { id: 'uf_south_gallery', minX: -4.6, maxX: 4.6, y: UPPER_Y, thickness: 0.22, minZ: -3.5, maxZ: 7.8, material: 'oak_floor', castShadow: true },
  { id: 'uf_master', minX: -13.6, maxX: -4.6, y: UPPER_Y, thickness: 0.22, minZ: -1.0, maxZ: 7.8, material: 'oak_floor', castShadow: true },
  { id: 'uf_zombie_bed', minX: -13.6, maxX: -4.6, y: UPPER_Y, thickness: 0.22, minZ: -11.5, maxZ: -1.0, material: 'oak_floor', castShadow: true },
  { id: 'uf_nursery', minX: 4.6, maxX: 13.6, y: UPPER_Y, thickness: 0.22, minZ: 0.0, maxZ: 7.8, material: 'oak_floor', castShadow: true },
  { id: 'uf_bathroom', minX: 4.6, maxX: 13.6, y: UPPER_Y, thickness: 0.22, minZ: -11.5, maxZ: 0.0, material: 'tile_floor', castShadow: true },
  { id: 'gf_ceil_front', minX: -14.8, maxX: 14.8, y: UPPER_Y, thickness: 0.2, minZ: 7.8, maxZ: 11.6, material: 'concrete', castShadow: true },
  { id: 'gf_ceil_west', minX: -14.8, maxX: -13.6, y: UPPER_Y, thickness: 0.2, minZ: -11.6, maxZ: 7.8, material: 'concrete', castShadow: true },
  { id: 'gf_ceil_east', minX: 13.6, maxX: 14.8, y: UPPER_Y, thickness: 0.2, minZ: -11.6, maxZ: 7.8, material: 'concrete', castShadow: true },

  // === 2ND FLOOR (y = 7.3 — Ghost Room, Antique Study, Music Parlor; cutout for SECOND_STAIR x: 2.3..4.3, z: -10.5..-6.0) ===
  { id: 'sf_north', minX: -4.6, maxX: 4.6, y: SECOND_FLOOR_Y, thickness: 0.22, minZ: -12.5, maxZ: -10.5, material: 'oak_floor', castShadow: true },
  { id: 'sf_center', minX: -4.6, maxX: 2.3, y: SECOND_FLOOR_Y, thickness: 0.22, minZ: -10.5, maxZ: -6.0, material: 'oak_floor', castShadow: true },
  { id: 'sf_east_strip', minX: 4.3, maxX: 4.6, y: SECOND_FLOOR_Y, thickness: 0.22, minZ: -10.5, maxZ: -6.0, material: 'oak_floor', castShadow: true },
  { id: 'sf_south_hall', minX: -4.6, maxX: 4.6, y: SECOND_FLOOR_Y, thickness: 0.22, minZ: -6.0, maxZ: 7.8, material: 'oak_floor', castShadow: true },
  { id: 'sf_ghost_room', minX: -13.6, maxX: -4.6, y: SECOND_FLOOR_Y, thickness: 0.22, minZ: -1.0, maxZ: 7.8, material: 'oak_floor', castShadow: true },
  { id: 'sf_study_room', minX: -13.6, maxX: -4.6, y: SECOND_FLOOR_Y, thickness: 0.22, minZ: -11.5, maxZ: -1.0, material: 'oak_floor', castShadow: true },
  { id: 'sf_music_parlor', minX: 4.6, maxX: 13.6, y: SECOND_FLOOR_Y, thickness: 0.22, minZ: -11.5, maxZ: 7.8, material: 'oak_floor', castShadow: true },
  { id: 'sf_eave_w', minX: -13.8, maxX: -4.6, y: SECOND_FLOOR_Y, thickness: 0.2, minZ: -12.6, maxZ: -11.5, material: 'concrete', castShadow: true },
  { id: 'sf_eave_e', minX: 4.6, maxX: 13.8, y: SECOND_FLOOR_Y, thickness: 0.2, minZ: -12.6, maxZ: -11.5, material: 'concrete', castShadow: true },

  // === 3RD FLOOR (y = 10.95 — Relic Chamber, Servants' Quarters, Guest Suite; cutout for THIRD_STAIR x: -4.2..-2.2, z: -10.5..-6.0) ===
  { id: 'tf_north', minX: -4.6, maxX: 4.6, y: THIRD_FLOOR_Y, thickness: 0.22, minZ: -12.5, maxZ: -10.5, material: 'oak_floor', castShadow: true },
  { id: 'tf_west_strip', minX: -4.6, maxX: -4.2, y: THIRD_FLOOR_Y, thickness: 0.22, minZ: -10.5, maxZ: -6.0, material: 'oak_floor', castShadow: true },
  { id: 'tf_center', minX: -2.2, maxX: 4.6, y: THIRD_FLOOR_Y, thickness: 0.22, minZ: -10.5, maxZ: -6.0, material: 'oak_floor', castShadow: true },
  { id: 'tf_south_hall', minX: -4.6, maxX: 4.6, y: THIRD_FLOOR_Y, thickness: 0.22, minZ: -6.0, maxZ: 7.8, material: 'oak_floor', castShadow: true },
  { id: 'tf_relic_room', minX: -13.6, maxX: -4.6, y: THIRD_FLOOR_Y, thickness: 0.22, minZ: -1.0, maxZ: 7.8, material: 'tile_floor', castShadow: true },
  { id: 'tf_servants', minX: -13.6, maxX: -4.6, y: THIRD_FLOOR_Y, thickness: 0.22, minZ: -11.5, maxZ: -1.0, material: 'oak_floor', castShadow: true },
  { id: 'tf_guest_suite', minX: 4.6, maxX: 13.6, y: THIRD_FLOOR_Y, thickness: 0.22, minZ: -11.5, maxZ: 7.8, material: 'oak_floor', castShadow: true },
  { id: 'tf_eave_w', minX: -13.8, maxX: -4.6, y: THIRD_FLOOR_Y, thickness: 0.2, minZ: -12.6, maxZ: -11.5, material: 'concrete', castShadow: true },
  { id: 'tf_eave_e', minX: 4.6, maxX: 13.8, y: THIRD_FLOOR_Y, thickness: 0.2, minZ: -12.6, maxZ: -11.5, material: 'concrete', castShadow: true },

  // === SECRET ATTIC (y = 14.6, cutout for ATTIC_STAIR x: 2.3..4.3, z: -10.5..-6.0) ===
  { id: 'at_north', minX: -7.6, maxX: 5.6, y: ATTIC_Y, thickness: 0.22, minZ: -12.5, maxZ: -10.5, material: 'oak_floor', castShadow: true },
  { id: 'at_west', minX: -7.6, maxX: 2.25, y: ATTIC_Y, thickness: 0.22, minZ: -10.5, maxZ: -4.0, material: 'oak_floor', castShadow: true },
  { id: 'at_south', minX: 2.25, maxX: 5.6, y: ATTIC_Y, thickness: 0.22, minZ: -6.0, maxZ: -4.0, material: 'oak_floor', castShadow: true },
  { id: 'at_east', minX: 4.35, maxX: 5.6, y: ATTIC_Y, thickness: 0.22, minZ: -10.5, maxZ: -6.0, material: 'oak_floor', castShadow: true },
  { id: 'tf_ceil_all_s', minX: -13.8, maxX: 13.8, y: ATTIC_Y, thickness: 0.22, minZ: -4.0, maxZ: 7.9, material: 'concrete', castShadow: true },
  { id: 'tf_ceil_w', minX: -13.8, maxX: -7.6, y: ATTIC_Y, thickness: 0.22, minZ: -12.6, maxZ: -4.0, material: 'concrete', castShadow: true },
  { id: 'tf_ceil_e', minX: 5.6, maxX: 13.8, y: ATTIC_Y, thickness: 0.22, minZ: -12.6, maxZ: -4.0, material: 'concrete', castShadow: true },

  // === ROOFTOP DECK (y = 17.8, with cutout for ROOF_STAIR x: -6.6..-4.6, z: -10.5..-5.5) ===
  { id: 'rf_west', minX: -11.8, maxX: -6.6, y: ROOFTOP_Y, thickness: 0.24, minZ: -12.5, maxZ: 4.8, material: 'rooftop_deck', castShadow: true },
  { id: 'rf_east', minX: -4.6, maxX: 7.8, y: ROOFTOP_Y, thickness: 0.24, minZ: -12.5, maxZ: 4.8, material: 'rooftop_deck', castShadow: true },
  { id: 'rf_north', minX: -6.6, maxX: -4.6, y: ROOFTOP_Y, thickness: 0.24, minZ: -12.5, maxZ: -10.5, material: 'rooftop_deck', castShadow: true },
  { id: 'rf_south', minX: -6.6, maxX: -4.6, y: ROOFTOP_Y, thickness: 0.24, minZ: -5.5, maxZ: 4.8, material: 'rooftop_deck', castShadow: true },
  { id: 'rf_lift_sill', minX: 4.95, maxX: 7.05, y: ROOFTOP_Y, thickness: 0.24, minZ: -12.95, maxZ: -12.45, material: 'rooftop_deck', castShadow: true },
  { id: 'at_ceil_cap_west', minX: -7.8, maxX: -6.6, y: ROOFTOP_Y, thickness: 0.2, minZ: -12.7, maxZ: -3.8, material: 'concrete', castShadow: true },
  { id: 'at_ceil_cap_east', minX: -4.6, maxX: 5.8, y: ROOFTOP_Y, thickness: 0.2, minZ: -12.7, maxZ: -3.8, material: 'concrete', castShadow: true },
  { id: 'at_ceil_cap_n', minX: -6.6, maxX: -4.6, y: ROOFTOP_Y, thickness: 0.2, minZ: -12.7, maxZ: -10.5, material: 'concrete', castShadow: true },
  { id: 'at_ceil_cap_s', minX: -6.6, maxX: -4.6, y: ROOFTOP_Y, thickness: 0.2, minZ: -5.5, maxZ: -3.8, material: 'concrete', castShadow: true },

  // === BASEMENT / WINE CELLAR / EXPANDED TRAIN TUNNEL / EXECUTION ROOM (y = -3.65) ===
  { id: 'bs_boiler', minX: -2.0, maxX: 9.4, y: BASEMENT_Y, thickness: 0.24, minZ: -13.5, maxZ: -5.5, material: 'concrete' },
  { id: 'bs_wine', minX: -10.2, maxX: -2.0, y: BASEMENT_Y, thickness: 0.24, minZ: -13.5, maxZ: -5.5, material: 'concrete' },
  { id: 'bs_train_tunnel', minX: -38.0, maxX: -10.2, y: BASEMENT_Y, thickness: 0.24, minZ: -12.6, maxZ: -6.4, material: 'concrete' },
  { id: 'bs_alcove_n', minX: -22.8, maxX: -19.2, y: BASEMENT_Y, thickness: 0.24, minZ: -14.6, maxZ: -12.6, material: 'concrete' },
  { id: 'bs_alcove_s', minX: -31.8, maxX: -28.2, y: BASEMENT_Y, thickness: 0.24, minZ: -6.4, maxZ: -4.4, material: 'concrete' },
  { id: 'bs_execution', minX: -1.5, maxX: 8.5, y: BASEMENT_Y, thickness: 0.24, minZ: -21.0, maxZ: -13.5, material: 'concrete' },
  { id: 'bs_secret_vault', minX: -9.5, maxX: -2.5, y: BASEMENT_Y, thickness: 0.24, minZ: -19.5, maxZ: -13.5, material: 'concrete' },
  { id: 'bs_ceil_w', minX: -38.2, maxX: 6.42, y: -0.02, thickness: 0.2, minZ: -13.6, maxZ: -5.4, material: 'concrete' },
  { id: 'bs_ceil_stair_north', minX: 6.42, maxX: 9.3, y: -0.02, thickness: 0.2, minZ: -13.6, maxZ: -11.0, material: 'concrete' },
  { id: 'bs_ceil_alcove_n', minX: -23.0, maxX: -19.0, y: -0.02, thickness: 0.2, minZ: -14.8, maxZ: -12.4, material: 'concrete' },
  { id: 'bs_ceil_alcove_s', minX: -32.0, maxX: -28.0, y: -0.02, thickness: 0.2, minZ: -6.6, maxZ: -4.2, material: 'concrete' },
  { id: 'bs_ceil_exec', minX: -1.7, maxX: 8.7, y: -0.02, thickness: 0.2, minZ: -21.2, maxZ: -13.5, material: 'concrete' },
  { id: 'bs_ceil_vault', minX: -9.7, maxX: -2.3, y: -0.02, thickness: 0.2, minZ: -19.7, maxZ: -13.5, material: 'concrete' },
];

function makeWallWithDoorZ(
  id: string,
  x: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
  doorCenterZ: number,
  doorWidth: number,
  doorHeight: number,
  material: WallBox['material'],
  castShadow = false
): WallBox[] {
  const half = doorWidth / 2;
  const dMin = doorCenterZ - half;
  const dMax = doorCenterZ + half;
  const t = 0.125;
  const out: WallBox[] = [];
  if (dMin > minZ + 0.05) {
    out.push({ id: `${id}_s1`, minX: x - t, maxX: x + t, minY, maxY, minZ, maxZ: dMin, material, castShadow });
  }
  if (dMax < maxZ - 0.05) {
    out.push({ id: `${id}_s2`, minX: x - t, maxX: x + t, minY, maxY, minZ: dMax, maxZ, material, castShadow });
  }
  if (minY + doorHeight < maxY - 0.05) {
    out.push({ id: `${id}_hdr`, minX: x - t, maxX: x + t, minY: minY + doorHeight, maxY, minZ: dMin, maxZ: dMax, material, castShadow });
  }
  return out;
}

function makeWallWithDoorX(
  id: string,
  z: number,
  minY: number,
  maxY: number,
  minX: number,
  maxX: number,
  doorCenterX: number,
  doorWidth: number,
  doorHeight: number,
  material: WallBox['material'],
  castShadow = false
): WallBox[] {
  const half = doorWidth / 2;
  const dMin = doorCenterX - half;
  const dMax = doorCenterX + half;
  const t = 0.125;
  const out: WallBox[] = [];
  if (dMin > minX + 0.05) {
    out.push({ id: `${id}_s1`, minX, maxX: dMin, minY, maxY, minZ: z - t, maxZ: z + t, material, castShadow });
  }
  if (dMax < maxX - 0.05) {
    out.push({ id: `${id}_s2`, minX: dMax, maxX, minY, maxY, minZ: z - t, maxZ: z + t, material, castShadow });
  }
  if (minY + doorHeight < maxY - 0.05) {
    out.push({ id: `${id}_hdr`, minX: dMin, maxX: dMax, minY: minY + doorHeight, maxY, minZ: z - t, maxZ: z + t, material, castShadow });
  }
  return out;
}

function makeWallWithTwoDoorsZ(
  id: string,
  x: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
  d1CenterZ: number,
  d2CenterZ: number,
  doorWidth: number,
  doorHeight: number,
  material: WallBox['material']
): WallBox[] {
  const h = doorWidth / 2;
  const [a, b] = d1CenterZ < d2CenterZ ? [d1CenterZ, d2CenterZ] : [d2CenterZ, d1CenterZ];
  const t = 0.125;
  const out: WallBox[] = [];
  if (a - h > minZ + 0.05) {
    out.push({ id: `${id}_a`, minX: x - t, maxX: x + t, minY, maxY, minZ, maxZ: a - h, material });
  }
  if (b - h > a + h + 0.05) {
    out.push({ id: `${id}_b`, minX: x - t, maxX: x + t, minY, maxY, minZ: a + h, maxZ: b - h, material });
  }
  if (maxZ > b + h + 0.05) {
    out.push({ id: `${id}_c`, minX: x - t, maxX: x + t, minY, maxY, minZ: b + h, maxZ, material });
  }
  out.push({ id: `${id}_h1`, minX: x - t, maxX: x + t, minY: minY + doorHeight, maxY, minZ: a - h, maxZ: a + h, material });
  out.push({ id: `${id}_h2`, minX: x - t, maxX: x + t, minY: minY + doorHeight, maxY, minZ: b - h, maxZ: b + h, material });
  return out;
}

export const WALL_BOXES: WallBox[] = [
  // === GROUND FLOOR WALLS (y = 0 .. 3.65) ===
  ...makeWallWithDoorX('gf_front', 11.4, 0, 3.65, -4.32, 4.32, 0.0, 1.8, 2.6, 'wallpaper', true),
  { id: 'gf_dining_s', minX: -14.72, maxX: -4.2, minY: 0, maxY: 3.65, minZ: 10.68, maxZ: 10.92, material: 'wallpaper', castShadow: true },
  { id: 'gf_trophy_s', minX: 4.2, maxX: 14.72, minY: 0, maxY: 3.65, minZ: 10.68, maxZ: 10.92, material: 'wallpaper', castShadow: true },
  { id: 'gf_west_ext', minX: -14.72, maxX: -14.48, minY: 0, maxY: 3.65, minZ: -11.62, maxZ: 10.92, material: 'wallpaper', castShadow: true },
  { id: 'gf_east_ext', minX: 14.48, maxX: 14.72, minY: 0, maxY: 3.65, minZ: -11.62, maxZ: 10.92, material: 'wallpaper', castShadow: true },

  // North Exterior with Yard Doors
  ...makeWallWithDoorX('gf_lib_n', -11.5, 0, 3.65, -14.72, -4.2, -9.0, 1.72, 2.48, 'wallpaper', true),
  ...makeWallWithDoorX('gf_pantry_n', -11.5, 0, 3.65, 8.88, 14.72, 11.4, 1.72, 2.48, 'wallpaper', true),

  ...makeWallWithTwoDoorsZ('gf_foyer_w', -4.2, 0, 3.65, -11.62, 11.52, -2.0, 4.5, 1.72, 2.48, 'wallpaper'),
  ...makeWallWithTwoDoorsZ('gf_foyer_e', 4.2, 0, 3.65, -11.62, 11.52, -2.0, 4.5, 1.72, 2.48, 'wallpaper'),

  ...makeWallWithDoorX('gf_din_lib', 1.0, 0, 3.65, -14.6, -4.2, -9.0, 1.72, 2.48, 'wallpaper'),
  ...makeWallWithDoorX('gf_tro_kit', 1.0, 0, 3.65, 4.2, 14.6, 9.0, 1.72, 2.48, 'wallpaper'),
  ...makeWallWithDoorX('gf_kit_n_west', -6.0, 0, 3.65, 4.2, 8.88, 7.65, 2.44, 3.05, 'wallpaper'),
  ...makeWallWithDoorX('gf_kit_n_east', -6.0, 0, 3.65, 8.88, 14.6, 11.5, 1.72, 2.48, 'wallpaper'),
  { id: 'gf_pantry_w', minX: 8.88, maxX: 9.12, minY: 0, maxY: 3.65, minZ: -11.62, maxZ: -6.0, material: 'wallpaper' },
  { id: 'gf_bs_shaft_w', minX: 6.18, maxX: 6.42, minY: 0, maxY: 3.65, minZ: -11.12, maxZ: -6.0, material: 'concrete' },
  { id: 'gf_bs_shaft_n', minX: 6.18, maxX: 9.12, minY: 0, maxY: 3.65, minZ: -11.12, maxZ: -10.9, material: 'concrete' },

  // Central Stairwell Shaft Enclosure (North end)
  { id: 'stair_shaft_n', minX: -4.72, maxX: 9.12, minY: 0, maxY: 3.65, minZ: -12.62, maxZ: -12.38, material: 'brick', castShadow: true },
  { id: 'stair_shaft_n_up', minX: -4.72, maxX: 4.72, minY: 3.65, maxY: 7.3, minZ: -12.62, maxZ: -12.38, material: 'wallpaper', castShadow: true },
  { id: 'yard_shaft_w', minX: -4.32, maxX: -4.08, minY: 0, maxY: 3.65, minZ: -12.62, maxZ: -11.5, material: 'brick', castShadow: true },

  // === BACKYARD PERIMETER FENCE & GARDEN SHED ===
  { id: 'yard_fence_w', minX: -17.4, maxX: -17.1, minY: 0, maxY: 2.45, minZ: -27.4, maxZ: -11.4, material: 'fence_wood', castShadow: true },
  { id: 'yard_fence_e', minX: 17.1, maxX: 17.4, minY: 0, maxY: 2.45, minZ: -27.4, maxZ: -11.4, material: 'fence_wood', castShadow: true },
  { id: 'yard_fence_sw', minX: -17.4, maxX: -14.6, minY: 0, maxY: 2.45, minZ: -11.65, maxZ: -11.35, material: 'fence_wood', castShadow: true },
  { id: 'yard_fence_se', minX: 14.6, maxX: 17.4, minY: 0, maxY: 2.45, minZ: -11.65, maxZ: -11.35, material: 'fence_wood', castShadow: true },
  ...makeWallWithDoorX('yard_fence_n', -27.25, 0, 2.45, -17.4, 17.4, 0.0, 2.5, 2.45, 'fence_wood', true),

  // Backyard Garden Shed
  ...makeWallWithDoorZ('shed_w', 7.5, 0, 2.9, -23.92, -18.38, -21.0, 1.6, 2.4, 'wood_dark', true),
  { id: 'shed_e', minX: 12.68, maxX: 12.92, minY: 0, maxY: 2.9, minZ: -23.92, maxZ: -18.38, material: 'wood_dark', castShadow: true },
  { id: 'shed_n', minX: 7.38, maxX: 12.92, minY: 0, maxY: 2.9, minZ: -23.92, maxZ: -23.68, material: 'wood_dark', castShadow: true },
  { id: 'shed_s', minX: 7.38, maxX: 12.92, minY: 0, maxY: 2.9, minZ: -18.62, maxZ: -18.38, material: 'wood_dark', castShadow: true },

  // === 1ST UPPER WING WALLS (y = 3.65 .. 7.3) ===
  { id: 'uf_west_ext', minX: -13.72, maxX: -13.48, minY: 3.65, maxY: 7.3, minZ: -11.62, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  { id: 'uf_east_ext', minX: 13.48, maxX: 13.72, minY: 3.65, maxY: 7.3, minZ: -11.62, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  { id: 'uf_north_w', minX: -13.72, maxX: -4.6, minY: 3.65, maxY: 7.3, minZ: -11.62, maxZ: -11.38, material: 'wallpaper', castShadow: true },
  { id: 'uf_north_e', minX: 4.6, maxX: 13.72, minY: 3.65, maxY: 7.3, minZ: -11.62, maxZ: -11.38, material: 'wallpaper', castShadow: true },
  { id: 'uf_south_w', minX: -13.72, maxX: -4.6, minY: 3.65, maxY: 7.3, minZ: 7.68, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  { id: 'uf_south_c', minX: -4.72, maxX: 4.72, minY: 3.65, maxY: 7.3, minZ: 7.68, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  { id: 'uf_south_e', minX: 4.6, maxX: 13.72, minY: 3.65, maxY: 7.3, minZ: 7.68, maxZ: 7.92, material: 'wallpaper', castShadow: true },

  ...makeWallWithTwoDoorsZ('uf_hall_w', -4.6, 3.65, 7.3, -12.5, 7.92, -5.5, 3.2, 1.72, 2.48, 'wallpaper'),
  ...makeWallWithTwoDoorsZ('uf_hall_e', 4.6, 3.65, 7.3, -12.5, 7.92, -3.0, 3.5, 1.72, 2.48, 'wallpaper'),

  { id: 'uf_master_zombie', minX: -13.6, maxX: -4.6, minY: 3.65, maxY: 7.3, minZ: -1.12, maxZ: -0.88, material: 'wallpaper' },
  { id: 'uf_nurs_bath', minX: 4.6, maxX: 13.6, minY: 3.65, maxY: 7.3, minZ: -0.12, maxZ: 0.12, material: 'tile_wall' },

  { id: 'uf_rail_w', minX: -1.65, maxX: -1.5, minY: 3.65, maxY: 4.65, minZ: -10.5, maxZ: -3.45, material: 'wood_trim' },
  { id: 'uf_rail_e', minX: 1.5, maxX: 1.65, minY: 3.65, maxY: 4.65, minZ: -12.4, maxZ: -3.45, material: 'wood_trim' },
  { id: 'uf_rail_s', minX: -1.65, maxX: 1.65, minY: 3.65, maxY: 4.65, minZ: -3.55, maxZ: -3.4, material: 'wood_trim' },
  { id: 'uf_second_w', minX: 2.15, maxX: 2.3, minY: 3.65, maxY: 7.3, minZ: -10.6, maxZ: -6.0, material: 'wood_dark' },

  // === 2ND FLOOR WALLS (y = 7.3 .. 10.95 — Ghost Room, Antique Study, Music Parlor) ===
  { id: 'sf_west_ext', minX: -13.72, maxX: -13.48, minY: SECOND_FLOOR_Y, maxY: THIRD_FLOOR_Y, minZ: -11.62, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  { id: 'sf_east_ext', minX: 13.48, maxX: 13.72, minY: SECOND_FLOOR_Y, maxY: THIRD_FLOOR_Y, minZ: -11.62, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  { id: 'sf_north_w', minX: -13.72, maxX: -4.6, minY: SECOND_FLOOR_Y, maxY: THIRD_FLOOR_Y, minZ: -11.62, maxZ: -11.38, material: 'wallpaper', castShadow: true },
  { id: 'sf_north_e', minX: 4.6, maxX: 13.72, minY: SECOND_FLOOR_Y, maxY: THIRD_FLOOR_Y, minZ: -11.62, maxZ: -11.38, material: 'wallpaper', castShadow: true },
  { id: 'sf_north_shaft', minX: -4.72, maxX: 4.72, minY: SECOND_FLOOR_Y, maxY: THIRD_FLOOR_Y, minZ: -12.62, maxZ: -12.38, material: 'wallpaper', castShadow: true },
  { id: 'sf_south_w', minX: -13.72, maxX: -4.6, minY: SECOND_FLOOR_Y, maxY: THIRD_FLOOR_Y, minZ: 7.68, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  { id: 'sf_south_c', minX: -4.72, maxX: 4.72, minY: SECOND_FLOOR_Y, maxY: THIRD_FLOOR_Y, minZ: 7.68, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  { id: 'sf_south_e', minX: 4.6, maxX: 13.72, minY: SECOND_FLOOR_Y, maxY: THIRD_FLOOR_Y, minZ: 7.68, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  ...makeWallWithTwoDoorsZ('sf_hall_w', -4.6, SECOND_FLOOR_Y, THIRD_FLOOR_Y, -12.5, 7.92, -3.2, 3.2, 1.72, 2.48, 'wallpaper'),
  ...makeWallWithDoorZ('sf_hall_e', 4.6, SECOND_FLOOR_Y, THIRD_FLOOR_Y, -12.5, 7.92, 3.5, 1.72, 2.48, 'wallpaper'),
  { id: 'sf_ghost_study', minX: -13.6, maxX: -4.6, minY: SECOND_FLOOR_Y, maxY: THIRD_FLOOR_Y, minZ: -1.12, maxZ: -0.88, material: 'wood_dark' },
  // Railings around SECOND_STAIR opening (open north toward sf_north landing)
  { id: 'sf_rail_w', minX: 2.15, maxX: 2.3, minY: SECOND_FLOOR_Y, maxY: SECOND_FLOOR_Y + 0.92, minZ: -10.5, maxZ: -5.9, material: 'wood_trim' },
  { id: 'sf_rail_s', minX: 2.15, maxX: 4.4, minY: SECOND_FLOOR_Y, maxY: SECOND_FLOOR_Y + 0.92, minZ: -6.05, maxZ: -5.9, material: 'wood_trim' },
  { id: 'sf_rail_e', minX: 4.28, maxX: 4.42, minY: SECOND_FLOOR_Y, maxY: SECOND_FLOOR_Y + 0.92, minZ: -10.5, maxZ: -5.9, material: 'wood_trim' },
  { id: 'sf_third_w', minX: -2.2, maxX: -2.05, minY: SECOND_FLOOR_Y, maxY: THIRD_FLOOR_Y, minZ: -10.6, maxZ: -6.0, material: 'wood_dark' },

  // === 3RD FLOOR WALLS (y = 10.95 .. 14.6 — Relic Chamber, Servants' Quarters, Guest Suite) ===
  { id: 'tf_west_ext', minX: -13.72, maxX: -13.48, minY: THIRD_FLOOR_Y, maxY: ATTIC_Y, minZ: -11.62, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  { id: 'tf_east_ext', minX: 13.48, maxX: 13.72, minY: THIRD_FLOOR_Y, maxY: ATTIC_Y, minZ: -11.62, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  { id: 'tf_north_w', minX: -13.72, maxX: -4.6, minY: THIRD_FLOOR_Y, maxY: ATTIC_Y, minZ: -11.62, maxZ: -11.38, material: 'wallpaper', castShadow: true },
  { id: 'tf_north_e', minX: 4.6, maxX: 13.72, minY: THIRD_FLOOR_Y, maxY: ATTIC_Y, minZ: -11.62, maxZ: -11.38, material: 'wallpaper', castShadow: true },
  { id: 'tf_north_shaft', minX: -4.72, maxX: 4.72, minY: THIRD_FLOOR_Y, maxY: ATTIC_Y, minZ: -12.62, maxZ: -12.38, material: 'wallpaper', castShadow: true },
  { id: 'tf_south_w', minX: -13.72, maxX: -4.6, minY: THIRD_FLOOR_Y, maxY: ATTIC_Y, minZ: 7.68, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  { id: 'tf_south_c', minX: -4.72, maxX: 4.72, minY: THIRD_FLOOR_Y, maxY: ATTIC_Y, minZ: 7.68, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  { id: 'tf_south_e', minX: 4.6, maxX: 13.72, minY: THIRD_FLOOR_Y, maxY: ATTIC_Y, minZ: 7.68, maxZ: 7.92, material: 'wallpaper', castShadow: true },
  ...makeWallWithTwoDoorsZ('tf_hall_w', -4.6, THIRD_FLOOR_Y, ATTIC_Y, -12.5, 7.92, -3.2, 3.2, 1.72, 2.48, 'wallpaper'),
  ...makeWallWithDoorZ('tf_hall_e', 4.6, THIRD_FLOOR_Y, ATTIC_Y, -12.5, 7.92, 3.5, 1.72, 2.48, 'wallpaper'),
  { id: 'tf_relic_servants', minX: -13.6, maxX: -4.6, minY: THIRD_FLOOR_Y, maxY: ATTIC_Y, minZ: -1.12, maxZ: -0.88, material: 'brick' },
  // Railings around THIRD_STAIR opening (open north toward tf_north landing)
  { id: 'tf_rail_w', minX: -4.35, maxX: -4.2, minY: THIRD_FLOOR_Y, maxY: THIRD_FLOOR_Y + 0.92, minZ: -10.5, maxZ: -5.9, material: 'wood_trim' },
  { id: 'tf_rail_s', minX: -4.35, maxX: -2.05, minY: THIRD_FLOOR_Y, maxY: THIRD_FLOOR_Y + 0.92, minZ: -6.05, maxZ: -5.9, material: 'wood_trim' },
  { id: 'tf_rail_e', minX: -2.2, maxX: -2.05, minY: THIRD_FLOOR_Y, maxY: THIRD_FLOOR_Y + 0.92, minZ: -10.5, maxZ: -5.9, material: 'wood_trim' },
  { id: 'tf_attic_w', minX: 2.15, maxX: 2.3, minY: THIRD_FLOOR_Y, maxY: ATTIC_Y, minZ: -10.6, maxZ: -6.0, material: 'wood_dark' },

  // === SECRET ATTIC WALLS (y = 14.6 .. 17.8) ===
  { id: 'at_w', minX: -7.72, maxX: -7.48, minY: ATTIC_Y, maxY: ROOFTOP_Y, minZ: -12.62, maxZ: -3.88, material: 'wood_dark', castShadow: true },
  { id: 'at_e', minX: 5.48, maxX: 5.72, minY: ATTIC_Y, maxY: ROOFTOP_Y, minZ: -12.62, maxZ: -3.88, material: 'wood_dark', castShadow: true },
  { id: 'at_n', minX: -7.72, maxX: 5.72, minY: ATTIC_Y, maxY: ROOFTOP_Y, minZ: -12.62, maxZ: -12.38, material: 'wood_dark', castShadow: true },
  { id: 'at_s', minX: -7.72, maxX: 5.72, minY: ATTIC_Y, maxY: ROOFTOP_Y, minZ: -4.12, maxZ: -3.88, material: 'wood_dark', castShadow: true },
  { id: 'at_rail_w', minX: 2.15, maxX: 2.3, minY: ATTIC_Y, maxY: ATTIC_Y + 0.9, minZ: -10.5, maxZ: -5.9, material: 'wood_trim' },
  { id: 'at_rail_s', minX: 2.15, maxX: 4.4, minY: ATTIC_Y, maxY: ATTIC_Y + 0.9, minZ: -6.05, maxZ: -5.9, material: 'wood_trim' },
  { id: 'at_rail_e', minX: 4.25, maxX: 4.4, minY: ATTIC_Y, maxY: ATTIC_Y + 0.9, minZ: -10.5, maxZ: -5.9, material: 'wood_trim' },

  // === ROOFTOP PARAPETS & STAIR HATCH HEADHOUSE (y = 17.8) ===
  { id: 'rf_para_w', minX: -11.95, maxX: -11.65, minY: ROOFTOP_Y, maxY: ROOFTOP_Y + 1.05, minZ: -12.65, maxZ: 4.95, material: 'brick', castShadow: true },
  { id: 'rf_para_e', minX: 7.65, maxX: 7.95, minY: ROOFTOP_Y, maxY: ROOFTOP_Y + 1.05, minZ: -12.65, maxZ: 4.95, material: 'brick', castShadow: true },
  { id: 'rf_para_n_w', minX: -11.95, maxX: 4.95, minY: ROOFTOP_Y, maxY: ROOFTOP_Y + 1.05, minZ: -12.65, maxZ: -12.35, material: 'brick', castShadow: true },
  { id: 'rf_para_n_e', minX: 7.05, maxX: 7.95, minY: ROOFTOP_Y, maxY: ROOFTOP_Y + 1.05, minZ: -12.65, maxZ: -12.35, material: 'brick', castShadow: true },
  { id: 'rf_para_s', minX: -11.95, maxX: 7.95, minY: ROOFTOP_Y, maxY: ROOFTOP_Y + 1.05, minZ: 4.65, maxZ: 4.95, material: 'brick', castShadow: true },
  { id: 'rf_head_w', minX: -6.75, maxX: -6.55, minY: ROOFTOP_Y, maxY: ROOFTOP_Y + 2.65, minZ: -10.6, maxZ: -5.4, material: 'metal_siding', castShadow: true },
  { id: 'rf_head_e', minX: -4.65, maxX: -4.45, minY: ROOFTOP_Y, maxY: ROOFTOP_Y + 2.65, minZ: -10.6, maxZ: -5.4, material: 'metal_siding', castShadow: true },
  { id: 'rf_head_s', minX: -6.75, maxX: -4.45, minY: ROOFTOP_Y, maxY: ROOFTOP_Y + 2.65, minZ: -5.6, maxZ: -5.4, material: 'metal_siding', castShadow: true },
  { id: 'rf_head_hdr', minX: -6.75, maxX: -4.45, minY: ROOFTOP_Y + 2.35, maxY: ROOFTOP_Y + 2.65, minZ: -10.6, maxZ: -10.4, material: 'metal_siding', castShadow: true },

  // === BASEMENT / WINE CELLAR / HIDDEN LOWER VAULT / TRAIN TUNNEL / EXECUTION ROOM (y = -3.65 .. -0.2) ===
  { id: 'bs_boiler_e', minX: 9.18, maxX: 9.42, minY: -3.65, maxY: -0.2, minZ: -13.6, maxZ: -5.4, material: 'concrete' },
  ...makeWallWithDoorX('bs_wine_vault', -13.5, -3.65, -0.2, -10.32, -1.5, -6.0, 1.72, 2.48, 'concrete'),
  { id: 'bs_vault_w', minX: -9.62, maxX: -9.38, minY: -3.65, maxY: -0.2, minZ: -19.62, maxZ: -13.5, material: 'brick' },
  { id: 'bs_vault_e', minX: -2.62, maxX: -2.38, minY: -3.65, maxY: -0.2, minZ: -19.62, maxZ: -13.5, material: 'brick' },
  { id: 'bs_vault_n', minX: -9.62, maxX: -2.38, minY: -3.65, maxY: -0.2, minZ: -19.62, maxZ: -19.38, material: 'brick' },
  ...makeWallWithDoorX('bs_boiler_exec_wall', -13.5, -3.65, -0.2, -1.5, 9.42, 3.5, 1.72, 2.48, 'concrete'),
  { id: 'bs_exec_w', minX: -1.62, maxX: -1.38, minY: -3.65, maxY: -0.2, minZ: -21.12, maxZ: -13.5, material: 'brick' },
  { id: 'bs_exec_e', minX: 8.38, maxX: 8.62, minY: -3.65, maxY: -0.2, minZ: -21.12, maxZ: -13.5, material: 'brick' },
  { id: 'bs_exec_n', minX: -1.62, maxX: 8.62, minY: -3.65, maxY: -0.2, minZ: -21.12, maxZ: -20.88, material: 'brick' },
  { id: 'bs_boiler_s', minX: -10.32, maxX: 9.42, minY: -3.65, maxY: -0.2, minZ: -5.62, maxZ: -5.38, material: 'concrete' },
  ...makeWallWithDoorZ('bs_boil_wine', -2.0, -3.65, -0.2, -13.5, -5.5, -9.5, 2.44, 3.05, 'concrete'),
  ...makeWallWithDoorZ('bs_wine_train', -10.2, -3.65, -0.2, -13.5, -5.5, -9.5, 2.44, 3.05, 'concrete'),
  { id: 'bs_train_n_e', minX: -19.2, maxX: -10.2, minY: -3.65, maxY: -0.2, minZ: -12.72, maxZ: -12.48, material: 'brick' },
  { id: 'bs_train_n_w', minX: -38.1, maxX: -22.8, minY: -3.65, maxY: -0.2, minZ: -12.72, maxZ: -12.48, material: 'brick' },
  { id: 'bs_alcove_n_back', minX: -22.92, maxX: -19.08, minY: -3.65, maxY: -0.2, minZ: -14.72, maxZ: -14.48, material: 'brick' },
  { id: 'bs_alcove_n_w', minX: -22.92, maxX: -22.68, minY: -3.65, maxY: -0.2, minZ: -14.72, maxZ: -12.48, material: 'concrete' },
  { id: 'bs_alcove_n_e', minX: -19.32, maxX: -19.08, minY: -3.65, maxY: -0.2, minZ: -14.72, maxZ: -12.48, material: 'concrete' },
  { id: 'bs_train_s_e', minX: -28.2, maxX: -10.2, minY: -3.65, maxY: -0.2, minZ: -6.52, maxZ: -6.28, material: 'brick' },
  { id: 'bs_train_s_w', minX: -38.1, maxX: -31.8, minY: -3.65, maxY: -0.2, minZ: -6.52, maxZ: -6.28, material: 'brick' },
  { id: 'bs_alcove_s_back', minX: -31.92, maxX: -28.08, minY: -3.65, maxY: -0.2, minZ: -4.52, maxZ: -4.28, material: 'brick' },
  { id: 'bs_alcove_s_w', minX: -31.92, maxX: -31.68, minY: -3.65, maxY: -0.2, minZ: -6.52, maxZ: -4.28, material: 'concrete' },
  { id: 'bs_alcove_s_e', minX: -28.32, maxX: -28.08, minY: -3.65, maxY: -0.2, minZ: -6.52, maxZ: -4.28, material: 'concrete' },
  { id: 'bs_train_w', minX: -38.12, maxX: -37.88, minY: -3.65, maxY: -0.2, minZ: -12.72, maxZ: -6.28, material: 'brick' },
];

export const DOORS: DoorDef[] = [
  // Route 1: Front Exit
  {
    id: 'door_front_exit',
    roomA: 'foyer',
    roomB: 'foyer',
    hingeX: -0.9,
    hingeY: GROUND_Y,
    hingeZ: 11.4,
    width: 1.8,
    height: 2.55,
    axis: 'x',
    dir: 1,
    swingSign: -1,
    isFrontExit: true,
    planksCount: 2,
  },
  // Ground Floor Interior Doors
  { id: 'door_library', roomA: 'foyer', roomB: 'library', hingeX: -4.2, hingeY: GROUND_Y, hingeZ: -2.84, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: 1 },
  { id: 'door_dining', roomA: 'foyer', roomB: 'dining_hall', hingeX: -4.2, hingeY: GROUND_Y, hingeZ: 3.66, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: 1 },
  { id: 'door_din_lib', roomA: 'dining_hall', roomB: 'library', hingeX: -9.84, hingeY: GROUND_Y, hingeZ: 1.0, width: 1.68, height: 2.44, axis: 'x', dir: 1, swingSign: -1 },
  { id: 'door_kitchen', roomA: 'foyer', roomB: 'kitchen', hingeX: 4.2, hingeY: GROUND_Y, hingeZ: -2.84, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: -1 },
  { id: 'door_trophy', roomA: 'foyer', roomB: 'trophy_room', hingeX: 4.2, hingeY: GROUND_Y, hingeZ: 3.66, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: -1 },
  { id: 'door_tro_kit', roomA: 'trophy_room', roomB: 'kitchen', hingeX: 8.16, hingeY: GROUND_Y, hingeZ: 1.0, width: 1.68, height: 2.44, axis: 'x', dir: 1, swingSign: -1 },
  { id: 'door_pantry', roomA: 'kitchen', roomB: 'pantry', hingeX: 10.66, hingeY: GROUND_Y, hingeZ: -6.0, width: 1.68, height: 2.44, axis: 'x', dir: 1, swingSign: 1 },
  { id: 'door_basement', roomA: 'kitchen', roomB: 'basement_stairs', hingeX: 6.45, hingeY: GROUND_Y, hingeZ: -6.0, width: 2.4, height: 2.95, axis: 'x', dir: 1, swingSign: 1, planksCount: 1 },

  // Backyard Connections, Shed & Route 2: Yard Gate
  { id: 'door_yard_back', roomA: 'library', roomB: 'yard', hingeX: -9.84, hingeY: GROUND_Y, hingeZ: -11.5, width: 1.68, height: 2.44, axis: 'x', dir: 1, swingSign: -1 },
  { id: 'door_yard_pantry', roomA: 'pantry', roomB: 'yard', hingeX: 10.56, hingeY: GROUND_Y, hingeZ: -11.5, width: 1.68, height: 2.44, axis: 'x', dir: 1, swingSign: -1 },
  { id: 'door_yard_shed', roomA: 'yard', roomB: 'yard_shed', hingeX: 7.5, hingeY: GROUND_Y, hingeZ: -21.78, width: 1.56, height: 2.38, axis: 'z', dir: 1, swingSign: 1, isYardShedDoor: true },
  { id: 'door_yard_gate', roomA: 'yard', roomB: 'yard', hingeX: -1.24, hingeY: GROUND_Y, hingeZ: -27.25, width: 2.48, height: 2.38, axis: 'x', dir: 1, swingSign: 1, isYardGate: true },

  // 1st Upper Floor Doors (Master Bedroom starts LOCKED!)
  { id: 'door_master', roomA: 'upper_hall', roomB: 'master_bedroom', hingeX: -4.6, hingeY: UPPER_Y, hingeZ: 2.36, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: 1, isStartRoomDoor: true },
  { id: 'door_zombie_bedroom', roomA: 'upper_hall', roomB: 'zombie_bedroom', hingeX: -4.6, hingeY: UPPER_Y, hingeZ: -6.34, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: 1 },
  { id: 'door_nursery', roomA: 'upper_hall', roomB: 'nursery', hingeX: 4.6, hingeY: UPPER_Y, hingeZ: 2.66, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: -1 },
  { id: 'door_bathroom', roomA: 'upper_hall', roomB: 'bathroom', hingeX: 4.6, hingeY: UPPER_Y, hingeZ: -3.84, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: -1 },

  // 2nd Floor Doors
  { id: 'door_ghost_room', roomA: 'second_hall', roomB: 'ghost_room', hingeX: -4.6, hingeY: SECOND_FLOOR_Y, hingeZ: 2.36, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: 1 },
  { id: 'door_study_room', roomA: 'second_hall', roomB: 'study_room', hingeX: -4.6, hingeY: SECOND_FLOOR_Y, hingeZ: -4.04, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: 1 },
  { id: 'door_music_parlor', roomA: 'second_hall', roomB: 'music_parlor', hingeX: 4.6, hingeY: SECOND_FLOOR_Y, hingeZ: 2.66, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: -1 },

  // 3rd Floor Doors
  { id: 'door_relic_room', roomA: 'third_hall', roomB: 'relic_room', hingeX: -4.6, hingeY: THIRD_FLOOR_Y, hingeZ: 2.36, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: 1 },
  { id: 'door_servants', roomA: 'third_hall', roomB: 'servants_quarters', hingeX: -4.6, hingeY: THIRD_FLOOR_Y, hingeZ: -4.04, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: 1 },
  { id: 'door_guest_suite', roomA: 'third_hall', roomB: 'guest_suite', hingeX: 4.6, hingeY: THIRD_FLOOR_Y, hingeZ: 2.66, width: 1.68, height: 2.44, axis: 'z', dir: 1, swingSign: -1 },

  // Rooftop Hatch Access Door
  { id: 'door_roof_hatch', roomA: 'roof_stairs', roomB: 'rooftop', hingeX: -6.5, hingeY: ROOFTOP_Y, hingeZ: -10.5, width: 1.84, height: 2.35, axis: 'x', dir: 1, swingSign: -1, isRoofHatch: true },

  // Basement Wine Cellar, Hidden Lower Vault, Execution Cell & Route 3: Underground Train Tunnel Gate
  { id: 'door_wine', roomA: 'boiler_room', roomB: 'wine_cellar', hingeX: -2.0, hingeY: BASEMENT_Y, hingeZ: -10.7, width: 2.4, height: 2.95, axis: 'z', dir: 1, swingSign: 1 },
  { id: 'door_basement_secret', roomA: 'wine_cellar', roomB: 'secret_vault', hingeX: -6.86, hingeY: BASEMENT_Y, hingeZ: -13.5, width: 1.72, height: 2.48, axis: 'x', dir: 1, swingSign: -1, isBasementSecretDoor: true },
  { id: 'door_execution', roomA: 'boiler_room', roomB: 'execution_room', hingeX: 2.64, hingeY: BASEMENT_Y, hingeZ: -13.5, width: 1.72, height: 2.48, axis: 'x', dir: 1, swingSign: -1, isExecutionDoor: true },
  { id: 'door_train_gate', roomA: 'wine_cellar', roomB: 'train_tunnel', hingeX: -10.2, hingeY: BASEMENT_Y, hingeZ: -10.7, width: 2.4, height: 2.95, axis: 'z', dir: 1, swingSign: 1, isTrainGate: true },
];

export const HIDING_SPOTS: HidingSpotDef[] = [
  { id: 'hide_master_wardrobe', kind: 'wardrobe', room: 'master_bedroom', x: -5.6, y: UPPER_Y, z: 7.0, rotY: Math.PI, entryX: -5.6, entryY: UPPER_Y, entryZ: 5.7, viewYaw: 0 },
  { id: 'hide_master_bed', kind: 'bed', room: 'master_bedroom', x: -11.7, y: UPPER_Y, z: 0.8, rotY: Math.PI / 2, entryX: -10.2, entryY: UPPER_Y, entryZ: 2.3, viewYaw: Math.PI },
  { id: 'hide_nursery_wardrobe', kind: 'wardrobe', room: 'nursery', x: 12.7, y: UPPER_Y, z: 6.6, rotY: -Math.PI / 2, entryX: 11.4, entryY: UPPER_Y, entryZ: 6.6, viewYaw: Math.PI / 2 },
  { id: 'hide_nursery_bed', kind: 'bed', room: 'nursery', x: 11.7, y: UPPER_Y, z: 1.4, rotY: -Math.PI / 2, entryX: 10.1, entryY: UPPER_Y, entryZ: 2.9, viewYaw: 0 },
  { id: 'hide_study_wardrobe', kind: 'wardrobe', room: 'study_room', x: -12.7, y: SECOND_FLOOR_Y, z: -9.8, rotY: Math.PI / 2, entryX: -11.4, entryY: SECOND_FLOOR_Y, entryZ: -9.8, viewYaw: -Math.PI / 2 },
  { id: 'hide_music_locker', kind: 'locker', room: 'music_parlor', x: 12.7, y: SECOND_FLOOR_Y, z: -9.5, rotY: -Math.PI / 2, entryX: 11.4, entryY: SECOND_FLOOR_Y, entryZ: -9.5, viewYaw: Math.PI / 2 },
  { id: 'hide_servants_wardrobe', kind: 'wardrobe', room: 'servants_quarters', x: -12.7, y: THIRD_FLOOR_Y, z: -9.8, rotY: Math.PI / 2, entryX: -11.4, entryY: THIRD_FLOOR_Y, entryZ: -9.8, viewYaw: -Math.PI / 2 },
  { id: 'hide_guest_bed', kind: 'bed', room: 'guest_suite', x: 11.7, y: THIRD_FLOOR_Y, z: 1.2, rotY: -Math.PI / 2, entryX: 10.1, entryY: THIRD_FLOOR_Y, entryZ: 2.7, viewYaw: 0 },
  { id: 'hide_dining_wardrobe', kind: 'wardrobe', room: 'dining_hall', x: -13.7, y: GROUND_Y, z: 9.4, rotY: Math.PI / 2, entryX: -12.4, entryY: GROUND_Y, entryZ: 9.4, viewYaw: -Math.PI / 2 },
  { id: 'hide_library_locker', kind: 'locker', room: 'library', x: -13.7, y: GROUND_Y, z: -0.2, rotY: Math.PI / 2, entryX: -12.4, entryY: GROUND_Y, entryZ: -0.2, viewYaw: -Math.PI / 2 },
  { id: 'hide_trophy_locker', kind: 'locker', room: 'trophy_room', x: 5.2, y: GROUND_Y, z: 9.8, rotY: Math.PI, entryX: 5.2, entryY: GROUND_Y, entryZ: 8.5, viewYaw: 0 },
  { id: 'hide_boiler_locker', kind: 'locker', room: 'boiler_room', x: 5.0, y: BASEMENT_Y, z: -6.3, rotY: Math.PI, entryX: 5.0, entryY: BASEMENT_Y, entryZ: -7.6, viewYaw: 0 },
  { id: 'hide_vault_locker', kind: 'locker', room: 'secret_vault', x: -8.6, y: BASEMENT_Y, z: -14.8, rotY: Math.PI / 2, entryX: -7.4, entryY: BASEMENT_Y, entryZ: -14.8, viewYaw: -Math.PI / 2 },
  { id: 'hide_attic_wardrobe', kind: 'wardrobe', room: 'attic', x: -6.8, y: ATTIC_Y, z: -4.7, rotY: 0, entryX: -6.8, entryY: ATTIC_Y, entryZ: -5.9, viewYaw: Math.PI },
  { id: 'hide_shed_locker', kind: 'locker', room: 'yard_shed', x: 11.9, y: GROUND_Y, z: -22.8, rotY: -Math.PI / 2, entryX: 10.6, entryY: GROUND_Y, entryZ: -22.8, viewYaw: Math.PI / 2 },
];

export const CONTAINERS: ContainerDef[] = [
  // Ground & Upper Closed Drawers, Cabinets, Wardrobe Compartments & Locked Gun Cabinet
  { id: 'c_foyer_closet', kind: 'wardrobe_stash', room: 'foyer', x: -3.4, y: GROUND_Y, z: 8.6, rotY: Math.PI / 2 },
  { id: 'c_master_nightstand', kind: 'drawer', room: 'master_bedroom', x: -12.8, y: UPPER_Y, z: 3.2, rotY: Math.PI / 2 },
  { id: 'c_master_vanity', kind: 'drawer', room: 'master_bedroom', x: -9.2, y: UPPER_Y, z: 7.15, rotY: Math.PI },
  { id: 'c_master_closet', kind: 'wardrobe_stash', room: 'master_bedroom', x: -12.8, y: UPPER_Y, z: 6.4, rotY: Math.PI / 2 },
  { id: 'c_zombie_nightstand', kind: 'drawer', room: 'zombie_bedroom', x: -8.8, y: UPPER_Y, z: -10.5, rotY: 0 },
  { id: 'c_nursery_chest', kind: 'drawer', room: 'nursery', x: 8.8, y: UPPER_Y, z: 7.15, rotY: Math.PI },
  { id: 'c_nursery_wardrobe_stash', kind: 'cabinet', room: 'nursery', x: 5.5, y: UPPER_Y, z: 6.9, rotY: Math.PI },
  { id: 'c_bath_vanity', kind: 'drawer', room: 'bathroom', x: 12.7, y: UPPER_Y, z: -6.5, rotY: -Math.PI / 2 },
  { id: 'c_bath_cabinet', kind: 'cabinet', room: 'bathroom', x: 6.0, y: UPPER_Y, z: -10.7, rotY: 0 },

  // 2nd Floor Containers (Study & Music Parlor)
  { id: 'c_study_desk', kind: 'drawer', room: 'study_room', x: -9.2, y: SECOND_FLOOR_Y, z: -10.5, rotY: 0 },
  { id: 'c_study_cabinet', kind: 'cabinet', room: 'study_room', x: -6.2, y: SECOND_FLOOR_Y, z: -10.6, rotY: 0 },
  { id: 'c_music_sideboard', kind: 'drawer', room: 'music_parlor', x: 12.7, y: SECOND_FLOOR_Y, z: 2.0, rotY: -Math.PI / 2 },
  { id: 'c_music_cabinet', kind: 'cabinet', room: 'music_parlor', x: 8.2, y: SECOND_FLOOR_Y, z: -10.6, rotY: 0 },

  // 3rd Floor Containers (Relic Chamber Keypad Safe, Servants' Quarters, Guest Suite)
  { id: 'c_keypad_safe', kind: 'keypad_safe', room: 'relic_room', x: -12.6, y: THIRD_FLOOR_Y, z: 3.4, rotY: Math.PI / 2, requiresKeypad: true },
  { id: 'c_relic_chest', kind: 'drawer', room: 'relic_room', x: -9.0, y: THIRD_FLOOR_Y, z: 7.0, rotY: Math.PI },
  { id: 'c_servants_drawer', kind: 'drawer', room: 'servants_quarters', x: -8.6, y: THIRD_FLOOR_Y, z: -10.5, rotY: 0 },
  { id: 'c_servants_cabinet', kind: 'cabinet', room: 'servants_quarters', x: -6.2, y: THIRD_FLOOR_Y, z: -10.6, rotY: 0 },
  { id: 'c_guest_dresser', kind: 'drawer', room: 'guest_suite', x: 9.0, y: THIRD_FLOOR_Y, z: 7.0, rotY: Math.PI },
  { id: 'c_guest_cabinet', kind: 'cabinet', room: 'guest_suite', x: 6.2, y: THIRD_FLOOR_Y, z: -10.6, rotY: 0 },

  // Ground Floor
  { id: 'c_dining_sideboard', kind: 'drawer', room: 'dining_hall', x: -9.2, y: GROUND_Y, z: 10.0, rotY: Math.PI },
  { id: 'c_dining_cabinet', kind: 'cabinet', room: 'dining_hall', x: -13.6, y: GROUND_Y, z: 3.2, rotY: Math.PI / 2 },
  { id: 'c_library_desk', kind: 'drawer', room: 'library', x: -9.2, y: GROUND_Y, z: -6.2, rotY: 0 },
  { id: 'c_kitchen_counter', kind: 'drawer', room: 'kitchen', x: 13.7, y: GROUND_Y, z: -2.5, rotY: -Math.PI / 2 },
  { id: 'c_kitchen_cabinet', kind: 'cabinet', room: 'kitchen', x: 12.2, y: GROUND_Y, z: 0.4, rotY: Math.PI },
  { id: 'c_pantry_shelf', kind: 'drawer', room: 'pantry', x: 13.7, y: GROUND_Y, z: -9.2, rotY: -Math.PI / 2 },
  { id: 'c_gun_cabinet', kind: 'gun_cabinet', room: 'trophy_room', x: 13.5, y: GROUND_Y, z: 6.2, rotY: -Math.PI / 2, requiresTool: 'gun_cabinet_key' },
  { id: 'c_trophy_wardrobe', kind: 'wardrobe_stash', room: 'trophy_room', x: 13.5, y: GROUND_Y, z: 3.2, rotY: -Math.PI / 2 },
  { id: 'c_boiler_cabinet', kind: 'cabinet', room: 'boiler_room', x: 1.5, y: BASEMENT_Y, z: -12.6, rotY: 0 },
  { id: 'c_wine_shelf', kind: 'drawer', room: 'wine_cellar', x: -3.6, y: BASEMENT_Y, z: -12.6, rotY: 0 },
  { id: 'c_vault_cabinet', kind: 'cabinet', room: 'secret_vault', x: -8.6, y: BASEMENT_Y, z: -18.5, rotY: Math.PI / 2 },
  { id: 'c_vault_drawer', kind: 'drawer', room: 'secret_vault', x: -3.5, y: BASEMENT_Y, z: -18.7, rotY: 0 },
  { id: 'c_attic_trunk', kind: 'drawer', room: 'attic', x: -3.2, y: ATTIC_Y, z: -11.5, rotY: 0 },

  // Yard, Garden Shed & Rooftop Closed Cabinets/Boxes
  { id: 'c_yard_cabinet', kind: 'cabinet', room: 'yard', x: -15.8, y: GROUND_Y, z: -22.5, rotY: Math.PI / 2 },
  { id: 'c_shed_cabinet', kind: 'cabinet', room: 'yard_shed', x: 10.8, y: GROUND_Y, z: -19.4, rotY: Math.PI },
  { id: 'c_rooftop_cabinet', kind: 'cabinet', room: 'rooftop', x: 2.8, y: ROOFTOP_Y, z: -4.2, rotY: 0 },
  { id: 'c_rooftop_box', kind: 'drawer', room: 'rooftop', x: -9.8, y: ROOFTOP_Y, z: -2.0, rotY: Math.PI / 2 },

  // Nailed Crates (require Crowbar)
  { id: 'crate_library', kind: 'crate', room: 'library', x: -13.2, y: GROUND_Y, z: -10.2, rotY: 0.2, requiresTool: 'crowbar' },
  { id: 'crate_trophy', kind: 'crate', room: 'trophy_room', x: 12.9, y: GROUND_Y, z: 9.5, rotY: -0.2, requiresTool: 'crowbar' },
  { id: 'crate_wine', kind: 'crate', room: 'wine_cellar', x: -8.6, y: BASEMENT_Y, z: -6.8, rotY: 0.15, requiresTool: 'crowbar' },
  { id: 'crate_attic', kind: 'crate', room: 'attic', x: 0.6, y: ATTIC_Y, z: -5.2, rotY: 0.25, requiresTool: 'crowbar' },
  { id: 'crate_yard_cellar', kind: 'crate', room: 'yard', x: -6.2, y: GROUND_Y, z: -16.2, rotY: 0.1, requiresTool: 'crowbar' },
  { id: 'crate_rooftop', kind: 'crate', room: 'rooftop', x: 5.5, y: ROOFTOP_Y, z: -9.8, rotY: -0.15, requiresTool: 'crowbar' },
  // Underground Train Tunnel Alcoves & West End
  { id: 'c_tunnel_toolbox', kind: 'drawer', room: 'train_tunnel', x: -21.0, y: BASEMENT_Y, z: -14.1, rotY: 0 },
  { id: 'c_tunnel_cabinet', kind: 'cabinet', room: 'train_tunnel', x: -30.0, y: BASEMENT_Y, z: -4.85, rotY: Math.PI },
  { id: 'crate_tunnel', kind: 'crate', room: 'train_tunnel', x: -36.4, y: BASEMENT_Y, z: -11.4, rotY: 0.12, requiresTool: 'crowbar' },
];

export interface StaticCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export const FURNITURE_COLLIDERS: StaticCollider[] = [
  // Foyer
  { id: 'fc_foyer_closet', minX: -4.0, maxX: -2.8, minY: 0, maxY: 2.2, minZ: 7.9, maxZ: 9.3 },
  { id: 'fc_foyer_clock', minX: -4.05, maxX: -3.25, minY: 0, maxY: 2.45, minZ: 8.6, maxZ: 9.4 },
  { id: 'fc_foyer_note_table', minX: 2.9, maxX: 4.0, minY: 0, maxY: 0.9, minZ: 1.6, maxZ: 2.8 },
  // Dining Hall
  { id: 'fc_dining_table', minX: -10.6, maxX: -7.8, minY: 0, maxY: 0.9, minZ: 4.4, maxZ: 6.8 },
  { id: 'fc_dining_side', minX: -9.9, maxX: -8.5, minY: 0, maxY: 1.0, minZ: 9.5, maxZ: 10.5 },
  { id: 'fc_dining_cabinet', minX: -14.2, maxX: -13.0, minY: 0, maxY: 1.85, minZ: 2.5, maxZ: 3.9 },
  { id: 'fc_dining_ward', minX: -14.3, maxX: -13.1, minY: 0, maxY: 2.3, minZ: 8.7, maxZ: 10.1 },
  // Library
  { id: 'fc_lib_desk', minX: -9.8, maxX: -8.6, minY: 0, maxY: 0.9, minZ: -6.7, maxZ: -5.7 },
  { id: 'fc_lib_crate', minX: -13.7, maxX: -12.7, minY: 0, maxY: 0.9, minZ: -10.7, maxZ: -9.7 },
  { id: 'fc_lib_locker', minX: -14.3, maxX: -13.1, minY: 0, maxY: 2.3, minZ: -0.9, maxZ: 0.5 },
  { id: 'fc_lib_shelf1', minX: -14.4, maxX: -13.5, minY: 0, maxY: 2.6, minZ: -7.5, maxZ: -2.5 },
  // Kitchen & Pantry
  { id: 'fc_kit_counter', minX: 13.0, maxX: 14.4, minY: 0, maxY: 1.0, minZ: -4.8, maxZ: -0.2 },
  { id: 'fc_kit_cabinet', minX: 11.5, maxX: 12.9, minY: 0, maxY: 1.85, minZ: -0.1, maxZ: 0.9 },
  { id: 'fc_kit_table', minX: 8.9, maxX: 10.3, minY: 0, maxY: 0.9, minZ: -3.4, maxZ: -2.2 },
  { id: 'fc_pantry_shelf', minX: 13.0, maxX: 14.4, minY: 0, maxY: 1.8, minZ: -10.2, maxZ: -8.2 },
  // Trophy Room
  { id: 'fc_gun_cabinet', minX: 12.9, maxX: 14.2, minY: 0, maxY: 1.9, minZ: 5.5, maxZ: 6.9 },
  { id: 'fc_trophy_wardrobe', minX: 12.8, maxX: 14.3, minY: 0, maxY: 2.2, minZ: 2.5, maxZ: 3.9 },
  { id: 'fc_trophy_hearth', minX: 13.4, maxX: 14.5, minY: 0, maxY: 2.2, minZ: 6.9, maxZ: 8.9 },
  { id: 'fc_trophy_table', minX: 8.3, maxX: 9.7, minY: 0, maxY: 0.9, minZ: 5.6, maxZ: 6.8 },
  { id: 'fc_trophy_sofa', minX: 7.0, maxX: 9.6, minY: 0, maxY: 1.0, minZ: 9.2, maxZ: 10.4 },
  { id: 'fc_trophy_crate', minX: 12.4, maxX: 13.4, minY: 0, maxY: 0.9, minZ: 9.0, maxZ: 10.0 },
  { id: 'fc_trophy_locker', minX: 4.6, maxX: 5.8, minY: 0, maxY: 2.2, minZ: 9.2, maxZ: 10.4 },
  // Backyard & Shed
  { id: 'fc_yard_table', minX: -12.8, maxX: -11.6, minY: 0, maxY: 0.9, minZ: -19.3, maxZ: -18.3 },
  { id: 'fc_yard_cabinet', minX: -16.4, maxX: -15.2, minY: 0, maxY: 1.85, minZ: -23.2, maxZ: -21.8 },
  { id: 'fc_yard_cellar_crate', minX: -6.7, maxX: -5.7, minY: 0, maxY: 0.9, minZ: -16.7, maxZ: -15.7 },
  { id: 'fc_shed_bench', minX: 10.1, maxX: 11.5, minY: 0, maxY: 1.8, minZ: -20.0, maxZ: -18.8 },
  { id: 'fc_shed_locker', minX: 11.4, maxX: 12.5, minY: 0, maxY: 2.2, minZ: -23.5, maxZ: -22.1 },
  // 1st Upper Master Bedroom
  { id: 'fc_master_bed', minX: -13.2, maxX: -10.5, minY: UPPER_Y, maxY: UPPER_Y + 0.9, minZ: -0.1, maxZ: 1.7 },
  { id: 'fc_master_night', minX: -13.3, maxX: -12.3, minY: UPPER_Y, maxY: UPPER_Y + 0.8, minZ: 2.7, maxZ: 3.7 },
  { id: 'fc_master_closet', minX: -13.4, maxX: -12.2, minY: UPPER_Y, maxY: UPPER_Y + 2.2, minZ: 5.7, maxZ: 7.1 },
  { id: 'fc_master_vanity', minX: -9.8, maxX: -8.6, minY: UPPER_Y, maxY: UPPER_Y + 0.8, minZ: 6.6, maxZ: 7.6 },
  { id: 'fc_master_ward', minX: -6.2, maxX: -5.0, minY: UPPER_Y, maxY: UPPER_Y + 2.2, minZ: 6.5, maxZ: 7.6 },
  // Zombie Bedroom
  { id: 'fc_zombie_bed', minX: -13.2, maxX: -10.5, minY: UPPER_Y, maxY: UPPER_Y + 1.0, minZ: -7.6, maxZ: -5.4 },
  { id: 'fc_zombie_night', minX: -9.4, maxX: -8.2, minY: UPPER_Y, maxY: UPPER_Y + 0.8, minZ: -11.0, maxZ: -10.0 },
  // Nursery
  { id: 'fc_nursery_bed', minX: 10.5, maxX: 13.2, minY: UPPER_Y, maxY: UPPER_Y + 0.9, minZ: 0.5, maxZ: 2.3 },
  { id: 'fc_nursery_crib', minX: 6.8, maxX: 8.2, minY: UPPER_Y, maxY: UPPER_Y + 1.1, minZ: 0.4, maxZ: 1.6 },
  { id: 'fc_nursery_ward', minX: 12.1, maxX: 13.3, minY: UPPER_Y, maxY: UPPER_Y + 2.2, minZ: 5.9, maxZ: 7.3 },
  { id: 'fc_nursery_stash', minX: 4.9, maxX: 6.1, minY: UPPER_Y, maxY: UPPER_Y + 1.8, minZ: 6.3, maxZ: 7.5 },
  { id: 'fc_nursery_chest', minX: 8.2, maxX: 9.4, minY: UPPER_Y, maxY: UPPER_Y + 0.8, minZ: 6.6, maxZ: 7.6 },
  // Bathroom
  { id: 'fc_bath_tub', minX: 10.2, maxX: 13.1, minY: UPPER_Y, maxY: UPPER_Y + 0.8, minZ: -11.1, maxZ: -9.5 },
  { id: 'fc_bath_cabinet', minX: 5.3, maxX: 6.7, minY: UPPER_Y, maxY: UPPER_Y + 1.8, minZ: -11.3, maxZ: -10.1 },
  { id: 'fc_bath_vanity', minX: 12.1, maxX: 13.3, minY: UPPER_Y, maxY: UPPER_Y + 0.8, minZ: -7.1, maxZ: -5.9 },
  { id: 'fc_bath_toilet', minX: 12.2, maxX: 13.3, minY: UPPER_Y, maxY: UPPER_Y + 0.9, minZ: -1.8, maxZ: -0.7 },

  // 2nd Floor (Study, Music Parlor, Ghost Room candle altar)
  { id: 'fc_study_desk', minX: -9.8, maxX: -8.6, minY: SECOND_FLOOR_Y, maxY: SECOND_FLOOR_Y + 0.9, minZ: -11.0, maxZ: -10.0 },
  { id: 'fc_study_cabinet', minX: -6.9, maxX: -5.5, minY: SECOND_FLOOR_Y, maxY: SECOND_FLOOR_Y + 1.9, minZ: -11.2, maxZ: -10.0 },
  { id: 'fc_study_ward', minX: -13.3, maxX: -12.1, minY: SECOND_FLOOR_Y, maxY: SECOND_FLOOR_Y + 2.2, minZ: -10.5, maxZ: -9.1 },
  { id: 'fc_music_piano', minX: 8.2, maxX: 10.6, minY: SECOND_FLOOR_Y, maxY: SECOND_FLOOR_Y + 1.15, minZ: 4.0, maxZ: 6.2 },
  { id: 'fc_music_sideboard', minX: 12.1, maxX: 13.3, minY: SECOND_FLOOR_Y, maxY: SECOND_FLOOR_Y + 0.9, minZ: 1.4, maxZ: 2.6 },
  { id: 'fc_music_cabinet', minX: 7.5, maxX: 8.9, minY: SECOND_FLOOR_Y, maxY: SECOND_FLOOR_Y + 1.9, minZ: -11.2, maxZ: -10.0 },
  { id: 'fc_music_locker', minX: 12.1, maxX: 13.3, minY: SECOND_FLOOR_Y, maxY: SECOND_FLOOR_Y + 2.2, minZ: -10.2, maxZ: -8.8 },
  { id: 'fc_ghost_vanity', minX: -13.1, maxX: -12.0, minY: SECOND_FLOOR_Y, maxY: SECOND_FLOOR_Y + 1.0, minZ: 5.4, maxZ: 6.9 },

  // 3rd Floor (Relic Chamber, Servants' Quarters, Guest Suite)
  { id: 'fc_keypad_safe', minX: -13.25, maxX: -12.0, minY: THIRD_FLOOR_Y, maxY: THIRD_FLOOR_Y + 1.65, minZ: 2.8, maxZ: 4.0 },
  { id: 'fc_relic_chest', minX: -9.6, maxX: -8.4, minY: THIRD_FLOOR_Y, maxY: THIRD_FLOOR_Y + 0.9, minZ: 6.4, maxZ: 7.5 },
  { id: 'fc_servants_drawer', minX: -9.2, maxX: -8.0, minY: THIRD_FLOOR_Y, maxY: THIRD_FLOOR_Y + 0.9, minZ: -11.0, maxZ: -10.0 },
  { id: 'fc_servants_cabinet', minX: -6.9, maxX: -5.5, minY: THIRD_FLOOR_Y, maxY: THIRD_FLOOR_Y + 1.9, minZ: -11.2, maxZ: -10.0 },
  { id: 'fc_servants_ward', minX: -13.3, maxX: -12.1, minY: THIRD_FLOOR_Y, maxY: THIRD_FLOOR_Y + 2.2, minZ: -10.5, maxZ: -9.1 },
  { id: 'fc_guest_bed', minX: 10.5, maxX: 13.2, minY: THIRD_FLOOR_Y, maxY: THIRD_FLOOR_Y + 0.9, minZ: 0.3, maxZ: 2.1 },
  { id: 'fc_guest_dresser', minX: 8.4, maxX: 9.6, minY: THIRD_FLOOR_Y, maxY: THIRD_FLOOR_Y + 0.9, minZ: 6.4, maxZ: 7.5 },
  { id: 'fc_guest_cabinet', minX: 5.5, maxX: 6.9, minY: THIRD_FLOOR_Y, maxY: THIRD_FLOOR_Y + 1.9, minZ: -11.2, maxZ: -10.0 },

  // Attic
  { id: 'fc_attic_ward', minX: -7.4, maxX: -6.2, minY: ATTIC_Y, maxY: ATTIC_Y + 2.2, minZ: -5.3, maxZ: -4.1 },
  { id: 'fc_attic_trunk', minX: -3.8, maxX: -2.6, minY: ATTIC_Y, maxY: ATTIC_Y + 0.8, minZ: -12.1, maxZ: -11.0 },
  { id: 'fc_attic_crate', minX: 0.1, maxX: 1.1, minY: ATTIC_Y, maxY: ATTIC_Y + 0.9, minZ: -5.7, maxZ: -4.7 },
  // Rooftop
  { id: 'fc_roof_ac', minX: 1.4, maxX: 3.4, minY: ROOFTOP_Y, maxY: ROOFTOP_Y + 1.6, minZ: -10.8, maxZ: -9.2 },
  { id: 'fc_roof_antenna', minX: -10.2, maxX: -9.2, minY: ROOFTOP_Y, maxY: ROOFTOP_Y + 1.4, minZ: -10.2, maxZ: -9.2 },
  { id: 'fc_roof_bench', minX: 2.1, maxX: 3.5, minY: ROOFTOP_Y, maxY: ROOFTOP_Y + 1.8, minZ: -4.7, maxZ: -3.7 },
  { id: 'fc_roof_box', minX: -10.4, maxX: -9.2, minY: ROOFTOP_Y, maxY: ROOFTOP_Y + 0.9, minZ: -2.6, maxZ: -1.4 },
  { id: 'fc_roof_crate', minX: 5.0, maxX: 6.0, minY: ROOFTOP_Y, maxY: ROOFTOP_Y + 0.9, minZ: -10.3, maxZ: -9.3 },
  // Basement Boiler, Wine Cellar & Underground Railcar
  { id: 'fc_boil_boiler', minX: 3.2, maxX: 5.2, minY: -3.65, maxY: -1.2, minZ: -13.0, maxZ: -11.2 },
  { id: 'fc_boil_bench', minX: 0.7, maxX: 2.3, minY: -3.65, maxY: -1.8, minZ: -13.1, maxZ: -12.1 },
  { id: 'fc_boil_locker', minX: 4.4, maxX: 5.6, minY: -3.65, maxY: -1.3, minZ: -6.9, maxZ: -5.8 },
  { id: 'fc_wine_shelf', minX: -4.2, maxX: -3.0, minY: -3.65, maxY: -2.6, minZ: -13.1, maxZ: -12.1 },
  { id: 'fc_vault_locker', minX: -9.2, maxX: -8.0, minY: -3.65, maxY: -1.35, minZ: -15.5, maxZ: -14.1 },
  { id: 'fc_vault_cabinet', minX: -9.2, maxX: -8.0, minY: -3.65, maxY: -1.8, minZ: -19.2, maxZ: -17.8 },
  { id: 'fc_vault_drawer', minX: -4.1, maxX: -2.9, minY: -3.65, maxY: -2.6, minZ: -19.2, maxZ: -18.2 },
  { id: 'fc_wine_barrels', minX: -7.3, maxX: -3.7, minY: -3.65, maxY: -2.6, minZ: -6.9, maxZ: -5.7 },
  { id: 'fc_wine_crate', minX: -9.1, maxX: -8.1, minY: -3.65, maxY: -2.7, minZ: -7.3, maxZ: -6.3 },
  { id: 'fc_railcar_body', minX: -28.6, maxX: -21.4, minY: -3.65, maxY: -1.3, minZ: -10.35, maxZ: -8.65 },
  { id: 'fc_tunnel_toolbox', minX: -21.6, maxX: -20.4, minY: -3.65, maxY: -2.65, minZ: -14.55, maxZ: -13.65 },
  { id: 'fc_tunnel_cabinet', minX: -30.7, maxX: -29.3, minY: -3.65, maxY: -1.8, minZ: -5.3, maxZ: -4.4 },
  { id: 'fc_tunnel_crate', minX: -36.9, maxX: -35.9, minY: -3.65, maxY: -2.75, minZ: -11.9, maxZ: -10.9 },
  // Staircase side stringer guards so actors climbing/descending cannot slip off the sides
  { id: 'fc_main_stair_w', minX: -1.68, maxX: -1.5, minY: 0.15, maxY: UPPER_Y, minZ: -10.5, maxZ: -3.55 },
  { id: 'fc_main_stair_e', minX: 1.5, maxX: 1.68, minY: 0.15, maxY: UPPER_Y, minZ: -10.5, maxZ: -3.55 },
  { id: 'fc_second_stair_e', minX: 4.3, maxX: 4.46, minY: UPPER_Y + 0.15, maxY: SECOND_FLOOR_Y, minZ: -10.5, maxZ: -6.0 },
  { id: 'fc_third_stair_w', minX: -4.36, maxX: -4.2, minY: SECOND_FLOOR_Y + 0.15, maxY: THIRD_FLOOR_Y, minZ: -10.5, maxZ: -6.0 },
  { id: 'fc_attic_stair_e', minX: 4.3, maxX: 4.46, minY: THIRD_FLOOR_Y + 0.15, maxY: ATTIC_Y, minZ: -10.5, maxZ: -6.0 },
  { id: 'fc_roof_stair_w', minX: -6.72, maxX: -6.58, minY: ATTIC_Y + 0.15, maxY: ROOFTOP_Y, minZ: -10.5, maxZ: -5.5 },
  { id: 'fc_roof_stair_e', minX: -4.62, maxX: -4.48, minY: ATTIC_Y + 0.15, maxY: ROOFTOP_Y, minZ: -10.5, maxZ: -5.5 },
  // Rooftop-to-Backyard Freight Lift shaft enclosure
  { id: 'fc_lift_side_w', minX: 4.74, maxX: 4.96, minY: 0.0, maxY: ROOFTOP_Y + 3.1, minZ: -15.12, maxZ: -12.76 },
  { id: 'fc_lift_side_e', minX: 7.04, maxX: 7.26, minY: 0.0, maxY: ROOFTOP_Y + 3.1, minZ: -15.12, maxZ: -12.76 },
  { id: 'fc_lift_south_shaft', minX: 4.96, maxX: 7.04, minY: 0.0, maxY: ROOFTOP_Y - 0.15, minZ: -12.96, maxZ: -12.76 },
  { id: 'fc_lift_north_upper', minX: 4.96, maxX: 7.04, minY: 2.15, maxY: ROOFTOP_Y + 3.1, minZ: -15.18, maxZ: -14.98 },
];

export interface PaintingPlacementConfig {
  id: string;
  floorY: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  w: number;
  h: number;
  texIdx: number;
  track: boolean;
}

export const BOARDED_WINDOWS = [
  { x: -14.447, y: GROUND_Y + 1.75, z: 4.5, rotY: Math.PI / 2 },
  { x: 14.447, y: GROUND_Y + 1.75, z: -2.5, rotY: -Math.PI / 2 },
  { x: -13.447, y: UPPER_Y + 1.75, z: 2.0, rotY: Math.PI / 2 },
  { x: 13.447, y: UPPER_Y + 1.75, z: 2.2, rotY: -Math.PI / 2 },
  { x: 0.0, y: UPPER_Y + 1.85, z: 7.647, rotY: Math.PI },
  { x: 0.0, y: SECOND_FLOOR_Y + 1.85, z: 7.647, rotY: Math.PI },
  { x: 0.0, y: THIRD_FLOOR_Y + 1.85, z: 7.647, rotY: Math.PI },
];

export const PAINTING_CONFIGS: PaintingPlacementConfig[] = [
  { id: 'p_foyer_w', floorY: GROUND_Y, x: -4.047, y: GROUND_Y + 1.65, z: 1.2, rotY: Math.PI / 2, w: 0.9, h: 1.15, texIdx: 0, track: true },
  { id: 'p_foyer_e', floorY: GROUND_Y, x: 4.047, y: GROUND_Y + 1.65, z: 1.2, rotY: -Math.PI / 2, w: 0.9, h: 1.15, texIdx: 1, track: false },
  { id: 'p_dining_s', floorY: GROUND_Y, x: -6.4, y: GROUND_Y + 1.65, z: 10.647, rotY: Math.PI, w: 1.35, h: 0.95, texIdx: 2, track: false },
  { id: 'p_dining_w', floorY: GROUND_Y, x: -14.447, y: GROUND_Y + 1.65, z: 6.8, rotY: Math.PI / 2, w: 0.85, h: 1.1, texIdx: 0, track: true },
  { id: 'p_library_e', floorY: GROUND_Y, x: -4.353, y: GROUND_Y + 1.65, z: -7.2, rotY: -Math.PI / 2, w: 1.35, h: 0.95, texIdx: 2, track: false },
  { id: 'p_trophy_s', floorY: GROUND_Y, x: 11.2, y: GROUND_Y + 1.65, z: 10.647, rotY: Math.PI, w: 0.9, h: 1.12, texIdx: 3, track: true },
  { id: 'p_upper_w', floorY: UPPER_Y, x: -4.447, y: UPPER_Y + 1.65, z: -1.2, rotY: Math.PI / 2, w: 0.88, h: 1.12, texIdx: 3, track: true },
  { id: 'p_upper_e', floorY: UPPER_Y, x: 4.447, y: UPPER_Y + 1.65, z: -0.2, rotY: -Math.PI / 2, w: 0.88, h: 1.12, texIdx: 0, track: true },
  { id: 'p_upper_s', floorY: UPPER_Y, x: -2.4, y: UPPER_Y + 1.65, z: 7.647, rotY: Math.PI, w: 1.25, h: 0.92, texIdx: 2, track: false },
  { id: 'p_master_w', floorY: UPPER_Y, x: -13.447, y: UPPER_Y + 1.65, z: 4.8, rotY: Math.PI / 2, w: 0.85, h: 1.08, texIdx: 1, track: false },
  { id: 'p_zombie_w', floorY: UPPER_Y, x: -13.447, y: UPPER_Y + 1.65, z: -3.2, rotY: Math.PI / 2, w: 0.85, h: 1.08, texIdx: 0, track: true },
  { id: 'p_nursery_e', floorY: UPPER_Y, x: 13.447, y: UPPER_Y + 1.65, z: 4.2, rotY: -Math.PI / 2, w: 0.82, h: 1.05, texIdx: 3, track: true },
  { id: 'p_second_hall_e', floorY: SECOND_FLOOR_Y, x: 4.447, y: SECOND_FLOOR_Y + 1.65, z: -1.0, rotY: -Math.PI / 2, w: 0.92, h: 1.16, texIdx: 0, track: true },
  { id: 'p_ghost_room_w', floorY: SECOND_FLOOR_Y, x: -13.447, y: SECOND_FLOOR_Y + 1.65, z: 2.8, rotY: Math.PI / 2, w: 0.92, h: 1.18, texIdx: 3, track: true },
  { id: 'p_music_e', floorY: SECOND_FLOOR_Y, x: 13.447, y: SECOND_FLOOR_Y + 1.65, z: -2.0, rotY: -Math.PI / 2, w: 1.25, h: 0.94, texIdx: 2, track: false },
  { id: 'p_third_hall_e', floorY: THIRD_FLOOR_Y, x: 4.447, y: THIRD_FLOOR_Y + 1.65, z: -1.0, rotY: -Math.PI / 2, w: 0.9, h: 1.14, texIdx: 1, track: false },
  { id: 'p_relic_s', floorY: THIRD_FLOOR_Y, x: -6.4, y: THIRD_FLOOR_Y + 1.65, z: 7.647, rotY: Math.PI, w: 0.9, h: 1.14, texIdx: 0, track: true },
  { id: 'p_attic_w', floorY: ATTIC_Y, x: -7.447, y: ATTIC_Y + 1.65, z: -8.2, rotY: Math.PI / 2, w: 0.9, h: 1.1, texIdx: 0, track: true },
];

export const HIDDEN_LOCKER_DEF = {
  id: 'master_hidden_locker',
  room: 'master_bedroom' as RoomId,
  x: -7.5,
  y: UPPER_Y,
  z: -0.88,
  rotY: 0,
};

// Dedicated Ghost Room Anchor (2nd Floor West South)
export const GHOST_NPC_POS = { x: -10.8, y: SECOND_FLOOR_Y, z: 3.4, yaw: Math.PI / 2 };

// 3-Switch Order Puzzle positions across upper rooms
export const SWITCH_PUZZLE_POSITIONS = [
  { id: 'switch_0', label: 'Amber Switch (I)', x: -13.42, y: SECOND_FLOOR_Y + 1.4, z: -6.4, rotY: Math.PI / 2 },
  { id: 'switch_1', label: 'Crimson Switch (II)', x: 13.42, y: SECOND_FLOOR_Y + 1.4, z: -5.4, rotY: -Math.PI / 2 },
  { id: 'switch_2', label: 'Silver Switch (III)', x: -13.42, y: THIRD_FLOOR_Y + 1.4, z: 5.8, rotY: Math.PI / 2 },
] as const;

export const TRAIN_RAILCAR_POS = { x: -25.0, y: BASEMENT_Y, z: -9.5 };
export const YARD_CELLAR_HATCH_POS = { x: -8.4, y: GROUND_Y, z: -15.5 };
export const UNDERGROUND_MONSTER_SPAWN = { x: -33.5, y: BASEMENT_Y, z: -9.5, yaw: Math.PI / 2 };
export const TUNNEL_PATROL_WAYPOINTS = [
  'wp_tunnel_w',
  'wp_tunnel_s_mid',
  'wp_tunnel_alcove_s',
  'wp_tunnel_e',
  'wp_tunnel_n_mid',
  'wp_tunnel_alcove_n',
];
export const GUARD_DOG_POS = { x: 3.6, y: GROUND_Y, z: -21.8 };
export const GUARD_DOG_POST_POS = { x: 5.2, y: GROUND_Y, z: -21.8 };

// Dedicated Zombie Bed (sleeping spot) & Stand-Up Floor Anchor in Zombie Bedroom
export const ZOMBIE_BED_POS = { x: -11.8, y: UPPER_Y, z: -6.5, yaw: Math.PI / 2 };
export const ZOMBIE_WAKE_POS = { x: -9.6, y: UPPER_Y, z: -6.5, yaw: Math.PI / 2 };

// Locked Basement Execution Room Center (Day 5 Execution Cutscene)
export const EXECUTION_ROOM_CENTER = { x: 3.5, y: BASEMENT_Y, z: -17.4 };

// Connected 3D Room-Graph Navigation Waypoints across all 7 elevations (Basement -> Rooftop)
export const WAYPOINTS: WaypointNode[] = [
  // Ground Floor - Foyer
  { id: 'wp_foyer_s', room: 'foyer', x: 0.0, y: GROUND_Y, z: 8.8, neighbors: ['wp_foyer_mid'] },
  { id: 'wp_foyer_mid', room: 'foyer', x: 0.0, y: GROUND_Y, z: 4.5, neighbors: ['wp_foyer_s', 'wp_foyer_din', 'wp_foyer_tro', 'wp_foyer_n'] },
  { id: 'wp_foyer_n', room: 'foyer', x: 0.0, y: GROUND_Y, z: -2.0, neighbors: ['wp_foyer_mid', 'wp_foyer_lib', 'wp_foyer_kit', 'wp_stair_bot'] },
  { id: 'wp_foyer_din', room: 'foyer', x: -3.1, y: GROUND_Y, z: 4.5, neighbors: ['wp_foyer_mid', 'wp_din_e'], doorId: 'door_dining' },
  { id: 'wp_foyer_lib', room: 'foyer', x: -3.1, y: GROUND_Y, z: -2.0, neighbors: ['wp_foyer_n', 'wp_lib_e'], doorId: 'door_library' },
  { id: 'wp_foyer_tro', room: 'foyer', x: 3.1, y: GROUND_Y, z: 4.5, neighbors: ['wp_foyer_mid', 'wp_tro_w'], doorId: 'door_trophy' },
  { id: 'wp_foyer_kit', room: 'foyer', x: 3.1, y: GROUND_Y, z: -2.0, neighbors: ['wp_foyer_n', 'wp_kit_w'], doorId: 'door_kitchen' },

  // Dining Hall
  { id: 'wp_din_e', room: 'dining_hall', x: -5.4, y: GROUND_Y, z: 4.5, neighbors: ['wp_foyer_din', 'wp_din_s', 'wp_din_n'], doorId: 'door_dining' },
  { id: 'wp_din_s', room: 'dining_hall', x: -9.2, y: GROUND_Y, z: 8.2, neighbors: ['wp_din_e', 'wp_din_w'] },
  { id: 'wp_din_w', room: 'dining_hall', x: -11.8, y: GROUND_Y, z: 5.5, neighbors: ['wp_din_s', 'wp_din_n'] },
  { id: 'wp_din_n', room: 'dining_hall', x: -9.0, y: GROUND_Y, z: 2.2, neighbors: ['wp_din_e', 'wp_din_w', 'wp_lib_s'], doorId: 'door_din_lib' },

  // Library
  { id: 'wp_lib_e', room: 'library', x: -5.4, y: GROUND_Y, z: -2.0, neighbors: ['wp_foyer_lib', 'wp_lib_mid'], doorId: 'door_library' },
  { id: 'wp_lib_s', room: 'library', x: -9.0, y: GROUND_Y, z: -0.2, neighbors: ['wp_din_n', 'wp_lib_mid'], doorId: 'door_din_lib' },
  { id: 'wp_lib_mid', room: 'library', x: -7.5, y: GROUND_Y, z: -4.5, neighbors: ['wp_lib_e', 'wp_lib_s', 'wp_lib_n'] },
  { id: 'wp_lib_n', room: 'library', x: -9.0, y: GROUND_Y, z: -10.2, neighbors: ['wp_lib_mid', 'wp_yard_sw'], doorId: 'door_yard_back' },

  // Backyard & Garden Shed
  { id: 'wp_yard_sw', room: 'yard', x: -9.0, y: GROUND_Y, z: -13.2, neighbors: ['wp_lib_n', 'wp_yard_w', 'wp_yard_mid'], doorId: 'door_yard_back' },
  { id: 'wp_yard_w', room: 'yard', x: -12.5, y: GROUND_Y, z: -21.5, neighbors: ['wp_yard_sw', 'wp_yard_nw'] },
  { id: 'wp_yard_nw', room: 'yard', x: -6.5, y: GROUND_Y, z: -24.0, neighbors: ['wp_yard_w', 'wp_yard_mid'] },
  { id: 'wp_yard_mid', room: 'yard', x: 0.0, y: GROUND_Y, z: -19.5, neighbors: ['wp_yard_sw', 'wp_yard_nw', 'wp_yard_gate', 'wp_yard_e'] },
  { id: 'wp_yard_gate', room: 'yard', x: 0.0, y: GROUND_Y, z: -25.0, neighbors: ['wp_yard_mid'] },
  { id: 'wp_yard_e', room: 'yard', x: 5.5, y: GROUND_Y, z: -21.0, neighbors: ['wp_yard_mid', 'wp_yard_se', 'wp_shed_in'], doorId: 'door_yard_shed' },
  { id: 'wp_yard_se', room: 'yard', x: 11.4, y: GROUND_Y, z: -13.5, neighbors: ['wp_yard_e', 'wp_pantry_n'], doorId: 'door_yard_pantry' },
  { id: 'wp_shed_in', room: 'yard_shed', x: 9.2, y: GROUND_Y, z: -21.0, neighbors: ['wp_yard_e'], doorId: 'door_yard_shed' },

  // Trophy Room
  { id: 'wp_tro_w', room: 'trophy_room', x: 5.4, y: GROUND_Y, z: 4.5, neighbors: ['wp_foyer_tro', 'wp_tro_mid', 'wp_tro_n'], doorId: 'door_trophy' },
  { id: 'wp_tro_mid', room: 'trophy_room', x: 10.6, y: GROUND_Y, z: 5.2, neighbors: ['wp_tro_w', 'wp_tro_n'] },
  { id: 'wp_tro_n', room: 'trophy_room', x: 9.0, y: GROUND_Y, z: 2.2, neighbors: ['wp_tro_w', 'wp_tro_mid', 'wp_kit_s'], doorId: 'door_tro_kit' },

  // Kitchen & Pantry
  { id: 'wp_kit_w', room: 'kitchen', x: 5.4, y: GROUND_Y, z: -2.0, neighbors: ['wp_foyer_kit', 'wp_kit_mid', 'wp_kit_bs'], doorId: 'door_kitchen' },
  { id: 'wp_kit_s', room: 'kitchen', x: 9.0, y: GROUND_Y, z: -0.2, neighbors: ['wp_tro_n', 'wp_kit_mid'], doorId: 'door_tro_kit' },
  { id: 'wp_kit_mid', room: 'kitchen', x: 7.4, y: GROUND_Y, z: -3.2, neighbors: ['wp_kit_w', 'wp_kit_s', 'wp_kit_bs', 'wp_kit_pan'] },
  { id: 'wp_kit_pan', room: 'kitchen', x: 11.5, y: GROUND_Y, z: -4.8, neighbors: ['wp_kit_mid', 'wp_pantry_s'], doorId: 'door_pantry' },
  { id: 'wp_pantry_s', room: 'pantry', x: 11.4, y: GROUND_Y, z: -7.2, neighbors: ['wp_kit_pan', 'wp_pantry_n'], doorId: 'door_pantry' },
  { id: 'wp_pantry_n', room: 'pantry', x: 11.4, y: GROUND_Y, z: -10.2, neighbors: ['wp_pantry_s', 'wp_yard_se'], doorId: 'door_yard_pantry' },

  // Basement Stairs, Boiler Room & Wine Cellar
  { id: 'wp_kit_bs', room: 'kitchen', x: 7.65, y: GROUND_Y, z: -4.8, neighbors: ['wp_kit_w', 'wp_kit_mid', 'wp_bs_stair_top'], doorId: 'door_basement' },
  { id: 'wp_bs_stair_top', room: 'basement_stairs', x: 7.65, y: GROUND_Y, z: -6.0, neighbors: ['wp_kit_bs', 'wp_bs_stair_mid'], doorId: 'door_basement' },
  { id: 'wp_bs_stair_mid', room: 'basement_stairs', x: 7.65, y: (GROUND_Y + BASEMENT_Y) / 2, z: -8.4, neighbors: ['wp_bs_stair_top', 'wp_bs_stair_bot'] },
  { id: 'wp_bs_stair_bot', room: 'boiler_room', x: 7.65, y: BASEMENT_Y, z: -11.4, neighbors: ['wp_bs_stair_mid', 'wp_boil_e'] },
  { id: 'wp_boil_e', room: 'boiler_room', x: 6.5, y: BASEMENT_Y, z: -9.5, neighbors: ['wp_bs_stair_bot', 'wp_boil_mid'] },
  { id: 'wp_boil_mid', room: 'boiler_room', x: 2.0, y: BASEMENT_Y, z: -9.5, neighbors: ['wp_boil_e', 'wp_boil_w'] },
  { id: 'wp_boil_w', room: 'boiler_room', x: -0.8, y: BASEMENT_Y, z: -9.5, neighbors: ['wp_boil_mid', 'wp_wine_e'], doorId: 'door_wine' },

  // Wine Cellar, Hidden Lower Vault & Expanded Train Tunnel
  { id: 'wp_wine_e', room: 'wine_cellar', x: -3.2, y: BASEMENT_Y, z: -9.5, neighbors: ['wp_boil_w', 'wp_wine_mid'], doorId: 'door_wine' },
  { id: 'wp_wine_mid', room: 'wine_cellar', x: -6.0, y: BASEMENT_Y, z: -9.5, neighbors: ['wp_wine_e', 'wp_wine_w', 'wp_secret_vault'] },
  { id: 'wp_secret_vault', room: 'secret_vault', x: -6.0, y: BASEMENT_Y, z: -16.5, neighbors: ['wp_wine_mid'], doorId: 'door_basement_secret' },
  { id: 'wp_wine_w', room: 'wine_cellar', x: -8.8, y: BASEMENT_Y, z: -9.5, neighbors: ['wp_wine_mid', 'wp_tunnel_gate'], doorId: 'door_train_gate' },
  { id: 'wp_tunnel_gate', room: 'train_tunnel', x: -11.5, y: BASEMENT_Y, z: -9.5, neighbors: ['wp_wine_w', 'wp_tunnel_e'], doorId: 'door_train_gate' },
  { id: 'wp_tunnel_e', room: 'train_tunnel', x: -15.5, y: BASEMENT_Y, z: -9.5, neighbors: ['wp_tunnel_gate', 'wp_tunnel_n_mid', 'wp_tunnel_s_mid'] },
  { id: 'wp_tunnel_n_mid', room: 'train_tunnel', x: -21.0, y: BASEMENT_Y, z: -11.4, neighbors: ['wp_tunnel_e', 'wp_tunnel_alcove_n', 'wp_tunnel_w'] },
  { id: 'wp_tunnel_alcove_n', room: 'train_tunnel', x: -21.0, y: BASEMENT_Y, z: -13.6, neighbors: ['wp_tunnel_n_mid'] },
  { id: 'wp_tunnel_s_mid', room: 'train_tunnel', x: -28.0, y: BASEMENT_Y, z: -7.6, neighbors: ['wp_tunnel_e', 'wp_tunnel_alcove_s', 'wp_tunnel_w'] },
  { id: 'wp_tunnel_alcove_s', room: 'train_tunnel', x: -30.0, y: BASEMENT_Y, z: -5.4, neighbors: ['wp_tunnel_s_mid'] },
  { id: 'wp_tunnel_w', room: 'train_tunnel', x: -33.5, y: BASEMENT_Y, z: -9.5, neighbors: ['wp_tunnel_n_mid', 'wp_tunnel_s_mid'] },

  // Main Staircase -> Upper Gallery (Left-Side Entry Routing)
  { id: 'wp_stair_bot', room: 'main_stairs', x: 0.0, y: GROUND_Y, z: -3.5, neighbors: ['wp_foyer_n', 'wp_stair_mid'] },
  { id: 'wp_stair_mid', room: 'main_stairs', x: 0.0, y: (GROUND_Y + UPPER_Y) / 2, z: -7.0, neighbors: ['wp_stair_bot', 'UpperStairTop'] },
  { id: 'UpperStairTop', room: 'upper_hall', x: 0.0, y: UPPER_Y, z: -11.4, neighbors: ['wp_stair_mid', 'UpperGalleryLeftEntry'] },
  { id: 'UpperGalleryLeftEntry', room: 'upper_hall', x: -3.1, y: UPPER_Y, z: -11.4, neighbors: ['UpperStairTop', 'wp_uh_w_mid'] },
  { id: 'wp_uh_w_mid', room: 'upper_hall', x: -3.1, y: UPPER_Y, z: -5.5, neighbors: ['UpperGalleryLeftEntry', 'wp_zombie_e', 'wp_uh_sw'] },
  { id: 'wp_uh_sw', room: 'upper_hall', x: -3.1, y: UPPER_Y, z: 3.2, neighbors: ['wp_uh_w_mid', 'wp_master_e', 'UpperGalleryBack'] },
  { id: 'UpperGalleryBack', room: 'upper_hall', x: 0.0, y: UPPER_Y, z: 4.0, neighbors: ['wp_uh_sw', 'wp_uh_se'] },
  { id: 'wp_uh_se', room: 'upper_hall', x: 3.1, y: UPPER_Y, z: 3.5, neighbors: ['UpperGalleryBack', 'UpperGalleryRightSide', 'wp_nursery_w'] },
  { id: 'UpperGalleryRightSide', room: 'upper_hall', x: 3.1, y: UPPER_Y, z: -3.0, neighbors: ['wp_uh_se', 'wp_bath_w', 'wp_second_bot'] },

  // Master Bedroom
  { id: 'wp_master_e', room: 'master_bedroom', x: -6.0, y: UPPER_Y, z: 3.2, neighbors: ['wp_uh_sw', 'wp_master_mid'], doorId: 'door_master' },
  { id: 'wp_master_mid', room: 'master_bedroom', x: -8.8, y: UPPER_Y, z: 3.2, neighbors: ['wp_master_e', 'wp_master_w'] },
  { id: 'wp_master_w', room: 'master_bedroom', x: -10.8, y: UPPER_Y, z: 4.5, neighbors: ['wp_master_mid'] },

  // Dedicated Zombie Bedroom
  { id: 'wp_zombie_e', room: 'zombie_bedroom', x: -6.0, y: UPPER_Y, z: -5.5, neighbors: ['wp_uh_w_mid', 'wp_zombie_mid'], doorId: 'door_zombie_bedroom' },
  { id: 'wp_zombie_mid', room: 'zombie_bedroom', x: -9.4, y: UPPER_Y, z: -6.5, neighbors: ['wp_zombie_e'] },

  // Bathroom
  { id: 'wp_bath_w', room: 'bathroom', x: 6.0, y: UPPER_Y, z: -3.0, neighbors: ['UpperGalleryRightSide', 'wp_bath_mid'], doorId: 'door_bathroom' },
  { id: 'wp_bath_mid', room: 'bathroom', x: 8.8, y: UPPER_Y, z: -5.5, neighbors: ['wp_bath_w'] },

  // Nursery
  { id: 'wp_nursery_w', room: 'nursery', x: 6.0, y: UPPER_Y, z: 3.5, neighbors: ['wp_uh_se', 'wp_nursery_mid'], doorId: 'door_nursery' },
  { id: 'wp_nursery_mid', room: 'nursery', x: 8.8, y: UPPER_Y, z: 3.5, neighbors: ['wp_nursery_w'] },

  // 2nd Floor Stairs & Landing (Ghost Room, Antique Study, Music Parlor)
  { id: 'wp_second_bot', room: 'second_stairs', x: 3.3, y: UPPER_Y, z: -5.2, neighbors: ['UpperGalleryRightSide', 'wp_second_mid_stair'] },
  { id: 'wp_second_mid_stair', room: 'second_stairs', x: 3.3, y: (UPPER_Y + SECOND_FLOOR_Y) / 2, z: -8.25, neighbors: ['wp_second_bot', 'wp_second_top'] },
  { id: 'wp_second_top', room: 'second_hall', x: 3.3, y: SECOND_FLOOR_Y, z: -11.4, neighbors: ['wp_second_mid_stair', 'wp_sf_n'] },
  { id: 'wp_sf_n', room: 'second_hall', x: 0.0, y: SECOND_FLOOR_Y, z: -11.4, neighbors: ['wp_second_top', 'wp_sf_mid'] },
  { id: 'wp_sf_mid', room: 'second_hall', x: 0.0, y: SECOND_FLOOR_Y, z: -3.2, neighbors: ['wp_sf_n', 'wp_third_bot', 'wp_study_e', 'wp_sf_s'] },
  { id: 'wp_sf_s', room: 'second_hall', x: 0.0, y: SECOND_FLOOR_Y, z: 3.3, neighbors: ['wp_sf_mid', 'wp_ghost_e', 'wp_music_w'] },
  { id: 'wp_study_e', room: 'study_room', x: -6.0, y: SECOND_FLOOR_Y, z: -3.2, neighbors: ['wp_sf_mid', 'wp_study_mid'], doorId: 'door_study_room' },
  { id: 'wp_study_mid', room: 'study_room', x: -9.5, y: SECOND_FLOOR_Y, z: -6.5, neighbors: ['wp_study_e'] },
  { id: 'wp_ghost_e', room: 'ghost_room', x: -6.0, y: SECOND_FLOOR_Y, z: 3.2, neighbors: ['wp_sf_s', 'wp_ghost_mid'], doorId: 'door_ghost_room' },
  { id: 'wp_ghost_mid', room: 'ghost_room', x: -9.0, y: SECOND_FLOOR_Y, z: 3.4, neighbors: ['wp_ghost_e'] },
  { id: 'wp_music_w', room: 'music_parlor', x: 6.0, y: SECOND_FLOOR_Y, z: 3.5, neighbors: ['wp_sf_s', 'wp_music_mid'], doorId: 'door_music_parlor' },
  { id: 'wp_music_mid', room: 'music_parlor', x: 9.5, y: SECOND_FLOOR_Y, z: -2.0, neighbors: ['wp_music_w'] },

  // 3rd Floor Stairs & Gallery (Relic Chamber, Servants' Quarters, Guest Suite)
  { id: 'wp_third_bot', room: 'third_stairs', x: -3.2, y: SECOND_FLOOR_Y, z: -5.2, neighbors: ['wp_sf_mid', 'wp_third_mid_stair'] },
  { id: 'wp_third_mid_stair', room: 'third_stairs', x: -3.2, y: (SECOND_FLOOR_Y + THIRD_FLOOR_Y) / 2, z: -8.25, neighbors: ['wp_third_bot', 'wp_third_top'] },
  { id: 'wp_third_top', room: 'third_hall', x: -3.2, y: THIRD_FLOOR_Y, z: -11.4, neighbors: ['wp_third_mid_stair', 'wp_tf_n'] },
  { id: 'wp_tf_n', room: 'third_hall', x: 0.0, y: THIRD_FLOOR_Y, z: -11.4, neighbors: ['wp_third_top', 'wp_tf_mid'] },
  { id: 'wp_tf_mid', room: 'third_hall', x: 0.0, y: THIRD_FLOOR_Y, z: -3.2, neighbors: ['wp_tf_n', 'wp_attic_bot', 'wp_servants_e', 'wp_tf_s'] },
  { id: 'wp_tf_s', room: 'third_hall', x: 0.0, y: THIRD_FLOOR_Y, z: 3.3, neighbors: ['wp_tf_mid', 'wp_relic_e', 'wp_guest_w'] },
  { id: 'wp_servants_e', room: 'servants_quarters', x: -6.0, y: THIRD_FLOOR_Y, z: -3.2, neighbors: ['wp_tf_mid', 'wp_servants_mid'], doorId: 'door_servants' },
  { id: 'wp_servants_mid', room: 'servants_quarters', x: -9.5, y: THIRD_FLOOR_Y, z: -6.5, neighbors: ['wp_servants_e'] },
  { id: 'wp_relic_e', room: 'relic_room', x: -6.0, y: THIRD_FLOOR_Y, z: 3.2, neighbors: ['wp_tf_s', 'wp_relic_mid'], doorId: 'door_relic_room' },
  { id: 'wp_relic_mid', room: 'relic_room', x: -9.6, y: THIRD_FLOOR_Y, z: 3.4, neighbors: ['wp_relic_e'] },
  { id: 'wp_guest_w', room: 'guest_suite', x: 6.0, y: THIRD_FLOOR_Y, z: 3.5, neighbors: ['wp_tf_s', 'wp_guest_mid'], doorId: 'door_guest_suite' },
  { id: 'wp_guest_mid', room: 'guest_suite', x: 9.5, y: THIRD_FLOOR_Y, z: -2.0, neighbors: ['wp_guest_w'] },

  // Attic Stairs & Secret Attic
  { id: 'wp_attic_bot', room: 'attic_stairs', x: 3.3, y: THIRD_FLOOR_Y, z: -5.2, neighbors: ['wp_tf_mid', 'wp_attic_mid_stair'] },
  { id: 'wp_attic_mid_stair', room: 'attic_stairs', x: 3.3, y: (THIRD_FLOOR_Y + ATTIC_Y) / 2, z: -8.25, neighbors: ['wp_attic_bot', 'wp_attic_top'] },
  { id: 'wp_attic_top', room: 'attic', x: 3.3, y: ATTIC_Y, z: -11.4, neighbors: ['wp_attic_mid_stair', 'wp_attic_mid'] },
  { id: 'wp_attic_mid', room: 'attic', x: -1.8, y: ATTIC_Y, z: -11.2, neighbors: ['wp_attic_top', 'wp_attic_sw'] },
  { id: 'wp_attic_sw', room: 'attic', x: -2.0, y: ATTIC_Y, z: -5.2, neighbors: ['wp_attic_mid', 'wp_roof_bot'] },

  // Roof Access Stairs & Rooftop (doorId ONLY on threshold wp_roof_top so descent never stalls!)
  { id: 'wp_roof_bot', room: 'roof_stairs', x: -5.6, y: ATTIC_Y, z: -5.1, neighbors: ['wp_attic_sw', 'wp_roof_stair_mid'] },
  { id: 'wp_roof_stair_mid', room: 'roof_stairs', x: -5.6, y: (ATTIC_Y + ROOFTOP_Y) / 2, z: -8.0, neighbors: ['wp_roof_bot', 'wp_roof_top'] },
  { id: 'wp_roof_top', room: 'rooftop', x: -5.6, y: ROOFTOP_Y, z: -11.4, neighbors: ['wp_roof_stair_mid', 'wp_roof_w', 'wp_roof_e'], doorId: 'door_roof_hatch' },
  { id: 'wp_roof_w', room: 'rooftop', x: -8.6, y: ROOFTOP_Y, z: -6.0, neighbors: ['wp_roof_top', 'wp_roof_s'] },
  { id: 'wp_roof_s', room: 'rooftop', x: -2.0, y: ROOFTOP_Y, z: 1.5, neighbors: ['wp_roof_w', 'wp_roof_e'] },
  { id: 'wp_roof_e', room: 'rooftop', x: 4.5, y: ROOFTOP_Y, z: -5.5, neighbors: ['wp_roof_top', 'wp_roof_s'] },
];

export const PLAYER_SPAWN = {
  x: -9.0,
  y: UPPER_Y,
  z: 3.2,
  yaw: -Math.PI / 2,
};

export const ZOMBIE_SPAWN_POINTS: ZombieSpawnPoint[] = [
  { id: 'spawn_boiler', room: 'boiler_room', x: 2.0, y: BASEMENT_Y, z: -9.5, yaw: 0 },
  { id: 'spawn_kitchen', room: 'kitchen', x: 7.4, y: GROUND_Y, z: -3.2, yaw: -Math.PI / 2 },
  { id: 'spawn_dining', room: 'dining_hall', x: -9.2, y: GROUND_Y, z: 8.2, yaw: 0 },
  { id: 'spawn_third_hall', room: 'third_hall', x: 0.0, y: THIRD_FLOOR_Y, z: -3.2, yaw: 0 },
  { id: 'spawn_wine', room: 'wine_cellar', x: -6.2, y: BASEMENT_Y, z: -9.5, yaw: Math.PI / 2 },
  { id: 'spawn_second_hall', room: 'second_hall', x: 0.0, y: SECOND_FLOOR_Y, z: -3.2, yaw: Math.PI },
  { id: 'spawn_yard', room: 'yard', x: 0.0, y: GROUND_Y, z: -19.5, yaw: 0 },
  { id: 'spawn_foyer', room: 'foyer', x: 0.0, y: GROUND_Y, z: 4.5, yaw: Math.PI },
  { id: 'spawn_zombie_bedroom', room: 'zombie_bedroom', x: ZOMBIE_WAKE_POS.x, y: ZOMBIE_WAKE_POS.y, z: ZOMBIE_WAKE_POS.z, yaw: ZOMBIE_WAKE_POS.yaw },
];

export const STALKER_SPAWN = {
  x: ZOMBIE_WAKE_POS.x,
  y: ZOMBIE_WAKE_POS.y,
  z: ZOMBIE_WAKE_POS.z,
};

export const CREAKY_ZONES = [
  { x: 0.0, y: GROUND_Y, z: 6.2, radius: 1.2 },
  { x: -6.5, y: GROUND_Y, z: 3.2, radius: 1.1 },
  { x: -7.5, y: GROUND_Y, z: -4.5, radius: 1.1 },
  { x: -3.1, y: UPPER_Y, z: -2.0, radius: 1.1 },
  { x: 3.1, y: UPPER_Y, z: 1.2, radius: 1.1 },
  { x: 0.0, y: SECOND_FLOOR_Y, z: 0.5, radius: 1.2 },
  { x: 0.0, y: THIRD_FLOOR_Y, z: 0.5, radius: 1.2 },
  { x: -2.0, y: ATTIC_Y, z: -8.5, radius: 1.3 },
];
