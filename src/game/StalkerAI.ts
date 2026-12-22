import { SpatialAudioEngine } from './audio';
import { STALKER_SPAWN, WAYPOINTS, ZOMBIE_BED_POS, ZOMBIE_WAKE_POS } from './houseLayout';
import { DoorObject } from './models';
import {
  ActiveStairInfo,
  ClosedDoorBox,
  getActiveStairAtPosition,
  getClosedDoorCollider,
  getRoomAtPosition,
  getSurfaceTypeAtPosition,
  hasLineOfSightWallsAndDoors,
  resolveStepCollision,
} from './physics';
import {
  canStalkerHearNoise,
  clampOutsideStartRoom,
  computeVisionRange,
  createAntiLoopTracker,
  distance3D,
  findNearestWaypoint,
  findWaypointPath,
  getRushSpeed,
  getStalkerSpeed,
  GRANNY_KNOCKOUT_DURATION,
  isPlayerLookingAtTarget,
  isTargetInFrontCone,
  lerpAngle,
  pickRestDuration,
  pickRoamDuration,
  recordAntiLoopSample,
  selectLookAheadTargetIndex,
  shouldEndChase,
  START_ROOM_EXCLUDED_WP_IDS,
  ZOMBIE_DOG_NOISE_RADIUS,
  ZOMBIE_HIDING_SEARCH_RADIUS,
  ZOMBIE_LOOK_AT_DETECT_RANGE,
  ZOMBIE_PROXIMITY_DETECT_RADIUS,
  ZOMBIE_STRIKE_RANGE,
  ZOMBIE_TURN_RATE_CHASE,
  ZOMBIE_TURN_RATE_PATROL,
  ZOMBIE_VISION_HALF_FOV_COS,
} from './rules';
import {
  GameDifficulty,
  NoiseEvent,
  RoomId,
  StalkerState,
  Vec3,
  WaypointNode,
  ZombieAnimState,
} from './types';
import { ZombieRigController } from './zombieModel';

export type ZombieRoutinePhase = 'RESTING' | 'WAKING' | 'ROAMING' | 'RETURNING';

const ROOM_CHECK_TOUR_WP_IDS = [
  'wp_master_mid',
  'wp_bath_mid',
  'wp_nursery_mid',
  'wp_study_mid',
  'wp_ghost_mid',
  'wp_music_mid',
  'wp_relic_mid',
  'wp_servants_mid',
  'wp_guest_mid',
  'wp_attic_mid',
  'wp_roof_s',
  'wp_foyer_mid',
  'wp_din_s',
  'wp_lib_mid',
  'wp_tro_mid',
  'wp_kit_mid',
  'wp_pantry_s',
  'wp_yard_mid',
  'wp_shed_in',
  'wp_boil_mid',
  'wp_wine_mid',
  'wp_tunnel_e',
];

const STAIR_LANDING_WP_IDS = new Set([
  'wp_stair_bot',
  'UpperStairTop',
  'wp_bs_stair_bot',
  'wp_bs_stair_top',
  'wp_second_bot',
  'wp_second_top',
  'wp_third_bot',
  'wp_third_top',
  'wp_attic_bot',
  'wp_attic_top',
  'wp_roof_bot',
  'wp_roof_top',
]);

const PROTECTED_PATH_WP_IDS = new Set([
  ...STAIR_LANDING_WP_IDS,
  'wp_stair_mid',
  'wp_second_mid_stair',
  'wp_third_mid_stair',
  'wp_attic_mid_stair',
  'wp_roof_stair_mid',
  'UpperGalleryLeftEntry',
  'UpperGalleryBack',
  'UpperGalleryRightSide',
]);

const NO_WAIT_ROOMS = new Set<RoomId>([
  'foyer',
  'upper_hall',
  'second_hall',
  'third_hall',
  'main_stairs',
  'basement_stairs',
  'second_stairs',
  'third_stairs',
  'attic_stairs',
  'roof_stairs',
]);

export interface StalkerPerceptionInput {
  playerPos: Vec3;
  playerEyeY: number;
  playerYaw?: number;
  playerPitch?: number;
  playerCrouching: boolean;
  playerHidingSpotId: string | null;
  day: number;
  difficulty?: GameDifficulty;
  yardShedUnlocked: boolean;
  tunnelGatePried?: boolean;
  basementSecretUnlocked?: boolean;
  startRoomUnlocked?: boolean;
  startRoomSafeZoneActive?: boolean;
  enraged?: boolean;
}

export interface StalkerTickResult {
  caught: boolean;
  pullOutOfSpotId: string | null;
  proximity: number;
  state: StalkerState;
  animState: ZombieAnimState;
  knockoutRemaining: number;
}

export class StalkerAI {
  public state: StalkerState = 'PATROL';
  public pos: Vec3 = { ...STALKER_SPAWN };
  public yaw = 0;

  private routinePhase: ZombieRoutinePhase = 'RESTING';
  private restingSpot: Vec3 & { yaw: number } = { ...ZOMBIE_WAKE_POS };
  private restingAtBed = true;
  private restTimer = 30;
  private roamTimer = 0;

  private path: WaypointNode[] = [];
  private pathIndex = 0;
  private exactTarget: Vec3 | null = null;
  private waitTimer = 0.0;
  private stepAccum = 0;
  private alertedByDog = false;
  private alertedByFastRush = false;
  private recentSearchTimer = 0;

  private lostLosTimer = 0;
  private chaseOrigin: Vec3 = { ...STALKER_SPAWN };
  private lastKnownPlayerPos: Vec3 | null = null;
  private lastChasePlanPos: Vec3 | null = null;
  private sawPlayerEnterSpotId: string | null = null;
  private wasPlayerHiding = false;
  private knockoutTimer = 0;

  // Animation state timers
  private situpTimer = 0;
  private startWalkTimer = 0;
  private wasMoving = false;
  private turnAnimTimer = 0;
  private turnAnimKind: 'turn_left' | 'turn_right' | null = null;
  private doorOpenAnimTimer = 0;
  private pendingDoor: DoorObject | null = null;

  // Anti-loop & stuck recovery watchdog (~1.5s window + waypoint history)
  private stuckTimer = 0;
  private lastProgressPos: Vec3 = { ...STALKER_SPAWN };
  private antiLoop = createAntiLoopTracker();
  private aiElapsedTime = 0;
  private sidestepTimer = 0;
  private sidestepDir: { x: number; z: number } = { x: 1, z: 0 };
  private recentPatrolIds: string[] = [];
  private roomCheckQueue: WaypointNode[] = [];
  private roomCheckCursor = 0;
  private investigateReason: 'noise' | 'search' | 'start_check' = 'noise';
  private yardShedOpen = false;
  private tunnelGateOpen = false;
  private basementSecretOpen = false;
  private startRoomOpen = true;
  private startRoomSafeZone = false;
  private lastPlayerPos: Vec3 | null = null;
  private isEnraged = false;
  private difficulty: GameDifficulty = 'easy';
  private hadDirectSightLastTick = false;
  private wasInAlertState = false;

  private rig: ZombieRigController;
  private audio: SpatialAudioEngine;

  constructor(rig: ZombieRigController, audio: SpatialAudioEngine) {
    this.rig = rig;
    this.audio = audio;
    this.reset(STALKER_SPAWN, true);
  }

