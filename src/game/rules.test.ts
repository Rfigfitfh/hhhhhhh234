import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { getFbxBinaryVersion, parseFbx61Binary } from './fbx61Parser';
import {
  findSkinnedMesh,
  measureClipGroundSpeed,
  normalizeModelScaleAndGround,
  normalizeSkeletonNames,
  prepareZombieClip,
  stripMixamoPrefix,
  ZOMBIE_ANIM_FILES,
  ZOMBIE_BASE_MODEL_URL,
  ZOMBIE_TARGET_HEIGHT,
} from './zombieModel';
import {
  ATTIC_Y,
  BASEMENT_Y,
  BOARDED_WINDOWS,
  CONTAINERS,
  DOORS,
  EXECUTION_ROOM_CENTER,
  FLOOR_SLABS,
  FURNITURE_COLLIDERS,
  GROUND_Y,
  GUARD_DOG_POS,
  HIDDEN_LOCKER_DEF,
  HIDING_SPOTS,
  PAINTING_CONFIGS,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  ROOF_YARD_LIFT,
  ROOFTOP_Y,
  SECOND_FLOOR_Y,
  STAIRS,
  STALKER_SPAWN,
  THIRD_FLOOR_Y,
  TRAIN_RAILCAR_POS,
  TUNNEL_PATROL_WAYPOINTS,
  UPPER_Y,
  WALL_BOXES,
  WAYPOINTS,
  ZOMBIE_BED_POS,
  ZOMBIE_SPAWN_POINTS,
  ZOMBIE_WAKE_POS,
} from './houseLayout';
import {
  floorHeightAt,
  getClosedDoorCollider,
  getRoomAtPosition,
  getSurfaceTypeAtPosition,
  hasLineOfSightWalls,
  hasLineOfSightWallsAndDoors,
  resolveMovementCollision,
  resolveStepCollision,
} from './physics';
import {
  canStalkerHearNoise,
  canTriggerGuardDogBark,
  classifyTurnAnimation,
  computeHeartbeatPulse,
  computeSoundRadius,
  computeVisionRange,
  countClearedLocks,
  countTrainEscapeParts,
  createAntiLoopTracker,
  createInitialFreightLift,
  createInitialLocks,
  createInitialTrainEscape,
  createInitialYardGate,
  ENRAGE_SPEED_MULTIPLIER,
  ESCAPE_ITEM_TYPES,
  evaluatePaintingProximityTrigger,
  findNearestWaypoint,
  findWaypointPath,
  generateKeypadCode,
  getLiftDynamicColliders,
  getReloadedAmmoCount,
  getRushSpeed,
  getStalkerSpeed,
  getThrowableWorldSpawns,
  GRANNY_KNOCKOUT_DURATION,
  GUARD_DOG_BARK_RADIUS,
  isFrontDoorFullyUnlocked,
  isPlayerInsideLiftCab,
  isPlayerLookingAtTarget,
  isTargetInFrontCone,
  lerpAngle,
  normalizeAngleDiff,
  pressSwitchPuzzle,
  recordAntiLoopSample,
  selectLookAheadTargetIndex,
  SWITCH_PUZZLE_ORDER,
  verifyKeypadCode,
  ZOMBIE_TURN_RATE_CHASE,
  ZOMBIE_TURN_RATE_PATROL,
  isThrowableItem,
  isTrainEscapeReady,
  isYardGateUnlocked,
  MAX_THROWABLES,
  nextDayOrGameOver,
  pickDistantZombieSpawn,
  pickRandomZombieSpawn,
  pickRestDuration,
  pickRoamDuration,
  randomizeItemSpawns,
  shouldDispatchRoomStayHunter,
  shouldEndChase,
  shouldPunishHidingPlayer,
  shouldTriggerEnrageMode,
  clampOutsideStartRoom,
  START_ROOM_DOOR_GUARD_X,
  START_ROOM_EXCLUDED_SPAWN_ROOMS,
  START_ROOM_EXCLUDED_WP_IDS,
  START_ROOM_EXIT_GRACE_SECONDS,
  stepFreightLift,
  THROWABLE_ITEMS,
  TRANQ_MAX_AMMO,
  ZOMBIE_CHASE_SPEED,
  ZOMBIE_DOG_NOISE_RADIUS,
  ZOMBIE_GUNSHOT_NOISE_RADIUS,
  ZOMBIE_HARD_CHASE_SPEED,
  ZOMBIE_HARD_PATROL_SPEED,
  ZOMBIE_HIDING_SEARCH_RADIUS,
  ZOMBIE_LOOK_AT_DETECT_RANGE,
  ZOMBIE_MAX_CHASE_DIST,
  ZOMBIE_MAX_SOUND_HEAR_RADIUS,
  ZOMBIE_NOISE_INVESTIGATE_RADIUS,
  ZOMBIE_PAINTING_NOISE_RADIUS,
  ZOMBIE_PATROL_SPEED,
  ZOMBIE_PROXIMITY_DETECT_RADIUS,
  ZOMBIE_REST_MAX_SECONDS,
  ZOMBIE_REST_MIN_SECONDS,
  ZOMBIE_ROAM_MAX_SECONDS,
  ZOMBIE_ROAM_MIN_SECONDS,
  ZOMBIE_ROOM_STAY_TIMEOUT,
  ZOMBIE_RUSH_SPEED,
  ZOMBIE_SOUND_HEAR_RADIUS,
  ZOMBIE_START_ROOM_CHECK_DELAY,
  ZOMBIE_TENSION_MUSIC_RADIUS,
  ZOMBIE_THROW_INVESTIGATE_RADIUS,
  ZOMBIE_VISION_ANGLE_DEG,
  ZOMBIE_VISION_RANGE,
} from './rules';
import { DEFAULT_SETTINGS, sanitizeSettings } from './settings';
import { StalkerAI } from './StalkerAI';
import { UndergroundMonsterAI, UndergroundMonsterRig } from './UndergroundMonsterAI';
import type { DoorObject } from './models';
import { ALERT_AUDIO_COOLDOWN_SECONDS, AlertAudioGate, type SpatialAudioEngine } from './audio';
import type { ZombieRigController } from './zombieModel';

test('expanded estate vertical levels provide realistic 3.4m+ room heights', () => {
  assert.equal(BASEMENT_Y, -3.65);
  assert.equal(GROUND_Y, 0);
  assert.equal(UPPER_Y, 3.65);
  assert.equal(SECOND_FLOOR_Y, 7.3);
  assert.equal(THIRD_FLOOR_Y, 10.95);
  assert.equal(ATTIC_Y, 14.6);
  assert.equal(ROOFTOP_Y, 17.8);
});

test('player spawns on open upper floor facing away from walls', () => {
  const h = floorHeightAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z, PLAYER_SPAWN.y);
  assert.equal(h, UPPER_Y);
  assert.equal(getRoomAtPosition(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z), 'master_bedroom');

  const forwardX = PLAYER_SPAWN.x - Math.sin(PLAYER_SPAWN.yaw) * 1.0;
  const forwardZ = PLAYER_SPAWN.z - Math.cos(PLAYER_SPAWN.yaw) * 1.0;
  const resolved = resolveMovementCollision(
    forwardX,
    forwardZ,
    PLAYER_SPAWN.y,
    1.7,
    PLAYER_RADIUS,
    []
  );
  assert.ok(Math.abs(resolved.x - forwardX) < 0.05);
  assert.ok(Math.abs(resolved.z - forwardZ) < 0.05);
});

test('staircases smoothly transition across basement, ground, upper, 2nd, 3rd, attic, and rooftop', () => {
  assert.equal(floorHeightAt(0, -3.5, GROUND_Y), GROUND_Y);
  const midMain = floorHeightAt(0, -7.0, GROUND_Y);
  assert.ok(midMain > 1.6 && midMain < 2.1);
  assert.equal(floorHeightAt(0, -10.5, UPPER_Y), UPPER_Y);

  assert.equal(floorHeightAt(7.5, -6.0, GROUND_Y), GROUND_Y);
  const midBasement = floorHeightAt(7.5, -8.4, GROUND_Y);
  assert.ok(midBasement < -1.5 && midBasement > -2.1);
  assert.equal(floorHeightAt(7.5, -10.8, BASEMENT_Y), BASEMENT_Y);

  assert.equal(floorHeightAt(3.3, -6.0, UPPER_Y), UPPER_Y);
  const midSecond = floorHeightAt(3.3, -8.25, UPPER_Y);
  assert.ok(midSecond > 5.0 && midSecond < 5.9);
  assert.equal(floorHeightAt(3.3, -10.5, SECOND_FLOOR_Y), SECOND_FLOOR_Y);

  assert.equal(floorHeightAt(-3.2, -6.0, SECOND_FLOOR_Y), SECOND_FLOOR_Y);
  const midThird = floorHeightAt(-3.2, -8.25, SECOND_FLOOR_Y);
  assert.ok(midThird > 8.6 && midThird < 9.6);
  assert.equal(floorHeightAt(-3.2, -10.5, THIRD_FLOOR_Y), THIRD_FLOOR_Y);

  assert.equal(floorHeightAt(3.3, -6.0, THIRD_FLOOR_Y), THIRD_FLOOR_Y);
  const midAttic = floorHeightAt(3.3, -8.25, THIRD_FLOOR_Y);
  assert.ok(midAttic > 12.2 && midAttic < 13.3);
  assert.equal(floorHeightAt(3.3, -10.5, ATTIC_Y), ATTIC_Y);

  assert.equal(floorHeightAt(-5.6, -5.5, ATTIC_Y), ATTIC_Y);
  const midRoof = floorHeightAt(-5.6, -8.0, ATTIC_Y);
  assert.ok(midRoof > 15.8 && midRoof < 16.6);
  assert.equal(floorHeightAt(-5.6, -10.5, ROOFTOP_Y), ROOFTOP_Y);
});

test('surface detection distinguishes wood interior, yard grass, rooftop deck, and underground train tunnel concrete', () => {
  assert.equal(getRoomAtPosition(0, GROUND_Y, -19.5), 'yard');
  assert.equal(getSurfaceTypeAtPosition(0, GROUND_Y, -19.5), 'yard');

  assert.equal(getRoomAtPosition(9.5, GROUND_Y, -21.0), 'yard_shed');
  assert.equal(getSurfaceTypeAtPosition(9.5, GROUND_Y, -21.0), 'wood');

  assert.equal(getRoomAtPosition(-2.0, ROOFTOP_Y, 1.5), 'rooftop');
  assert.equal(getSurfaceTypeAtPosition(-2.0, ROOFTOP_Y, 1.5), 'rooftop');

  assert.equal(getRoomAtPosition(-14.5, BASEMENT_Y, -9.5), 'train_tunnel');
  assert.equal(getSurfaceTypeAtPosition(-14.5, BASEMENT_Y, -9.5), 'concrete');

  assert.equal(getRoomAtPosition(ZOMBIE_BED_POS.x, ZOMBIE_BED_POS.y, ZOMBIE_BED_POS.z), 'zombie_bedroom');
  assert.equal(getRoomAtPosition(ZOMBIE_WAKE_POS.x, ZOMBIE_WAKE_POS.y, ZOMBIE_WAKE_POS.z), 'zombie_bedroom');
  assert.equal(
    getRoomAtPosition(EXECUTION_ROOM_CENTER.x, EXECUTION_ROOM_CENTER.y, EXECUTION_ROOM_CENTER.z),
    'execution_room'
  );
  assert.ok(DOORS.some((d) => d.id === 'door_execution' && d.isExecutionDoor === true));
  assert.ok(HIDING_SPOTS.some((h) => h.kind === 'locker'));

  assert.equal(getSurfaceTypeAtPosition(0, GROUND_Y, 4.5), 'wood');
  assert.equal(getSurfaceTypeAtPosition(2.0, BASEMENT_Y, -9.5), 'concrete');
});

test('all mansion, backyard, shed, attic, and rooftop AI waypoints form a connected symmetric graph', () => {
  const byId = new Map(WAYPOINTS.map((w) => [w.id, w]));
  for (const wp of WAYPOINTS) {
    for (const nId of wp.neighbors) {
      const neighbor = byId.get(nId);
      assert.ok(neighbor, `Missing neighbor ${nId} from ${wp.id}`);
      assert.ok(
        neighbor.neighbors.includes(wp.id),
        `Waypoint graph edge ${wp.id} -> ${nId} must be bidirectional`
      );
    }
  }

  const start = findNearestWaypoint(STALKER_SPAWN);
  for (const target of WAYPOINTS) {
    const path = findWaypointPath(start.id, target.id);
    assert.ok(path.length > 0, `Expected valid path from ${start.id} to ${target.id}`);
  }
  assert.ok(WAYPOINTS.some((w) => w.room === 'yard'));
  assert.ok(WAYPOINTS.some((w) => w.room === 'yard_shed'));
  assert.ok(WAYPOINTS.some((w) => w.room === 'rooftop'));
});

test('randomized zombie spawn defines 6+ valid rooms and avoids repeating consecutive spawn points', () => {
  assert.ok(ZOMBIE_SPAWN_POINTS.length >= 6);
  const rooms = new Set(ZOMBIE_SPAWN_POINTS.map((s) => s.room));
  assert.ok(rooms.size >= 6);

  let prevId: string | null = null;
  for (let i = 0; i < 25; i++) {
    const chosen: (typeof ZOMBIE_SPAWN_POINTS)[number] = pickRandomZombieSpawn(
      ZOMBIE_SPAWN_POINTS,
      prevId
    );
    assert.notEqual(chosen.id, prevId);
    prevId = chosen.id;
  }
});

test('randomized item spawns fill every drawer, include house/yard/tunnel loot, and prevent soft-locks', () => {
  const containerMap = new Map(CONTAINERS.map((c) => [c.id, c]));
  const allDrawers = CONTAINERS.filter((c) => c.kind === 'drawer');
  assert.ok(allDrawers.length >= 13);

  for (let i = 0; i < 20; i++) {
    const placements = randomizeItemSpawns();
    assert.ok(placements.length >= 25, `Expected 25+ container items, got ${placements.length}`);
    const ids = new Set(placements.map((p) => p.containerId));
    assert.equal(ids.size, placements.length, 'All spawns must occupy distinct containers');

    // Guarantee every single drawer in the house/yard/tunnel has an item (no empty drawers)
    for (const drawer of allDrawers) {
      assert.ok(ids.has(drawer.id), `Drawer ${drawer.id} must not be empty`);
    }

    // Tunnel & yard containers must receive loot
    assert.ok(
      placements.some((p) => containerMap.get(p.containerId)?.room === 'train_tunnel'),
      'Underground tunnel must contain loot'
    );
    assert.ok(
      placements.some((p) => containerMap.get(p.containerId)?.room === 'yard'),
      'Backyard must contain loot'
    );

    for (const p of placements) {
      const c = containerMap.get(p.containerId)!;
      assert.notEqual(c.kind, 'table', `Item ${p.item} must not spawn on an open table`);
    }

    const tranqPlacement = placements.find((p) => p.item === 'tranquilizer_gun')!;
    assert.equal(tranqPlacement.containerId, 'c_gun_cabinet');

    for (const critical of ['crowbar', 'rusty_key', 'gun_cabinet_key'] as const) {
      const place = placements.find((p) => p.item === critical)!;
      const c = containerMap.get(place.containerId)!;
      assert.equal(c.requiresTool, undefined);
      assert.notEqual(c.room, 'yard_shed');
      assert.notEqual(c.room, 'train_tunnel');
    }

    // master_key is reserved exclusively as the Ghost Room reward (never spawned in a container)
    const masterPlace = placements.find((p) => p.item === 'master_key');
    assert.equal(masterPlace, undefined, 'master_key must be reserved for Ghost Room reward');

    // start_room_key must sit inside a closed Master Bedroom drawer
    const startKeyPlace = placements.find((p) => p.item === 'start_room_key')!;
    assert.ok(startKeyPlace, 'start_room_key must spawn');
    const startKeyContainer = containerMap.get(startKeyPlace.containerId)!;
    assert.equal(startKeyContainer.room, 'master_bedroom');
    assert.equal(startKeyContainer.kind, 'drawer');

    // bolt_cutters must sit inside the 3rd-floor keypad safe
    const cuttersPlace = placements.find((p) => p.item === 'bolt_cutters')!;
    assert.equal(cuttersPlace.containerId, 'c_keypad_safe');

    // Every escape item must be strictly unique (max 1 copy)
    for (const esc of ESCAPE_ITEM_TYPES) {
      const count = placements.filter((p) => p.item === esc).length;
      assert.ok(count <= 1, `Escape item ${esc} duplicated (${count} copies)`);
    }
  }
});

