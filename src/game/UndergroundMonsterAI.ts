import * as THREE from 'three';
import { SpatialAudioEngine } from './audio';
import {
  TUNNEL_PATROL_WAYPOINTS,
  UNDERGROUND_MONSTER_SPAWN,
  WAYPOINTS,
} from './houseLayout';
import { DoorObject } from './models';
import {
  ClosedDoorBox,
  getClosedDoorCollider,
  hasLineOfSightWallsAndDoors,
  resolveStepCollision,
} from './physics';
import {
  distance3D,
  findNearestWaypoint,
  findWaypointPath,
  GRANNY_KNOCKOUT_DURATION,
  isTargetInFrontCone,
} from './rules';
import { NoiseEvent, StalkerState, Vec3, WaypointNode } from './types';

export type UndergroundMonsterAnimState = 'idle' | 'walk' | 'run' | 'attack' | 'down';

export interface UndergroundMonsterRig {
  root: THREE.Group;
  playState(state: UndergroundMonsterAnimState, force?: boolean, timeScale?: number): void;
  update(dt: number, knockedOut: boolean): void;
  getNaturalWalkSpeed(): number;
  startDeathDissolve?(): void;
  resetVisuals?(): void;
}

export interface UndergroundMonsterInput {
  playerPos: Vec3;
  playerEyeY: number;
  playerCrouching: boolean;
  playerRoom: string;
  playerHoldingGun?: boolean;
  playerYaw?: number;
}

export interface UndergroundMonsterTickResult {
  caught: boolean;
  proximity: number;
  state: StalkerState;
  knockoutRemaining: number;
  evadingGun: boolean;
  deadForDay: boolean;
}

const TUNNEL_PATROL_SPEED = 1.35;
const TUNNEL_CHASE_SPEED = 2.6;
const TUNNEL_VISION_RANGE = 16.0;
const TUNNEL_STRIKE_RANGE = 1.65;
const TUNNEL_PROXIMITY_DETECT_RADIUS = 11.5;
const TUNNEL_HALF_FOV_COS = Math.cos((65 * Math.PI) / 180);
const TUNNEL_WAYPOINT_IDS = new Set<string>(TUNNEL_PATROL_WAYPOINTS.concat(['wp_tunnel_gate']));

// Railcar AABB collider acts as visual occlusion inside the tunnel so crouching behind the train breaks LOS
const RAILCAR_LOS_BOX: ClosedDoorBox = {
  id: 'fc_railcar_los',
  minX: -28.6,
  maxX: -21.4,
  minY: -3.65,
  maxY: -1.1,
  minZ: -10.35,
  maxZ: -8.65,
};

export class UndergroundMonsterAI {
  public state: StalkerState = 'PATROL';
  public pos: Vec3 = { ...UNDERGROUND_MONSTER_SPAWN };
  public yaw = UNDERGROUND_MONSTER_SPAWN.yaw;

  private path: WaypointNode[] = [];
  private pathIndex = 0;
  private exactTarget: Vec3 | null = null;
  private waitTimer = 0.6;
  private stepAccum = 0;
  private lostLosTimer = 0;
  private lastKnownPlayerPos: Vec3 | null = null;
  private knockoutTimer = 0;
  private deadForDay = false;
  private evadingGun = false;
  private patrolIdx = 0;
  private stuckTimer = 0;
  private lastProgressPos: Vec3 = { ...UNDERGROUND_MONSTER_SPAWN };
  private lastChasePlanPos: Vec3 | null = null;
  private wasInChase = false;

  private rig: UndergroundMonsterRig;
  private audio: SpatialAudioEngine;

  constructor(rig: UndergroundMonsterRig, audio: SpatialAudioEngine) {
    this.rig = rig;
    this.audio = audio;
    this.reset();
  }