  public reset(spawn: Vec3 & { yaw?: number; room?: string } = STALKER_SPAWN, useDedicatedBed = false): void {
    const startOnBed = useDedicatedBed || spawn.room === 'zombie_bedroom';
    this.restingSpot = { ...ZOMBIE_WAKE_POS };
    this.restingAtBed = startOnBed;

    if (startOnBed) {
      this.pos = { x: ZOMBIE_BED_POS.x, y: ZOMBIE_BED_POS.y, z: ZOMBIE_BED_POS.z };
      this.yaw = ZOMBIE_BED_POS.yaw;
      this.routinePhase = 'RESTING';
      this.restTimer = pickRestDuration();
      this.situpTimer = 0;
    } else {
      this.pos = { x: spawn.x, y: spawn.y, z: spawn.z };
      this.yaw = spawn.yaw ?? Math.PI;
      this.routinePhase = 'ROAMING';
      this.situpTimer = 0;
    }

    this.state = 'PATROL';
    this.roamTimer = pickRoamDuration();

    this.path = [];
    this.pathIndex = 0;
    this.exactTarget = null;
    this.waitTimer = 0;
    this.alertedByDog = false;
    this.alertedByFastRush = false;
    this.recentSearchTimer = 0;
    this.lostLosTimer = 0;
    this.chaseOrigin = { ...this.pos };
    this.lastKnownPlayerPos = null;
    this.lastChasePlanPos = null;
    this.sawPlayerEnterSpotId = null;
    this.wasPlayerHiding = false;
    this.knockoutTimer = 0;

    this.startWalkTimer = 0;
    this.wasMoving = false;
    this.turnAnimTimer = 0;
    this.turnAnimKind = null;
    this.doorOpenAnimTimer = 0;
    this.pendingDoor = null;

    this.stuckTimer = 0;
    this.lastProgressPos = { ...this.pos };
    this.antiLoop = createAntiLoopTracker();
    this.aiElapsedTime = 0;
    this.sidestepTimer = 0;
    this.recentPatrolIds = [];
    this.roomCheckQueue = [];
    this.roomCheckCursor = 0;
    this.investigateReason = 'noise';
    this.hadDirectSightLastTick = false;
    this.wasInAlertState = false;
    this.audio.stopAlertAudio();

    this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.rig.root.rotation.set(0, this.yaw, 0);
    this.rig.playState('idle', true, 1.0);
  }

  public setStartRoomSafeZone(active: boolean): void {
    this.startRoomSafeZone = active;
    if (active) {
      this.roomCheckQueue = this.roomCheckQueue.filter(
        (wp) => wp.room !== 'master_bedroom' && !START_ROOM_EXCLUDED_WP_IDS.has(wp.id)
      );
      if (
        this.exactTarget &&
        getRoomAtPosition(this.exactTarget.x, this.exactTarget.y, this.exactTarget.z) === 'master_bedroom'
      ) {
        this.exactTarget = null;
        this.path = [];
        this.pathIndex = 0;
      }
      if (this.path.some((wp) => wp.room === 'master_bedroom' || START_ROOM_EXCLUDED_WP_IDS.has(wp.id))) {
        this.path = [];
        this.pathIndex = 0;
      }
    }
  }

  public getKnockoutRemaining(): number {
    return this.state === 'KNOCKED_OUT' ? Math.max(0, this.knockoutTimer) : 0;
  }

  public getAnimState(): ZombieAnimState {
    return this.rig.getState();
  }

  public getRoutinePhase(): ZombieRoutinePhase {
    return this.routinePhase;
  }

  public getRemainingPatrolRoomCount(): number {
    return this.roomCheckQueue.length;
  }

  public setDifficulty(difficulty: GameDifficulty): void {
    this.difficulty = difficulty;
  }

  public getDifficulty(): GameDifficulty {
    return this.difficulty;
  }

  public isFastRushing(): boolean {
    return this.alertedByFastRush || this.alertedByDog;
  }

  public getCurrentMoveSpeed(day: number, difficulty: GameDifficulty = this.difficulty): number {
    if (this.isFastRushing() && this.state === 'INVESTIGATE') {
      return getRushSpeed(this.isEnraged, difficulty);
    }
    return getStalkerSpeed(this.state, day, this.isEnraged, difficulty);
  }

  public isRestingSleeping(): boolean {
    return this.state === 'PATROL' && this.routinePhase === 'RESTING' && this.restingAtBed;
  }

  public isSearchingNear(pos: Vec3): boolean {
    if (this.state === 'KNOCKED_OUT' || this.isRestingSleeping()) return false;
    const dist = distance3D(this.pos, pos);
    if (dist > ZOMBIE_HIDING_SEARCH_RADIUS) return false;
    return this.state === 'CHASE' || this.state === 'INVESTIGATE' || this.recentSearchTimer > 0;
  }

  public forceRipOpenCapture(spotPos: Vec3, entryPos: Vec3): void {
    this.pos = { x: entryPos.x, y: entryPos.y, z: entryPos.z };
    const dx = spotPos.x - this.pos.x;
    const dz = spotPos.z - this.pos.z;
    if (Math.hypot(dx, dz) > 0.05) {
      this.yaw = Math.atan2(dx, dz);
    }
    this.state = 'CHASE';
    this.restingAtBed = false;
    this.routinePhase = 'ROAMING';
    this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.rig.root.rotation.set(0, this.yaw, 0);
    this.audio.playHidingSpotRipOpen(spotPos);
  }

  public knockOut(duration = GRANNY_KNOCKOUT_DURATION): void {
    this.state = 'KNOCKED_OUT';
    this.restingAtBed = false;
    this.knockoutTimer = duration;
    this.alertedByDog = false;
    this.alertedByFastRush = false;
    this.recentSearchTimer = 0;
    this.path = [];
    this.exactTarget = null;
    this.lostLosTimer = 0;
    this.lastChasePlanPos = null;
    this.sawPlayerEnterSpotId = null;
    this.waitTimer = 0;
    this.startWalkTimer = 0;
    this.wasMoving = false;
    this.doorOpenAnimTimer = 0;
    this.pendingDoor = null;
    this.turnAnimTimer = 0;
    this.situpTimer = 0;
    this.wasInAlertState = false;
    this.audio.stopAlertAudio();
  }

  private syncAlertAudio(nowInAlertState: boolean): void {
    if (!this.wasInAlertState && nowInAlertState) {
      this.audio.triggerAlertAudio(this.pos);
    } else if (this.wasInAlertState && !nowInAlertState) {
      this.audio.stopAlertAudio();
    }
    this.wasInAlertState = nowInAlertState;
  }

  public onPlayerHidden(): void {
    if (this.state === 'KNOCKED_OUT') return;
    this.audio.stopAlertAudio();
    this.wasInAlertState = false;
    this.sawPlayerEnterSpotId = null;
    this.roomCheckQueue = [];
    this.recentSearchTimer = 0;
    this.lostLosTimer = 0;
    this.lastKnownPlayerPos = null;
    this.lastChasePlanPos = null;
    this.alertedByDog = false;
    this.alertedByFastRush = false;
    this.situpTimer = 0;
    this.waitTimer = 0;
    this.turnAnimTimer = 0;
    this.turnAnimKind = null;
    this.doorOpenAnimTimer = 0;
    this.pendingDoor = null;
    if (!this.isRestingSleeping()) {
      this.startReturningToRestingRoom(0, true);
    }
  }