test('all 3 escape routes (Front Door, Backyard Gate, Underground Train Tunnel) require their items', () => {
  // 1. Front Door (2 planks via Crowbar + Power Fuse + Master Exit Key)
  const locks = createInitialLocks();
  assert.equal(isFrontDoorFullyUnlocked(locks), false);
  assert.equal(countClearedLocks(locks), 0);
  locks.planksRemaining = 0;
  locks.breakerPowered = true;
  locks.masterLocked = false;
  assert.equal(countClearedLocks(locks), 3);
  assert.equal(isFrontDoorFullyUnlocked(locks), true);

  // 2. Backyard Rusted Gate (Bolt Cutters + Rusty Key)
  const gate = createInitialYardGate();
  assert.equal(isYardGateUnlocked(gate), false);
  gate.chainCut = true;
  assert.equal(isYardGateUnlocked(gate), false);
  gate.padlockUnlocked = true;
  assert.equal(isYardGateUnlocked(gate), true);

  // 3. Underground Train Tunnel (Spark Plug + Gasoline Can + Railway Lever)
  const train = createInitialTrainEscape();
  assert.equal(isTrainEscapeReady(train), false);
  assert.equal(countTrainEscapeParts(train), 0);
  train.sparkPlugInstalled = true;
  train.gasolineAdded = true;
  assert.equal(isTrainEscapeReady(train), false);
  train.leverInstalled = true;
  assert.equal(countTrainEscapeParts(train), 3);
  assert.equal(isTrainEscapeReady(train), true);
});

test('Tranquilizer Pistol caps ammo at 2 bullets and Guard Dog alerts zombie only when standing within 6m', () => {
  assert.equal(TRANQ_MAX_AMMO, 2);
  assert.equal(getReloadedAmmoCount(0, 1), 1);
  assert.equal(getReloadedAmmoCount(1, 1), 2);
  assert.equal(getReloadedAmmoCount(2, 1), 2);
  assert.equal(getReloadedAmmoCount(2, 5), 2);

  assert.equal(GUARD_DOG_BARK_RADIUS, 6.0);
  assert.equal(canTriggerGuardDogBark(4.5, false, false), true);
  assert.equal(canTriggerGuardDogBark(6.0, false, false), true);
  assert.equal(canTriggerGuardDogBark(6.2, false, false), false);
  assert.equal(canTriggerGuardDogBark(3.0, true, false), false); // Crouching avoids barking
  assert.equal(canTriggerGuardDogBark(3.0, false, true), false); // Dead dog cannot bark

  const dogNoise = computeSoundRadius('dog', false);
  assert.equal(dogNoise.radius, ZOMBIE_SOUND_HEAR_RADIUS);
  assert.equal(
    canStalkerHearNoise(
      { x: GUARD_DOG_POS.x + 4.0, y: GROUND_Y, z: GUARD_DOG_POS.z },
      { x: GUARD_DOG_POS.x, y: GUARD_DOG_POS.y, z: GUARD_DOG_POS.z, ...dogNoise, source: 'dog' }
    ),
    true
  );
  assert.equal(
    canStalkerHearNoise(
      { x: 0, y: UPPER_Y, z: 0 },
      { x: GUARD_DOG_POS.x, y: GUARD_DOG_POS.y, z: GUARD_DOG_POS.z, ...dogNoise, source: 'dog' }
    ),
    false,
    'Zombie far away in Upper Hall must ignore Guard Dog bark > 6m away'
  );
});

test('loud-only zombie hearing within strict 5.5m (6m max), silent footsteps/doors/drawers, 75°/15m vision cone, and hiding punishment rules', () => {
  const crouchStep = computeSoundRadius('footstep', true);
  const walkStep = computeSoundRadius('footstep', false, false);
  const sprintStep = computeSoundRadius('footstep', false, true);
  const creak = computeSoundRadius('creak', false);
  const door = computeSoundRadius('door', false);
  const woodBreak = computeSoundRadius('break', false);
  assert.equal(crouchStep.radius, 0);
  assert.equal(walkStep.radius, 0);
  assert.equal(sprintStep.radius, 0);
  assert.equal(creak.radius, 0);
  assert.equal(door.radius, 0);
  assert.equal(woodBreak.radius, 0);

  assert.equal(
    canStalkerHearNoise({ x: 2, y: 0, z: 0 }, { x: 0, y: 0, z: 0, ...crouchStep, source: 'footstep' }),
    false
  );
  assert.equal(
    canStalkerHearNoise({ x: 2, y: UPPER_Y, z: 0 }, { x: 0, y: GROUND_Y, z: 0, ...sprintStep, source: 'footstep' }),
    false
  );
  assert.equal(
    canStalkerHearNoise({ x: 2, y: ROOFTOP_Y, z: 0 }, { x: -8, y: BASEMENT_Y, z: -6, ...creak, source: 'creak' }),
    false
  );
  assert.equal(
    canStalkerHearNoise({ x: 2, y: UPPER_Y, z: 0 }, { x: 0, y: GROUND_Y, z: 0, ...door, source: 'door' }),
    false
  );

  // Loud sounds (drop, throw, painting, gunshot, dog) have 5.5m radius and are ignored beyond 6m
  const dropNoise = computeSoundRadius('drop', true);
  assert.equal(dropNoise.radius, 5.5);
  assert.equal(
    canStalkerHearNoise({ x: 5.0, y: GROUND_Y, z: 0 }, { x: 0, y: GROUND_Y, z: 0, ...dropNoise, source: 'drop' }),
    true
  );
  assert.equal(
    canStalkerHearNoise({ x: 6.1, y: GROUND_Y, z: 0 }, { x: 0, y: GROUND_Y, z: 0, ...dropNoise, source: 'drop' }),
    false
  );

  const throwNoise = computeSoundRadius('throw', false);
  assert.equal(throwNoise.radius, 5.5);
  assert.equal(
    canStalkerHearNoise({ x: 0, y: UPPER_Y, z: 0 }, { x: 0, y: GROUND_Y, z: 0, ...throwNoise, source: 'throw' }),
    true,
    '3.65m vertical separation is within 5.5m 3D radius'
  );
  assert.equal(
    canStalkerHearNoise({ x: 60, y: ROOFTOP_Y, z: 12 }, { x: -25, y: BASEMENT_Y, z: -10, ...throwNoise, source: 'throw' }),
    false
  );

  const gunshotNoise = computeSoundRadius('gunshot', false);
  assert.equal(gunshotNoise.radius, 5.5);
  assert.equal(
    canStalkerHearNoise({ x: 3.5, y: GROUND_Y, z: 3.5 }, { x: 0, y: GROUND_Y, z: 0, ...gunshotNoise, source: 'gunshot' }),
    true
  );
  assert.equal(
    canStalkerHearNoise({ x: 60, y: ROOFTOP_Y, z: 12 }, { x: -25, y: BASEMENT_Y, z: -10, ...gunshotNoise, source: 'gunshot' }),
    false
  );

  assert.deepEqual(THROWABLE_ITEMS, ['glass_bottle', 'brick', 'tin_can']);
  assert.equal(MAX_THROWABLES, 3);
  assert.equal(isThrowableItem('glass_bottle'), true);
  assert.equal(isThrowableItem('crowbar'), false);
  const throwSpawns = getThrowableWorldSpawns();
  assert.ok(throwSpawns.length >= 6);
  for (const s of throwSpawns) {
    assert.ok(isThrowableItem(s.item));
  }

  assert.equal(ZOMBIE_VISION_ANGLE_DEG, 75);
  assert.equal(ZOMBIE_VISION_RANGE, 15.0);
  assert.equal(ZOMBIE_PROXIMITY_DETECT_RADIUS, 14.0);
  assert.equal(ZOMBIE_LOOK_AT_DETECT_RANGE, 14.0);
  assert.equal(ZOMBIE_MAX_CHASE_DIST, 15.0);
  assert.equal(ZOMBIE_START_ROOM_CHECK_DELAY, 5.0);
  assert.equal(computeVisionRange(false), 15.0);
  assert.ok(computeVisionRange(false) > computeVisionRange(true));

  // Inside 37.5 deg half-angle (~31.5 deg) at 11m -> visible
  assert.equal(
    isTargetInFrontCone({ x: 0, y: 1.5, z: 0 }, 0, { x: Math.sin(0.55) * 11, y: 1.5, z: Math.cos(0.55) * 11 }),
    true
  );
  // Outside 37.5 deg half-angle (~41.2 deg) at 11m -> not visible
  assert.equal(
    isTargetInFrontCone({ x: 0, y: 1.5, z: 0 }, 0, { x: Math.sin(0.72) * 11, y: 1.5, z: Math.cos(0.72) * 11 }),
    false
  );
  // Beyond 15m range -> not visible
  assert.equal(
    isTargetInFrontCone({ x: 0, y: 1.5, z: 0 }, 0, { x: 0, y: 1.5, z: 15.5 }),
    false
  );

  // Relentless chase continues regardless of distance or LOS loss until player hides
  assert.equal(shouldEndChase(10, 10, 0.2, false, false), false);
  assert.equal(shouldEndChase(28.5, 25, 4.0, false, false), false);
  assert.equal(shouldEndChase(15.5, 10, 0, true, false), false);
  assert.equal(shouldEndChase(10, 10, 0, false, true), true);

  assert.equal(ZOMBIE_HIDING_SEARCH_RADIUS, 7.5);
  assert.equal(ZOMBIE_TENSION_MUSIC_RADIUS, 12.0);
  assert.equal(
    shouldPunishHidingPlayer({
      isHiding: true,
      zombieSearchingNearby: true,
      playerMoved: false,
      exitedEarly: false,
      playerMadeNoise: false,
    }),
    false
  );
  assert.equal(
    shouldPunishHidingPlayer({
      isHiding: true,
      zombieSearchingNearby: true,
      playerMoved: true,
      exitedEarly: false,
      playerMadeNoise: false,
    }),
    true
  );
  assert.equal(
    shouldPunishHidingPlayer({
      isHiding: true,
      zombieSearchingNearby: true,
      playerMoved: false,
      exitedEarly: true,
      playerMadeNoise: false,
    }),
    true
  );
  assert.equal(
    shouldPunishHidingPlayer({
      isHiding: true,
      zombieSearchingNearby: false,
      playerMoved: true,
      exitedEarly: true,
      playerMadeNoise: true,
    }),
    false
  );

  assert.equal(classifyTurnAnimation(0, 0.3), null);
  assert.equal(classifyTurnAnimation(0, Math.PI / 2), 'turn_left');
  assert.equal(classifyTurnAnimation(0, -Math.PI / 2), 'turn_right');
});

test('settings sanitization clamps audio volumes and mouse sensitivity safely', () => {
  assert.deepEqual(sanitizeSettings(undefined), DEFAULT_SETTINGS);
  const clamped = sanitizeSettings({
    masterVolume: 5,
    sfxVolume: -1,
    musicVolume: 0.4,
    mouseSensitivity: 99,
  });
  assert.equal(clamped.masterVolume, 1);
  assert.equal(clamped.sfxVolume, 0);
  assert.equal(clamped.musicVolume, 0.4);
  assert.equal(clamped.mouseSensitivity, 2.5);
});

test('closed doors block both movement and Zombie line of sight', () => {
  const masterDoor = DOORS.find((d) => d.id === 'door_master')!;
  const closedBox = getClosedDoorCollider(masterDoor, 0)!;
  assert.ok(closedBox !== null);

  const blockedMove = resolveMovementCollision(-4.5, 3.2, UPPER_Y, 1.7, PLAYER_RADIUS, [closedBox]);
  assert.ok(Math.abs(blockedMove.x - -4.5) > 0.2);

  assert.equal(
    hasLineOfSightWallsAndDoors({ x: -3.0, y: 5.0, z: 3.2 }, { x: -6.0, y: 5.0, z: 3.2 }, [closedBox]),
    false
  );
  assert.equal(
    hasLineOfSightWallsAndDoors({ x: -3.0, y: 5.0, z: 3.2 }, { x: -6.0, y: 5.0, z: 3.2 }, []),
    true
  );
});

test('walls block line of sight between rooms', () => {
  const clear = hasLineOfSightWalls({ x: -7, y: 4.8, z: 3.2 }, { x: -5, y: 4.8, z: 3.2 });
  assert.equal(clear, true);

  const blocked = hasLineOfSightWalls({ x: -7, y: 4.8, z: 3.2 }, { x: -7, y: 4.8, z: -4.0 });
  assert.equal(blocked, false);
});

test('Zombie speeds (Easy 1.35/2.25 & Hard 1.75/2.85 m/s & +25% Enrage Mode), Enrage triggers, 44-52s rest, and 5-day loop', () => {
  assert.equal(getStalkerSpeed('PATROL', 1, false, 'easy'), 1.35);
  assert.equal(getStalkerSpeed('INVESTIGATE', 1, false, 'easy'), 1.35);
  assert.equal(getStalkerSpeed('CHASE', 1, false, 'easy'), 2.25);
  assert.equal(getRushSpeed(false, 'easy'), 2.25);
  assert.equal(getStalkerSpeed('PATROL', 1, false, 'hard'), 1.75);
  assert.equal(getStalkerSpeed('INVESTIGATE', 1, false, 'hard'), 1.75);
  assert.equal(getStalkerSpeed('CHASE', 1, false, 'hard'), 2.85);
  assert.equal(getRushSpeed(false, 'hard'), 2.85);
  assert.equal(getStalkerSpeed('KNOCKED_OUT', 1, false), 0);

  assert.equal(ENRAGE_SPEED_MULTIPLIER, 1.25);
  assert.ok(Math.abs(getStalkerSpeed('PATROL', 1, true, 'easy') - 1.35 * 1.25) < 1e-6);
  assert.ok(Math.abs(getStalkerSpeed('CHASE', 1, true, 'easy') - 2.25 * 1.25) < 1e-6);
  assert.ok(Math.abs(getRushSpeed(true, 'easy') - 2.25 * 1.25) < 1e-6);
  assert.ok(Math.abs(getStalkerSpeed('PATROL', 1, true, 'hard') - 1.75 * 1.25) < 1e-6);
  assert.ok(Math.abs(getStalkerSpeed('CHASE', 1, true, 'hard') - 2.85 * 1.25) < 1e-6);
  assert.ok(Math.abs(getRushSpeed(true, 'hard') - 2.85 * 1.25) < 1e-6);
  assert.equal(GRANNY_KNOCKOUT_DURATION, 10);

  // Enrage triggers on master_key, rusty_key, or completing final escape item
  const locks = createInitialLocks();
  const gate = createInitialYardGate();
  const train = createInitialTrainEscape();
  assert.equal(shouldTriggerEnrageMode('bandage', locks, gate, train, new Set()), false);
  assert.equal(shouldTriggerEnrageMode('crowbar', locks, gate, train, new Set()), false);
  assert.equal(shouldTriggerEnrageMode('master_key', locks, gate, train, new Set()), true);
  assert.equal(shouldTriggerEnrageMode('rusty_key', locks, gate, train, new Set()), true);
  assert.equal(
    shouldTriggerEnrageMode(
      'railway_lever',
      locks,
      gate,
      train,
      new Set(['crowbar', 'spark_plug', 'gasoline_can'])
    ),
    true
  );

  assert.equal(ZOMBIE_REST_MIN_SECONDS, 44.0);
  assert.equal(ZOMBIE_REST_MAX_SECONDS, 52.0);
  assert.equal(pickRestDuration(() => 0), 44.0);
  assert.equal(pickRestDuration(() => 1), 52.0);
  assert.equal(ZOMBIE_ROAM_MIN_SECONDS, 10.0);
  assert.equal(ZOMBIE_ROAM_MAX_SECONDS, 14.0);
  assert.equal(pickRoamDuration(() => 0), ZOMBIE_ROAM_MIN_SECONDS);
  assert.equal(pickRoamDuration(() => 1), ZOMBIE_ROAM_MAX_SECONDS);

  assert.deepEqual(nextDayOrGameOver(1, 5), { nextDay: 2, isFinalCapture: false });
  assert.deepEqual(nextDayOrGameOver(5, 5), { nextDay: 5, isFinalCapture: true });
});

test('Roof Access Stairs clear attic ceiling slab & expanded underground train tunnel + assets exist', () => {
  // Verify attic ceiling slabs do not overlap the ROOF_STAIR cutout (x: -6.6..-4.6, z: -10.5..-5.5)
  const roofStairOpeningBlocked = FLOOR_SLABS.some(
    (s) =>
      s.y >= ROOFTOP_Y - 0.3 &&
      s.y <= ROOFTOP_Y + 0.3 &&
      s.minX < -4.6 &&
      s.maxX > -6.6 &&
      s.minZ < -5.5 &&
      s.maxZ > -10.5 &&
      s.id.startsWith('at_ceil')
  );
  assert.equal(roofStairOpeningBlocked, false);
  const hatch = DOORS.find((d) => d.id === 'door_roof_hatch')!;
  assert.ok(hatch.height >= 2.3);

  // Simulate walking up ROOF_STAIR from ATTIC_Y to ROOFTOP_Y without snagging on any ceiling
  let stairY = ATTIC_Y;
  for (let z = -5.6; z >= -10.9; z -= 0.4) {
    const res = resolveMovementCollision(-5.6, z, stairY, 1.72, PLAYER_RADIUS, []);
    assert.ok(Math.abs(res.x - -5.6) < 0.05, `Blocked X on roof stair at z=${z}`);
    assert.ok(Math.abs(res.z - z) < 0.05, `Blocked Z on roof stair at z=${z}`);
    stairY = res.y;
  }
  assert.equal(stairY, ROOFTOP_Y);

  // Expanded train tunnel checks
  assert.equal(getRoomAtPosition(-34.0, BASEMENT_Y, -9.5), 'train_tunnel');
  assert.equal(getRoomAtPosition(-25.0, BASEMENT_Y, -13.6), 'train_tunnel');
  assert.equal(TRAIN_RAILCAR_POS.x, -25.0);
  const wpMap = new Map(WAYPOINTS.map((w) => [w.id, w]));
  for (const id of TUNNEL_PATROL_WAYPOINTS) {
    assert.ok(wpMap.has(id), `Missing tunnel patrol waypoint: ${id}`);
  }

  // Custom 3D models & MP3 audio assets exist on disk
  for (const rel of [
    'public/models/dog.fbx',
    'public/models/train.fbx',
    'public/models/underground_monster.glb',
    'public/audio/bgm.mp3',
    'public/audio/door_open.mp3',
    'public/audio/drawer_open.mp3',
    'public/audio/dog_bark.mp3',
  ]) {
    const full = path.join(process.cwd(), rel);
    assert.ok(fs.existsSync(full), `Missing asset: ${rel}`);
    assert.ok(fs.statSync(full).size > 1000, `Empty asset: ${rel}`);
  }
});