  public reset(): void {
    this.state = 'PATROL';
    this.pos = {
      x: UNDERGROUND_MONSTER_SPAWN.x,
      y: UNDERGROUND_MONSTER_SPAWN.y,
      z: UNDERGROUND_MONSTER_SPAWN.z,
    };
    this.yaw = UNDERGROUND_MONSTER_SPAWN.yaw;
    this.path = [];
    this.pathIndex = 0;
    this.exactTarget = null;
    this.waitTimer = 0.7;
    this.lostLosTimer = 0;
    this.lastKnownPlayerPos = null;
    this.lastChasePlanPos = null;
    this.wasInChase = false;
    this.knockoutTimer = 0;
    this.deadForDay = false;
    this.evadingGun = false;
    this.patrolIdx = 0;
    this.stuckTimer = 0;
    this.lastProgressPos = { ...this.pos };
    this.audio.stopAlertAudio();

    this.rig.resetVisuals?.();
    this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.rig.root.rotation.set(0, this.yaw, 0);
    this.rig.playState('idle', true, 1.0);
  }

  public getKnockoutRemaining(): number {
    if (this.deadForDay) return 0;
    return this.state === 'KNOCKED_OUT' ? Math.max(0, this.knockoutTimer) : 0;
  }

  public isDeadForDay(): boolean {
    return this.deadForDay;
  }

  public isEvadingGun(): boolean {
    return this.evadingGun && !this.deadForDay && this.state !== 'KNOCKED_OUT';
  }

  public killForDay(): void {
    this.deadForDay = true;
    this.evadingGun = false;
    this.state = 'KNOCKED_OUT';
    this.knockoutTimer = 999999;
    this.path = [];
    this.exactTarget = null;
    this.lostLosTimer = 0;
    this.lastChasePlanPos = null;
    this.wasInChase = false;
    this.waitTimer = 0;
    this.audio.stopAlertAudio();
    this.rig.playState('down', true, 1.0);
    this.rig.startDeathDissolve?.();
    this.audio.playElectricStunHum(this.pos);
    this.audio.playMonsterDissolve?.(this.pos);
  }

  public knockOut(duration = GRANNY_KNOCKOUT_DURATION): void {
    this.state = 'KNOCKED_OUT';
    this.evadingGun = false;
    this.knockoutTimer = duration;
    this.path = [];
    this.exactTarget = null;
    this.lostLosTimer = 0;
    this.lastChasePlanPos = null;
    this.wasInChase = false;
    this.waitTimer = 0;
    this.audio.stopAlertAudio();
    this.rig.playState('down', true, 1.0);
  }

  public onNoiseHeard(noise: NoiseEvent): void {
    if (this.deadForDay || this.state === 'KNOCKED_OUT' || this.state === 'CHASE' || this.evadingGun) {
      return;
    }
    if (noise.x > -10.2 || noise.y > -1.7) return;
    if (noise.radius <= 0.1) return;
    if (distance3D(this.pos, noise) > Math.max(12.0, noise.radius)) return;

    this.state = 'INVESTIGATE';
    this.waitTimer = 0;
    this.exactTarget = {
      x: Math.min(-11.4, Math.max(-37.2, noise.x)),
      y: UNDERGROUND_MONSTER_SPAWN.y,
      z: noise.z,
    };
    this.planTunnelPathTo(this.exactTarget);
  }

  private pickNextTunnelPatrolTarget(): void {
    const id = TUNNEL_PATROL_WAYPOINTS[this.patrolIdx % TUNNEL_PATROL_WAYPOINTS.length];
    this.patrolIdx = (this.patrolIdx + 1) % TUNNEL_PATROL_WAYPOINTS.length;
    const wp = WAYPOINTS.find((w) => w.id === id) ?? WAYPOINTS[0];
    this.exactTarget = { x: wp.x, y: wp.y, z: wp.z };
    this.planTunnelPathTo(this.exactTarget);
  }