  public onNoiseHeard(noise: NoiseEvent): boolean {
    if (this.state === 'KNOCKED_OUT') return false;
    if (
      this.startRoomSafeZone &&
      getRoomAtPosition(noise.x, noise.y, noise.z) === 'master_bedroom'
    ) {
      return false;
    }
    if (!canStalkerHearNoise(this.pos, noise)) return false;

    // Never abandon an active relentless chase for background noises
    if (this.state === 'CHASE') {
      return false;
    }

    if (this.isRestingSleeping()) {
      this.pos = { x: ZOMBIE_WAKE_POS.x, y: ZOMBIE_WAKE_POS.y, z: ZOMBIE_WAKE_POS.z };
      this.yaw = ZOMBIE_WAKE_POS.yaw;
      this.restingAtBed = false;
    }

    // Loud sounds within 5.5m (drop, throw, painting, gunshot, dog) alert the zombie to investigate
    this.state = 'INVESTIGATE';
    this.investigateReason = 'noise';
    this.routinePhase = 'ROAMING';
    this.recentSearchTimer = 5.0;
    this.alertedByDog = noise.source === 'dog';
    this.alertedByFastRush = true;
    this.situpTimer = 0;
    this.lostLosTimer = 0;
    this.turnAnimTimer = 0;
    this.turnAnimKind = null;
    this.startWalkTimer = 0;
    this.syncAlertAudio(true);
    this.waitTimer = 0;
    this.exactTarget = { x: noise.x, y: noise.y, z: noise.z };
    this.planPathTo(this.exactTarget);
    return true;
  }

  /**
   * 7.5s room-stay hunter dispatch: silently wakes/heads to the lingering room without screeching.
   */
  public silentlyDispatchToRoom(roomPos: Vec3): void {
    if (this.state === 'KNOCKED_OUT' || this.state === 'CHASE') return;
    if (
      this.startRoomSafeZone &&
      getRoomAtPosition(roomPos.x, roomPos.y, roomPos.z) === 'master_bedroom'
    ) {
      return;
    }
    if (this.isRestingSleeping()) {
      this.pos = { x: ZOMBIE_WAKE_POS.x, y: ZOMBIE_WAKE_POS.y, z: ZOMBIE_WAKE_POS.z };
      this.yaw = ZOMBIE_WAKE_POS.yaw;
      this.restingAtBed = false;
    }
    this.state = 'INVESTIGATE';
    this.investigateReason = 'noise';
    this.routinePhase = 'ROAMING';
    this.alertedByDog = false;
    this.alertedByFastRush = false;
    this.recentSearchTimer = 5.0;
    this.situpTimer = 0;
    this.waitTimer = 0;
    this.turnAnimTimer = 0;
    this.turnAnimKind = null;
    this.exactTarget = { x: roomPos.x, y: roomPos.y, z: roomPos.z };
    this.planPathTo(this.exactTarget);
  }

  /**
   * 5-second game start check: Zombie walks straight to the player's starting room,
   * opens the door, and inspects the room.
   */
  public triggerInitialRoomCheck(startRoomPos: Vec3): void {
    if (this.state === 'KNOCKED_OUT' || this.state === 'CHASE') return;
    if (this.startRoomSafeZone) return;
    if (this.isRestingSleeping()) {
      this.pos = { x: ZOMBIE_WAKE_POS.x, y: ZOMBIE_WAKE_POS.y, z: ZOMBIE_WAKE_POS.z };
      this.yaw = ZOMBIE_WAKE_POS.yaw;
      this.restingAtBed = false;
      this.audio.playGrannyWakeup(this.pos);
    }
    this.state = 'INVESTIGATE';
    this.investigateReason = 'start_check';
    this.routinePhase = 'ROAMING';
    this.alertedByDog = false;
    this.alertedByFastRush = false;
    this.recentSearchTimer = 6.0;
    this.situpTimer = 0;
    this.startWalkTimer = 0;
    this.waitTimer = 0;
    this.exactTarget = { x: startRoomPos.x, y: startRoomPos.y, z: startRoomPos.z };
    this.planPathTo(this.exactTarget);
  }

  public alertToYardPosition(pos: Vec3): boolean {
    return this.onNoiseHeard({
      x: pos.x,
      y: pos.y,
      z: pos.z,
      radius: ZOMBIE_DOG_NOISE_RADIUS,
      intensity: 1,
      source: 'dog',
    });
  }

  private getExcludedRooms(): Set<RoomId> | undefined {
    const excluded = new Set<RoomId>();
    if (!this.tunnelGateOpen) excluded.add('train_tunnel');
    if (!this.yardShedOpen) excluded.add('yard_shed');
    if (!this.basementSecretOpen) excluded.add('secret_vault');
    if (this.startRoomSafeZone) excluded.add('master_bedroom');
    return excluded.size > 0 ? excluded : undefined;
  }

  private getExcludedWaypointIds(): ReadonlySet<string> | undefined {
    return this.startRoomSafeZone ? START_ROOM_EXCLUDED_WP_IDS : undefined;
  }

  private isTraversingStair(stair: ActiveStairInfo | null): boolean {
    if (!stair) return false;
    if (stair.midRamp) return true;
    const nextWp = this.path[this.pathIndex];
    if (!nextWp) return false;
    return nextWp.id === stair.topWpId || nextWp.id === stair.bottomWpId;
  }

  private planPathTo(target: Vec3): void {
    if (
      this.startRoomSafeZone &&
      getRoomAtPosition(target.x, target.y, target.z) === 'master_bedroom'
    ) {
      this.path = [];
      this.pathIndex = 0;
      return;
    }
    const excluded = this.getExcludedRooms();
    const excludedWpIds = this.getExcludedWaypointIds();
    const stair = getActiveStairAtPosition(this.pos.x, this.pos.y, this.pos.z);
    let preferredTarget = target;
    if (stair && stair.midRamp) {
      const currentWp = this.path[this.pathIndex];
      if (currentWp?.id === stair.topWpId && target.y >= this.pos.y - 0.5) {
        preferredTarget = { x: currentWp.x, y: currentWp.y, z: currentWp.z };
      } else if (currentWp?.id === stair.bottomWpId && target.y <= this.pos.y + 0.5) {
        preferredTarget = { x: currentWp.x, y: currentWp.y, z: currentWp.z };
      }
    }

    const startWp = findNearestWaypoint(this.pos, excluded, preferredTarget, excludedWpIds);
    const goalWp = findNearestWaypoint(target, excluded, undefined, excludedWpIds);
    this.path = findWaypointPath(startWp.id, goalWp.id, excluded, excludedWpIds);
    this.pathIndex = 0;
    if (this.path.length === 0) {
      if (this.startRoomSafeZone || this.state === 'PATROL') {
        this.exactTarget = null;
      }
      return;
    }
    if (
      this.path.length > 1 &&
      !STAIR_LANDING_WP_IDS.has(this.path[0].id) &&
      Math.hypot(this.path[0].x - this.pos.x, this.path[0].z - this.pos.z) < 0.7 &&
      Math.abs(this.path[0].y - this.pos.y) < 1.0
    ) {
      this.pathIndex = 1;
    }
  }