test('character.fbx (FBX 6.1) and all 8 animation FBX clips load cleanly, scale to 1.75m at y=0, and bind with 0 unbound tracks', () => {
  const charPath = path.join(process.cwd(), 'public', ZOMBIE_BASE_MODEL_URL.replace(/^\//, ''));
  assert.ok(fs.existsSync(charPath), `Missing character mesh: ${charPath}`);

  const charBuf = fs.readFileSync(charPath);
  const charArrayBuf = charBuf.buffer.slice(charBuf.byteOffset, charBuf.byteOffset + charBuf.byteLength);
  assert.equal(getFbxBinaryVersion(charArrayBuf), 6100);

  const charGroup = parseFbx61Binary(charArrayBuf);
  const skinnedMesh = findSkinnedMesh(charGroup);
  assert.ok(skinnedMesh !== null, 'character.fbx must contain SkinnedMesh geometry');
  assert.ok(skinnedMesh.skeleton.bones.length >= 50, 'character.fbx must contain full skeleton');

  const validNodes = normalizeSkeletonNames(charGroup);
  const norm = normalizeModelScaleAndGround(charGroup, ZOMBIE_TARGET_HEIGHT);
  assert.ok(Math.abs(norm.rawHeight * norm.scale - ZOMBIE_TARGET_HEIGHT) < 1e-4);

  const finalBox = new THREE.Box3().setFromObject(charGroup);
  const finalSize = new THREE.Vector3();
  finalBox.getSize(finalSize);
  assert.ok(Math.abs(finalSize.y - ZOMBIE_TARGET_HEIGHT) < 1e-3, `Expected 1.75m height, got ${finalSize.y}`);
  assert.ok(Math.abs(finalBox.min.y) < 1e-3, `Expected feet at y=0, got ${finalBox.min.y}`);

  const fbxLoader = new FBXLoader();
  for (const [state, url] of Object.entries(ZOMBIE_ANIM_FILES)) {
    const diskPath = path.join(process.cwd(), 'public', url.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Missing FBX asset for "${state}": ${diskPath}`);

    const animBuf = fs.readFileSync(diskPath);
    const animArrayBuf = animBuf.buffer.slice(animBuf.byteOffset, animBuf.byteOffset + animBuf.byteLength);
    const parsedAnim = fbxLoader.parse(animArrayBuf, url);
    assert.ok(parsedAnim.animations.length > 0, `Animation FBX "${url}" has no clips`);

    const { unboundTracks } = prepareZombieClip(parsedAnim.animations[0], state, validNodes);
    assert.deepEqual(unboundTracks, [], `Unexpected unbound tracks in ${url}`);

    if (state === 'walk') {
      const groundSpeed = measureClipGroundSpeed(parsedAnim.animations[0], norm.scale);
      assert.ok(groundSpeed > 0.2 && groundSpeed < 1.5, `Unexpected walk clip speed: ${groundSpeed}`);
    }
  }

  assert.equal(stripMixamoPrefix('mixamorigHips'), 'Hips');
  assert.equal(stripMixamoPrefix('mixamorig:LeftArm'), 'LeftArm');
  assert.equal(stripMixamoPrefix('mixamorig9:Head'), 'Head');
});

test('resolveStepCollision prevents fast-step tunneling through interior walls and closed doors', () => {
  // Attempt a huge 2.0m step directly through solid interior wall uf_master_zombie (z = -1.0, between master & zombie bedroom)
  const wallRes = resolveStepCollision(-7.5, 0.0, -7.5, -2.0, UPPER_Y, 1.72, PLAYER_RADIUS, []);
  assert.ok(wallRes.z > -0.88, `Expected player stopped on master bedroom side of wall, got z=${wallRes.z}`);

  // Attempt a fast 1.5m step through gf_foyer_w solid section (x = -4.2, z = 1.0)
  const foyerRes = resolveStepCollision(-3.4, 1.0, -4.9, 1.0, GROUND_Y, 1.72, PLAYER_RADIUS, []);
  assert.ok(foyerRes.x > -4.08, `Expected player stopped on foyer side of wall, got x=${foyerRes.x}`);

  // Closed door (openRatio = 0 and openRatio = 0.4) must block fast movement across door_master (x = -4.6, z = 3.2)
  const masterDoor = DOORS.find((d) => d.id === 'door_master')!;
  const closedAt0 = getClosedDoorCollider(masterDoor, 0);
  const closedAt04 = getClosedDoorCollider(masterDoor, 0.4);
  const openAt085 = getClosedDoorCollider(masterDoor, 0.85);
  assert.ok(closedAt0 !== null);
  assert.ok(closedAt04 !== null);
  assert.equal(openAt085, null);

  const blocked0 = resolveStepCollision(-3.9, 3.2, -5.3, 3.2, UPPER_Y, 1.72, PLAYER_RADIUS, [closedAt0]);
  assert.ok(blocked0.x > -4.44, `Closed door (ratio 0) allowed clipping: x=${blocked0.x}`);

  const blocked04 = resolveStepCollision(-3.9, 3.2, -5.3, 3.2, UPPER_Y, 1.72, PLAYER_RADIUS, [closedAt04]);
  assert.ok(blocked04.x > -4.44, `Partially closed door (ratio 0.4) allowed clipping: x=${blocked04.x}`);

  const passable = resolveStepCollision(-3.9, 3.2, -5.3, 3.2, UPPER_Y, 1.72, PLAYER_RADIUS, []);
  assert.ok(passable.x < -5.1, `Open door should allow passing through, got x=${passable.x}`);
});

test('all 18 paintings mount flush at eye level against solid walls without overlapping doors or windows', () => {
  assert.equal(PAINTING_CONFIGS.length, 18);

  for (const p of PAINTING_CONFIGS) {
    assert.ok(Math.abs(p.y - (p.floorY + 1.65)) < 1e-4, `${p.id} must sit at floorY + 1.65`);

    const nx = Math.sin(p.rotY);
    const nz = Math.cos(p.rotY);
    const flushAgainstWall = WALL_BOXES.some((w) => {
      if (w.minY > p.y - p.h * 0.45 || w.maxY < p.y + p.h * 0.45) return false;
      if (Math.abs(nx) > 0.5) {
        // Wall parallel to Z axis; painting spans Z
        const wallFaceX = nx > 0 ? w.maxX : w.minX;
        const distX = Math.abs(p.x - wallFaceX);
        return distX <= 0.035 && p.z - p.w * 0.45 >= w.minZ - 0.02 && p.z + p.w * 0.45 <= w.maxZ + 0.02;
      } else {
        // Wall parallel to X axis; painting spans X
        const wallFaceZ = nz > 0 ? w.maxZ : w.minZ;
        const distZ = Math.abs(p.z - wallFaceZ);
        return distZ <= 0.035 && p.x - p.w * 0.45 >= w.minX - 0.02 && p.x + p.w * 0.45 <= w.maxX + 0.02;
      }
    });
    assert.ok(flushAgainstWall, `Painting ${p.id} is not flush against a valid wall face`);

    // Must not overlap any door opening
    for (const d of DOORS) {
      if (Math.abs(d.hingeY - p.floorY) > 0.5) continue;
      const dMinX = d.axis === 'x' ? Math.min(d.hingeX, d.hingeX + d.dir * d.width) : d.hingeX - 0.35;
      const dMaxX = d.axis === 'x' ? Math.max(d.hingeX, d.hingeX + d.dir * d.width) : d.hingeX + 0.35;
      const dMinZ = d.axis === 'z' ? Math.min(d.hingeZ, d.hingeZ + d.dir * d.width) : d.hingeZ - 0.35;
      const dMaxZ = d.axis === 'z' ? Math.max(d.hingeZ, d.hingeZ + d.dir * d.width) : d.hingeZ + 0.35;
      const spanX = Math.abs(Math.cos(p.rotY)) * (p.w / 2) + 0.05;
      const spanZ = Math.abs(Math.sin(p.rotY)) * (p.w / 2) + 0.05;
      const overlap =
        p.x + spanX > dMinX && p.x - spanX < dMaxX && p.z + spanZ > dMinZ && p.z - spanZ < dMaxZ;
      assert.equal(overlap, false, `Painting ${p.id} overlaps door ${d.id}`);
    }

    // Must not overlap any boarded window
    for (const win of BOARDED_WINDOWS) {
      if (Math.abs(win.y - p.y) > 1.2) continue;
      const dist = Math.hypot(p.x - win.x, p.z - win.z);
      assert.ok(dist > 1.25, `Painting ${p.id} overlaps boarded window at (${win.x}, ${win.z})`);
    }
  }
});

test('Master Bedroom Hidden Wall Locker is inside master_bedroom and clear of doors and furniture', () => {
  assert.equal(
    getRoomAtPosition(HIDDEN_LOCKER_DEF.x, HIDDEN_LOCKER_DEF.y, HIDDEN_LOCKER_DEF.z),
    'master_bedroom'
  );

  for (const d of DOORS) {
    if (Math.abs(d.hingeY - HIDDEN_LOCKER_DEF.y) > 0.5) continue;
    const cx = d.axis === 'x' ? d.hingeX + (d.dir * d.width) / 2 : d.hingeX;
    const cz = d.axis === 'z' ? d.hingeZ + (d.dir * d.width) / 2 : d.hingeZ;
    assert.ok(
      Math.hypot(HIDDEN_LOCKER_DEF.x - cx, HIDDEN_LOCKER_DEF.z - cz) > 1.5,
      `Hidden locker too close to door ${d.id}`
    );
  }

  for (const fc of FURNITURE_COLLIDERS) {
    if (fc.maxY <= HIDDEN_LOCKER_DEF.y || fc.minY >= HIDDEN_LOCKER_DEF.y + 2.0) continue;
    const inside =
      HIDDEN_LOCKER_DEF.x > fc.minX - 0.35 &&
      HIDDEN_LOCKER_DEF.x < fc.maxX + 0.35 &&
      HIDDEN_LOCKER_DEF.z > fc.minZ - 0.35 &&
      HIDDEN_LOCKER_DEF.z < fc.maxZ + 0.35;
    assert.equal(inside, false, `Hidden locker overlaps furniture collider ${fc.id}`);
  }
});

test('drawer.glb binary model exists with GLTF magic header, animation clip, and sliding bone', () => {
  const glbPath = path.join(process.cwd(), 'public/models/drawer.glb');
  assert.ok(fs.existsSync(glbPath), 'Missing public/models/drawer.glb');
  const buf = fs.readFileSync(glbPath);
  assert.ok(buf.byteLength > 1000, 'drawer.glb unexpectedly small');
  // GLB magic 'glTF' = 0x46546C67 little-endian
  assert.equal(buf.readUInt32LE(0), 0x46546c67);
  const jsonLen = buf.readUInt32LE(12);
  const jsonText = buf.subarray(20, 20 + jsonLen).toString('utf8');
  const gltf = JSON.parse(jsonText) as {
    animations?: { name?: string }[];
    nodes?: { name?: string }[];
  };
  assert.ok(
    gltf.animations?.some((a) => a.name === 'Armature|ArmatureAction'),
    'drawer.glb must contain Armature|ArmatureAction'
  );
  assert.ok(
    gltf.nodes?.some((n) => n.name === 'Bone.001_01'),
    'drawer.glb must contain sliding Bone.001_01'
  );
});

test('floor and stair materials in textures.ts use strictly matte roughness (0.92) and zero metalness (0.0)', () => {
  const texSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/textures.ts'), 'utf8');
  for (const name of ['oakFloor', 'tileFloor', 'concrete', 'rooftopDeck', 'stairWood', 'stairMetal']) {
    const pattern = new RegExp(
      `const\\s+${name}\\s*=\\s*new\\s+THREE\\.MeshStandardMaterial\\(\\{[\\s\\S]*?roughness:\\s*([0-9.]+),[\\s\\S]*?metalness:\\s*([0-9.]+)`
    );
    const match = texSrc.match(pattern);
    assert.ok(match, `Could not find MeshStandardMaterial config for ${name}`);
    const roughness = Number(match[1]);
    const metalness = Number(match[2]);
    assert.equal(roughness, 0.92, `${name} roughness must be 0.92`);
    assert.equal(metalness, 0.0, `${name} metalness must be 0.0`);
  }
});

function createStubRigAndAudio(): {
  rig: ZombieRigController;
  audio: SpatialAudioEngine;
  doors: DoorObject[];
} {
  let currentAnim: 'idle' | 'situp_to_idle' | 'start_walk' | 'walk' | 'turn_left' | 'turn_right' | 'open_door' | 'attack' = 'idle';
  const rig = {
    root: new THREE.Group(),
    hitColliderMesh: new THREE.Mesh(),
    playState(next: typeof currentAnim) {
      currentAnim = next;
    },
    update() {},
    setEyeGlow() {},
    getState() {
      return currentAnim;
    },
    getNaturalWalkSpeed() {
      return 0.49;
    },
    getNaturalStartWalkSpeed() {
      return 0.58;
    },
    getClipDuration() {
      return 2.35;
    },
  } as unknown as ZombieRigController;

  const audio = {
    playHidingSpotRipOpen() {},
    playGrannyWakeup() {},
    playZombieSnarl() {},
    playZombieAlertScreech() {},
    playChaseStinger() {},
    triggerAlertAudio() {
      return true;
    },
    stopAlertAudio() {},
    isAlertAudioActive() {
      return false;
    },
    playStalkerStep() {},
    playElectricStunHum() {},
  } as unknown as SpatialAudioEngine;

  const doors: DoorObject[] = DOORS.map((def) => ({
    def,
    pivot: new THREE.Group(),
    hitMesh: new THREE.Mesh(),
    plankMeshes: [],
    openRatio: 0,
    targetOpen: 0,
  }));

  return { rig, audio, doors };
}

function tickDoors(doors: DoorObject[], dt: number): void {
  for (const d of doors) {
    d.openRatio += (d.targetOpen - d.openRatio) * Math.min(1, 7.5 * dt);
  }
}

test('StalkerAI finishes climbing MAIN_STAIR to Upper Floor when player stands behind stairwell without snapping to Ground Floor', () => {
  const { rig, audio, doors } = createStubRigAndAudio();
  const ai = new StalkerAI(rig, audio);

  // Place zombie at Ground Floor foot of MAIN_STAIR and trigger chase to upper floor behind stairwell (0, UPPER_Y, -2.0)
  ai.reset({ x: 0, y: GROUND_Y, z: -2.2, yaw: Math.PI, room: 'foyer' }, false);
  // Skip situp timer cleanly by waking via noise at the upper stairwell top/corridor behind stairs
  ai.onNoiseHeard({
    x: 0,
    y: UPPER_Y,
    z: -2.0,
    radius: 120,
    intensity: 1,
    source: 'throw',
  });
  // Directly put zombie on stairs heading up to upper floor with player standing at upper corridor behind stairs
  ai.pos = { x: 0, y: 0.4, z: -4.2 };
  const playerBehindStairs = { x: 0, y: UPPER_Y, z: -2.2 };

  let maxObservedY = ai.pos.y;
  let droppedAfterMidClimb = false;
  for (let i = 0; i < 240; i++) {
    tickDoors(doors, 0.05);
    ai.update(
      0.05,
      {
        playerPos: playerBehindStairs,
        playerEyeY: playerBehindStairs.y + 1.65,
        playerCrouching: false,
        playerHidingSpotId: null,
        day: 1,
        yardShedUnlocked: false,
        tunnelGatePried: false,
        enraged: false,
      },
      doors,
      (d) => {
        d.targetOpen = 1;
      }
    );
    if (ai.pos.y > maxObservedY) maxObservedY = ai.pos.y;
    if (maxObservedY > 1.5 && ai.pos.y < 0.5) {
      droppedAfterMidClimb = true;
    }
    if (ai.pos.y >= UPPER_Y - 0.1) break;
  }

  assert.equal(droppedAfterMidClimb, false, 'Zombie dropped back to Ground Floor during climb');
  assert.ok(ai.pos.y >= UPPER_Y - 0.15, `Expected zombie to reach UPPER_Y (${UPPER_Y}), got y=${ai.pos.y}`);
});

test('5-second start room check opens master door, attacks open player, or leaves to patrol if hidden/escaped', () => {
  // Case A: Player stays standing openly in Master Bedroom
  {
    const { rig, audio, doors } = createStubRigAndAudio();
    const ai = new StalkerAI(rig, audio);
    ai.triggerInitialRoomCheck(PLAYER_SPAWN);
    assert.equal(ai.state, 'INVESTIGATE');

    let caught = false;
    let masterDoorOpened = false;
    for (let i = 0; i < 600; i++) {
      tickDoors(doors, 0.05);
      const res = ai.update(
        0.05,
        {
          playerPos: { x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y, z: PLAYER_SPAWN.z },
          playerEyeY: PLAYER_SPAWN.y + 1.65,
          playerYaw: PLAYER_SPAWN.yaw,
          playerPitch: 0,
          playerCrouching: false,
          playerHidingSpotId: null,
          day: 1,
          yardShedUnlocked: false,
        },
        doors,
        (d) => {
          d.targetOpen = 1;
          if (d.def.id === 'door_master') masterDoorOpened = true;
        }
      );
      if (res.caught) {
        caught = true;
        break;
      }
    }
    assert.equal(masterDoorOpened, true, 'Zombie must open closed door_master on 5s check');
    assert.equal(caught, true, 'Zombie must spot and catch player still standing in starting room');
  }

  // Case B: Player is already hidden inside wardrobe before the 5s check -> zombie checks empty room then patrols house
  {
    const { rig, audio, doors } = createStubRigAndAudio();
    const ai = new StalkerAI(rig, audio);
    ai.update(
      0.05,
      {
        playerPos: { x: -7.5, y: UPPER_Y, z: 1.5 },
        playerEyeY: UPPER_Y + 1.48,
        playerCrouching: false,
        playerHidingSpotId: 'hide_master_wardrobe',
        day: 1,
        yardShedUnlocked: false,
      },
      doors,
      (d) => {
        d.targetOpen = 1;
      }
    );
    ai.triggerInitialRoomCheck(PLAYER_SPAWN);

    let caught = false;
    let transitionedToPatrol = false;
    for (let i = 0; i < 600; i++) {
      tickDoors(doors, 0.05);
      const res = ai.update(
        0.05,
        {
          playerPos: { x: -7.5, y: UPPER_Y, z: 1.5 },
          playerEyeY: UPPER_Y + 1.48,
          playerCrouching: false,
          playerHidingSpotId: 'hide_master_wardrobe',
          day: 1,
          yardShedUnlocked: false,
        },
        doors,
        (d) => {
          d.targetOpen = 1;
        }
      );
      if (res.caught) caught = true;
      if (ai.state === 'PATROL' && ai.getRoutinePhase() === 'ROAMING') {
        transitionedToPatrol = true;
        break;
      }
    }
    assert.equal(caught, false, 'Hidden player must not be caught during empty start room inspection');
    assert.equal(transitionedToPatrol, true, 'After inspecting empty start room, zombie begins brief room check patrol');
    assert.ok(ai.getRemainingPatrolRoomCount() >= 1, 'Room check patrol should queue house rooms');
  }
});

test('Sleep-first (44-52s) -> Wake -> Brief Room-Check -> Return to Bed, plus 3.5m/look-at/escape & global drop alert', () => {
  const { rig, audio, doors } = createStubRigAndAudio();
  const ai = new StalkerAI(rig, audio);
  assert.equal(ai.isRestingSleeping(), true);
  assert.equal(ai.getRoutinePhase(), 'RESTING');

  // Advance up to 60s (max 52s rest + 2.4s situp_to_idle) with player far away in basement -> zombie wakes and starts room check
  for (let i = 0; i < 1200; i++) {
    tickDoors(doors, 0.05);
    ai.update(
      0.05,
      {
        playerPos: { x: -18, y: BASEMENT_Y, z: -9.5 },
        playerEyeY: BASEMENT_Y + 1.65,
        playerCrouching: false,
        playerHidingSpotId: null,
        day: 1,
        yardShedUnlocked: false,
      },
      doors,
      (d) => {
        d.targetOpen = 1;
      }
    );
    if (ai.getRoutinePhase() === 'ROAMING') break;
  }
  assert.equal(ai.getRoutinePhase(), 'ROAMING');
  assert.ok(ai.getRemainingPatrolRoomCount() >= 1 && ai.getRemainingPatrolRoomCount() <= 3);

  // 3.5m side/back proximity detects player even outside zombie forward cone
  ai.pos = { x: 0, y: GROUND_Y, z: 0 };
  ai.yaw = 0; // facing +Z
  ai.update(
    0.05,
    {
      playerPos: { x: 2.5, y: GROUND_Y, z: 0 }, // 2.5m directly to zombie's side
      playerEyeY: GROUND_Y + 1.65,
      playerCrouching: false,
      playerHidingSpotId: null,
      day: 1,
      yardShedUnlocked: false,
    },
    doors,
    (d) => {
      d.targetOpen = 1;
    }
  );
  assert.equal(ai.state, 'CHASE', 'Zombie must detect player within 3.5m from any side');

  // Relentless pursuit continues across rooms/floors without LOS until player hides
  for (let i = 0; i < 30; i++) {
    ai.update(
      0.05,
      {
        playerPos: { x: -9.0, y: BASEMENT_Y, z: -9.5 }, // > 15m & different floor without LOS
        playerEyeY: BASEMENT_Y + 1.65,
        playerCrouching: false,
        playerHidingSpotId: null,
        day: 1,
        yardShedUnlocked: false,
      },
      doors,
      (d) => {
        d.targetOpen = 1;
      }
    );
  }
  assert.equal(ai.state, 'CHASE', 'Zombie must relentlessly pursue across floors/routes until player hides');

  // Hiding inside a hiding spot breaks off relentless chase and returns zombie toward bedroom
  ai.update(
    0.05,
    {
      playerPos: { x: -7.5, y: UPPER_Y, z: 1.5 },
      playerEyeY: UPPER_Y + 1.48,
      playerCrouching: false,
      playerHidingSpotId: 'hide_master_wardrobe',
      day: 1,
      yardShedUnlocked: false,
    },
    doors,
    (d) => {
      d.targetOpen = 1;
    }
  );
  assert.notEqual(ai.state, 'CHASE', 'Zombie chase must end when player enters a hiding spot');
  assert.equal(ai.getRoutinePhase(), 'RETURNING');

  // Close-range direct look-at helper check
  assert.equal(
    isPlayerLookingAtTarget(
      { x: 0, y: GROUND_Y + 1.65, z: 5.5 },
      0, // facing -Z toward zombie at z=0
      0,
      { x: 0, y: GROUND_Y + 1.25, z: 0 },
      ZOMBIE_LOOK_AT_DETECT_RANGE
    ),
    true
  );

  // Small sounds do NOT alert the zombie; loud drop far away (>6m) is ignored; loud drop within 5.5m triggers Easy chase speed (1.65 m/s)
  ai.pos = { x: 0, y: ROOFTOP_Y, z: 0 };
  ai.state = 'PATROL';
  const sprintNoise = computeSoundRadius('footstep', false, true);
  ai.onNoiseHeard({
    x: -7.5,
    y: GROUND_Y,
    z: -4.5,
    ...sprintNoise,
    source: 'footstep',
  });
  assert.equal(ai.state, 'PATROL', 'Sprinting footsteps must NOT alert the zombie');

  const drawerNoise = computeSoundRadius('door', true, false);
  ai.onNoiseHeard({
    x: 7.4,
    y: GROUND_Y,
    z: -3.2,
    ...drawerNoise,
    source: 'door',
  });
  assert.equal(ai.state, 'PATROL', 'Opening doors or drawers must NOT alert the zombie');

  ai.pos = { x: 0, y: ROOFTOP_Y, z: 0 };
  ai.state = 'PATROL';
  const farDrop = ai.onNoiseHeard({
    x: -14,
    y: BASEMENT_Y,
    z: -9.5,
    radius: ZOMBIE_SOUND_HEAR_RADIUS,
    intensity: 1,
    source: 'drop',
  });
  assert.equal(farDrop, false, 'Item drop >6m away must be ignored');
  assert.equal(ai.state, 'PATROL', 'Zombie must remain PATROL when drop is >6m away');

  const nearDrop = ai.onNoiseHeard({
    x: 4.0,
    y: ROOFTOP_Y,
    z: 0,
    radius: ZOMBIE_SOUND_HEAR_RADIUS,
    intensity: 1,
    source: 'drop',
  });
  assert.equal(nearDrop, true);
  assert.equal(ai.state, 'INVESTIGATE', 'Dropping an item within 5.5m must alert zombie');
  assert.equal(ai.isFastRushing(), true);
  assert.equal(ai.getCurrentMoveSpeed(1), 2.25, 'Easy mode drop investigation must move at 2.25 m/s');
});

test('360-degree 14m proximity detects player behind zombie without LOS obstruction, and item drop/throw triggers fast rush', () => {
  const { rig, audio, doors } = createStubRigAndAudio();
  const ai = new StalkerAI(rig, audio);
  ai.reset({ x: 0, y: GROUND_Y, z: 8.5, yaw: 0, room: 'foyer' }, false);

  // Skip situp timer via direct PATROL state in open foyer facing +Z
  ai.state = 'PATROL';
  ai.pos = { x: 0, y: GROUND_Y, z: 8.5 };
  ai.yaw = 0;

  // Player stands 12.5m directly behind zombie (-Z in foyer) with clear LOS -> triggers 360° 14m aggro
  ai.update(
    0.05,
    {
      playerPos: { x: 0, y: GROUND_Y, z: -4.0 },
      playerEyeY: GROUND_Y + 1.65,
      playerCrouching: false,
      playerHidingSpotId: null,
      day: 1,
      yardShedUnlocked: false,
      enraged: false,
    },
    doors,
    (d) => {
      d.targetOpen = 1;
    }
  );
  assert.equal(ai.state, 'CHASE', 'Zombie must detect player within 14m directly behind it (360 degrees)');

  // Closed door blocks 14m proximity detection through walls/doors
  ai.reset({ x: -3.2, y: UPPER_Y, z: 3.2, yaw: -Math.PI / 2, room: 'upper_hall' }, false);
  ai.state = 'PATROL';
  ai.pos = { x: -3.2, y: UPPER_Y, z: 3.2 };
  ai.update(
    0.05,
    {
      playerPos: { x: -7.5, y: UPPER_Y, z: 3.2 },
      playerEyeY: UPPER_Y + 1.65,
      playerCrouching: false,
      playerHidingSpotId: null,
      day: 1,
      yardShedUnlocked: false,
    },
    doors,
    (d) => {
      d.targetOpen = 1;
    }
  );
  assert.notEqual(ai.state, 'CHASE', 'Closed door_master must block 14m proximity aggro');

  // Thrown item within 5.5m also triggers chase-speed investigate + enraged bonus speed
  ai.pos = { x: 6.5, y: GROUND_Y, z: -2.9 };
  ai.state = 'PATROL';
  ai.onNoiseHeard({
    x: 9.8,
    y: GROUND_Y,
    z: -2.9,
    radius: ZOMBIE_SOUND_HEAR_RADIUS,
    intensity: 1,
    source: 'throw',
  });
  assert.equal(ai.isFastRushing(), true);
  assert.equal(ai.getCurrentMoveSpeed(1, 'easy'), 2.25);
  assert.equal(ai.getCurrentMoveSpeed(1, 'hard'), 2.85);

  ai.update(
    0.05,
    {
      playerPos: { x: -9.0, y: BASEMENT_Y, z: -9.5 },
      playerEyeY: BASEMENT_Y + 1.65,
      playerCrouching: false,
      playerHidingSpotId: null,
      day: 1,
      difficulty: 'easy',
      yardShedUnlocked: false,
      enraged: true,
    },
    doors,
    (d) => {
      d.targetOpen = 1;
    }
  );
  assert.ok(Math.abs(ai.getCurrentMoveSpeed(1) - 2.25 * 1.25) < 1e-6);
});

test('StalkerAI traverses BASEMENT_STAIR, ATTIC_STAIR, and ROOF_STAIR cleanly without lingering', () => {
  // 1. Kitchen -> Boiler Room via BASEMENT_STAIR
  {
    const { rig, audio, doors } = createStubRigAndAudio();
    const ai = new StalkerAI(rig, audio);
    ai.reset({ x: 7.5, y: GROUND_Y, z: -4.8, yaw: Math.PI, room: 'kitchen' }, false);
    ai.silentlyDispatchToRoom({ x: 2.0, y: BASEMENT_Y, z: -9.5 });
    for (let i = 0; i < 320; i++) {
      tickDoors(doors, 0.05);
      ai.update(
        0.05,
        {
          playerPos: { x: -18, y: BASEMENT_Y, z: -9.5 },
          playerEyeY: BASEMENT_Y + 1.65,
          playerCrouching: false,
          playerHidingSpotId: null,
          day: 1,
          yardShedUnlocked: false,
        },
        doors,
        (d) => {
          d.targetOpen = 1;
        }
      );
      if (ai.pos.y <= BASEMENT_Y + 0.15) break;
    }
    assert.ok(ai.pos.y <= BASEMENT_Y + 0.2, `Expected zombie down basement stairs, got y=${ai.pos.y}`);
  }

  // 2. Upper Hall -> 2F -> 3F -> Attic -> Rooftop via all upper staircases
  {
    const { rig, audio, doors } = createStubRigAndAudio();
    const ai = new StalkerAI(rig, audio);
    ai.reset({ x: 3.3, y: UPPER_Y, z: -5.2, yaw: Math.PI, room: 'upper_hall' }, false);
    ai.silentlyDispatchToRoom({ x: -2.0, y: ROOFTOP_Y, z: 1.5 });
    for (let i = 0; i < 1600; i++) {
      tickDoors(doors, 0.05);
      ai.update(
        0.05,
        {
          playerPos: { x: 0, y: GROUND_Y, z: 8.8 },
          playerEyeY: GROUND_Y + 1.65,
          playerCrouching: false,
          playerHidingSpotId: null,
          day: 1,
          yardShedUnlocked: false,
        },
        doors,
        (d) => {
          d.targetOpen = 1;
        }
      );
      if (ai.pos.y >= ROOFTOP_Y - 0.15) break;
    }
    assert.ok(ai.pos.y >= ROOFTOP_Y - 0.2, `Expected zombie up to ROOFTOP_Y (${ROOFTOP_Y}), got y=${ai.pos.y}`);
  }
});

test('Underground stairwell & doors are >= 2.4m wide with >= 3.0m vertical ceiling clearance and A* mid-stair nodes', () => {
  const bsStair = STAIRS.find((s) => s.id === 'basement_stair')!;
  assert.ok(bsStair.maxX - bsStair.minX >= 2.39, `Expected >=2.4m basement stair width, got ${bsStair.maxX - bsStair.minX}`);

  for (const doorId of ['door_basement', 'door_wine', 'door_train_gate']) {
    const d = DOORS.find((entry) => entry.id === doorId)!;
    assert.ok(d.width >= 2.39, `${doorId} must be >= 2.4m wide`);
    assert.ok(d.height >= 2.95, `${doorId} height must allow clean traversal`);
  }

  for (const wallId of ['gf_kit_n_west_s1', 'bs_boil_wine_s1', 'bs_boil_wine_s2', 'bs_wine_train_s1', 'bs_wine_train_s2']) {
    const seg = WALL_BOXES.find((w) => w.id === wallId);
    assert.ok(seg, `Expected wall segment ${wallId} to exist`);
  }
  const bsArchTop = WALL_BOXES.find((w) => w.id === 'gf_kit_n_west_hdr');
  const wineArchTop = WALL_BOXES.find((w) => w.id === 'bs_boil_wine_hdr');
  const trainArchTop = WALL_BOXES.find((w) => w.id === 'bs_wine_train_hdr');
  assert.ok(bsArchTop && bsArchTop.minY >= 3.0, 'Basement stair arch must have >=3.0m clearance');
  assert.ok(wineArchTop && wineArchTop.minY - BASEMENT_Y >= 3.0, 'Wine arch must have >=3.0m clearance');
  assert.ok(trainArchTop && trainArchTop.minY - BASEMENT_Y >= 3.0, 'Tunnel gate arch must have >=3.0m clearance');

  // Verify symmetric mid-stair waypoints exist and A* routes through them
  for (const midId of ['wp_bs_stair_mid', 'wp_stair_mid', 'wp_attic_mid_stair', 'wp_roof_stair_mid']) {
    assert.ok(WAYPOINTS.some((w) => w.id === midId), `Missing mid-stair waypoint ${midId}`);
  }
  const route = findWaypointPath('wp_kit_bs', 'wp_boil_e');
  assert.ok(route.some((w) => w.id === 'wp_bs_stair_mid'), 'A* must route via wp_bs_stair_mid');
});

test('Physical falling painting trap triggers only on front side (0.65m), emits 5.5m painting noise, and investigates within 5.5m', () => {
  assert.equal(ZOMBIE_PAINTING_NOISE_RADIUS, 5.5);
  assert.equal(ZOMBIE_RUSH_SPEED, 2.25);
  const paintNoise = computeSoundRadius('painting', false);
  assert.equal(paintNoise.radius, 5.5);

  // Painting mounted on south face (rotY = 0 -> normal +Z) at (0, floorY=0, z=2.0)
  const painting = { x: 0, floorY: 0, z: 2.0, rotY: 0, w: 1.0, fallen: false, falling: false };
  // Player 0.5m in front -> triggers
  assert.equal(evaluatePaintingProximityTrigger({ x: 0.1, y: 0, z: 2.5 }, painting, 0.65), true);
  // Player 0.5m behind wall -> does NOT trigger
  assert.equal(evaluatePaintingProximityTrigger({ x: 0.1, y: 0, z: 1.5 }, painting, 0.65), false);
  // Player > 0.85m away -> does NOT trigger
  assert.equal(evaluatePaintingProximityTrigger({ x: 0.1, y: 0, z: 2.9 }, painting, 0.65), false);

  const { rig, audio } = createStubRigAndAudio();
  const ai = new StalkerAI(rig, audio);
  // 8m away -> ignored
  ai.reset({ x: 0, y: GROUND_Y, z: 10.0, yaw: 0, room: 'foyer' }, false);
  ai.state = 'PATROL';
  assert.equal(ai.onNoiseHeard({ x: 0, y: GROUND_Y, z: 2.0, ...paintNoise, source: 'painting' }), false);
  assert.equal(ai.state, 'PATROL');

  // 4.5m away -> heard
  ai.pos = { x: 0, y: GROUND_Y, z: 6.5 };
  assert.equal(ai.onNoiseHeard({ x: 0, y: GROUND_Y, z: 2.0, ...paintNoise, source: 'painting' }), true);
  assert.equal(ai.state, 'INVESTIGATE');
  assert.equal(ai.isFastRushing(), true);
  assert.equal(ai.getCurrentMoveSpeed(1), 2.25);
});

test('7.5s room-stay hunter timer silently dispatches zombie and heartbeat pulse reacts within 12m', () => {
  assert.equal(ZOMBIE_ROOM_STAY_TIMEOUT, 7.5);
  assert.equal(shouldDispatchRoomStayHunter(7.4, true, 'PATROL', false), false);
  assert.equal(shouldDispatchRoomStayHunter(7.5, true, 'PATROL', false), true);
  assert.equal(shouldDispatchRoomStayHunter(9.0, true, 'CHASE', false), false);
  assert.equal(shouldDispatchRoomStayHunter(9.0, true, 'PATROL', true), false);

  const { rig, audio } = createStubRigAndAudio();
  const ai = new StalkerAI(rig, audio);
  ai.silentlyDispatchToRoom({ x: -7.5, y: GROUND_Y, z: -4.5 });
  assert.equal(ai.state, 'INVESTIGATE');
  assert.equal(ai.isFastRushing(), false);
  assert.equal(ai.getCurrentMoveSpeed(1, 'easy'), 1.35);
  assert.equal(ai.getCurrentMoveSpeed(1, 'hard'), 1.75);

  let maxNearPulse = 0;
  let nearIntensity = 0;
  for (let t = 0; t < 1.0; t += 0.01) {
    const sample = computeHeartbeatPulse(t, 3.0, false, ZOMBIE_TENSION_MUSIC_RADIUS);
    nearIntensity = sample.intensity;
    if (sample.pulse > maxNearPulse) maxNearPulse = sample.pulse;
  }
  const far = computeHeartbeatPulse(0.12, 13.5, false, ZOMBIE_TENSION_MUSIC_RADIUS);
  const stunned = computeHeartbeatPulse(0.12, 3.0, true, ZOMBIE_TENSION_MUSIC_RADIUS);
  assert.ok(nearIntensity > 0.6 && maxNearPulse > 0.65, `Expected strong near heartbeat, got intensity=${nearIntensity}, peak=${maxNearPulse}`);
  assert.equal(far.intensity, 0);
  assert.equal(stunned.pulse, 0);
});

test('gun.glb binary model exists with GLTF magic header and UndergroundMonsterAI supports gun-fear evasion & permanent day kill', () => {
  const gunPath = path.join(process.cwd(), 'public/models/gun.glb');
  assert.ok(fs.existsSync(gunPath), 'Missing public/models/gun.glb');
  const buf = fs.readFileSync(gunPath);
  assert.ok(buf.byteLength > 1000, 'gun.glb unexpectedly small');
  assert.equal(buf.readUInt32LE(0), 0x46546c67);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as {
    meshes?: unknown[];
  };
  assert.ok((gltf.meshes?.length ?? 0) >= 1, 'gun.glb must contain mesh geometry');

  let rigState = 'idle';
  const stubRig: UndergroundMonsterRig = {
    root: new THREE.Group(),
    playState(s) {
      rigState = s;
    },
    update() {},
    getNaturalWalkSpeed() {
      return 1.45;
    },
  };
  const { audio, doors } = createStubRigAndAudio();
  const um = new UndergroundMonsterAI(stubRig, audio);
  um.pos = { x: -24.0, y: BASEMENT_Y, z: -9.5 };

  // When player holds gun nearby in tunnel -> evades to cover instead of chasing
  const evadeRes = um.update(
    0.05,
    {
      playerPos: { x: -16.0, y: BASEMENT_Y, z: -9.5 },
      playerEyeY: BASEMENT_Y + 1.65,
      playerCrouching: false,
      playerRoom: 'train_tunnel',
      playerHoldingGun: true,
      playerYaw: Math.PI / 2,
    },
    doors
  );
  assert.equal(evadeRes.evadingGun, true);
  assert.equal(evadeRes.caught, false);
  assert.notEqual(evadeRes.state, 'CHASE');

  // killForDay keeps monster dead permanently until reset()
  um.killForDay();
  assert.equal(um.isDeadForDay(), true);
  assert.equal(rigState, 'down');
  for (let i = 0; i < 60; i++) {
    const r = um.update(
      0.5,
      {
        playerPos: { x: -24.0, y: BASEMENT_Y, z: -9.5 },
        playerEyeY: BASEMENT_Y + 1.65,
        playerCrouching: false,
        playerRoom: 'train_tunnel',
        playerHoldingGun: false,
      },
      doors
    );
    assert.equal(r.deadForDay, true);
    assert.equal(r.caught, false);
  }
  assert.equal(um.isDeadForDay(), true);

  um.reset();
  assert.equal(um.isDeadForDay(), false);
});

test('Upper Gallery staircase railing blocks right-side leap and routes zombie around left-side opening', () => {
  // Right balustrade rail uf_rail_e blocks direct waist-height LOS across east landing edge
  assert.equal(
    hasLineOfSightWalls({ x: 0, y: UPPER_Y + 0.55, z: -8.0 }, { x: 2.6, y: UPPER_Y + 0.55, z: -8.0 }),
    false
  );

  // Path from UpperStairTop to UpperGalleryRightSide must exit through UpperGalleryLeftEntry and UpperGalleryBack
  const route = findWaypointPath('UpperStairTop', 'UpperGalleryRightSide');
  const routeIds = route.map((w) => w.id);
  assert.ok(routeIds.includes('UpperGalleryLeftEntry'), `Expected UpperGalleryLeftEntry in ${routeIds.join(' -> ')}`);
  assert.ok(routeIds.includes('UpperGalleryBack'), `Expected UpperGalleryBack in ${routeIds.join(' -> ')}`);
  assert.ok(!routeIds.includes('wp_stair_mid'), 'Must never turn back downstairs to reach UpperGalleryRightSide');

  // Simulate zombie climbing stairs toward player standing on right side of Upper Gallery (2.9, UPPER_Y, -3.5)
  const { rig, audio, doors } = createStubRigAndAudio();
  const ai = new StalkerAI(rig, audio);
  ai.reset({ x: 0, y: 2.0, z: -7.6, yaw: Math.PI, room: 'main_stairs' }, false);
  ai.state = 'CHASE';
  const playerRightGallery = { x: 2.9, y: UPPER_Y, z: -3.5 };

  let visitedLeftEntry = false;
  let caught = false;
  let dippedDownstairs = false;
  for (let i = 0; i < 520; i++) {
    tickDoors(doors, 0.05);
    const res = ai.update(
      0.05,
      {
        playerPos: playerRightGallery,
        playerEyeY: playerRightGallery.y + 1.65,
        playerCrouching: false,
        playerHidingSpotId: null,
        day: 1,
        yardShedUnlocked: false,
      },
      doors,
      (d) => {
        d.targetOpen = 1;
      }
    );
    if (ai.pos.x <= -1.6 && ai.pos.y >= UPPER_Y - 0.15) visitedLeftEntry = true;
    if (ai.pos.y < 1.8) dippedDownstairs = true;
    if (res.caught) {
      caught = true;
      break;
    }
  }
  assert.equal(dippedDownstairs, false, 'Zombie must not turn back downstairs');
  assert.equal(visitedLeftEntry, true, 'Zombie must exit via open left side of Upper Gallery');
  assert.equal(caught, true, 'Zombie must reach player on right side via gallery perimeter');
});

test('Sleep-first ratio (~80%), zero hall/stair waiting, and Hiding Reset returns zombie directly to bed', () => {
  assert.equal(ZOMBIE_PATROL_SPEED, 1.35);
  assert.equal(ZOMBIE_CHASE_SPEED, 2.25);
  assert.equal(ZOMBIE_HARD_PATROL_SPEED, 1.75);
  assert.equal(ZOMBIE_HARD_CHASE_SPEED, 2.85);
  const avgRest = (ZOMBIE_REST_MIN_SECONDS + ZOMBIE_REST_MAX_SECONDS) * 0.5;
  const avgRoam = (ZOMBIE_ROAM_MIN_SECONDS + ZOMBIE_ROAM_MAX_SECONDS) * 0.5;
  const sleepFraction = avgRest / (avgRest + avgRoam);
  assert.ok(sleepFraction >= 0.78 && sleepFraction <= 0.85, `Expected ~80% sleep ratio, got ${sleepFraction}`);

  const { rig, audio, doors } = createStubRigAndAudio();
  let stoppedAlertCount = 0;
  audio.stopAlertAudio = () => {
    stoppedAlertCount++;
  };
  const ai = new StalkerAI(rig, audio);
  ai.reset({ x: 0, y: GROUND_Y, z: 4.0, yaw: 0, room: 'foyer' }, false);
  ai.state = 'CHASE';
  ai.onPlayerHidden();

  assert.equal(ai.state, 'PATROL');
  assert.equal(ai.getRoutinePhase(), 'RETURNING');
  assert.ok(stoppedAlertCount >= 1);

  for (let i = 0; i < 600; i++) {
    tickDoors(doors, 0.05);
    ai.update(
      0.05,
      {
        playerPos: { x: -7.5, y: UPPER_Y, z: 1.5 },
        playerEyeY: UPPER_Y + 1.48,
        playerCrouching: false,
        playerHidingSpotId: 'hide_master_wardrobe',
        day: 1,
        yardShedUnlocked: false,
      },
      doors,
      (d) => {
        d.targetOpen = 1;
      }
    );
    if (ai.isRestingSleeping()) break;
  }
  assert.equal(ai.isRestingSleeping(), true, 'Hiding Reset must return zombie all the way to bed');
});

test('AlertAudioGate enforces single-instance playback and 6-second cooldown lock', () => {
  assert.equal(ALERT_AUDIO_COOLDOWN_SECONDS, 6.0);
  const gate = new AlertAudioGate();
  assert.equal(gate.tryTrigger(10.0), true);
  assert.equal(gate.isActive(), true);
  assert.equal(gate.tryTrigger(10.5), false, 'Repeated alert trigger while active must be blocked');
  assert.equal(gate.tryTrigger(14.5), false, 'Repeated alert trigger inside 6s cooldown must be blocked');

  gate.forceStop();
  assert.equal(gate.isActive(), false);
  assert.equal(gate.tryTrigger(15.2), false, '6s cooldown still protects against rapid re-trigger');
  assert.equal(gate.tryTrigger(16.1), true, 'Alert trigger succeeds cleanly after 6s cooldown');
});

test('Rooftop-to-Yard freight lift moves smoothly between y=17.8 and y=0 with safety gate colliders', () => {
  const lift = createInitialFreightLift();
  assert.equal(lift.currentY, ROOF_YARD_LIFT.topY);
  assert.equal(ROOF_YARD_LIFT.topY, 17.8);
  assert.equal(ROOF_YARD_LIFT.bottomY, 0);

  // Top dock seals yard entry, leaves rooftop entry open
  const topBlockers = getLiftDynamicColliders(lift.currentY);
  assert.equal(topBlockers.some((b) => b.id === 'lift_gate_yard'), true);
  assert.equal(topBlockers.some((b) => b.id === 'lift_gate_rooftop'), false);
  assert.equal(isPlayerInsideLiftCab(ROOF_YARD_LIFT.x, ROOF_YARD_LIFT.topY, ROOF_YARD_LIFT.z, lift.currentY), true);

  // Send lift down to Backyard
  lift.targetY = ROOF_YARD_LIFT.bottomY;
  lift.moving = true;
  let arrived = false;
  for (let i = 0; i < 120; i++) {
    const res = stepFreightLift(lift, 0.05);
    assert.equal(
      floorHeightAt(ROOF_YARD_LIFT.x, ROOF_YARD_LIFT.z, lift.currentY, lift.currentY),
      lift.currentY
    );
    if (res.arrived) {
      arrived = true;
      break;
    }
  }
  assert.equal(arrived, true);
  assert.equal(lift.currentY, ROOF_YARD_LIFT.bottomY);
  const botBlockers = getLiftDynamicColliders(lift.currentY);
  assert.equal(botBlockers.some((b) => b.id === 'lift_gate_rooftop'), true);
  assert.equal(botBlockers.some((b) => b.id === 'lift_gate_yard'), false);
});

test('UndergroundMonsterAI reliably detects, rushes at 2.6 m/s, and catches unarmed player in tunnel', () => {
  const stubRig: UndergroundMonsterRig = {
    root: new THREE.Group(),
    playState() {},
    update() {},
    getNaturalWalkSpeed() {
      return 1.35;
    },
  };
  const { audio, doors } = createStubRigAndAudio();
  const um = new UndergroundMonsterAI(stubRig, audio);
  um.pos = { x: -24.0, y: BASEMENT_Y, z: -11.4 };

  let caught = false;
  let reachedChase = false;
  for (let i = 0; i < 160; i++) {
    const res = um.update(
      0.05,
      {
        playerPos: { x: -16.0, y: BASEMENT_Y, z: -11.4 },
        playerEyeY: BASEMENT_Y + 1.65,
        playerCrouching: false,
        playerRoom: 'train_tunnel',
        playerHoldingGun: false,
        playerYaw: Math.PI / 2,
      },
      doors
    );
    if (res.state === 'CHASE') reachedChase = true;
    if (res.caught) {
      caught = true;
      break;
    }
  }
  assert.equal(reachedChase, true, 'Underground monster must enter CHASE on clear tunnel sightline');
  assert.equal(caught, true, 'Underground monster must catch unarmed player inside tunnel');
});

test('Rebranded title "The 5th Day: Undead Manor", Privacy Policy sections, and Contact email sumitdal125@gmail.com are configured', () => {
  const html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
  const titleScreen = fs.readFileSync(path.join(process.cwd(), 'src/components/TitleScreen.tsx'), 'utf8');
  const loadingScreen = fs.readFileSync(path.join(process.cwd(), 'src/components/LoadingScreen.tsx'), 'utf8');
  const hud = fs.readFileSync(path.join(process.cwd(), 'src/components/GameHUD.tsx'), 'utf8');
  const modals = fs.readFileSync(path.join(process.cwd(), 'src/components/GameModals.tsx'), 'utf8');

  assert.ok(html.includes('<title>The 5th Day: Undead Manor</title>'));
  assert.ok(titleScreen.includes('The 5th Day: Undead Manor'));
  assert.ok(loadingScreen.includes('The 5th Day: Undead Manor'));
  assert.ok(hud.includes('The 5th Day: Undead Manor'));
  assert.ok(modals.includes('The 5th Day: Undead Manor'));

  assert.ok(titleScreen.includes('1. Information We Collect'));
  assert.ok(titleScreen.includes('2. Local Storage'));
  assert.ok(titleScreen.includes('3. Audio, 3D Graphics'));
  assert.ok(titleScreen.includes('4. Children'));
  assert.ok(titleScreen.includes('sumitdal125@gmail.com'));
  assert.ok(titleScreen.includes('mailto:'));
});

test('Basement Secret Door, Hidden Lower Vault, basement_secret_key spawn, and controlMode settings work accurately', () => {
  // 1. Secret Vault room & Basement Secret Door connectivity
  assert.equal(getRoomAtPosition(-6.0, BASEMENT_Y, -15.5), 'secret_vault');
  assert.equal(getSurfaceTypeAtPosition(-6.0, BASEMENT_Y, -15.5), 'concrete');

  const secretDoorDef = DOORS.find((d) => d.isBasementSecretDoor);
  assert.ok(secretDoorDef, 'Basement Secret Door definition must exist');

  const vaultPath = findWaypointPath('wp_wine_mid', 'wp_secret_vault');
  assert.ok(
    vaultPath.some((w) => w.id === 'wp_secret_vault'),
    'Waypoint graph must connect Wine Cellar to Hidden Lower Vault'
  );

  // 2. basement_secret_key spawns inside accessible non-vault, non-crate house containers
  for (let seed = 0; seed < 8; seed++) {
    const spawns = randomizeItemSpawns();
    const secretKeySpawn = spawns.find((s) => s.item === 'basement_secret_key');
    assert.ok(secretKeySpawn, 'basement_secret_key must always spawn');
    const container = CONTAINERS.find((c) => c.id === secretKeySpawn!.containerId);
    assert.ok(container);
    assert.notEqual(container!.room, 'secret_vault');
    assert.notEqual(container!.room, 'yard_shed');
    assert.notEqual(container!.room, 'train_tunnel');
    assert.notEqual(container!.kind, 'crate');
  }

  // 3. StalkerAI will NOT open door_basement_secret while locked, and CAN open it once unlocked
  const { rig, audio, doors } = createStubRigAndAudio();
  const ai = new StalkerAI(rig, audio);
  const secretDoor = doors.find((d) => d.def.isBasementSecretDoor)!;
  assert.ok(secretDoor);

  ai.reset({ x: -6.0, y: BASEMENT_Y, z: -12.6, yaw: Math.PI, room: 'wine_cellar' }, false);
  for (let i = 0; i < 45; i++) {
    ai.update(
      0.05,
      {
        playerPos: { x: 6.0, y: GROUND_Y, z: 6.0 },
        playerEyeY: GROUND_Y + 1.65,
        playerCrouching: false,
        playerHidingSpotId: null,
        day: 1,
        yardShedUnlocked: false,
        tunnelGatePried: false,
        basementSecretUnlocked: false,
      },
      doors,
      (d) => {
        d.targetOpen = 1;
      }
    );
  }
  ai.pos = { x: -6.0, y: BASEMENT_Y, z: -12.6 };
  ai.onNoiseHeard({
    x: -6.0,
    y: BASEMENT_Y,
    z: -15.5,
    radius: 120,
    intensity: 1,
    source: 'drop',
  });
  for (let i = 0; i < 40; i++) {
    ai.update(
      0.05,
      {
        playerPos: { x: -6.0, y: BASEMENT_Y, z: -15.5 },
        playerEyeY: BASEMENT_Y + 1.65,
        playerCrouching: false,
        playerHidingSpotId: null,
        day: 1,
        yardShedUnlocked: false,
        tunnelGatePried: false,
        basementSecretUnlocked: false,
      },
      doors,
      (d) => {
        d.targetOpen = 1;
      }
    );
  }
  assert.equal(secretDoor.targetOpen, 0, 'Zombie must NOT open locked Basement Secret Door');

  // Once unlocked, StalkerAI may open door_basement_secret
  ai.pos = { x: -6.0, y: BASEMENT_Y, z: -12.6 };
  ai.onNoiseHeard({
    x: -6.0,
    y: BASEMENT_Y,
    z: -15.5,
    radius: ZOMBIE_SOUND_HEAR_RADIUS,
    intensity: 1,
    source: 'drop',
  });
  for (let i = 0; i < 60; i++) {
    ai.update(
      0.05,
      {
        playerPos: { x: -6.0, y: BASEMENT_Y, z: -15.5 },
        playerEyeY: BASEMENT_Y + 1.65,
        playerCrouching: false,
        playerHidingSpotId: null,
        day: 1,
        yardShedUnlocked: false,
        tunnelGatePried: false,
        basementSecretUnlocked: true,
      },
      doors,
      (d) => {
        d.targetOpen = 1;
      }
    );
    if ((secretDoor.targetOpen as number) === 1) break;
  }
  assert.equal(secretDoor.targetOpen, 1, 'Zombie may open unlocked Basement Secret Door');

  // 4. Settings sanitization preserves valid controlMode & difficulty values and resets invalid ones
  assert.equal(DEFAULT_SETTINGS.controlMode, 'auto');
  assert.equal(DEFAULT_SETTINGS.difficulty, 'easy');
  assert.equal(sanitizeSettings({ controlMode: 'fire_tv' }).controlMode, 'fire_tv');
  assert.equal(sanitizeSettings({ controlMode: 'gamepad' }).controlMode, 'gamepad');
  assert.equal(sanitizeSettings({ controlMode: 'touch' }).controlMode, 'touch');
  assert.equal(sanitizeSettings({ controlMode: 'pc' }).controlMode, 'pc');
  assert.equal(
    sanitizeSettings({ controlMode: 'invalid_device' as unknown as 'auto' }).controlMode,
    'auto'
  );
  assert.equal(sanitizeSettings({ difficulty: 'hard' }).difficulty, 'hard');
  assert.equal(sanitizeSettings({ difficulty: 'easy' }).difficulty, 'easy');
  assert.equal(
    sanitizeSettings({ difficulty: 'nightmare' as unknown as 'easy' }).difficulty,
    'easy'
  );
});

test('Easy (1.35/2.25) & Hard (1.75/2.85) zombie speeds, proportional Walking.fbx timeScale, and strict 5.5m hearing cutoff', () => {
  assert.equal(ZOMBIE_SOUND_HEAR_RADIUS, 5.5);
  assert.equal(ZOMBIE_MAX_SOUND_HEAR_RADIUS, 6.0);
  assert.equal(ZOMBIE_NOISE_INVESTIGATE_RADIUS, 5.5);
  assert.equal(ZOMBIE_THROW_INVESTIGATE_RADIUS, 5.5);
  assert.equal(ZOMBIE_PAINTING_NOISE_RADIUS, 5.5);
  assert.equal(ZOMBIE_GUNSHOT_NOISE_RADIUS, 5.5);
  assert.equal(ZOMBIE_DOG_NOISE_RADIUS, 5.5);

  const recordedScales: { state: string; timeScale: number }[] = [];
  const { audio, doors } = createStubRigAndAudio();
  const root = new THREE.Group();
  const hitColliderMesh = new THREE.Mesh();
  const naturalWalk = 0.82;
  const spyRig = {
    root,
    hitColliderMesh,
    playState(s: string, _immediate?: boolean, timeScale = 1.0) {
      recordedScales.push({ state: s, timeScale });
    },
    setEyeGlow() {},
    update() {},
    getState() {
      return 'walk' as const;
    },
    getNaturalWalkSpeed() {
      return naturalWalk;
    },
    getNaturalStartWalkSpeed() {
      return naturalWalk;
    },
    getClipDuration() {
      return 2.4;
    },
    isLoaded() {
      return true;
    },
    dispose() {},
  } as unknown as ZombieRigController;

  const ai = new StalkerAI(spyRig, audio);
  ai.reset({ x: 0, y: GROUND_Y, z: 8.5, yaw: Math.PI, room: 'foyer' }, false);
  ai.state = 'PATROL';
  ai.pos = { x: 0, y: GROUND_Y, z: 8.5 };

  // Easy Patrol -> 1.35 m/s -> proportional timeScale = 1.35 / naturalWalk
  recordedScales.length = 0;
  for (let i = 0; i < 90; i++) {
    ai.update(
      0.05,
      {
        playerPos: { x: -8, y: UPPER_Y, z: 3 },
        playerEyeY: UPPER_Y + 1.65,
        playerCrouching: false,
        playerHidingSpotId: null,
        day: 1,
        difficulty: 'easy',
        yardShedUnlocked: false,
      },
      doors,
      (d) => {
        d.targetOpen = 1;
      }
    );
  }
  const easyWalkCall = [...recordedScales].reverse().find((r) => r.state === 'walk');
  assert.ok(easyWalkCall, 'Expected walk state during Easy patrol');
  assert.ok(
    Math.abs(easyWalkCall!.timeScale - 1.35 / naturalWalk) < 1e-6,
    `Expected proportional Easy walk timeScale ${1.35 / naturalWalk}, got ${easyWalkCall!.timeScale}`
  );

  // Hard Patrol -> 1.75 m/s -> proportional timeScale = 1.75 / naturalWalk
  recordedScales.length = 0;
  for (let i = 0; i < 5; i++) {
    ai.update(
      0.05,
      {
        playerPos: { x: -8, y: UPPER_Y, z: 3 },
        playerEyeY: UPPER_Y + 1.65,
        playerCrouching: false,
        playerHidingSpotId: null,
        day: 1,
        difficulty: 'hard',
        yardShedUnlocked: false,
      },
      doors,
      (d) => {
        d.targetOpen = 1;
      }
    );
  }
  const hardWalkCall = [...recordedScales].reverse().find((r) => r.state === 'walk');
  assert.ok(hardWalkCall, 'Expected walk state during Hard patrol');
  assert.ok(
    Math.abs(hardWalkCall!.timeScale - 1.75 / naturalWalk) < 1e-6,
    `Expected proportional Hard walk timeScale ${1.75 / naturalWalk}, got ${hardWalkCall!.timeScale}`
  );

  // Easy & Hard Chase speeds + proportional timeScale
  ai.state = 'CHASE';
  assert.equal(ai.getCurrentMoveSpeed(1, 'easy'), 2.25);
  assert.equal(ai.getCurrentMoveSpeed(1, 'hard'), 2.85);

  // Strict 5.5m sound cutoff across all loud sources even if caller passes large radius
  const stalkerPos = { x: 0, y: GROUND_Y, z: 0 };
  for (const source of ['drop', 'throw', 'painting', 'gunshot', 'dog'] as const) {
    assert.equal(
      canStalkerHearNoise(stalkerPos, { x: 5.5, y: GROUND_Y, z: 0, radius: 5.5, intensity: 1, source }),
      true,
      `${source} at 5.5m must be heard`
    );
    assert.equal(
      canStalkerHearNoise(stalkerPos, { x: 6.1, y: GROUND_Y, z: 0, radius: 120, intensity: 1, source }),
      false,
      `${source} at 6.1m must be ignored regardless of radius`
    );
  }
});

test('360-degree shortest-arc steering (normalizeAngleDiff/lerpAngle), look-ahead smoothing, and smooth direct LOS tracking', () => {
  // Shortest arc across +PI / -PI boundary
  const diffWrap = normalizeAngleDiff(Math.PI - 0.1, -Math.PI + 0.1);
  assert.ok(Math.abs(diffWrap - 0.2) < 1e-6, `Expected +0.2 rad wrap, got ${diffWrap}`);

  // Turn-rate clamping for chase (10 rad/s) and patrol (5 rad/s)
  assert.equal(ZOMBIE_TURN_RATE_CHASE, 10.0);
  assert.equal(ZOMBIE_TURN_RATE_PATROL, 5.0);
  const chased = lerpAngle(0, Math.PI / 2, ZOMBIE_TURN_RATE_CHASE, 0.05);
  assert.ok(Math.abs(chased - 0.5) < 1e-6, `Expected 0.5 rad step while chasing, got ${chased}`);
  const patrolled = lerpAngle(0, Math.PI / 2, ZOMBIE_TURN_RATE_PATROL, 0.05);
  assert.ok(Math.abs(patrolled - 0.25) < 1e-6, `Expected 0.25 rad step while patrolling, got ${patrolled}`);
  const snapped = lerpAngle(0, 0.1, ZOMBIE_TURN_RATE_CHASE, 0.05);
  assert.ok(Math.abs(snapped - 0.1) < 1e-6, 'Should reach target cleanly without overshoot');

  // Look-ahead skips clear same-floor corners but refuses doors or protected gallery/stair nodes
  const simplePath = [
    { id: 'a', room: 'foyer' as const, x: 0, y: GROUND_Y, z: 0, neighbors: ['b'] },
    { id: 'b', room: 'foyer' as const, x: 2, y: GROUND_Y, z: 0, neighbors: ['a', 'c'] },
    { id: 'c', room: 'foyer' as const, x: 2, y: GROUND_Y, z: 4, neighbors: ['b'] },
  ];
  assert.equal(
    selectLookAheadTargetIndex({ x: 0, y: GROUND_Y, z: 0 }, simplePath, 0, () => true, new Set(), 2),
    2,
    'Clear same-floor path should skip intermediate corner for smooth curve'
  );
  assert.equal(
    selectLookAheadTargetIndex({ x: 0, y: GROUND_Y, z: 0 }, simplePath, 0, () => false, new Set(), 2),
    0,
    'Blocked LOS must not cut corners through walls'
  );
  const protectedPath = [
    { id: 'UpperStairTop', room: 'upper_hall' as const, x: 0, y: UPPER_Y, z: -11.4, neighbors: [] },
    { id: 'UpperGalleryLeftEntry', room: 'upper_hall' as const, x: -3.1, y: UPPER_Y, z: -11.4, neighbors: [] },
    { id: 'wp_uh_w_mid', room: 'upper_hall' as const, x: -3.1, y: UPPER_Y, z: -5.5, neighbors: [] },
  ];
  assert.equal(
    selectLookAheadTargetIndex(
      { x: 0, y: UPPER_Y, z: -11.4 },
      protectedPath,
      0,
      () => true,
      new Set(['UpperStairTop', 'UpperGalleryLeftEntry']),
      2
    ),
    0,
    'Must not cut across protected Upper Gallery stairwell entry nodes'
  );
  const doorPath = [
    { id: 'd0', room: 'foyer' as const, x: 0, y: GROUND_Y, z: 0, neighbors: [] },
    { id: 'd1', room: 'dining_hall' as const, x: 2, y: GROUND_Y, z: 0, neighbors: [], doorId: 'door_dining' },
    { id: 'd2', room: 'dining_hall' as const, x: 4, y: GROUND_Y, z: 0, neighbors: [] },
  ];
  assert.equal(
    selectLookAheadTargetIndex({ x: 0, y: GROUND_Y, z: 0 }, doorPath, 0, () => true, new Set(), 2),
    1,
    'Look-ahead may approach door waypoint but must never skip past it to d2'
  );
  assert.equal(
    selectLookAheadTargetIndex({ x: 2, y: GROUND_Y, z: 0 }, doorPath, 1, () => true, new Set(), 2),
    1,
    'Must not skip off a door waypoint before opening it'
  );

  // Direct 360-degree tracking when player stands behind zombie > 4.5m away on same clear floor
  const { rig, audio, doors } = createStubRigAndAudio();
  const ai = new StalkerAI(rig, audio);
  ai.reset({ x: 0, y: GROUND_Y, z: 2.0, yaw: 0, room: 'foyer' }, false);
  // Leave in PATROL so perception enters CHASE naturally and clears situpTimer
  ai.pos = { x: 0, y: GROUND_Y, z: 2.0 };
  ai.yaw = 0; // facing +Z, player stands behind at z = -4.2 (6.2m away, behind zombie)
  const playerBehind = { x: 0, y: GROUND_Y, z: -4.2 };
  const initialRes = ai.update(
    0.05,
    {
      playerPos: playerBehind,
      playerEyeY: GROUND_Y + 1.65,
      playerCrouching: false,
      playerHidingSpotId: null,
      day: 1,
      difficulty: 'easy',
      yardShedUnlocked: false,
    },
    doors,
    (d) => {
      d.targetOpen = 1;
    }
  );
  assert.equal(ai.state, 'CHASE', 'Zombie must detect player behind it within 14m clear LOS');
  assert.equal(initialRes.animState, 'walk', 'Must walk smoothly without stop-and-turn pause');
  assert.ok(Math.abs(ai.yaw) > 0.4, `Expected smooth fast turn toward player behind zombie, got yaw=${ai.yaw}`);
  assert.ok(ai.pos.z < 2.0, `Expected zombie to advance directly toward player at z=-4.2, got z=${ai.pos.z}`);
});

test('proximity audio removes sawtooth buzzing drones, prevents groan/voice stacking, enforces single-instance cleanup, and caps gains <= 0.18', () => {
  const audioSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/audio.ts'), 'utf8');

  const startAmbienceBlock = audioSrc.slice(
    audioSrc.indexOf('private startAmbience()'),
    audioSrc.indexOf('public updateListener(')
  );
  assert.equal(startAmbienceBlock.includes("'sawtooth'"), false, 'startAmbience must not use sawtooth oscillators');
  assert.equal(startAmbienceBlock.includes("'square'"), false, 'startAmbience must not use square oscillators');
  assert.equal(startAmbienceBlock.includes("'bandpass'"), false, 'tension rumble must use lowpass, not buzzing bandpass');
  assert.ok(startAmbienceBlock.includes("this.tensionFilter.type = 'lowpass'"));

  const tickBlock = audioSrc.slice(
    audioSrc.indexOf('public tick('),
    audioSrc.indexOf('private playDistantMetallicScrape()')
  );
  assert.equal(
    tickBlock.includes('playZombieGroan'),
    false,
    'tick must not stack playZombieGroan on top of playZombieVoiceLayer'
  );
  assert.ok(tickBlock.includes('Math.min(0.14'), 'tension gain must be capped <= 0.14');
  assert.ok(tickBlock.includes('Math.min(0.17'), 'heartbeat lub gain must be capped <= 0.17');

  const groanBlock = audioSrc.slice(
    audioSrc.indexOf('public playZombieGroan('),
    audioSrc.indexOf('private playHeartbeatThump(')
  );
  assert.equal(groanBlock.includes("'sawtooth'"), false, 'playZombieGroan must not use sawtooth buzz');
  assert.ok(groanBlock.includes('this.stopActiveVoiceCue()'), 'playZombieGroan must be single-instance');

  const hbBlock = audioSrc.slice(
    audioSrc.indexOf('private playHeartbeatThump('),
    audioSrc.indexOf('private playWindGust()')
  );
  assert.ok(hbBlock.includes('this.stopActiveHeartbeat()'), 'heartbeat must be single-instance');
  assert.ok(hbBlock.includes('Math.min(0.18'), 'heartbeat gain must be capped <= 0.18');
  assert.ok(hbBlock.includes("lp.type = 'lowpass'"), 'heartbeat must be low-pass filtered');

  const voiceBlock = audioSrc.slice(
    audioSrc.indexOf('public playZombieVoiceLayer('),
    audioSrc.indexOf('public playPaintingCrash(')
  );
  assert.ok(voiceBlock.includes('this.stopActiveVoiceCue()'), 'zombie voice must be single-instance');
  assert.ok(voiceBlock.includes('Math.min(0.18'), 'zombie voice gain must be capped <= 0.18');
});

test('Unity Ads config uses exact IDs, safe web no-ops, audio pause/restore on fullscreen ads, and idempotent Android setup script', async () => {
  const {
    UNITY_GAME_ID_ANDROID,
    UNITY_BANNER_PLACEMENT,
    UNITY_INTERSTITIAL_PLACEMENT,
    UNITY_REWARDED_PLACEMENT,
    UNITY_TEST_MODE,
    UnityAdsController,
  } = await import('./unityAds');

  assert.equal(UNITY_GAME_ID_ANDROID, '800541801');
  assert.equal(UNITY_BANNER_PLACEMENT, 'BP_Banner_Android');
  assert.equal(UNITY_INTERSTITIAL_PLACEMENT, 'BP_Interstitial_Android');
  assert.equal(UNITY_REWARDED_PLACEMENT, 'BP_Rewarded_Android');
  assert.equal(UNITY_TEST_MODE, false);

  // 1. Web preview (!isNativePlatform) safely no-ops without calling native plugin
  const webCalls: string[] = [];
  const logs: string[] = [];
  const webPlugin = {
    async initialize() {
      webCalls.push('initialize');
      return { initialized: true };
    },
    async showBanner() {
      webCalls.push('showBanner');
    },
    async hideBanner() {
      webCalls.push('hideBanner');
    },
    async loadInterstitial() {
      webCalls.push('loadInterstitial');
      return { loaded: true };
    },
    async showInterstitial() {
      webCalls.push('showInterstitial');
      return { completed: true };
    },
    async loadRewarded() {
      webCalls.push('loadRewarded');
      return { loaded: true };
    },
    async showRewarded() {
      webCalls.push('showRewarded');
      return { completed: true, rewarded: true };
    },
  };
  const webAds = new UnityAdsController({
    plugin: webPlugin,
    isNativePlatform: () => false,
    logger: (msg) => logs.push(msg),
  });
  assert.equal(await webAds.initialize(), false);
  await webAds.showBanner();
  await webAds.hideBanner();
  assert.deepEqual(await webAds.showInterstitial(), { completed: false, skipped: true });
  assert.deepEqual(await webAds.showRewarded(), { completed: false, skipped: true, rewarded: false });
  assert.equal(webCalls.length, 0, 'Web preview must never invoke native UnityAds plugin');
  assert.ok(logs.length >= 4, 'Web preview should log safe no-op messages');

  // 2. Native flow: deduplicates banner calls, shares in-flight loads, logs native errors, pauses/restores audio, and tolerates offline failure
  const events: string[] = [];
  const nativeLogs: string[] = [];
  let failNextRewarded = true;
  let failNextInterstitialLoad = true;
  let bannerNativeCalls = 0;
  let interLoadCalls = 0;
  const nativeAds = new UnityAdsController({
    isNativePlatform: () => true,
    retryDelayMs: 0,
    showWaitTimeoutMs: 500,
    logger: (msg) => nativeLogs.push(msg),
    plugin: {
      async initialize(opts) {
        events.push(`init:${opts.gameId}:${opts.testMode}`);
        return { initialized: true };
      },
      async showBanner(opts) {
        bannerNativeCalls++;
        events.push(`banner:show:${opts.placementId}`);
      },
      async hideBanner() {
        events.push('banner:hide');
      },
      async loadInterstitial(opts) {
        interLoadCalls++;
        events.push(`inter:load:${opts.placementId}`);
        if (failNextInterstitialLoad) {
          failNextInterstitialLoad = false;
          return { loaded: false, errorCode: 'NO_FILL', error: 'No ad available' };
        }
        return { loaded: true };
      },
      async showInterstitial(opts) {
        events.push(`inter:show:${opts.placementId}`);
        return { completed: true };
      },
      async loadRewarded(opts) {
        events.push(`reward:load:${opts.placementId}`);
        return { loaded: true };
      },
      async showRewarded(opts) {
        events.push(`reward:show:${opts.placementId}`);
        if (failNextRewarded) {
          failNextRewarded = false;
          throw new Error('offline');
        }
        return { completed: true, rewarded: true };
      },
    },
  });

  // Simulate loading -> title calling showBanner concurrently and back-to-back
  await Promise.all([nativeAds.showBanner(), nativeAds.showBanner()]);
  await nativeAds.showBanner();
  assert.equal(bannerNativeCalls, 1, 'Duplicate showBanner calls must not destroy/reload banner mid-flight');
  assert.ok(events.includes('init:800541801:false'));
  assert.ok(events.includes('banner:show:BP_Banner_Android'));
  await nativeAds.hideBanner();
  assert.ok(events.includes('banner:hide'));
  await nativeAds.showBanner();
  assert.equal(bannerNativeCalls, 2, 'showBanner after hideBanner must show banner again');

  let pausedCount = 0;
  let restoredCount = 0;
  const hooks = {
    onBeforeFullscreenAd: () => {
      pausedCount++;
    },
    onAfterFullscreenAd: () => {
      restoredCount++;
    },
  };

  const failedRes = await nativeAds.showRewarded(hooks);
  assert.equal(failedRes.skipped, true, 'Offline/throwing rewarded ad must skip cleanly without blocking');
  assert.equal(pausedCount, 1);
  assert.equal(restoredCount, 1, 'Audio must restore even when rewarded ad rejects');

  // Verify failed load error code & message are logged instead of silently dropped
  assert.ok(
    nativeLogs.some((line) => line.includes('NO_FILL') && line.includes('No ad available')),
    'Native load error code/message must be logged'
  );

  const prevInterLoads = interLoadCalls;
  await Promise.all([nativeAds.loadInterstitial(), nativeAds.loadInterstitial()]);
  assert.equal(interLoadCalls - prevInterLoads, 1, 'Concurrent loadInterstitial calls must share in-flight promise');

  const interRes = await nativeAds.showInterstitial(hooks);
  assert.equal(interRes.completed, true);
  assert.equal(pausedCount, 2);
  assert.equal(restoredCount, 2);

  // 3. Capacitor setup script (scripts/setup-unity-ads.mjs) updates Gradle, writes UnityAdsPlugin.java, ProGuard, registers MainActivity idempotently
  const setupModule = await import('../../scripts/setup-unity-ads.mjs');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'unity-ads-setup-'));
  try {
    const appDir = path.join(tmpDir, 'android', 'app');
    const mainJavaDir = path.join(appDir, 'src', 'main', 'java', 'com', 'example', 'manor');
    fs.mkdirSync(mainJavaDir, { recursive: true });
    const gradlePath = path.join(appDir, 'build.gradle');
    const activityPath = path.join(mainJavaDir, 'MainActivity.java');
    fs.writeFileSync(gradlePath, 'dependencies {\n    implementation "androidx.appcompat:appcompat:1.6.1"\n}\n');
    fs.writeFileSync(
      activityPath,
      'package com.example.manor;\n\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {}\n'
    );

    const firstRun = setupModule.setupUnityAds(tmpDir);
    assert.equal(firstRun.gradleUpdated, true);
    assert.equal(firstRun.activityUpdated, true);
    assert.equal(firstRun.proguardUpdated, true);
    assert.ok(fs.readFileSync(gradlePath, 'utf8').includes("implementation 'com.unity3d.ads:unity-ads:4.22.0'"));

    const proguardPath = path.join(appDir, 'proguard-rules.pro');
    const proguardSrc = fs.readFileSync(proguardPath, 'utf8');
    assert.ok(proguardSrc.includes('-keep class com.unity3d.services.** { *; }'));
    assert.ok(proguardSrc.includes('-keep class com.unity3d.ads.** { *; }'));
    assert.ok(proguardSrc.includes('-keep class com.sumitdal.undeadmanor.UnityAdsPlugin { *; }'));

    const pluginSrc = fs.readFileSync(firstRun.pluginPath, 'utf8');
    assert.ok(pluginSrc.includes('package com.sumitdal.undeadmanor;'));
    assert.ok(pluginSrc.includes('@CapacitorPlugin(name = "UnityAds")'));
    assert.ok(pluginSrc.includes('BannerView'));
    assert.ok(pluginSrc.includes('UnityAds.initialize('));
    assert.ok(pluginSrc.includes('UnityAds.load('));
    assert.ok(pluginSrc.includes('UnityAds.show('));
    assert.ok(pluginSrc.includes('android.R.id.content'));
    assert.ok(pluginSrc.includes('bringToFront()'));
    assert.ok(pluginSrc.includes('setTranslationZ(1000f)'));
    assert.ok(pluginSrc.includes('handleOnResume()'));

    const activitySrc = fs.readFileSync(activityPath, 'utf8');
    assert.ok(activitySrc.includes('import com.sumitdal.undeadmanor.UnityAdsPlugin;'));
    assert.ok(activitySrc.includes('registerPlugin(UnityAdsPlugin.class);'));

    // Re-run must be idempotent
    const secondRun = setupModule.setupUnityAds(tmpDir);
    assert.equal(secondRun.gradleUpdated, false);
    assert.equal(secondRun.activityUpdated, false);
    assert.equal(secondRun.proguardUpdated, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AndroidManifest patching sets sensorLandscape + internet + AD_ID permissions idempotently, and OfflineOverlay wires live online/offline blocking', async () => {
  const setupModule = await import('../../scripts/setup-unity-ads.mjs');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'manifest-patch-'));
  try {
    const manifestPath = path.join(tmpDir, 'AndroidManifest.xml');
    fs.writeFileSync(
      manifestPath,
      `<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application android:label="Manor">\n        <activity\n            android:name=".MainActivity"\n            android:screenOrientation="portrait"\n            android:exported="true">\n        </activity>\n    </application>\n</manifest>\n`
    );

    assert.equal(setupModule.patchAndroidManifest(manifestPath), true);
    const patched = fs.readFileSync(manifestPath, 'utf8');
    assert.ok(patched.includes('android:screenOrientation="sensorLandscape"'));
    assert.equal(patched.includes('android:screenOrientation="portrait"'), false);
    assert.ok(patched.includes('<uses-permission android:name="android.permission.INTERNET" />'));
    assert.ok(
      patched.includes('<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />')
    );
    assert.ok(
      patched.includes('<uses-permission android:name="com.google.android.gms.permission.AD_ID" />')
    );

    // Idempotent second run
    assert.equal(setupModule.patchAndroidManifest(manifestPath), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('navigator.onLine'));
  assert.ok(appSrc.includes("window.addEventListener('online'"));
  assert.ok(appSrc.includes("window.addEventListener('offline'"));
  assert.ok(appSrc.includes('setOfflineBlocked(!isOnline)'));

  const overlaySrc = fs.readFileSync(
    path.join(process.cwd(), 'src/components/OfflineOverlay.tsx'),
    'utf8'
  );
  assert.ok(overlaySrc.includes('Internet Connection Required'));
  assert.ok(
    overlaySrc.includes('Please turn on your Wi-Fi or mobile data to play The 5th Day: Undead Manor.')
  );
  assert.ok(overlaySrc.includes('Retry Connection'));
});

test('Automatic touch UI detection enables only touch-first mobile/tablet, hides on TV/laptop/PC, ignores synthetic mousemove, and removes manual toggle UI', async () => {
  const detection = await import('./inputDetection');

  // Mobile phone (Android) -> touch enabled
  assert.equal(
    detection.isTouchFirstMobileOrTablet({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
      maxTouchPoints: 5,
      coarsePointer: true,
    }),
    true
  );

  // iPadOS reporting desktop MacIntel with multi-touch & coarse pointer -> touch enabled
  assert.equal(
    detection.isTouchFirstMobileOrTablet({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 5,
      coarsePointer: true,
    }),
    true
  );

  // Touch-screen laptop (fine pointer, desktop UA) -> touch disabled initially
  assert.equal(
    detection.isTouchFirstMobileOrTablet({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
      platform: 'Win32',
      maxTouchPoints: 10,
      coarsePointer: false,
    }),
    false
  );

  // Desktop PC without touch -> touch disabled
  assert.equal(
    detection.detectInitialActiveInput({
      userAgent:
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
      maxTouchPoints: 0,
      coarsePointer: false,
    }),
    'pc'
  );

  // Fire TV, Android TV, Leanback, and Smart TV -> ALWAYS hidden, even with coarse pointer / touchstart
  for (const tvUa of [
    'Mozilla/5.0 (Linux; Android 9; AFTMM Build/NS6294) AppleWebKit/537.36 Silk/120.0 Safari/537.36',
    'Mozilla/5.0 (Linux; Android 12; Android TV Leanback) AppleWebKit/537.36 Chrome/120.0 Safari/537.36',
    'Mozilla/5.0 (SMART-TV; LINUX; Tizen 7.0) AppleWebKit/537.36',
  ]) {
    assert.equal(detection.isTvUserAgent(tvUa), true, `Expected TV UA match: ${tvUa}`);
    assert.equal(
      detection.isTouchFirstMobileOrTablet({
        userAgent: tvUa,
        maxTouchPoints: 5,
        coarsePointer: true,
      }),
      false
    );
    assert.equal(
      detection.shouldEnableTouchOnTouchStart({
        userAgent: tvUa,
        maxTouchPoints: 5,
        coarsePointer: true,
      }),
      false
    );
    assert.equal(
      detection.detectInitialActiveInput({
        userAgent: tvUa,
        maxTouchPoints: 5,
        coarsePointer: true,
      }),
      'fire_tv'
    );
  }

  // Amazon Fire Tablet (KF... + Silk) must NOT be misclassified as Fire TV
  const fireTabletUa =
    'Mozilla/5.0 (Linux; Android 11; KFRAPWI) AppleWebKit/537.36 Silk/120.0 Safari/537.36';
  assert.equal(detection.isTvUserAgent(fireTabletUa), false);
  assert.equal(
    detection.isTouchFirstMobileOrTablet({
      userAgent: fireTabletUa,
      maxTouchPoints: 10,
      coarsePointer: true,
    }),
    true
  );

  // Synthetic mousemove guard protects mobile taps
  assert.equal(detection.isSyntheticMouseMove(1200, 1000, false), true);
  assert.equal(detection.isSyntheticMouseMove(2000, 1000, false), false);
  assert.equal(detection.isSyntheticMouseMove(5000, 1000, true), true);

  // Manual Touch UI toggle removed from TitleScreen, GameHUD, App, and types
  const titleSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/TitleScreen.tsx'), 'utf8');
  const hudSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/GameHUD.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const typesSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/types.ts'), 'utf8');

  assert.equal(titleSrc.includes('title-touch-toggle'), false);
  assert.equal(titleSrc.includes('Touch UI'), false);
  assert.equal(hudSrc.includes('Touch UI'), false);
  assert.equal(hudSrc.includes('onCycleTouchMode'), false);
  assert.equal(appSrc.includes('touchMode'), false);
  assert.equal(typesSrc.includes('TouchMode'), false);
});

test('Upgrade suite: rooftop descent, anti-loop tracker, 4-digit keypad, 3-switch puzzle, and 7-level A* connectivity', () => {
  // 1. Keypad code generator & verifier
  const code = generateKeypadCode();
  assert.match(code, /^\d{4}$/);
  assert.equal(verifyKeypadCode(code, code), true);
  assert.equal(verifyKeypadCode(code === '0000' ? '9999' : '0000', code), false);

  // 2. 3-switch order puzzle (SWITCH_PUZZLE_ORDER = [0, 2, 1])
  assert.deepEqual(SWITCH_PUZZLE_ORDER, [0, 2, 1]);
  assert.deepEqual(pressSwitchPuzzle(0, 1), { nextStep: 0, solved: false, reset: true });
  assert.deepEqual(pressSwitchPuzzle(0, 0), { nextStep: 1, solved: false, reset: false });
  assert.deepEqual(pressSwitchPuzzle(1, 2), { nextStep: 2, solved: false, reset: false });
  assert.deepEqual(pressSwitchPuzzle(2, 1), { nextStep: 3, solved: true, reset: false });

  // 3. Anti-loop / stuck watchdog detects stalled oscillation within ~1.5s
  const tracker = createAntiLoopTracker();
  assert.equal(recordAntiLoopSample(tracker, 0.0, { x: 0, y: 0, z: 0 }, 'wp_a').stuck, false);
  assert.equal(recordAntiLoopSample(tracker, 0.5, { x: 0.08, y: 0, z: 0.02 }, 'wp_a').stuck, false);
  assert.equal(recordAntiLoopSample(tracker, 1.0, { x: 0.1, y: 0, z: 0.05 }, 'wp_a').stuck, false);
  assert.equal(recordAntiLoopSample(tracker, 1.5, { x: 0.12, y: 0, z: 0.02 }, 'wp_a').stuck, true);

  // 4. Full A* connectivity from Master Bedroom across 2F, 3F, Ghost Room, Attic & Rooftop
  const pathToGhost = findWaypointPath('wp_master_mid', 'wp_ghost_mid');
  assert.ok(pathToGhost.length > 3, 'Must route cleanly from Master Bedroom to Ghost Room');
  const pathToRoof = findWaypointPath('wp_ghost_mid', 'wp_roof_top');
  assert.ok(pathToRoof.length > 3, 'Must route cleanly from Ghost Room to Rooftop');

  // 5. Zombie reliably descends from Rooftop down ROOF_STAIR into Attic
  const { rig, audio, doors } = createStubRigAndAudio();
  const ai = new StalkerAI(rig, audio);
  ai.reset({ x: -2.0, y: ROOFTOP_Y, z: 1.5, yaw: Math.PI, room: 'rooftop' }, false);
  ai.silentlyDispatchToRoom({ x: -1.5, y: ATTIC_Y, z: -8.2 });
  for (let i = 0; i < 640; i++) {
    tickDoors(doors, 0.05);
    ai.update(
      0.05,
      {
        playerPos: { x: 0, y: GROUND_Y, z: 8.8 },
        playerEyeY: GROUND_Y + 1.65,
        playerCrouching: false,
        playerHidingSpotId: null,
        day: 1,
        yardShedUnlocked: false,
        startRoomUnlocked: true,
      },
      doors,
      (d) => {
        d.targetOpen = 1;
      }
    );
    if (ai.pos.y <= ATTIC_Y + 0.18) break;
  }
  assert.ok(
    ai.pos.y <= ATTIC_Y + 0.25,
    `Expected zombie to descend from Rooftop (${ROOFTOP_Y}) to Attic (${ATTIC_Y}), got y=${ai.pos.y}`
  );
});

test('Mobile touch layout has zero overlap across landscape screens, clamps safely, and wires Customize Controls editor', async () => {
  const {
    DEFAULT_TOUCH_LAYOUT,
    TOUCH_CONTROL_IDS,
    clampTouchControlPos,
    findOverlappingControls,
    sanitizeTouchLayout,
  } = await import('./touchLayout');

  // Zero overlap with >= 12px gap across tight phone to tablet landscape sizes
  for (const [w, h] of [
    [667, 375],
    [844, 390],
    [915, 412],
    [1024, 768],
  ]) {
    const overlaps = findOverlappingControls(DEFAULT_TOUCH_LAYOUT, w, h, 12);
    assert.deepEqual(
      overlaps,
      [],
      `Expected zero overlapping controls at ${w}x${h}, found ${JSON.stringify(overlaps)}`
    );
  }

  // Clamping keeps dragged controls safely inside viewport bounds
  for (const id of TOUCH_CONTROL_IDS) {
    const topLeft = clampTouchControlPos({ x: -1, y: -1 }, id, 1.4, 667, 375);
    const botRight = clampTouchControlPos({ x: 2, y: 2 }, id, 1.4, 667, 375);
    assert.ok(topLeft.x > 0 && topLeft.y > 0, `${id} top-left must stay on screen`);
    assert.ok(botRight.x < 1 && botRight.y < 1, `${id} bottom-right must stay on screen`);
  }

  // Sanitization clamps scale, opacity, and look sensitivity cleanly
  const clamped = sanitizeTouchLayout({
    buttonScale: 9,
    opacity: 0.01,
    lookSensitivity: 99,
    positions: { move: { x: -5, y: 5 } } as typeof DEFAULT_TOUCH_LAYOUT.positions,
  });
  assert.equal(clamped.buttonScale, 1.4);
  assert.equal(clamped.opacity, 0.25);
  assert.equal(clamped.lookSensitivity, 2.5);
  assert.equal(clamped.positions.move.x, 0.04);
  assert.equal(clamped.positions.move.y, 0.95);

  // Confirm Customize Controls button exists in both Home Settings and Pause Settings
  const titleSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/TitleScreen.tsx'), 'utf8');
  const modalsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/GameModals.tsx'), 'utf8');
  assert.ok(titleSrc.includes('Customize Controls'));
  assert.ok(modalsSrc.includes('Customize Controls'));
});

test('Ghost Room loads public/models/ghoul.glb via relative BASE_URL, scales 1.8-2.1m, hovers 0.1-0.2m, animates, and removes on vanish', async () => {
  const ghoulPath = path.join(process.cwd(), 'public/models/ghoul.glb');
  assert.ok(fs.existsSync(ghoulPath), 'Missing public/models/ghoul.glb');
  const buf = fs.readFileSync(ghoulPath);
  assert.equal(buf.toString('ascii', 0, 4), 'glTF', 'ghoul.glb must have valid glTF binary header');
  const jsonLen = buf.readUInt32LE(12);
  const gltfJson = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen)) as {
    animations?: { name: string }[];
    meshes?: { name: string }[];
  };
  assert.ok((gltfJson.meshes?.length ?? 0) >= 1, 'ghoul.glb must contain meshes');
  assert.ok((gltfJson.animations?.length ?? 0) >= 1, 'ghoul.glb must contain idle animation');

  const viteCfg = fs.readFileSync(path.join(process.cwd(), 'vite.config.ts'), 'utf8');
  assert.ok(viteCfg.includes("base: './'"), "vite.config.ts must set base: './' for Capacitor/Android relative asset paths");

  const {
    resolveGhostModelUrl,
    GHOST_TARGET_HEIGHT,
    GHOST_HOVER_CLEARANCE,
  } = await import('./ghostModel');

  assert.equal(resolveGhostModelUrl('./'), './models/ghoul.glb');
  assert.equal(resolveGhostModelUrl('/'), '/models/ghoul.glb');
  assert.equal(resolveGhostModelUrl(), './models/ghoul.glb');
  assert.ok(
    GHOST_TARGET_HEIGHT >= 1.8 && GHOST_TARGET_HEIGHT <= 2.1,
    `Ghost target height ${GHOST_TARGET_HEIGHT}m must be within 1.8m-2.1m`
  );
  assert.ok(
    GHOST_HOVER_CLEARANCE >= 0.1 && GHOST_HOVER_CLEARANCE <= 0.2,
    `Ghost hover clearance ${GHOST_HOVER_CLEARANCE}m must be within 0.1m-0.2m`
  );

  const ghostSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/ghostModel.ts'), 'utf8');
  assert.ok(ghostSrc.includes('import.meta.env.BASE_URL'), 'Must use import.meta.env.BASE_URL');
  assert.ok(ghostSrc.includes('models/ghoul.glb'), 'Must load models/ghoul.glb');
  assert.ok(ghostSrc.includes('GLTFLoader'), 'Must load via GLTFLoader');
  assert.ok(ghostSrc.includes('THREE.Box3'), 'Must auto-scale via THREE.Box3');
  assert.ok(ghostSrc.includes('THREE.AnimationMixer'), 'Must play embedded idle animation via AnimationMixer');
  assert.ok(ghostSrc.includes('console.error'), 'Must log console.error with exact URL on load failure');
  assert.ok(ghostSrc.includes('uGhostRimColor'), 'Must apply ethereal rim lighting');
  assert.ok(!ghostSrc.includes('/models/ghost.glb'), 'Must not probe legacy ghost.glb path');
  assert.ok(!ghostSrc.includes("method: 'HEAD'"), 'Must not block Capacitor loading with HEAD preflight');

  const engineSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/HollowHouseEngine.ts'), 'utf8');
  assert.ok(engineSrc.includes('this.house.ghostHitMesh.visible = false'), 'Must hide ghostHitMesh after vanish handover');
  assert.ok(engineSrc.includes('this.house.ghostHitMesh.visible = true'), 'Must restore ghostHitMesh on restart');
});

test('Top-right Pause & Volume controls sit at z-index 1000 with pointer-events auto and no ad-lifecycle audio interference', () => {
  const hudSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/GameHUD.tsx'), 'utf8');
  assert.ok(hudSrc.includes('data-testid="hud-top-right-controls"'));
  assert.ok(hudSrc.includes("zIndex: 1000, pointerEvents: 'auto'"));
  // Ensure top-right controls appear BEFORE the z-10 HUD stacking context wrapper
  const topRightIdx = hudSrc.indexOf('data-testid="hud-top-right-controls"');
  const z10Idx = hudSrc.indexOf('className="fixed inset-0 z-10 pointer-events-none"');
  assert.ok(
    topRightIdx > -1 && z10Idx > -1 && topRightIdx < z10Idx,
    'Top-right Pause/Mute container must be outside the z-10 HUD stacking context'
  );

  const touchSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/TouchControls.tsx'), 'utf8');
  assert.ok(
    touchSrc.includes('absolute top-16 right-0 bottom-0 left-[38%]'),
    'Touch drag-to-look zone must start below top-right utility controls'
  );

  const engineSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/HollowHouseEngine.ts'), 'utf8');
  assert.ok(!engineSrc.includes('onBeforeFullscreenAd'), 'No ad-lifecycle audio pause hook should interfere with audio');
  assert.ok(!engineSrc.includes('onAfterFullscreenAd'), 'No ad-lifecycle audio resume hook should interfere with audio');
  assert.ok(!engineSrc.includes('isFullscreenAdActive'), 'Audio resume must not be gated on ad lifecycle state');
});

test('Locked Starting Room safe zone spawns zombie on a distant floor, blocks targeting/hearing/clipping, and releases cleanly', () => {
  // 1. Default first spawn & pickDistantZombieSpawn never place the zombie in/adjacent to Starting Room
  assert.equal(
    START_ROOM_EXCLUDED_SPAWN_ROOMS.has(ZOMBIE_SPAWN_POINTS[0].room),
    false,
    'First zombie spawn point must not be in master_bedroom, zombie_bedroom, or upper_hall'
  );
  let lastId: string | null = null;
  for (let i = 0; i < 40; i++) {
    const sp: (typeof ZOMBIE_SPAWN_POINTS)[number] = pickDistantZombieSpawn(
      ZOMBIE_SPAWN_POINTS,
      lastId
    );
    assert.equal(
      START_ROOM_EXCLUDED_SPAWN_ROOMS.has(sp.room),
      false,
      `Distant spawn must exclude Starting Room floor, got ${sp.room}`
    );
    assert.notEqual(sp.id, lastId, 'Consecutive day resets should pick a different distant spawn');
    lastId = sp.id;
  }

  // 2. Grace period sits cleanly in the 10-15s range
  assert.ok(
    START_ROOM_EXIT_GRACE_SECONDS >= 10 && START_ROOM_EXIT_GRACE_SECONDS <= 15,
    `Expected 10-15s post-unlock grace period, got ${START_ROOM_EXIT_GRACE_SECONDS}s`
  );

  // 3. A* pathfinding excludes master_bedroom and adjacent hallway node wp_uh_sw while safe zone is active
  const excludedRooms = new Set<'master_bedroom'>(['master_bedroom']);
  const safePath = findWaypointPath('wp_boil_mid', 'wp_uh_w_mid', excludedRooms, START_ROOM_EXCLUDED_WP_IDS);
  assert.ok(safePath.length > 0, 'Zombie must still reach distant upper-hall west wing without wp_uh_sw');
  for (const wp of safePath) {
    assert.notEqual(wp.room, 'master_bedroom');
    assert.equal(START_ROOM_EXCLUDED_WP_IDS.has(wp.id), false);
  }
  const blockedRoute = findWaypointPath('wp_boil_mid', 'wp_master_mid', excludedRooms, START_ROOM_EXCLUDED_WP_IDS);
  assert.equal(
    blockedRoute.some((wp) => wp.id === 'wp_uh_sw' || wp.id === 'wp_master_e'),
    false,
    'Safe zone route must never step through wp_uh_sw or wp_master_e'
  );

  // 4. Hard boundary guard clamps zombie outside locked Starting Room doorway/wall without affecting zombie_bedroom
  const attemptEnter = { x: -5.2, y: UPPER_Y, z: 3.2 };
  assert.equal(clampOutsideStartRoom(attemptEnter), true);
  assert.equal(attemptEnter.x, START_ROOM_DOOR_GUARD_X);

  const inZombieBed = { x: ZOMBIE_WAKE_POS.x, y: UPPER_Y, z: ZOMBIE_WAKE_POS.z };
  assert.equal(clampOutsideStartRoom(inZombieBed), false);
  assert.equal(inZombieBed.x, ZOMBIE_WAKE_POS.x);

  // 5. StalkerAI ignores sounds, dispatches, room checks, and vision for player inside locked Starting Room
  const { rig, audio, doors } = createStubRigAndAudio();
  const ai = new StalkerAI(rig, audio);
  const boilerSpawn = ZOMBIE_SPAWN_POINTS[0];
  ai.reset(boilerSpawn, false);
  ai.setStartRoomSafeZone(true);
  assert.equal(ai.state, 'PATROL');
  assert.equal(ai.isRestingSleeping(), false);
  assert.equal(ai.pos.y, boilerSpawn.y);

  // Even a gunshot right inside master_bedroom while locked must be ignored
  assert.equal(
    ai.onNoiseHeard({
      x: PLAYER_SPAWN.x,
      y: PLAYER_SPAWN.y,
      z: PLAYER_SPAWN.z,
      radius: ZOMBIE_SOUND_HEAR_RADIUS,
      intensity: 1,
      source: 'gunshot',
    }),
    false
  );
  ai.silentlyDispatchToRoom(PLAYER_SPAWN);
  assert.equal(ai.state, 'PATROL');
  ai.triggerInitialRoomCheck(PLAYER_SPAWN);
  assert.equal(ai.state, 'PATROL');

  // Even standing right outside door_master with open doors, safe zone blocks vision/proximity aggro
  ai.pos = { x: -3.5, y: UPPER_Y, z: 3.2 };
  const masterDoor = doors.find((d) => d.def.id === 'door_master')!;
  masterDoor.openRatio = 1;
  ai.update(
    0.05,
    {
      playerPos: PLAYER_SPAWN,
      playerEyeY: PLAYER_SPAWN.y + 1.65,
      playerYaw: PLAYER_SPAWN.yaw,
      playerPitch: 0,
      playerCrouching: false,
      playerHidingSpotId: null,
      day: 1,
      yardShedUnlocked: false,
      startRoomUnlocked: false,
      startRoomSafeZoneActive: true,
    },
    doors,
    () => {}
  );
  assert.equal(ai.state, 'PATROL', 'Zombie must not aggro on player inside locked Starting Room');

  // Long patrol simulation from distant spawn must never enter master_bedroom
  ai.reset(boilerSpawn, false);
  ai.setStartRoomSafeZone(true);
  for (let i = 0; i < 160; i++) {
    tickDoors(doors, 0.05);
    ai.update(
      0.05,
      {
        playerPos: PLAYER_SPAWN,
        playerEyeY: PLAYER_SPAWN.y + 1.65,
        playerYaw: PLAYER_SPAWN.yaw,
        playerPitch: 0,
        playerCrouching: false,
        playerHidingSpotId: null,
        day: 1,
        yardShedUnlocked: false,
        startRoomUnlocked: false,
        startRoomSafeZoneActive: true,
      },
      doors,
      (d) => {
        d.targetOpen = 1;
      }
    );
    assert.notEqual(
      getRoomAtPosition(ai.pos.x, ai.pos.y, ai.pos.z),
      'master_bedroom',
      'Zombie entered locked master_bedroom during safe zone patrol'
    );
  }

  // 6. Clean release after unlock + exit resumes normal detection & hearing
  ai.pos = { x: -3.2, y: UPPER_Y, z: 3.2 };
  ai.yaw = -Math.PI / 2;
  masterDoor.openRatio = 1;
  ai.update(
    0.05,
    {
      playerPos: { x: -5.8, y: UPPER_Y, z: 3.2 },
      playerEyeY: UPPER_Y + 1.65,
      playerCrouching: false,
      playerHidingSpotId: null,
      day: 1,
      yardShedUnlocked: false,
      startRoomUnlocked: true,
      startRoomSafeZoneActive: false,
    },
    doors,
    () => {}
  );
  assert.equal(ai.state, 'CHASE', 'Zombie must resume normal chasing after safe zone is released');

  // Verify engine wiring
  const engineSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/HollowHouseEngine.ts'), 'utf8');
  assert.ok(engineSrc.includes('pickDistantZombieSpawn('));
  assert.ok(engineSrc.includes('this.stalkerAI.reset(spawn, false);'));
  assert.ok(engineSrc.includes('this.stalkerAI.setStartRoomSafeZone(true);'));
  assert.ok(engineSrc.includes('startRoomSafeZoneActive: this.startRoomSafeZoneActive'));
  assert.ok(engineSrc.includes('START_ROOM_EXIT_GRACE_SECONDS'));
});



