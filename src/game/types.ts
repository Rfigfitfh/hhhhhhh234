export type GamePhase =
  | 'loading'
  | 'title'
  | 'cutscene'
  | 'escape_cutscene'
  | 'playing'
  | 'paused'
  | 'caught'
  | 'execution'
  | 'gameover';

export type GameOutcome = 'none' | 'escaped' | 'captured';

export type EscapeRouteType = 'front_door' | 'yard_gate' | 'train_tunnel';

export type ControlMode = 'auto' | 'pc' | 'touch' | 'gamepad' | 'fire_tv';

export type ActiveInputDevice = 'pc' | 'touch' | 'gamepad' | 'fire_tv';

export type GameDifficulty = 'easy' | 'hard';

export type ItemType =
  | 'crowbar'
  | 'fuse'
  | 'master_key'
  | 'rusty_key'
  | 'bolt_cutters'
  | 'spark_plug'
  | 'gasoline_can'
  | 'railway_lever'
  | 'gun_cabinet_key'
  | 'basement_secret_key'
  | 'skeleton_key'
  | 'start_room_key'
  | 'ghost_teddy'
  | 'bandage'
  | 'medkit'
  | 'adrenaline_shot'
  | 'tranquilizer_gun'
  | 'dart'
  | 'glass_bottle'
  | 'brick'
  | 'tin_can';

export type StalkerState = 'PATROL' | 'INVESTIGATE' | 'CHASE' | 'KNOCKED_OUT';

export type ZombieAnimState =
  | 'situp_to_idle'
  | 'idle'
  | 'start_walk'
  | 'walk'
  | 'turn_left'
  | 'turn_right'
  | 'open_door'
  | 'attack';

export type SurfaceMaterial = 'wood' | 'yard' | 'rooftop' | 'concrete';

export type RoomId =
  | 'foyer'
  | 'dining_hall'
  | 'library'
  | 'trophy_room'
  | 'kitchen'
  | 'pantry'
  | 'main_stairs'
  | 'basement_stairs'
  | 'boiler_room'
  | 'wine_cellar'
  | 'secret_vault'
  | 'train_tunnel'
  | 'execution_room'
  | 'upper_hall'
  | 'master_bedroom'
  | 'zombie_bedroom'
  | 'nursery'
  | 'bathroom'
  | 'second_stairs'
  | 'second_hall'
  | 'ghost_room'
  | 'study_room'
  | 'music_parlor'
  | 'third_stairs'
  | 'third_hall'
  | 'relic_room'
  | 'servants_quarters'
  | 'guest_suite'
  | 'attic_stairs'
  | 'attic'
  | 'roof_stairs'
  | 'rooftop'
  | 'yard'
  | 'yard_shed';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ZombieSpawnPoint {
  id: string;
  room: RoomId;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface WallBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  material:
    | 'wallpaper'
    | 'wood_dark'
    | 'wood_trim'
    | 'brick'
    | 'concrete'
    | 'tile_wall'
    | 'fence_wood'
    | 'metal_siding';
  castShadow?: boolean;
}

export interface FloorSlab {
  id: string;
  minX: number;
  maxX: number;
  y: number;
  thickness: number;
  minZ: number;
  maxZ: number;
  material: 'oak_floor' | 'tile_floor' | 'concrete' | 'grass_yard' | 'rooftop_deck';
  castShadow?: boolean;
}

export interface StairDef {
  id: string;
  minX: number;
  maxX: number;
  startZ: number;
  endZ: number;
  startY: number;
  endY: number;
  steps: number;
}

export interface DoorDef {
  id: string;
  roomA: RoomId;
  roomB: RoomId;
  hingeX: number;
  hingeY: number;
  hingeZ: number;
  width: number;
  height: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  swingSign: 1 | -1;
  isFrontExit?: boolean;
  isTrainGate?: boolean;
  isYardShedDoor?: boolean;
  isYardGate?: boolean;
  isRoofHatch?: boolean;
  isExecutionDoor?: boolean;
  isBasementSecretDoor?: boolean;
  isStartRoomDoor?: boolean;
  planksCount?: number;
}