  private buildRoomCheckQueue(): WaypointNode[] {
    const wpById = new Map(WAYPOINTS.map((w) => [w.id, w]));
    const excluded = this.getExcludedRooms();
    const excludedWpIds = this.getExcludedWaypointIds();
    const startWp = this.startRoomSafeZone
      ? findNearestWaypoint(this.pos, excluded, undefined, excludedWpIds)
      : null;
    const available: WaypointNode[] = [];
    for (const id of ROOM_CHECK_TOUR_WP_IDS) {
      const wp = wpById.get(id);
      if (!wp) continue;
      if (wp.room === 'train_tunnel' && !this.tunnelGateOpen) continue;
      if (wp.room === 'yard_shed' && !this.yardShedOpen) continue;
      if (wp.room === 'secret_vault' && !this.basementSecretOpen) continue;
      if (this.startRoomSafeZone && (wp.room === 'master_bedroom' || START_ROOM_EXCLUDED_WP_IDS.has(wp.id))) continue;
      if (startWp && findWaypointPath(startWp.id, wp.id, excluded, excludedWpIds).length === 0) continue;
      available.push(wp);
    }
    if (available.length === 0) return [];
    // Brief scheduled check visits 2 rotating rooms (~10-12s), keeping ~80% of cycle sleeping in bed
    const count = Math.min(2, available.length);
    const queue: WaypointNode[] = [];
    for (let i = 0; i < count; i++) {
      queue.push(available[(this.roomCheckCursor + i) % available.length]);
    }
    this.roomCheckCursor = (this.roomCheckCursor + count) % available.length;
    return queue;
  }

  private beginFullRoomCheckPatrol(): void {
    this.state = 'PATROL';
    this.routinePhase = 'ROAMING';
    this.restingAtBed = false;
    this.alertedByDog = false;
    this.alertedByFastRush = false;
    this.lostLosTimer = 0;
    this.lastKnownPlayerPos = null;
    this.lastChasePlanPos = null;
    this.waitTimer = 0;
    this.syncAlertAudio(false);
    this.roamTimer = pickRoamDuration();
    this.roomCheckQueue = this.buildRoomCheckQueue();
    this.pickNextPatrolTarget();
  }

  private resumePatrolOrSleepAfterChase(waitSeconds = 0): void {
    this.alertedByDog = false;
    this.alertedByFastRush = false;
    this.lostLosTimer = 0;
    this.lastKnownPlayerPos = null;
    this.lastChasePlanPos = null;
    this.syncAlertAudio(false);
    if (this.roomCheckQueue.length > 0 || this.isEnraged) {
      this.state = 'PATROL';
      this.routinePhase = 'ROAMING';
      this.restingAtBed = false;
      const room = getRoomAtPosition(this.pos.x, this.pos.y, this.pos.z);
      this.waitTimer = NO_WAIT_ROOMS.has(room) ? 0 : waitSeconds;
      if (this.waitTimer <= 0) {
        this.pickNextPatrolTarget();
      } else {
        this.path = [];
        this.pathIndex = 0;
      }
    } else {
      this.startReturningToRestingRoom(0);
    }
  }

  private startReturningToRestingRoom(waitSeconds = 0, forceReturn = false): void {
    this.syncAlertAudio(false);
    if (this.isEnraged && !forceReturn) {
      this.state = 'PATROL';
      this.routinePhase = 'ROAMING';
      this.restingAtBed = false;
      this.alertedByDog = false;
      this.alertedByFastRush = false;
      this.lostLosTimer = 0;
      this.lastKnownPlayerPos = null;
      this.lastChasePlanPos = null;
      const room = getRoomAtPosition(this.pos.x, this.pos.y, this.pos.z);
      this.waitTimer = NO_WAIT_ROOMS.has(room) ? 0 : waitSeconds;
      if (this.waitTimer <= 0) {
        this.pickNextPatrolTarget();
      } else {
        this.path = [];
        this.pathIndex = 0;
      }
      return;
    }

    this.state = 'PATROL';
    this.routinePhase = 'RETURNING';
    this.restingAtBed = false;
    this.alertedByDog = false;
    this.alertedByFastRush = false;
    this.lostLosTimer = 0;
    this.lastKnownPlayerPos = null;
    this.lastChasePlanPos = null;
    this.waitTimer = 0;
    this.exactTarget = { x: this.restingSpot.x, y: this.restingSpot.y, z: this.restingSpot.z };
    this.planPathTo(this.exactTarget);
  }

  private pickNextPatrolTarget(): void {
    if (!this.isEnraged && this.roomCheckQueue.length > 0) {
      const nextRoomWp = this.roomCheckQueue.shift()!;
      this.exactTarget = { x: nextRoomWp.x, y: nextRoomWp.y, z: nextRoomWp.z };
      this.planPathTo(this.exactTarget);
      return;
    }

    if (!this.isEnraged && !this.startRoomSafeZone && this.routinePhase === 'ROAMING' && this.roomCheckQueue.length === 0) {
      this.startReturningToRestingRoom(0);
      return;
    }

    const excluded = this.getExcludedRooms();
    const excludedWpIds = this.getExcludedWaypointIds();
    const startWp = this.startRoomSafeZone
      ? findNearestWaypoint(this.pos, excluded, undefined, excludedWpIds)
      : null;
    const allowed = WAYPOINTS.filter(
      (w) =>
        (this.tunnelGateOpen || w.room !== 'train_tunnel') &&
        (this.yardShedOpen || w.room !== 'yard_shed') &&
        (this.basementSecretOpen || w.room !== 'secret_vault') &&
        (!this.startRoomSafeZone ||
          (w.room !== 'master_bedroom' &&
            !START_ROOM_EXCLUDED_WP_IDS.has(w.id) &&
            findWaypointPath(startWp!.id, w.id, excluded, excludedWpIds).length > 0))
    );
    const pool = allowed.filter(
      (w) => distance3D(w, this.pos) > 4.0 && !this.recentPatrolIds.includes(w.id)
    );
    const candidates = pool.length > 0 ? pool : allowed.filter((w) => distance3D(w, this.pos) > 2.5);

    let chosen: WaypointNode;
    if (this.isEnraged && this.lastPlayerPos && candidates.length > 0) {
      const targetPos = this.lastPlayerPos;
      const sorted = [...candidates].sort((a, b) => distance3D(a, targetPos) - distance3D(b, targetPos));
      const topPool = sorted.slice(0, Math.min(4, sorted.length));
      chosen = topPool[Math.floor(Math.random() * topPool.length)] ?? sorted[0];
    } else {
      chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? allowed[0] ?? WAYPOINTS[0];
    }

    this.recentPatrolIds.push(chosen.id);
    if (this.recentPatrolIds.length > 8) this.recentPatrolIds.shift();

    this.exactTarget = { x: chosen.x, y: chosen.y, z: chosen.z };
    this.planPathTo(this.exactTarget);
  }

  private buildClosedDoorBoxes(doors: DoorObject[]): ClosedDoorBox[] {
    const boxes: ClosedDoorBox[] = [];
    for (const d of doors) {
      const box = getClosedDoorCollider(d.def, d.openRatio);
      if (box) boxes.push(box);
    }
    return boxes;
  }

  /**
   * 3-whisker 1.2m obstacle probing (forward, +32 deg, -32 deg) so the zombie steers smoothly
   * around doorway jambs, furniture corners, and wall edges instead of snagging.
   */
  private computeAvoidanceDirection(
    dirX: number,
    dirZ: number,
    closedDoors: ClosedDoorBox[]
  ): { x: number; z: number } {
    const probeDist = 1.2;
    const angles = [0, (32 * Math.PI) / 180, (-32 * Math.PI) / 180];
    let bestDirX = dirX;
    let bestDirZ = dirZ;
    let bestScore = -1;

    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const wx = dirX * cosA - dirZ * sinA;
      const wz = dirX * sinA + dirZ * cosA;
      const resolved = resolveStepCollision(
        this.pos.x,
        this.pos.z,
        this.pos.x + wx * probeDist,
        this.pos.z + wz * probeDist,
        this.pos.y,
        1.75,
        0.32,
        closedDoors
      );
      const disp = Math.hypot(resolved.x - this.pos.x, resolved.z - this.pos.z);
      const alignBonus = i === 0 ? 0.14 : 0;
      const score = disp + alignBonus;
      if (i === 0 && disp >= probeDist * 0.88) {
        return { x: wx, z: wz };
      }
      if (score > bestScore) {
        bestScore = score;
        bestDirX = wx;
        bestDirZ = wz;
      }
    }