  private pickCoverWaypoint(
    playerPos: Vec3,
    playerEyeY: number,
    closedDoors: ClosedDoorBox[]
  ): WaypointNode {
    const coverIds = [
      'wp_tunnel_alcove_n',
      'wp_tunnel_alcove_s',
      'wp_tunnel_w',
      'wp_tunnel_e',
    ];
    const candidates = WAYPOINTS.filter((w) => coverIds.includes(w.id));
    const playerEye: Vec3 = { x: playerPos.x, y: playerEyeY, z: playerPos.z };
    const blockers = [...closedDoors, RAILCAR_LOS_BOX];

    let bestWp = candidates[0] ?? WAYPOINTS[0];
    let bestScore = -Infinity;
    for (const wp of candidates) {
      const wpEye: Vec3 = { x: wp.x, y: wp.y + 1.55, z: wp.z };
      const occluded = !hasLineOfSightWallsAndDoors(playerEye, wpEye, blockers);
      const distPlayer = distance3D(wp, playerPos);
      const distSelf = distance3D(wp, this.pos);
      const score = (occluded ? 20.0 : 0) + distPlayer - distSelf * 0.35;
      if (score > bestScore) {
        bestScore = score;
        bestWp = wp;
      }
    }
    return bestWp;
  }

  private planTunnelPathTo(target: Vec3): void {
    const tunnelNodes = WAYPOINTS.filter((w) => TUNNEL_WAYPOINT_IDS.has(w.id));
    if (tunnelNodes.length === 0) return;

    let startWp = tunnelNodes[0];
    let bestStart = Infinity;
    for (const wp of tunnelNodes) {
      const d = distance3D(this.pos, wp);
      if (d < bestStart) {
        bestStart = d;
        startWp = wp;
      }
    }

    let goalWp = tunnelNodes[0];
    let bestGoal = Infinity;
    for (const wp of tunnelNodes) {
      const d = distance3D(target, wp);
      if (d < bestGoal) {
        bestGoal = d;
        goalWp = wp;
      }
    }

    const nearestAny = findNearestWaypoint(this.pos);
    const startId = TUNNEL_WAYPOINT_IDS.has(nearestAny.id) ? nearestAny.id : startWp.id;
    const rawPath = findWaypointPath(startId, goalWp.id);
    this.path = rawPath.filter((n) => TUNNEL_WAYPOINT_IDS.has(n.id));
    this.pathIndex = 0;
    if (this.path.length > 1 && distance3D(this.path[0], this.pos) < 0.7) {
      this.pathIndex = 1;
    }
  }

  private canSeePlayer(input: UndergroundMonsterInput, closedDoors: ClosedDoorBox[]): boolean {
    if (this.state === 'KNOCKED_OUT') return false;
    if (input.playerRoom !== 'train_tunnel' || input.playerPos.x >= -10.2) return false;

    const eye: Vec3 = { x: this.pos.x, y: this.pos.y + 1.55, z: this.pos.z };
    const playerEye: Vec3 = { x: input.playerPos.x, y: input.playerEyeY, z: input.playerPos.z };
    const maxRange = input.playerCrouching ? TUNNEL_VISION_RANGE * 0.82 : TUNNEL_VISION_RANGE;
    const dist = distance3D(eye, playerEye);
    if (dist > maxRange) return false;

    const inForwardCone = isTargetInFrontCone(eye, this.yaw, playerEye, maxRange, TUNNEL_HALF_FOV_COS);
    const inTunnelEchoProx = dist <= (input.playerCrouching ? 7.5 : TUNNEL_PROXIMITY_DETECT_RADIUS);
    if (!inForwardCone && !inTunnelEchoProx) {
      return false;
    }
    return hasLineOfSightWallsAndDoors(eye, playerEye, [...closedDoors, RAILCAR_LOS_BOX]);
  }