export type CutsceneStage = 'waking' | 'turning' | 'exiting' | 'slamming' | 'done';

export interface ContainerDef {
  id: string;
  kind: 'drawer' | 'cabinet' | 'wardrobe_stash' | 'crate' | 'table' | 'gun_cabinet' | 'keypad_safe';
  room: RoomId;
  x: number;
  y: number;
  z: number;
  rotY: number;
  requiresTool?: 'crowbar' | 'gun_cabinet_key';
  requiresKeypad?: boolean;
}

export interface HidingSpotDef {
  id: string;
  kind: 'wardrobe' | 'bed' | 'locker';
  room: RoomId;
  x: number;
  y: number;
  z: number;
  rotY: number;
  entryX: number;
  entryY: number;
  entryZ: number;
  viewYaw: number;
}

export interface WaypointNode {
  id: string;
  room: RoomId;
  x: number;
  y: number;
  z: number;
  neighbors: string[];
  doorId?: string;
}

export interface FrontDoorLocks {
  planksRemaining: number;
  breakerPowered: boolean;
  masterLocked: boolean;
}

export interface TrainEscapeState {
  tunnelGatePried: boolean;
  sparkPlugInstalled: boolean;
  gasolineAdded: boolean;
  leverInstalled: boolean;
  trainStarted: boolean;
}

export interface YardGateState {
  shedUnlocked: boolean;
  chainCut: boolean;
  padlockUnlocked: boolean;
}

export interface NoiseEvent {
  x: number;
  y: number;
  z: number;
  radius: number;
  intensity: number;
  source: 'footstep' | 'creak' | 'drop' | 'throw' | 'door' | 'break' | 'painting' | 'gunshot' | 'dog';
}

export interface InteractPrompt {
  icon: 'hand' | 'lock' | 'eye' | 'tool' | 'exit' | 'shoot';
  label: string;
  sublabel?: string;
  locked?: boolean;
}

export interface GameHudState {
  phase: GamePhase;
  loadingProgress: number;
  loadingLabel: string;
  cutsceneStage: CutsceneStage;
  cutsceneBlink: number;
  cutsceneSubtitle: string;
  caughtBlink: number;
  escapeSubtitle: string;
  heartbeatPulse: number;
  undergroundKilledToday: boolean;
  outcome: GameOutcome;
  escapeRoute: EscapeRouteType | null;
  day: number;
  maxDays: number;
  heldItem: ItemType | null;
  heldThrowable: ItemType | null;
  throwableCount: number;
  maxThrowables: number;
  hasTranquilizer: boolean;
  tranquilizerEquipped: boolean;
  dartAmmo: number;
  maxDartAmmo: number;
  zombieStunSeconds: number;
  undergroundStunSeconds: number;
  gunCabinetUnlocked: boolean;
  guardDogAlive: boolean;
  guardDogBarking: boolean;
  isEnraged: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  isHiding: boolean;
  hidingLabel: string;
  zombieSearchingNearby: boolean;
  currentRoomLabel: string;
  noiseLevel: number;
  stalkerProximity: number;
  stalkerState: StalkerState;
  zombieAnim: ZombieAnimState;
  zombieSpawnRoom: string;
  locks: FrontDoorLocks;
  trainEscape: TrainEscapeState;
  yardGate: YardGateState;
  basementPlanksRemaining: number;
  prompt: InteractPrompt | null;
  elapsedSeconds: number;
  pointerLocked: boolean;
  statusMessage: string | null;
  bookOpen: boolean;
  clueNoteOpen: boolean;
  activeClueKind: 'basement' | 'start_room' | 'switches' | 'keypad';
  activeClueText: string;
  basementSecretUnlocked: boolean;
  startRoomUnlocked: boolean;
  keypadOpen: boolean;
  keypadUnlocked: boolean;
  switchPuzzleCount: number;
  switchPuzzleSolved: boolean;
  ghostRequestActive: boolean;
  ghostQuestDone: boolean;
  difficulty: GameDifficulty;
  controlMode: ControlMode;
  detectedInput: ActiveInputDevice;
}