    return { x: bestDirX, z: bestDirZ };
  }

  private canZombieOpenDoor(door: DoorObject, yardShedUnlocked: boolean): boolean {
    if (
      door.def.isFrontExit ||
      door.def.isTrainGate ||
      door.def.isYardGate ||
      door.def.isExecutionDoor
    ) {
      return false;
    }
    if (door.def.isYardShedDoor && !yardShedUnlocked) {
      return false;
    }
    if (door.def.isBasementSecretDoor && !this.basementSecretOpen) {
      return false;
    }
    if (door.def.isStartRoomDoor && !this.startRoomOpen) {
      return false;
    }
    return true;
  }

  private canSeePlayer(input: StalkerPerceptionInput, closedDoors: ClosedDoorBox[]): boolean {
    if (this.state === 'KNOCKED_OUT') return false;
    if (
      this.startRoomSafeZone &&
      getRoomAtPosition(input.playerPos.x, input.playerPos.y, input.playerPos.z) === 'master_bedroom'
    ) {
      return false;
    }
    if (input.playerHidingSpotId) {
      return this.sawPlayerEnterSpotId === input.playerHidingSpotId;
    }

    const zombieEye: Vec3 = { x: this.pos.x, y: this.pos.y + 1.58, z: this.pos.z };
    const playerEye: Vec3 = { x: input.playerPos.x, y: input.playerEyeY, z: input.playerPos.z };
    if (Math.abs(zombieEye.y - playerEye.y) > 2.4) return false;

    const dist = distance3D(zombieEye, playerEye);
    const maxVisionRange = computeVisionRange(input.playerCrouching);
    const inVisionCone =
      !this.isRestingSleeping() &&
      dist <= maxVisionRange &&
      isTargetInFrontCone(zombieEye, this.yaw, playerEye, maxVisionRange, ZOMBIE_VISION_HALF_FOV_COS);
    const inCloseProximity = dist <= ZOMBIE_PROXIMITY_DETECT_RADIUS;
    const zombieChest: Vec3 = { x: this.pos.x, y: this.pos.y + 1.25, z: this.pos.z };
    const lookRange = this.isRestingSleeping() ? 4.0 : ZOMBIE_LOOK_AT_DETECT_RANGE;
    const playerLookingDirectly =
      input.playerYaw !== undefined &&
      dist <= lookRange &&
      isPlayerLookingAtTarget(
        playerEye,
        input.playerYaw,
        input.playerPitch ?? 0,
        zombieChest,
        lookRange
      );

    if (!inVisionCone && !inCloseProximity && !playerLookingDirectly) {
      return false;
    }

    return hasLineOfSightWallsAndDoors(zombieEye, playerEye, closedDoors);
  }

  public update(
    dt: number,
    input: StalkerPerceptionInput,
    doors: DoorObject[],
    onOpenDoor: (door: DoorObject) => void
  ): StalkerTickResult {
    this.yardShedOpen = Boolean(input.yardShedUnlocked);
    this.tunnelGateOpen = Boolean(input.tunnelGatePried);
    this.basementSecretOpen = Boolean(input.basementSecretUnlocked);
    this.startRoomOpen = input.startRoomUnlocked !== undefined ? input.startRoomUnlocked : true;
    this.startRoomSafeZone =
      input.startRoomSafeZoneActive !== undefined
        ? input.startRoomSafeZoneActive
        : !this.startRoomOpen;
    this.isEnraged = Boolean(input.enraged);
    this.aiElapsedTime += dt;
    if (this.sidestepTimer > 0) this.sidestepTimer = Math.max(0, this.sidestepTimer - dt);
    if (input.difficulty) {
      this.difficulty = input.difficulty;
    }
    this.lastPlayerPos = { ...input.playerPos };

    if (this.isEnraged && this.isRestingSleeping()) {
      this.restingAtBed = false;
      this.pos = { x: ZOMBIE_WAKE_POS.x, y: ZOMBIE_WAKE_POS.y, z: ZOMBIE_WAKE_POS.z };
      this.yaw = ZOMBIE_WAKE_POS.yaw;
      this.routinePhase = 'ROAMING';
      this.situpTimer = 0;
      this.roamTimer = 45;
      this.pickNextPatrolTarget();
    }

    const playerDist = distance3D(this.pos, input.playerPos);
    const proximity = Math.max(0, Math.min(1, 1 - playerDist / 16));
    if (this.recentSearchTimer > 0) {
      this.recentSearchTimer = Math.max(0, this.recentSearchTimer - dt);
    }

    // 1. Tranquilizer Knockout Countdown (10 seconds)
    if (this.state === 'KNOCKED_OUT') {
      this.knockoutTimer -= dt;
      this.hadDirectSightLastTick = false;
      this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
      this.rig.root.rotation.set(0, this.yaw, 0);
      this.rig.update(dt, true, false);

      if (this.knockoutTimer <= 0) {
        this.knockoutTimer = 0;
        this.state = 'PATROL';
        this.routinePhase = 'WAKING';
        this.situpTimer = 2.1;
        this.rig.playState('situp_to_idle', true, 1.9);
        this.audio.playGrannyWakeup(this.pos);
      }
      return {
        caught: false,
        pullOutOfSpotId: null,
        proximity: 0,
        state: this.state,
        animState: this.rig.getState(),
        knockoutRemaining: this.knockoutTimer,
      };
    }

    const closedDoors = this.buildClosedDoorBoxes(doors);
    const activeStair = getActiveStairAtPosition(this.pos.x, this.pos.y, this.pos.z);
    const onStairRamp = this.isTraversingStair(activeStair);
    if (onStairRamp) {
      this.waitTimer = 0;
      this.turnAnimTimer = 0;
      this.turnAnimKind = null;
      this.startWalkTimer = 0;
    }

    const currentZombieRoom = getRoomAtPosition(this.pos.x, this.pos.y, this.pos.z);
    if (NO_WAIT_ROOMS.has(currentZombieRoom)) {
      this.waitTimer = 0;
    }

    // 2. Hiding Reset: hiding inside any wardrobe, locker, or under a bed drops chase/search & returns to bed
    if (input.playerHidingSpotId && !this.wasPlayerHiding) {
      this.onPlayerHidden();
    } else if (!input.playerHidingSpotId) {
      this.sawPlayerEnterSpotId = null;
    }
    this.wasPlayerHiding = input.playerHidingSpotId !== null;

    // 3. Vision Cone, 14m 360-degree Proximity & Look-At Detection + Relentless Pursuit until Hiding
    const seesPlayer = this.canSeePlayer(input, closedDoors);
    this.hadDirectSightLastTick = seesPlayer;
    if (seesPlayer) {
      if (this.isRestingSleeping()) {
        this.restingAtBed = false;
        this.pos = { x: ZOMBIE_WAKE_POS.x, y: ZOMBIE_WAKE_POS.y, z: ZOMBIE_WAKE_POS.z };
        this.yaw = ZOMBIE_WAKE_POS.yaw;
      }
      if (this.state !== 'CHASE') {
        this.state = 'CHASE';
        this.routinePhase = 'ROAMING';
        this.alertedByDog = false;
        this.alertedByFastRush = false;
        this.situpTimer = 0;
        this.lastChasePlanPos = null;
        this.chaseOrigin = { ...this.pos };
        this.syncAlertAudio(true);
      }
      this.recentSearchTimer = 5.0;
      this.lostLosTimer = 0;
      this.lastKnownPlayerPos = { ...input.playerPos };
      this.waitTimer = 0;

      const waistClear =
        Math.abs(this.pos.y - input.playerPos.y) <= 1.2 &&
        hasLineOfSightWallsAndDoors(
          { x: this.pos.x, y: this.pos.y + 0.55, z: this.pos.z },
          { x: input.playerPos.x, y: input.playerPos.y + 0.55, z: input.playerPos.z },
          closedDoors
        );
      if (onStairRamp) {
        // Stay committed to finishing the staircase before chasing around gallery/hall
        if (this.path.length === 0 || this.pathIndex >= this.path.length) {
          this.planPathTo(input.playerPos);
          this.lastChasePlanPos = { ...input.playerPos };
        }
      } else if (Math.abs(this.pos.y - input.playerPos.y) > 1.2 || !waistClear) {
        const targetMoved =
          !this.lastChasePlanPos || distance3D(this.lastChasePlanPos, input.playerPos) > 1.8;
        if (this.path.length === 0 || this.pathIndex >= this.path.length || targetMoved) {
          this.planPathTo(input.playerPos);
          this.lastChasePlanPos = { ...input.playerPos };
        }
      } else {
        this.path = [];
      }
    } else if (this.state === 'CHASE') {
      this.lostLosTimer += dt;
      const distFromOrigin = distance3D(this.pos, this.chaseOrigin);
      const playerIsHiding = input.playerHidingSpotId !== null;
      if (shouldEndChase(playerDist, distFromOrigin, this.lostLosTimer, false, playerIsHiding)) {
        this.resumePatrolOrSleepAfterChase(0);
      } else {
        // Relentless pursuit across rooms, staircases, yard, rooftop & floors until player hides
        this.recentSearchTimer = 5.0;
        this.lastKnownPlayerPos = { ...input.playerPos };
        this.waitTimer = 0;
        this.syncAlertAudio(true);
        if (onStairRamp) {
          if (this.path.length === 0 || this.pathIndex >= this.path.length) {
            this.planPathTo(input.playerPos);
            this.lastChasePlanPos = { ...input.playerPos };
          }
        } else {
          const targetMoved =
            !this.lastChasePlanPos || distance3D(this.lastChasePlanPos, input.playerPos) > 1.8;
          if (this.path.length === 0 || this.pathIndex >= this.path.length || targetMoved) {
            this.planPathTo(input.playerPos);
            this.lastChasePlanPos = { ...input.playerPos };
          }
        }
      }
    } else if (this.state !== 'INVESTIGATE' || !this.alertedByFastRush) {
      this.syncAlertAudio(false);
    }

    // 4. Stand-up animation when waking from bed or knockout
    if (this.situpTimer > 0) {
      this.situpTimer -= dt;
      this.rig.playState('situp_to_idle', false, 1.35);
      this.rig.setEyeGlow(2.0);
      this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
      this.rig.root.rotation.set(0, this.yaw, 0);
      this.rig.update(dt, false, false);

      if (this.situpTimer <= 0 && this.state === 'PATROL') {
        this.startWalkTimer = 0.7;
        this.wasMoving = false;
        this.beginFullRoomCheckPatrol();
      }

      return {
        caught: false,
        pullOutOfSpotId: null,
        proximity,
        state: this.state,
        animState: this.rig.getState(),
        knockoutRemaining: 0,
      };
    }

    // 5. Strike / Capture Check (triggers full Zombie Attack.fbx cinematic in HollowHouseEngine)
    const sameFloor = Math.abs(this.pos.y - input.playerPos.y) < 1.35;
    const canGrabPlayer =
      !input.playerHidingSpotId || this.sawPlayerEnterSpotId === input.playerHidingSpotId;

    if (
      this.state === 'CHASE' &&
      sameFloor &&
      canGrabPlayer &&
      playerDist <= (input.playerHidingSpotId ? 2.1 : ZOMBIE_STRIKE_RANGE)
    ) {
      const dx = input.playerPos.x - this.pos.x;
      const dz = input.playerPos.z - this.pos.z;
      this.yaw = Math.atan2(dx, dz);
      this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
      this.rig.root.rotation.set(0, this.yaw, 0);
      return {
        caught: true,
        pullOutOfSpotId: this.sawPlayerEnterSpotId,
        proximity: 1,
        state: this.state,
        animState: 'attack',
        knockoutRemaining: 0,
      };
    }

    // 6. Door Opening Animation State (stop in front of door, trigger open + audio, wait cleanly)
    if (this.doorOpenAnimTimer > 0) {
      this.doorOpenAnimTimer -= dt;
      this.stuckTimer = 0;
      this.rig.playState('open_door', false, 2.0);
      if (this.pendingDoor && this.doorOpenAnimTimer <= 0.45) {
        onOpenDoor(this.pendingDoor);
        this.pendingDoor = null;
      }
      this.rig.setEyeGlow(this.state === 'CHASE' ? 3.5 : 2.3);
      this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
      this.rig.root.rotation.set(0, this.yaw, 0);
      this.rig.update(dt, false, false);
      return {
        caught: false,
        pullOutOfSpotId: null,
        proximity,
        state: this.state,
        animState: this.rig.getState(),
        knockoutRemaining: 0,
      };
    }

    // 7. Dedicated Bedroom Sleeping (44-52s) -> Waking -> Brief Room-Check Patrol -> Returning to Bed
    let desiredAnim: ZombieAnimState = 'idle';
    const moveSpeed = this.getCurrentMoveSpeed(input.day);
    let actualHorizSpeed = moveSpeed;
    let movedThisTick = false;

    if (this.state === 'PATROL' && this.routinePhase === 'ROAMING') {
      if (this.isEnraged || this.startRoomSafeZone) {
        this.roamTimer = Math.max(this.roamTimer, 20);
      } else {
        this.roamTimer = Math.max(0, this.roamTimer - dt);
        if (this.roamTimer <= 0 && !onStairRamp) {
          this.roomCheckQueue = [];
          this.startReturningToRestingRoom(0);
        }
      }
    }

    if (this.state === 'PATROL' && this.routinePhase === 'RESTING') {
      this.restTimer -= dt;
      this.wasMoving = false;
      this.startWalkTimer = 0;
      this.restingAtBed = true;
      desiredAnim = 'idle';

      this.pos.x = ZOMBIE_BED_POS.x;
      this.pos.y = ZOMBIE_BED_POS.y;
      this.pos.z = ZOMBIE_BED_POS.z;

      this.yaw = lerpAngle(this.yaw, ZOMBIE_BED_POS.yaw, 4.0, dt);

      if (this.restTimer <= 0) {
        this.restingAtBed = false;
        this.pos = { x: ZOMBIE_WAKE_POS.x, y: ZOMBIE_WAKE_POS.y, z: ZOMBIE_WAKE_POS.z };
        this.yaw = ZOMBIE_WAKE_POS.yaw;
        this.routinePhase = 'WAKING';
        this.situpTimer = 2.4;
        this.rig.playState('situp_to_idle', true, 1.35);
        this.audio.playGrannyWakeup(this.pos);
      }
    } else if (this.waitTimer > 0) {
      this.waitTimer -= dt;
      this.wasMoving = false;
      this.startWalkTimer = 0;
      desiredAnim = 'idle';
      if (this.waitTimer <= 0) {
        if (this.state === 'INVESTIGATE') {
          if (this.investigateReason === 'start_check') {
            this.beginFullRoomCheckPatrol();
          } else {
            this.resumePatrolOrSleepAfterChase(0);
          }
        } else if (this.routinePhase === 'RETURNING') {
          this.exactTarget = { x: this.restingSpot.x, y: this.restingSpot.y, z: this.restingSpot.z };
          this.planPathTo(this.exactTarget);
        } else {
          this.pickNextPatrolTarget();
        }
      }
    } else {
      let targetPoint: Vec3 | null = null;
      const directWaistClear =
        this.state === 'CHASE' &&
        seesPlayer &&
        sameFloor &&
        !onStairRamp &&
        hasLineOfSightWallsAndDoors(
          { x: this.pos.x, y: this.pos.y + 0.55, z: this.pos.z },
          { x: input.playerPos.x, y: input.playerPos.y + 0.55, z: input.playerPos.z },
          closedDoors
        );
      if (directWaistClear) {
        targetPoint = input.playerPos;
      } else if (this.state === 'CHASE' && !seesPlayer && this.lastKnownPlayerPos && this.path.length === 0) {
        targetPoint = this.lastKnownPlayerPos;
      } else if (this.pathIndex < this.path.length) {
        const wp = this.path[this.pathIndex];
        targetPoint = wp;

        if (wp.doorId) {
          const door = doors.find((d) => d.def.id === wp.doorId);
          if (door && door.openRatio < 0.72 && this.canZombieOpenDoor(door, input.yardShedUnlocked)) {
            const dcx = door.def.hingeX + (door.def.axis === 'x' ? door.def.dir * door.def.width * 0.5 : 0);
            const dcz = door.def.hingeZ + (door.def.axis === 'z' ? door.def.dir * door.def.width * 0.5 : 0);
            const dDoor = Math.hypot(dcx - this.pos.x, dcz - this.pos.z);
            if (dDoor < 2.25) {
              this.yaw = lerpAngle(
                this.yaw,
                Math.atan2(dcx - this.pos.x, dcz - this.pos.z),
                ZOMBIE_TURN_RATE_CHASE,
                dt
              );
              this.stuckTimer = 0;
              if (door.targetOpen < 0.5) {
                this.doorOpenAnimTimer = 0.72;
                this.pendingDoor = door;
                onOpenDoor(door);
                this.rig.playState('open_door', true, 2.0);
                this.rig.update(dt, false, false);
                return {
                  caught: false,
                  pullOutOfSpotId: null,
                  proximity,
                  state: this.state,
                  animState: 'open_door',
                  knockoutRemaining: 0,
                };
              }
              this.wasMoving = false;
              this.rig.playState('idle', false, 1.0);
              this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
              this.rig.root.rotation.set(0, this.yaw, 0);
              this.rig.update(dt, false, false);
              return {
                caught: false,
                pullOutOfSpotId: null,
                proximity,
                state: this.state,
                animState: this.rig.getState(),
                knockoutRemaining: 0,
              };
            }
          }
        }

        if (!onStairRamp) {
          const lookAheadIdx = selectLookAheadTargetIndex(
            this.pos,
            this.path,
            this.pathIndex,
            (from, to) =>
              hasLineOfSightWallsAndDoors(
                { x: from.x, y: from.y + 0.55, z: from.z },
                { x: to.x, y: to.y + 0.55, z: to.z },
                closedDoors
              ),
            PROTECTED_PATH_WP_IDS,
            2
          );
          if (lookAheadIdx > this.pathIndex) {
            this.pathIndex = lookAheadIdx;
            targetPoint = this.path[lookAheadIdx];
          }
        }

        const activeWp = this.path[this.pathIndex];
        const isRoofDescent =
          activeWp.id === 'wp_roof_top' &&
          this.path[this.pathIndex + 1]?.id === 'wp_roof_stair_mid';
        const yTol = STAIR_LANDING_WP_IDS.has(activeWp.id)
          ? isRoofDescent
            ? 0.65
            : 0.45
          : 1.35;
        const reachRadius = STAIR_LANDING_WP_IDS.has(activeWp.id)
          ? isRoofDescent
            ? 0.9
            : 0.72
          : 0.82;
        if (
          Math.hypot(activeWp.x - this.pos.x, activeWp.z - this.pos.z) < reachRadius &&
          Math.abs(activeWp.y - this.pos.y) < yTol
        ) {
          this.pathIndex++;
        }
      } else if (this.exactTarget) {
        targetPoint = this.exactTarget;
        const arrivedHoriz = Math.hypot(targetPoint.x - this.pos.x, targetPoint.z - this.pos.z) < 0.75;
        const arrivedVert = Math.abs(targetPoint.y - this.pos.y) < 1.35;
        if (arrivedHoriz && arrivedVert) {
          this.exactTarget = null;
          if (this.state === 'INVESTIGATE') {
            this.alertedByDog = false;
            this.alertedByFastRush = false;
            this.syncAlertAudio(false);
            this.waitTimer =
              this.investigateReason === 'start_check' ? 1.8 : 2.2;
            this.recentSearchTimer = this.waitTimer + 1.0;
          } else if (this.routinePhase === 'RETURNING') {
            this.routinePhase = 'RESTING';
            this.restingAtBed = true;
            this.restTimer = pickRestDuration();
            this.pos = { x: ZOMBIE_BED_POS.x, y: ZOMBIE_BED_POS.y, z: ZOMBIE_BED_POS.z };
            this.yaw = ZOMBIE_BED_POS.yaw;
            this.wasMoving = false;
            this.startWalkTimer = 0;
            this.path = [];
            desiredAnim = 'idle';
          } else {
            // Never idle in halls or on stairs; only brief pause inside rooms when enraged
            this.waitTimer = NO_WAIT_ROOMS.has(currentZombieRoom)
              ? 0
              : this.isEnraged
                ? 0.25 + Math.random() * 0.2
                : 0;
            if (this.waitTimer <= 0) {
              this.pickNextPatrolTarget();
            }
          }
        }
      } else if (this.state === 'PATROL') {
        if (this.routinePhase === 'RETURNING') {
          this.exactTarget = { x: this.restingSpot.x, y: this.restingSpot.y, z: this.restingSpot.z };
          this.planPathTo(this.exactTarget);
        } else {
          this.pickNextPatrolTarget();
        }
      }

      if (targetPoint && this.routinePhase !== 'RESTING' && this.waitTimer <= 0) {
        const dx = targetPoint.x - this.pos.x;
        const dz = targetPoint.z - this.pos.z;
        const dist = Math.hypot(dx, dz);

        let blockedByOpeningDoor = false;
        const dirX = dist > 0.01 ? dx / dist : Math.sin(this.yaw);
        const dirZ = dist > 0.01 ? dz / dist : Math.cos(this.yaw);

        for (const door of doors) {
          if (!this.canZombieOpenDoor(door, input.yardShedUnlocked)) continue;
          if (door.openRatio >= 0.72) continue;
          if (Math.abs(door.def.hingeY - this.pos.y) >= 1.5) continue;

          const dcx = door.def.hingeX + (door.def.axis === 'x' ? door.def.dir * door.def.width * 0.5 : 0);
          const dcz = door.def.hingeZ + (door.def.axis === 'z' ? door.def.dir * door.def.width * 0.5 : 0);
          const toDoorX = dcx - this.pos.x;
          const toDoorZ = dcz - this.pos.z;
          const dDoor = Math.hypot(toDoorX, toDoorZ);
          if (dDoor < 2.15) {
            const forwardDot = dDoor > 0.01 ? (toDoorX * dirX + toDoorZ * dirZ) / dDoor : 1;
            if (forwardDot > 0.15) {
              this.yaw = lerpAngle(
                this.yaw,
                Math.atan2(toDoorX, toDoorZ),
                ZOMBIE_TURN_RATE_CHASE,
                dt
              );
              this.stuckTimer = 0;
              if (door.targetOpen < 0.5) {
                this.doorOpenAnimTimer = 0.72;
                this.pendingDoor = door;
                onOpenDoor(door);
                this.rig.playState('open_door', true, 2.0);
                this.rig.update(dt, false, false);
                return {
                  caught: false,
                  pullOutOfSpotId: null,
                  proximity,
                  state: this.state,
                  animState: 'open_door',
                  knockoutRemaining: 0,
                };
              }
              blockedByOpeningDoor = true;
              break;
            }
          }
        }

        if (blockedByOpeningDoor) {
          this.wasMoving = false;
          desiredAnim = 'idle';
        } else if (dist > 0.08) {
          const targetYaw = Math.atan2(dx, dz);
          const turnRate =
            this.state === 'CHASE' || this.isFastRushing()
              ? ZOMBIE_TURN_RATE_CHASE
              : ZOMBIE_TURN_RATE_PATROL;
          this.turnAnimTimer = 0;
          this.turnAnimKind = null;
          this.startWalkTimer = 0;
          this.yaw = lerpAngle(this.yaw, targetYaw, turnRate, dt);
          this.wasMoving = true;
          desiredAnim = 'walk';

          const step = Math.min(dist, moveSpeed * dt);
          const rawDirX = dx / dist;
          const rawDirZ = dz / dist;
          let steer: { x: number; z: number };
          if (this.sidestepTimer > 0 && !onStairRamp) {
            steer = this.sidestepDir;
          } else if (onStairRamp || dist < 0.7 || directWaistClear) {
            steer = { x: rawDirX, z: rawDirZ };
          } else {
            steer = this.computeAvoidanceDirection(rawDirX, rawDirZ, closedDoors);
          }
          let nextStepX = this.pos.x + steer.x * step;
          const nextStepZ = this.pos.z + steer.z * step;
          if (activeStair && activeStair.midRamp) {
            const safeMinX = activeStair.stair.minX + 0.34;
            const safeMaxX = activeStair.stair.maxX - 0.34;
            nextStepX = Math.max(safeMinX, Math.min(safeMaxX, nextStepX));
          } else if (
            targetPoint &&
            this.path[this.pathIndex]?.id === 'wp_roof_stair_mid' &&
            this.pos.y >= 16.2
          ) {
            // Keep rooftop hatch descent strictly aligned on the stair centerline (x = -5.6)
            nextStepX = this.pos.x + (-5.6 - this.pos.x) * Math.min(1, dt * 8.0);
          }
          const prevX = this.pos.x;
          const prevZ = this.pos.z;
          const resolved = resolveStepCollision(
            this.pos.x,
            this.pos.z,
            nextStepX,
            nextStepZ,
            this.pos.y,
            1.75,
            0.32,
            closedDoors
          );
          this.pos.x = resolved.x;
          this.pos.y = resolved.y;
          this.pos.z = resolved.z;

          // Hard boundary guard: zombie cannot clip or walk into locked Starting Room
          if ((this.startRoomSafeZone || !this.startRoomOpen) && clampOutsideStartRoom(this.pos)) {
            if (
              this.exactTarget &&
              getRoomAtPosition(this.exactTarget.x, this.exactTarget.y, this.exactTarget.z) === 'master_bedroom'
            ) {
              this.exactTarget = null;
            }
            this.path = [];
            this.pathIndex = 0;
          }

          const actualDisp = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ);
          movedThisTick = true;
          if (dt > 1e-5) {
            actualHorizSpeed = actualDisp / dt;
          }

          this.stepAccum += actualDisp;
          if (this.stepAccum >= 0.85) {
            this.stepAccum = 0;
            const surface = getSurfaceTypeAtPosition(this.pos.x, this.pos.y, this.pos.z);
            this.audio.playStalkerStep(this.pos, this.state === 'CHASE' || this.isFastRushing(), surface);
          }
        }

        // Anti-Loop / Stuck Recovery Watchdog (~1.5s rolling window + waypoint history)
        this.stuckTimer += dt;
        const currentWpId = this.path[this.pathIndex]?.id ?? null;
        if (this.stuckTimer >= 0.38) {
          this.stuckTimer = 0;
          const status = recordAntiLoopSample(
            this.antiLoop,
            this.aiElapsedTime,
            this.pos,
            currentWpId
          );
          if (status.stuck || status.looping) {
            // Apply brief perpendicular sidestep to break corner/doorway oscillation
            const perpX = -dirZ * this.antiLoop.sidestepSign;
            const perpZ = dirX * this.antiLoop.sidestepSign;
            this.sidestepDir = { x: perpX, z: perpZ };
            this.sidestepTimer = 0.42;

            if (activeStair && activeStair.midRamp) {
              this.pos.x = (activeStair.stair.minX + activeStair.stair.maxX) * 0.5;
              const exitId =
                this.exactTarget && this.exactTarget.y < this.pos.y - 0.3
                  ? activeStair.bottomWpId
                  : activeStair.topWpId;
              const exitWp = WAYPOINTS.find((w) => w.id === exitId);
              if (exitWp) {
                this.planPathTo(this.exactTarget ?? exitWp);
              }
            } else if (this.pathIndex + 1 < this.path.length) {
              this.pathIndex++;
            } else if (this.routinePhase === 'RETURNING') {
              const distRest = distance3D(this.pos, this.restingSpot);
              if (distRest < 2.2) {
                this.routinePhase = 'RESTING';
                this.restingAtBed = true;
                this.restTimer = pickRestDuration();
                this.pos = { x: ZOMBIE_BED_POS.x, y: ZOMBIE_BED_POS.y, z: ZOMBIE_BED_POS.z };
                this.yaw = ZOMBIE_BED_POS.yaw;
                this.exactTarget = null;
                this.path = [];
              } else {
                this.planPathTo(this.restingSpot);
              }
            } else {
              this.alertedByDog = false;
              this.alertedByFastRush = false;
              this.state = 'PATROL';
              this.pickNextPatrolTarget();
            }
          }
        }
      }
    }

    const syncedWalkSpeed = movedThisTick ? actualHorizSpeed : moveSpeed;
    const walkTimeScale = syncedWalkSpeed / Math.max(0.1, this.rig.getNaturalWalkSpeed());
    const animTimeScale = desiredAnim === 'walk' ? walkTimeScale : 1.0;

    this.rig.playState(desiredAnim, false, animTimeScale);
    this.rig.setEyeGlow(this.state === 'CHASE' ? 3.8 : this.state === 'INVESTIGATE' ? 2.6 : 1.9);
    this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.rig.root.rotation.set(0, this.yaw, 0);
    this.rig.update(dt, false, this.isRestingSleeping());

    return {
      caught: false,
      pullOutOfSpotId: null,
      proximity,
      state: this.state,
      animState: this.rig.getState(),
      knockoutRemaining: 0,
    };
  }
}