  public update(
    dt: number,
    input: UndergroundMonsterInput,
    doors: DoorObject[]
  ): UndergroundMonsterTickResult {
    const playerInTunnel = input.playerRoom === 'train_tunnel' && input.playerPos.x < -10.2;
    const playerDist = distance3D(this.pos, input.playerPos);
    const proximity = playerInTunnel ? Math.max(0, Math.min(1, 1 - playerDist / 16.0)) : 0;

    if (this.deadForDay) {
      this.evadingGun = false;
      this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
      this.rig.root.rotation.set(0, this.yaw, 0);
      this.rig.update(dt, false);
      return {
        caught: false,
        proximity: 0,
        state: 'KNOCKED_OUT',
        knockoutRemaining: 0,
        evadingGun: false,
        deadForDay: true,
      };
    }

    if (this.state === 'KNOCKED_OUT') {
      this.knockoutTimer -= dt;
      this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
      this.rig.root.rotation.set(0, this.yaw, 0);
      this.rig.update(dt, true);

      if (this.knockoutTimer <= 0) {
        this.knockoutTimer = 0;
        this.state = 'PATROL';
        this.rig.playState('idle', true, 1.0);
        this.audio.playGrannyWakeup(this.pos);
        this.pickNextTunnelPatrolTarget();
      }
      return {
        caught: false,
        proximity: 0,
        state: this.state,
        knockoutRemaining: this.knockoutTimer,
        evadingGun: false,
        deadForDay: false,
      };
    }

    const closedDoors: ClosedDoorBox[] = [];
    for (const d of doors) {
      const box = getClosedDoorCollider(d.def, d.openRatio);
      if (box) closedDoors.push(box);
    }

    const seesPlayer = this.canSeePlayer(input, closedDoors);
    const fearsGun = Boolean(input.playerHoldingGun) && playerInTunnel && playerDist <= 16.0;

    if (fearsGun) {
      if (this.wasInChase) {
        this.wasInChase = false;
        this.audio.stopAlertAudio();
      }
      if (!this.evadingGun) {
        this.evadingGun = true;
        this.state = 'PATROL';
        this.lostLosTimer = 0;
        this.lastKnownPlayerPos = null;
        this.lastChasePlanPos = null;
        this.waitTimer = 0;
        this.audio.playZombieSnarl(this.pos);
        const cover = this.pickCoverWaypoint(input.playerPos, input.playerEyeY, closedDoors);
        this.exactTarget = { x: cover.x, y: cover.y, z: cover.z };
        this.planTunnelPathTo(this.exactTarget);
      } else if (!this.exactTarget || distance3D(this.pos, input.playerPos) < 4.5) {
        const cover = this.pickCoverWaypoint(input.playerPos, input.playerEyeY, closedDoors);
        if (!this.exactTarget || distance3D(this.exactTarget, cover) > 0.5) {
          this.exactTarget = { x: cover.x, y: cover.y, z: cover.z };
          this.planTunnelPathTo(this.exactTarget);
        }
      }
    } else {
      this.evadingGun = false;
      if (seesPlayer) {
        if (this.state !== 'CHASE') {
          this.state = 'CHASE';
          this.lastChasePlanPos = null;
          if (!this.wasInChase) {
            this.wasInChase = true;
            this.audio.triggerAlertAudio(this.pos);
          }
        }
        this.lostLosTimer = 0;
        this.lastKnownPlayerPos = { ...input.playerPos };
        this.waitTimer = 0;
        const directClear = hasLineOfSightWallsAndDoors(
          { x: this.pos.x, y: this.pos.y + 0.65, z: this.pos.z },
          { x: input.playerPos.x, y: input.playerPos.y + 0.65, z: input.playerPos.z },
          [...closedDoors, RAILCAR_LOS_BOX]
        );
        if (directClear) {
          this.path = [];
          this.lastChasePlanPos = { ...input.playerPos };
        } else {
          const targetMoved =
            !this.lastChasePlanPos || distance3D(this.lastChasePlanPos, input.playerPos) > 1.8;
          if (this.path.length === 0 || this.pathIndex >= this.path.length || targetMoved) {
            this.planTunnelPathTo(input.playerPos);
            this.lastChasePlanPos = { ...input.playerPos };
          }
        }
      } else if (this.state === 'CHASE') {
        this.lostLosTimer += dt;
        if (!playerInTunnel || this.lostLosTimer >= 2.5) {
          this.state = 'PATROL';
          this.lostLosTimer = 0;
          this.lastKnownPlayerPos = null;
          this.lastChasePlanPos = null;
          if (this.wasInChase) {
            this.wasInChase = false;
            this.audio.stopAlertAudio();
          }
          this.pickNextTunnelPatrolTarget();
        }
      }
    }

    const sameFloor = Math.abs(this.pos.y - input.playerPos.y) < 1.35;
    if (
      !this.evadingGun &&
      this.state === 'CHASE' &&
      playerInTunnel &&
      sameFloor &&
      playerDist <= TUNNEL_STRIKE_RANGE
    ) {
      const dx = input.playerPos.x - this.pos.x;
      const dz = input.playerPos.z - this.pos.z;
      this.yaw = Math.atan2(dx, dz);
      this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
      this.rig.root.rotation.set(0, this.yaw, 0);
      this.rig.playState('attack', true, 1.15);
      return {
        caught: true,
        proximity: 1,
        state: this.state,
        knockoutRemaining: 0,
        evadingGun: false,
        deadForDay: false,
      };
    }

    let desiredAnim: UndergroundMonsterAnimState = 'idle';
    const moveSpeed =
      this.state === 'CHASE' || this.evadingGun ? TUNNEL_CHASE_SPEED : TUNNEL_PATROL_SPEED;

    if (this.waitTimer > 0) {
      this.waitTimer -= dt;
      desiredAnim = 'idle';
      if (this.waitTimer <= 0) {
        if (this.state === 'INVESTIGATE') {
          this.state = 'PATROL';
        }
        this.pickNextTunnelPatrolTarget();
      }
    } else {
      let targetPoint: Vec3 | null = null;
      if (this.state === 'CHASE' && seesPlayer && this.path.length === 0) {
        targetPoint = input.playerPos;
      } else if (this.state === 'CHASE' && this.lastKnownPlayerPos && this.path.length === 0) {
        targetPoint = this.lastKnownPlayerPos;
      } else if (this.pathIndex < this.path.length) {
        const wp = this.path[this.pathIndex];
        targetPoint = wp;
        if (Math.hypot(wp.x - this.pos.x, wp.z - this.pos.z) < 0.65) {
          this.pathIndex++;
        }
      } else if (this.exactTarget) {
        targetPoint = this.exactTarget;
        if (Math.hypot(targetPoint.x - this.pos.x, targetPoint.z - this.pos.z) < 0.75) {
          this.exactTarget = null;
          this.waitTimer = this.state === 'INVESTIGATE' ? 2.4 : 1.1 + Math.random() * 1.1;
        }
      } else {
        this.pickNextTunnelPatrolTarget();
      }

      if (targetPoint && this.waitTimer <= 0) {
        const dx = targetPoint.x - this.pos.x;
        const dz = targetPoint.z - this.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.08) {
          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - this.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.yaw += diff * Math.min(1, dt * 8.0);

          desiredAnim = this.state === 'CHASE' || this.evadingGun ? 'run' : 'walk';
          const step = Math.min(dist, moveSpeed * dt);
          const nextX = Math.min(-10.8, Math.max(-37.5, this.pos.x + (dx / dist) * step));
          const resolved = resolveStepCollision(
            this.pos.x,
            this.pos.z,
            nextX,
            this.pos.z + (dz / dist) * step,
            this.pos.y,
            1.8,
            0.34,
            closedDoors
          );
          this.pos.x = Math.min(-10.8, resolved.x);
          this.pos.y = resolved.y;
          this.pos.z = resolved.z;

          this.stepAccum += step;
          if (this.stepAccum >= 0.85) {
            this.stepAccum = 0;
            this.audio.playStalkerStep(this.pos, this.state === 'CHASE' || this.evadingGun, 'concrete');
          }
        }

        this.stuckTimer += dt;
        if (this.stuckTimer >= 0.9) {
          const moved = distance3D(this.pos, this.lastProgressPos);
          this.lastProgressPos = { ...this.pos };
          this.stuckTimer = 0;
          if (moved < 0.18) {
            this.state = 'PATROL';
            this.pickNextTunnelPatrolTarget();
          }
        }
      }
    }

    const animScale =
      desiredAnim === 'walk'
        ? moveSpeed / Math.max(0.1, this.rig.getNaturalWalkSpeed())
        : desiredAnim === 'run'
          ? 1.15
          : 1.0;

    this.rig.playState(desiredAnim, false, animScale);
    this.rig.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.rig.root.rotation.set(0, this.yaw, 0);
    this.rig.update(dt, false);

    return {
      caught: false,
      proximity,
      state: this.state,
      knockoutRemaining: 0,
      evadingGun: this.evadingGun,
      deadForDay: false,
    };
  }
}
