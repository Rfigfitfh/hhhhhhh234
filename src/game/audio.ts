import { DEFAULT_SETTINGS, GameSettings } from './settings';
import { ItemType, SurfaceMaterial, Vec3 } from './types';

export const ALERT_AUDIO_COOLDOWN_SECONDS = 6.0;

/**
 * Pure single-instance + 6-second cooldown gate preventing alert audio overlap/re-triggers.
 */
export class AlertAudioGate {
  private cooldownUntil = 0;
  private active = false;

  public canTrigger(nowSec: number): boolean {
    if (this.active) return false;
    return nowSec >= this.cooldownUntil;
  }

  public tryTrigger(nowSec: number): boolean {
    if (!this.canTrigger(nowSec)) return false;
    this.active = true;
    this.cooldownUntil = nowSec + ALERT_AUDIO_COOLDOWN_SECONDS;
    return true;
  }

  public markFinished(): void {
    this.active = false;
  }

  public forceStop(): void {
    this.active = false;
  }

  public isActive(): boolean {
    return this.active;
  }

  public getCooldownRemaining(nowSec: number): number {
    return Math.max(0, this.cooldownUntil - nowSec);
  }

  public reset(): void {
    this.active = false;
    this.cooldownUntil = 0;
  }
}

export class SpatialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private paused = false;
  private settings: GameSettings = { ...DEFAULT_SETTINGS };

  private ambientOsc1: OscillatorNode | null = null;
  private ambientOsc2: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private tensionGain: GainNode | null = null;
  private tensionFilter: BiquadFilterNode | null = null;
  private tensionOscs: OscillatorNode[] = [];
  private ambientTimer = 0;
  private scrapeTimer = 11;
  private whisperTimer = 9;
  private zombieBreathTimer = 2.0;
  private zombieGroanTimer = 4.5;

  private heartbeatTimer = 0;
  private heartbeatPhase = 0;
  private activeHeartbeatOsc: OscillatorNode | null = null;
  private activeHeartbeatGain: GainNode | null = null;
  private activeHeartbeatFilter: BiquadFilterNode | null = null;
  private activeVoiceStop: (() => void) | null = null;
  private activeVoiceGain: GainNode | null = null;
  private activeBreathStop: (() => void) | null = null;
  private activeBreathGain: GainNode | null = null;

  private mp3Buffers: Partial<
    Record<
      'bgm' | 'door_open' | 'drawer_open' | 'dog_bark' | 'zombie_alert' | 'zombie_voice',
      AudioBuffer
    >
  > = {};
  private mp3LoadStarted = false;
  private bgmSource: AudioBufferSourceNode | null = null;
  private dogBarkCooldownUntil = 0;
  private zombieVoiceCooldownUntil = 0;
  private alertGate = new AlertAudioGate();
  private activeAlertStops: (() => void)[] = [];
  private activeAlertGains: GainNode[] = [];
  private alertClearTimer: ReturnType<typeof setTimeout> | null = null;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value =
        this.muted || this.paused ? 0 : this.settings.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.settings.sfxVolume;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.settings.musicVolume;
      this.musicGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.startAmbience();
      void this.loadMp3Assets();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private async loadMp3Assets(): Promise<void> {
    if (this.mp3LoadStarted || !this.ctx) return;
    this.mp3LoadStarted = true;
    const entries: [keyof typeof this.mp3Buffers, string][] = [
      ['bgm', '/audio/bgm.mp3'],
      ['door_open', '/audio/door_open.mp3'],
      ['drawer_open', '/audio/drawer_open.mp3'],
      ['dog_bark', '/audio/dog_bark.mp3'],
      ['zombie_alert', '/audio/zombie_alert.mp3'],
      ['zombie_voice', '/audio/zombie_voice.mp3'],
    ];

    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok || !this.ctx) return;
          const arr = await res.arrayBuffer();
          if (!this.ctx || arr.byteLength < 256) return;
          const decoded = await this.ctx.decodeAudioData(arr);
          this.mp3Buffers[key] = decoded;
          if (key === 'bgm') {
            this.startBgmLoop();
          }
        } catch {
          // Fallback to procedural Web Audio if MP3 decode is unavailable or empty
        }
      })
    );
  }

  private startBgmLoop(): void {
    if (!this.ctx || !this.musicGain || !this.mp3Buffers.bgm || this.bgmSource) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.mp3Buffers.bgm;
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = 0.45;
    src.connect(g);
    g.connect(this.musicGain);
    src.start(0);
    this.bgmSource = src;
  }

  public applySettings(settings: GameSettings): void {
    this.settings = { ...settings };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.muted || this.paused ? 0 : this.settings.masterVolume,
        now,
        0.04
      );
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.04);
    }
    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(this.settings.musicVolume, now, 0.04);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted || this.paused ? 0 : this.settings.masterVolume,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted || paused ? 0 : this.settings.masterVolume,
        this.ctx.currentTime,
        0.05
      );
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private startAmbience(): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0.045;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 95;
    filter.Q.value = 0.7;

    this.ambientOsc1 = ctx.createOscillator();
    this.ambientOsc1.type = 'sine';
    this.ambientOsc1.frequency.value = 42;

    this.ambientOsc2 = ctx.createOscillator();
    this.ambientOsc2.type = 'triangle';
    this.ambientOsc2.frequency.value = 63;

    this.ambientOsc1.connect(filter);
    this.ambientOsc2.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.musicGain);

    this.ambientOsc1.start();
    this.ambientOsc2.start();

    // Clean low-pass atmospheric sub-rumble (zero sawtooth/square buzz when zombie is near)
    this.tensionGain = ctx.createGain();
    this.tensionGain.gain.value = 0.0001;
    this.tensionFilter = ctx.createBiquadFilter();
    this.tensionFilter.type = 'lowpass';
    this.tensionFilter.frequency.value = 80;
    this.tensionFilter.Q.value = 0.7;

    const rumbleSpecs: { freq: number; type: OscillatorType }[] = [
      { freq: 48, type: 'sine' },
      { freq: 72, type: 'triangle' },
    ];
    this.tensionOscs = rumbleSpecs.map(({ freq, type }) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.connect(this.tensionFilter!);
      osc.start();
      return osc;
    });
    this.tensionFilter.connect(this.tensionGain);
    this.tensionGain.connect(this.musicGain);
  }

  public updateListener(pos: Vec3, forward: Vec3, up: Vec3): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const l = this.ctx.listener;
    const now = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setValueAtTime(pos.x, now);
      l.positionY.setValueAtTime(pos.y, now);
      l.positionZ.setValueAtTime(pos.z, now);
      l.forwardX.setValueAtTime(forward.x, now);
      l.forwardY.setValueAtTime(forward.y, now);
      l.forwardZ.setValueAtTime(forward.z, now);
      l.upX.setValueAtTime(up.x, now);
      l.upY.setValueAtTime(up.y, now);
      l.upZ.setValueAtTime(up.z, now);
    } else if (l.setPosition) {
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  private createPanner(pos: Vec3, refDist = 1.6, maxDist = 28): PannerNode | null {
    if (!this.ctx || !this.sfxGain) return null;
    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = refDist;
    panner.maxDistance = maxDist;
    panner.rolloffFactor = 1.25;
    if (panner.positionX) {
      panner.positionX.value = pos.x;
      panner.positionY.value = pos.y;
      panner.positionZ.value = pos.z;
    } else {
      panner.setPosition(pos.x, pos.y, pos.z);
    }
    panner.connect(this.sfxGain);
    return panner;
  }

  public tick(
    dt: number,
    stalkerProximity: number,
    chasing: boolean,
    playerPos?: Vec3,
    stalkerPos?: Vec3,
    zombieKnockedOut = false
  ): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.paused) return;

    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 8 + Math.random() * 10;
      this.playWindGust();
    }

    this.scrapeTimer -= dt;
    if (this.scrapeTimer <= 0) {
      this.scrapeTimer = 13 + Math.random() * 11;
      this.playDistantMetallicScrape();
    }

    this.whisperTimer -= dt;
    if (this.whisperTimer <= 0) {
      this.whisperTimer = 14 + Math.random() * 14;
      if (playerPos) {
        const ang = Math.random() * Math.PI * 2;
        this.playWhisper({
          x: playerPos.x + Math.cos(ang) * 4.5,
          y: playerPos.y + 1.4,
          z: playerPos.z + Math.sin(ang) * 4.5,
        });
      }
    }

    let distToZombie = 999;
    if (playerPos && stalkerPos && !zombieKnockedOut) {
      const dx = playerPos.x - stalkerPos.x;
      const dy = playerPos.y - stalkerPos.y;
      const dz = playerPos.z - stalkerPos.z;
      distToZombie = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (distToZombie < 22) {
        this.zombieBreathTimer -= dt;
        if (this.zombieBreathTimer <= 0) {
          this.zombieBreathTimer = chasing ? 1.35 + Math.random() * 0.5 : 2.2 + Math.random() * 1.1;
          this.playZombieBreathing(stalkerPos, distToZombie);
        }

        this.zombieGroanTimer -= dt;
        if (this.zombieGroanTimer <= 0) {
          this.zombieGroanTimer = chasing ? 3.2 + Math.random() * 1.8 : 5.2 + Math.random() * 3.2;
          this.playZombieVoiceLayer(stalkerPos, distToZombie);
        }
      }
    }

    // Swell low-pass atmospheric sub-rumble smoothly when zombie is within 10m (capped <= 0.14)
    if (this.tensionGain && this.tensionFilter) {
      const now = this.ctx.currentTime;
      const nearFactor = !zombieKnockedOut && distToZombie <= 10.0 ? 1.0 - distToZombie / 10.0 : 0;
      const tension = chasing ? Math.max(0.7, nearFactor) : nearFactor;
      const targetGain = tension > 0.02 ? Math.min(0.14, 0.012 + tension * 0.12) : 0.0001;
      this.tensionGain.gain.setTargetAtTime(targetGain, now, 0.28);
      this.tensionFilter.frequency.setTargetAtTime(75 + tension * 45, now, 0.28);
    }

    if ((stalkerProximity > 0.12 || chasing) && !zombieKnockedOut) {
      const intensity = chasing ? Math.max(0.75, stalkerProximity) : stalkerProximity;
      const bpm = 60 + intensity * 86;
      const beatInterval = 60 / bpm;
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        if (this.heartbeatPhase === 0) {
          this.playHeartbeatThump(Math.min(0.17, 0.05 + intensity * 0.12), 56);
          this.heartbeatPhase = 1;
          this.heartbeatTimer = beatInterval * 0.26;
        } else {
          this.playHeartbeatThump(Math.min(0.13, 0.035 + intensity * 0.095), 46);
          this.heartbeatPhase = 0;
          this.heartbeatTimer = beatInterval * 0.74;
        }
      }
    } else {
      this.heartbeatTimer = 0;
      this.heartbeatPhase = 0;
    }
  }

  private playDistantMetallicScrape(): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'triangle';
    const base = 240 + Math.random() * 140;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 1.25, now + 1.1);
    osc.frequency.linearRampToValueAtTime(base * 0.9, now + 2.2);

    mod.frequency.value = 18;
    modGain.gain.value = 12;
    mod.connect(modGain);
    modGain.connect(osc.frequency);

    filter.type = 'bandpass';
    filter.frequency.value = 680;
    filter.Q.value = 3.2;

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.018, now + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.35);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);

    osc.start(now);
    mod.start(now);
    osc.stop(now + 2.4);
    mod.stop(now + 2.4);
  }

  private stopActiveBreath(): void {
    if (this.ctx && this.activeBreathGain) {
      try {
        this.activeBreathGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
      } catch {
        // ignore
      }
    }
    if (this.activeBreathStop) {
      try {
        this.activeBreathStop();
      } catch {
        // ignore
      }
    }
    this.activeBreathStop = null;
    this.activeBreathGain = null;
  }

  private stopActiveVoiceCue(): void {
    if (this.ctx && this.activeVoiceGain) {
      try {
        this.activeVoiceGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      } catch {
        // ignore
      }
    }
    if (this.activeVoiceStop) {
      try {
        this.activeVoiceStop();
      } catch {
        // ignore
      }
    }
    this.activeVoiceStop = null;
    this.activeVoiceGain = null;
  }

  private stopActiveHeartbeat(): void {
    if (this.ctx && this.activeHeartbeatGain) {
      try {
        this.activeHeartbeatGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.02);
      } catch {
        // ignore
      }
    }
    if (this.activeHeartbeatOsc) {
      try {
        this.activeHeartbeatOsc.stop();
      } catch {
        // ignore
      }
    }
    this.activeHeartbeatOsc = null;
    this.activeHeartbeatGain = null;
    this.activeHeartbeatFilter = null;
  }

  public playZombieBreathing(pos: Vec3, distToPlayer: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    this.stopActiveBreath();
    const panner = this.createPanner(pos, 1.8, 22);
    if (!panner) return;
    const now = this.ctx.currentTime;
    const nearBoost = distToPlayer <= 10 ? 1.0 - (distToPlayer / 10) * 0.45 : 0.22;
    const amp = Math.min(0.16, 0.05 + nearBoost * 0.10);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.linearRampToValueAtTime(420, now + 0.35);
    filter.frequency.linearRampToValueAtTime(210, now + 0.9);
    filter.Q.value = 1.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.setTargetAtTime(amp, now, 0.12);
    g.gain.setTargetAtTime(0.0001, now + 0.48, 0.16);

    src.connect(filter);
    filter.connect(g);
    g.connect(panner);
    src.start(now);
    src.stop(now + 1.05);

    this.activeBreathGain = g;
    this.activeBreathStop = () => {
      src.stop();
    };
    src.onended = () => {
      if (this.activeBreathGain === g) {
        this.activeBreathGain = null;
        this.activeBreathStop = null;
      }
    };
  }

  public playZombieGroan(pos: Vec3, distToPlayer: number): void {
    if (!this.ctx) return;
    this.stopActiveVoiceCue();
    const panner = this.createPanner(pos, 2.0, 24);
    if (!panner) return;
    const now = this.ctx.currentTime;
    const nearBoost = distToPlayer <= 10 ? 1.0 - (distToPlayer / 10) * 0.4 : 0.24;
    const amp = Math.min(0.14, 0.04 + nearBoost * 0.09);

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const baseFreq = 62 + Math.random() * 12;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.linearRampToValueAtTime(baseFreq * 0.76, now + 0.78);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(160, now);
    lp.Q.value = 0.7;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.setTargetAtTime(amp, now, 0.1);
    g.gain.setTargetAtTime(0.0001, now + 0.42, 0.16);

    osc.connect(lp);
    lp.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.95);

    this.activeVoiceGain = g;
    this.activeVoiceStop = () => {
      osc.stop();
    };
    osc.onended = () => {
      if (this.activeVoiceGain === g) {
        this.activeVoiceGain = null;
        this.activeVoiceStop = null;
      }
    };
  }

  private playHeartbeatThump(gainVal: number, freq: number): void {
    if (!this.ctx || !this.sfxGain) return;
    this.stopActiveHeartbeat();
    const now = this.ctx.currentTime;
    const safeGain = Math.min(0.18, Math.max(0.001, gainVal));

    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.25, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, freq * 0.6), now + 0.16);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(95, now);
    lp.Q.value = 0.7;

    g.gain.setValueAtTime(0.0001, now);
    g.gain.setTargetAtTime(safeGain, now, 0.014);
    g.gain.setTargetAtTime(0.0001, now + 0.055, 0.05);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);

    this.activeHeartbeatOsc = osc;
    this.activeHeartbeatFilter = lp;
    this.activeHeartbeatGain = g;
    osc.onended = () => {
      if (this.activeHeartbeatOsc === osc) {
        this.activeHeartbeatOsc = null;
        this.activeHeartbeatFilter = null;
        this.activeHeartbeatGain = null;
      }
    };
  }

  private playWindGust(): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(160 + Math.random() * 120, now);
    filter.frequency.linearRampToValueAtTime(320, now + 1.4);
    filter.frequency.linearRampToValueAtTime(130, now + 3.2);
    filter.Q.value = 3.5;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 1.2);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.3);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    src.start(now);
    src.stop(now + 3.4);
  }

  public playWhisper(pos: Vec3): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const panner = this.createPanner(pos, 1.4, 14);
    if (!panner) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1250, now);
    filter.frequency.exponentialRampToValueAtTime(2100, now + 0.6);
    filter.Q.value = 6.5;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

    src.connect(filter);
    filter.connect(g);
    g.connect(panner);
    src.start(now);
    src.stop(now + 1.2);
  }

  public playClockTick(pos: Vec3): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 1.2, 16);
    if (!panner) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.025);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playWaterDrip(pos: Vec3): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 1.2, 14);
    if (!panner) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(1650, now + 0.055);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playFootstep(
    crouching: boolean,
    surface: SurfaceMaterial = 'wood',
    sprinting = false
  ): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const pitchVar = (sprinting ? 1.08 : 0.9) + Math.random() * 0.2;
    const vol = crouching ? 0.045 : sprinting ? 0.28 : 0.15;

    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = surface === 'rooftop' ? 'sine' : 'triangle';
    const baseFreq =
      surface === 'rooftop' ? 145 : surface === 'concrete' ? 120 : surface === 'yard' ? 68 : 95;
    osc.frequency.setValueAtTime(baseFreq * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(surface === 'rooftop' ? 52 : 36, now + (sprinting ? 0.1 : 0.085));
    oscGain.gain.setValueAtTime(vol, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + (sprinting ? 0.115 : 0.095));
    osc.connect(oscGain);
    oscGain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = surface === 'yard' ? 'highpass' : 'bandpass';
    filter.frequency.value =
      (surface === 'yard' ? 1450 : surface === 'rooftop' ? 980 : surface === 'concrete' ? 850 : 620) *
      pitchVar;
    filter.Q.value = surface === 'yard' ? 0.9 : 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(vol * (sprinting ? 0.72 : surface === 'yard' ? 0.65 : 0.45), now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + (sprinting ? 0.11 : surface === 'yard' ? 0.11 : 0.07));
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.12);
  }

  public playFloorCreak(pos: Vec3): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 1.5, 18);
    if (!panner) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    const base = 185 + Math.random() * 55;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 0.72, now + 0.42);

    lfo.frequency.value = 28;
    lfoGain.gain.value = 18;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 4.5;

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

    osc.connect(filter);
    filter.connect(g);
    g.connect(panner);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.48);
    lfo.stop(now + 0.48);
  }

  public playDoorCreak(pos: Vec3, opening: boolean, isMetal = false): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 1.5, 22);
    if (!panner) return;
    const now = this.ctx.currentTime;

    if (!isMetal && this.mp3Buffers.door_open) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.mp3Buffers.door_open;
      src.playbackRate.value = opening ? 1.0 : 0.9;
      const g = this.ctx.createGain();
      g.gain.value = 0.65;
      src.connect(g);
      g.connect(panner);
      src.start(now);
      return;
    }

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = isMetal ? 1420 : 780;
    filter.Q.value = isMetal ? 7.5 : 5;

    osc.type = isMetal ? 'square' : 'sawtooth';
    if (isMetal) {
      osc.frequency.setValueAtTime(opening ? 320 : 540, now);
      osc.frequency.exponentialRampToValueAtTime(opening ? 640 : 210, now + 0.42);
    } else if (opening) {
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.35);
    } else {
      osc.frequency.setValueAtTime(390, now);
      osc.frequency.exponentialRampToValueAtTime(195, now + 0.32);
    }

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isMetal ? 0.16 : 0.14, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isMetal ? 0.44 : 0.38));

    osc.connect(filter);
    filter.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  public playDrawerOpen(pos: Vec3): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 1.4, 16);
    if (!panner) return;
    const now = this.ctx.currentTime;

    if (this.mp3Buffers.drawer_open) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.mp3Buffers.drawer_open;
      const g = this.ctx.createGain();
      g.gain.value = 0.65;
      src.connect(g);
      g.connect(panner);
      src.start(now);
      return;
    }

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 440;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      src.connect(flt);
      flt.connect(g);
      g.connect(panner);
      src.start(now);
      src.stop(now + 0.26);
    }
  }

  public playDoorSlam(pos: Vec3): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const panner = this.createPanner(pos, 2.0, 26);
    if (!panner) return;
    const now = this.ctx.currentTime;

    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(115, now);
    thud.frequency.exponentialRampToValueAtTime(28, now + 0.24);
    tg.gain.setValueAtTime(0.65, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    thud.connect(tg);
    tg.connect(panner);
    thud.start(now);
    thud.stop(now + 0.28);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 650;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.55, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(flt);
    flt.connect(ng);
    ng.connect(panner);
    src.start(now);
    src.stop(now + 0.24);
  }

  public playItemClatter(pos: Vec3, item: ItemType): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 2.0, 26);
    if (!panner) return;
    const now = this.ctx.currentTime;

    const isMetallic =
      item === 'crowbar' ||
      item === 'master_key' ||
      item === 'rusty_key' ||
      item === 'gun_cabinet_key' ||
      item === 'bolt_cutters' ||
      item === 'gasoline_can' ||
      item === 'spark_plug' ||
      item === 'railway_lever' ||
      item === 'tranquilizer_gun';
    const freqs = isMetallic ? [980, 1480, 2210] : [320, 490, 680];

    for (let bounce = 0; bounce < 2; bounce++) {
      const offset = bounce * 0.13;
      const amp = bounce === 0 ? 0.24 : 0.1;
      for (const f of freqs) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = isMetallic ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f * (0.94 + Math.random() * 0.12), now + offset);
        g.gain.setValueAtTime(amp / freqs.length, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + (isMetallic ? 0.28 : 0.12));
        osc.connect(g);
        g.connect(panner);
        osc.start(now + offset);
        osc.stop(now + offset + 0.3);
      }
    }
  }

  public playThrowWhoosh(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.18);
    filter.Q.value = 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.22);
  }

  public playThrowableImpact(pos: Vec3, item: ItemType): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const panner = this.createPanner(pos, 2.2, 32);
    if (!panner) return;
    const now = this.ctx.currentTime;

    if (item === 'glass_bottle') {
      // Crisp glass shatter + scattering shard tinkles
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2200;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.68, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      src.connect(hp);
      hp.connect(ng);
      ng.connect(panner);
      src.start(now);
      src.stop(now + 0.45);

      const shardFreqs = [2450, 3180, 3920, 4650, 5200];
      shardFreqs.forEach((f, idx) => {
        if (!this.ctx) return;
        const t = now + idx * 0.038;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f + Math.random() * 240, t);
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(g);
        g.connect(panner);
        osc.start(t);
        osc.stop(t + 0.16);
      });
      return;
    }

    if (item === 'tin_can') {
      // Hollow metallic clatter bounces
      [0, 0.11, 0.21].forEach((offset, bIdx) => {
        if (!this.ctx) return;
        const amp = 0.28 / (bIdx + 1);
        [1050, 1680, 2340].forEach((f) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f * (0.95 + Math.random() * 0.1), now + offset);
          g.gain.setValueAtTime(amp * 0.36, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22);
          osc.connect(g);
          g.connect(panner);
          osc.start(now + offset);
          osc.stop(now + offset + 0.24);
        });
      });
      return;
    }

    // Heavy Brick thud + grit crumble
    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(140, now);
    thud.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    tg.gain.setValueAtTime(0.65, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    thud.connect(tg);
    tg.connect(panner);
    thud.start(now);
    thud.stop(now + 0.26);

    const grit = this.ctx.createBufferSource();
    grit.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 820;
    const gg = this.ctx.createGain();
    gg.gain.setValueAtTime(0.36, now + 0.04);
    gg.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    grit.connect(lp);
    lp.connect(gg);
    gg.connect(panner);
    grit.start(now + 0.04);
    grit.stop(now + 0.27);
  }

  public playTranqPistolShot(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Suppressed pneumatic air-dart pop + electric fizz
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 0.16);
    filter.Q.value = 1.8;

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.62, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.2);

    const punch = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(420, now);
    punch.frequency.exponentialRampToValueAtTime(62, now + 0.11);
    pg.gain.setValueAtTime(0.42, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    punch.connect(pg);
    pg.connect(this.sfxGain);
    punch.start(now);
    punch.stop(now + 0.13);
  }

  public playElectricStunHum(pos: Vec3): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 1.8, 24);
    if (!panner) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.65);

    lfo.frequency.value = 46;
    lfoGain.gain.value = 75;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 920;
    flt.Q.value = 2.2;

    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    osc.connect(flt);
    flt.connect(g);
    g.connect(panner);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.75);
    lfo.stop(now + 0.75);
  }

  public playDogBark(pos: Vec3): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (this.mp3Buffers.dog_bark) {
      if (now < this.dogBarkCooldownUntil) return;
      this.dogBarkCooldownUntil = now + Math.min(2.2, this.mp3Buffers.dog_bark.duration * 0.65);
      const panner = this.createPanner(pos, 2.8, 42);
      if (!panner) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.mp3Buffers.dog_bark;
      const g = this.ctx.createGain();
      g.gain.value = 0.85;
      src.connect(g);
      g.connect(panner);
      src.start(now);
      return;
    }

    const panner = this.createPanner(pos, 2.5, 38);
    if (!panner) return;

    // Sharp double-bark fallback
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.22;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(290 - i * 25, t);
      osc.frequency.exponentialRampToValueAtTime(145, t + 0.14);

      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 540;
      flt.Q.value = 2.4;

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.45, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

      osc.connect(flt);
      flt.connect(g);
      g.connect(panner);
      osc.start(t);
      osc.stop(t + 0.18);
    }
  }

  public playDogDeath(pos: Vec3): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 2.0, 28);
    if (!panner) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(175, now + 0.45);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playRailcarStart(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(46, now);
    osc.frequency.linearRampToValueAtTime(98, now + 0.55);
    osc.frequency.linearRampToValueAtTime(150, now + 1.2);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 1.4);
  }

  public playWoodBreak(pos: Vec3): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const panner = this.createPanner(pos, 2.0, 28);
    if (!panner) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.26);
    filter.Q.value = 1.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    src.connect(filter);
    filter.connect(g);
    g.connect(panner);
    src.start(now);
    src.stop(now + 0.3);
  }

  public playUnlock(pos: Vec3): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 1.5, 16);
    if (!panner) return;
    const now = this.ctx.currentTime;

    [640, 1120].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      g.gain.setValueAtTime(0.12, now + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.09);
      osc.connect(g);
      g.connect(panner);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.1);
    });
  }

  public playBreakerPowerOn(pos: Vec3): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 1.5, 18);
    if (!panner) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(55, now);
    osc.frequency.linearRampToValueAtTime(120, now + 0.35);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.58);
  }

  public playPickup(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.09);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);

    const tap = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    tap.type = 'triangle';
    tap.frequency.setValueAtTime(160, now);
    tap.frequency.exponentialRampToValueAtTime(75, now + 0.05);
    tg.gain.setValueAtTime(0.11, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    tap.connect(tg);
    tg.connect(this.sfxGain);
    tap.start(now);
    tap.stop(now + 0.07);
  }

  public playDryFireClick(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.03);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playStalkerStep(pos: Vec3, heavy = false, surface: SurfaceMaterial = 'wood'): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const panner = this.createPanner(pos, 1.8, 26);
    if (!panner) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const baseFreq = surface === 'rooftop' ? 112 : surface === 'yard' ? 62 : heavy ? 74 : 92;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.14);

    g.gain.setValueAtTime(heavy ? 0.38 : 0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.17);

    if (surface === 'yard' || surface === 'rooftop') {
      const ns = this.ctx.createBufferSource();
      ns.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = surface === 'yard' ? 1350 : 720;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(heavy ? 0.16 : 0.1, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      ns.connect(flt);
      flt.connect(ng);
      ng.connect(panner);
      ns.start(now);
      ns.stop(now + 0.12);
    }
  }

  public playChaseStinger(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (!this.alertGate.tryTrigger(now)) return;
    this.playAlertStingerLayer(now, 0.78);
  }

  private playAlertStingerLayer(now: number, durationSec: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const freqs = [233.08, 246.94, 349.23];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.04, now + 0.48);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1650, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.65);

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.12, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + durationSec);

      this.activeAlertGains.push(g);
      this.activeAlertStops.push(() => {
        try {
          osc.stop();
        } catch {
          // ignore
        }
      });
    }
  }

  public playGrannyWakeup(pos: Vec3): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 2.0, 28);
    if (!panner) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.linearRampToValueAtTime(195, now + 0.55);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.7);
  }

  public playGrabScare(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1350;
    filter.Q.value = 2.0;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.55, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.68);

    [110, 116.5, 466].forEach((f) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.7, now + 0.7);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.78);
    });
  }

  public playZombieSnarl(pos: Vec3): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const panner = this.createPanner(pos, 2.2, 26);
    if (!panner) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.linearRampToValueAtTime(148, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.65);

    mod.frequency.value = 34;
    modGain.gain.value = 24;
    mod.connect(modGain);
    modGain.connect(osc.frequency);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.42, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);

    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    mod.start(now);
    osc.stop(now + 0.7);
    mod.stop(now + 0.7);
  }

  public playZombieAttackRoar(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this.playGrabScare();

    const roar = this.ctx.createOscillator();
    const rg = this.ctx.createGain();
    roar.type = 'sawtooth';
    roar.frequency.setValueAtTime(155, now + 0.05);
    roar.frequency.exponentialRampToValueAtTime(52, now + 1.05);
    rg.gain.setValueAtTime(0.001, now);
    rg.gain.linearRampToValueAtTime(0.36, now + 0.12);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    roar.connect(rg);
    rg.connect(this.sfxGain);
    roar.start(now);
    roar.stop(now + 1.2);
  }

  public playHidingSpotRipOpen(pos: Vec3): void {
    this.playDoorSlam(pos);
    this.playZombieSnarl(pos);
  }

  public playWakeupBreathing(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(320, now);
    flt.frequency.linearRampToValueAtTime(620, now + 0.45);
    flt.frequency.linearRampToValueAtTime(280, now + 1.15);
    flt.Q.value = 2.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 1.3);
  }

  public playBoltLockSlam(pos: Vec3): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 1.8, 22);
    if (!panner) return;
    const now = this.ctx.currentTime;
    [480, 920, 1480].forEach((freq, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.48, t + 0.14);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(panner);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public playEnrageStinger(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [98, 103.8, 196].forEach((f) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.15, now + 0.85);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 1.0);
    });
  }

  public isAlertAudioActive(): boolean {
    return this.alertGate.isActive();
  }

  public triggerAlertAudio(pos: Vec3): boolean {
    const now = this.ctx ? this.ctx.currentTime : performance.now() / 1000;
    if (!this.alertGate.tryTrigger(now)) {
      return false;
    }
    this.spawnAlertAudioNodes(pos, true);
    return true;
  }

  public stopAlertAudio(): void {
    this.alertGate.forceStop();
    if (this.alertClearTimer) {
      clearTimeout(this.alertClearTimer);
      this.alertClearTimer = null;
    }
    if (!this.ctx) {
      this.activeAlertGains = [];
      this.activeAlertStops = [];
      return;
    }
    const now = this.ctx.currentTime;
    const gains = this.activeAlertGains.splice(0);
    const stops = this.activeAlertStops.splice(0);
    for (const g of gains) {
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      } catch {
        // ignore
      }
    }
    setTimeout(() => {
      for (const stopFn of stops) {
        stopFn();
      }
    }, 130);
  }

  public playZombieAlertScreech(pos: Vec3): void {
    this.triggerAlertAudio(pos);
  }

  private spawnAlertAudioNodes(pos: Vec3, includeStinger: boolean): void {
    if (!this.ctx || !this.sfxGain) {
      this.alertGate.markFinished();
      return;
    }
    const now = this.ctx.currentTime;
    const buf = this.mp3Buffers.zombie_alert;
    const panner = this.createPanner(pos, 2.2, 32);

    if (includeStinger) {
      this.playAlertStingerLayer(now, 0.78);
    }

    if (buf && panner) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.72, now);
      src.connect(g);
      g.connect(panner);
      src.start(now);
      this.activeAlertGains.push(g);
      this.activeAlertStops.push(() => {
        try {
          src.stop();
        } catch {
          // ignore
        }
      });
      const durMs = Math.max(800, Math.min(3600, Math.round(buf.duration * 1000)));
      if (this.alertClearTimer) clearTimeout(this.alertClearTimer);
      this.alertClearTimer = setTimeout(() => {
        this.alertGate.markFinished();
        this.activeAlertGains = [];
        this.activeAlertStops = [];
      }, durMs);
      return;
    }

    const out: AudioNode = panner ?? this.sfxGain;
    // Soft low-passed alert shriek fallback (single-instance gated by AlertAudioGate)
    const shriek = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const lp = this.ctx.createBiquadFilter();
    const sg = this.ctx.createGain();

    shriek.type = 'triangle';
    shriek.frequency.setValueAtTime(220, now);
    shriek.frequency.exponentialRampToValueAtTime(420, now + 0.16);
    shriek.frequency.exponentialRampToValueAtTime(160, now + 0.72);

    mod.frequency.value = 16;
    modGain.gain.value = 18;
    mod.connect(modGain);
    modGain.connect(shriek.frequency);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(640, now);
    lp.Q.value = 1.0;

    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.setTargetAtTime(0.18, now, 0.03);
    sg.gain.setTargetAtTime(0.0001, now + 0.25, 0.16);

    shriek.connect(lp);
    lp.connect(sg);
    sg.connect(out);
    shriek.start(now);
    mod.start(now);
    shriek.stop(now + 0.8);
    mod.stop(now + 0.8);

    this.activeAlertGains.push(sg);
    this.activeAlertStops.push(() => {
      try {
        shriek.stop();
        mod.stop();
      } catch {
        // ignore
      }
    });
    if (this.alertClearTimer) clearTimeout(this.alertClearTimer);
    this.alertClearTimer = setTimeout(() => {
      this.alertGate.markFinished();
      this.activeAlertGains = [];
      this.activeAlertStops = [];
    }, 840);
  }

  public playZombieVoiceLayer(pos: Vec3, distToPlayer: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now < this.zombieVoiceCooldownUntil) return;
    this.zombieVoiceCooldownUntil = now + 2.8;

    this.stopActiveVoiceCue();

    const panner = this.createPanner(pos, 1.8, 22);
    if (!panner) return;
    const nearBoost = distToPlayer <= 10 ? 1.0 - (distToPlayer / 10) * 0.45 : 0.2;

    const buf = this.mp3Buffers.zombie_voice;
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      const targetGain = Math.min(0.18, 0.08 + nearBoost * 0.10);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.setTargetAtTime(targetGain, now, 0.08);
      src.connect(g);
      g.connect(panner);
      src.start(now);
      this.activeVoiceGain = g;
      this.activeVoiceStop = () => {
        src.stop();
      };
      src.onended = () => {
        if (this.activeVoiceGain === g) {
          this.activeVoiceGain = null;
          this.activeVoiceStop = null;
        }
      };
      return;
    }

    if (!this.noiseBuffer) return;
    // Single-instance low-pass guttural exhale (no harsh high-frequency buzz)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(240, now);
    flt.frequency.linearRampToValueAtTime(160, now + 0.55);
    flt.Q.value = 1.0;

    const g = this.ctx.createGain();
    const targetGain = Math.min(0.15, 0.05 + nearBoost * 0.09);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.setTargetAtTime(targetGain, now, 0.08);
    g.gain.setTargetAtTime(0.0001, now + 0.34, 0.14);

    src.connect(flt);
    flt.connect(g);
    g.connect(panner);
    src.start(now);
    src.stop(now + 0.72);
    this.activeVoiceGain = g;
    this.activeVoiceStop = () => {
      src.stop();
    };
    src.onended = () => {
      if (this.activeVoiceGain === g) {
        this.activeVoiceGain = null;
        this.activeVoiceStop = null;
      }
    };
  }

  public playPaintingCrash(pos: Vec3): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const panner = this.createPanner(pos, 2.0, 28);
    if (!panner) return;
    const now = this.ctx.currentTime;

    // Sharp wooden frame clatter + canvas floor slap
    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(165, now);
    thud.frequency.exponentialRampToValueAtTime(44, now + 0.24);
    tg.gain.setValueAtTime(0.5, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    thud.connect(tg);
    tg.connect(panner);
    thud.start(now);
    thud.stop(now + 0.28);

    const clack = this.ctx.createBufferSource();
    clack.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(960, now);
    bp.Q.value = 1.6;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.45, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    clack.connect(bp);
    bp.connect(cg);
    cg.connect(panner);
    clack.start(now);
    clack.stop(now + 0.36);
  }

  public playFlatlineAudio(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Decelerating final heartbeats transitioning into sustained flatline monitor tone
    const beatOffsets = [0.0, 0.72, 1.65];
    beatOffsets.forEach((off, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + off;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(64 - idx * 8, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.22);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.42 - idx * 0.08, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.28);
    });

    const flatStart = now + 2.15;
    const tone = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    tone.type = 'sine';
    tone.frequency.setValueAtTime(880, flatStart);
    tg.gain.setValueAtTime(0.0001, flatStart);
    tg.gain.linearRampToValueAtTime(0.14, flatStart + 0.08);
    tg.gain.setValueAtTime(0.14, flatStart + 1.85);
    tg.gain.exponentialRampToValueAtTime(0.0001, flatStart + 2.55);
    tone.connect(tg);
    tg.connect(this.sfxGain);
    tone.start(flatStart);
    tone.stop(flatStart + 2.6);
  }

  public playLiftOperateSound(pos: Vec3, phase: 'start' | 'stop'): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 2.0, 26);
    if (!panner) return;
    const now = this.ctx.currentTime;

    // Lever latch clank
    const latch = this.ctx.createOscillator();
    const lg = this.ctx.createGain();
    latch.type = 'square';
    latch.frequency.setValueAtTime(phase === 'start' ? 320 : 190, now);
    latch.frequency.exponentialRampToValueAtTime(phase === 'start' ? 140 : 75, now + 0.14);
    lg.gain.setValueAtTime(0.18, now);
    lg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    latch.connect(lg);
    lg.connect(panner);
    latch.start(now);
    latch.stop(now + 0.17);

    // Mechanical motor hum / landing brake
    const motor = this.ctx.createOscillator();
    const mg = this.ctx.createGain();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(phase === 'start' ? 72 : 108, now);
    motor.frequency.linearRampToValueAtTime(phase === 'start' ? 116 : 48, now + (phase === 'start' ? 0.85 : 0.36));
    mg.gain.setValueAtTime(0.001, now);
    mg.gain.linearRampToValueAtTime(phase === 'start' ? 0.13 : 0.18, now + 0.06);
    mg.gain.exponentialRampToValueAtTime(0.001, now + (phase === 'start' ? 0.95 : 0.42));
    motor.connect(mg);
    mg.connect(panner);
    motor.start(now);
    motor.stop(now + (phase === 'start' ? 1.0 : 0.45));
  }

  public playGhostWhisper(pos: Vec3): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const panner = this.createPanner(pos, 1.5, 16);
    if (!panner) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, now);
    bp.frequency.linearRampToValueAtTime(1120, now + 0.45);
    bp.frequency.linearRampToValueAtTime(510, now + 1.05);
    bp.Q.value = 6.5;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    src.connect(bp);
    bp.connect(g);
    g.connect(panner);
    src.start(now);
    src.stop(now + 1.2);
  }

  public playGhostVanish(pos: Vec3): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 2.0, 22);
    if (!panner) return;
    const now = this.ctx.currentTime;

    // Gentle ethereal triad chime (sine waves, no harsh buzz)
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.04, t + 1.45);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.095 - idx * 0.012, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.65);
      osc.connect(g);
      g.connect(panner);
      osc.start(t);
      osc.stop(t + 1.7);
    });

    // Soft eerie spirit exhale sweeping upward
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(380, now);
      bp.frequency.exponentialRampToValueAtTime(1650, now + 1.5);
      bp.Q.value = 3.2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.11, now + 0.16);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(panner);
      src.start(now);
      src.stop(now + 1.7);
    }
  }

  public playSwitchClick(pos: Vec3, ok: boolean): void {
    if (!this.ctx) return;
    const panner = this.createPanner(pos, 1.5, 16);
    if (!panner) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(ok ? 520 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(ok ? 780 : 110, now + 0.12);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playKeypadBeep(ok: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    const notes = ok ? [660, 880, 1100] : [220, 165];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.09;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playMonsterDissolve(pos: Vec3): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const panner = this.createPanner(pos, 2.0, 26);
    if (!panner) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 1.5);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.24, now + 0.12);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(panner);
    src.start(now);
    src.stop(now + 1.7);

    const drop = this.ctx.createOscillator();
    const dg = this.ctx.createGain();
    drop.type = 'sine';
    drop.frequency.setValueAtTime(140, now);
    drop.frequency.exponentialRampToValueAtTime(34, now + 1.35);
    dg.gain.setValueAtTime(0.0001, now);
    dg.gain.linearRampToValueAtTime(0.22, now + 0.08);
    dg.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
    drop.connect(dg);
    dg.connect(panner);
    drop.start(now);
    drop.stop(now + 1.5);
  }

  public dispose(): void {
    this.stopAlertAudio();
    this.stopActiveHeartbeat();
    this.stopActiveVoiceCue();
    this.stopActiveBreath();
    for (const osc of [this.ambientOsc1, this.ambientOsc2, ...this.tensionOscs]) {
      try {
        osc?.stop();
      } catch {
        // ignore already stopped
      }
    }
    this.ambientOsc1 = null;
    this.ambientOsc2 = null;
    this.tensionOscs = [];
    this.ambientGain = null;
    this.tensionGain = null;
    this.tensionFilter = null;
    try {
      this.bgmSource?.stop();
    } catch {
      // ignore already stopped
    }
    this.bgmSource = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
