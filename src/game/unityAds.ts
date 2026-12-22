import { Capacitor, registerPlugin } from '@capacitor/core';

export const UNITY_GAME_ID_ANDROID = '800541801';
export const UNITY_BANNER_PLACEMENT = 'BP_Banner_Android';
export const UNITY_INTERSTITIAL_PLACEMENT = 'BP_Interstitial_Android';
export const UNITY_REWARDED_PLACEMENT = 'BP_Rewarded_Android';
export const UNITY_TEST_MODE = false;

const LOAD_RETRY_DELAY_MS = 5000;
const MAX_LOAD_RETRIES = 3;
const SHOW_WAIT_LOAD_TIMEOUT_MS = 6000;

export interface UnityAdsInitializeOptions {
  gameId: string;
  testMode: boolean;
}

export interface UnityAdsPlacementOptions {
  placementId: string;
}

export interface UnityAdsLoadResult {
  loaded: boolean;
  errorCode?: string;
  error?: string;
}

export interface UnityAdsShowResult {
  completed: boolean;
  skipped?: boolean;
  rewarded?: boolean;
  state?: string;
  errorCode?: string;
  error?: string;
}

export interface UnityAdsNativePlugin {
  initialize(options: UnityAdsInitializeOptions): Promise<{ initialized: boolean }>;
  showBanner(options: UnityAdsPlacementOptions): Promise<void>;
  hideBanner(): Promise<void>;
  loadInterstitial(options: UnityAdsPlacementOptions): Promise<UnityAdsLoadResult>;
  showInterstitial(options: UnityAdsPlacementOptions): Promise<UnityAdsShowResult>;
  loadRewarded(options: UnityAdsPlacementOptions): Promise<UnityAdsLoadResult>;
  showRewarded(options: UnityAdsPlacementOptions): Promise<UnityAdsShowResult>;
}

export interface UnityAdsAudioHooks {
  onBeforeFullscreenAd?: () => void;
  onAfterFullscreenAd?: () => void;
}

export interface UnityAdsControllerOptions {
  plugin: UnityAdsNativePlugin;
  isNativePlatform: () => boolean;
  logger?: (message: string) => void;
  gameId?: string;
  testMode?: boolean;
  bannerPlacement?: string;
  interstitialPlacement?: string;
  rewardedPlacement?: string;
  retryDelayMs?: number;
  maxLoadRetries?: number;
  showWaitTimeoutMs?: number;
}

export const UnityAds = registerPlugin<UnityAdsNativePlugin>('UnityAds');

function safeLog(logger: (message: string) => void, message: string): void {
  logger(`[UnityAds] ${message}`);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallback: T): Promise<T> {
  if (timeoutMs <= 0) return promise;
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, timeoutMs);
    promise.then(
      (value) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(value);
        }
      },
      () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      }
    );
  });
}

export class UnityAdsController {
  private readonly plugin: UnityAdsNativePlugin;
  private readonly isNativePlatform: () => boolean;
  private readonly logger: (message: string) => void;
  private readonly gameId: string;
  private readonly testMode: boolean;
  private readonly bannerPlacement: string;
  private readonly interstitialPlacement: string;
  private readonly rewardedPlacement: string;
  private readonly retryDelayMs: number;
  private readonly maxLoadRetries: number;
  private readonly showWaitTimeoutMs: number;

  private initialized = false;
  private initPromise: Promise<boolean> | null = null;
  private bannerRequested = false;
  private bannerActive = false;
  private bannerActivePlacement: string | null = null;
  private bannerInFlightPromise: Promise<void> | null = null;

  private interstitialLoaded = false;
  private interstitialLoadPromise: Promise<boolean> | null = null;
  private interstitialRetries = 0;
  private interstitialRetryTimer: ReturnType<typeof setTimeout> | null = null;

  private rewardedLoaded = false;
  private rewardedLoadPromise: Promise<boolean> | null = null;
  private rewardedRetries = 0;
  private rewardedRetryTimer: ReturnType<typeof setTimeout> | null = null;

  private fullscreenActive = false;

  constructor(options: UnityAdsControllerOptions) {
    this.plugin = options.plugin;
    this.isNativePlatform = options.isNativePlatform;
    this.logger = options.logger ?? ((msg) => console.log(msg));
    this.gameId = options.gameId ?? UNITY_GAME_ID_ANDROID;
    this.testMode = options.testMode ?? UNITY_TEST_MODE;
    this.bannerPlacement = options.bannerPlacement ?? UNITY_BANNER_PLACEMENT;
    this.interstitialPlacement = options.interstitialPlacement ?? UNITY_INTERSTITIAL_PLACEMENT;
    this.rewardedPlacement = options.rewardedPlacement ?? UNITY_REWARDED_PLACEMENT;
    this.retryDelayMs = options.retryDelayMs ?? LOAD_RETRY_DELAY_MS;
    this.maxLoadRetries = options.maxLoadRetries ?? MAX_LOAD_RETRIES;
    this.showWaitTimeoutMs = options.showWaitTimeoutMs ?? SHOW_WAIT_LOAD_TIMEOUT_MS;
  }

  public isNative(): boolean {
    try {
      return this.isNativePlatform();
    } catch {
      return false;
    }
  }

  public isFullscreenAdActive(): boolean {
    return this.fullscreenActive;
  }

  public isBannerActive(): boolean {
    return this.bannerActive;
  }

  public async initialize(): Promise<boolean> {
    if (!this.isNative()) {
      safeLog(
        this.logger,
        `Web preview no-op: initialize(gameId="${this.gameId}", testMode=${this.testMode})`
      );
      return false;
    }
    if (this.initialized) return true;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        safeLog(
          this.logger,
          `Initializing Unity Ads (gameId="${this.gameId}", testMode=${this.testMode})`
        );
        const res = await this.plugin.initialize({
          gameId: this.gameId,
          testMode: this.testMode,
        });
        this.initialized = Boolean(res?.initialized ?? true);
        safeLog(this.logger, `initialize resolved: initialized=${this.initialized}`);
        if (this.initialized) {
          void this.preloadAll();
          if (this.bannerRequested && !this.bannerActive && !this.bannerInFlightPromise) {
            void this.showBanner(this.bannerActivePlacement ?? this.bannerPlacement);
          }
        }
        return this.initialized;
      } catch (err) {
        safeLog(this.logger, `initialize failed: ${String(err)}`);
        return false;
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  public async preloadAll(): Promise<void> {
    if (!this.isNative()) {
      safeLog(this.logger, 'Web preview no-op: preloadAll()');
      return;
    }
    await Promise.all([this.loadInterstitial(), this.loadRewarded()]);
  }

  public async showBanner(placementId = this.bannerPlacement): Promise<void> {
    this.bannerRequested = true;
    if (!this.isNative()) {
      safeLog(this.logger, `Web preview no-op: showBanner("${placementId}")`);
      return;
    }
    if (this.bannerActive && this.bannerActivePlacement === placementId) {
      return;
    }
    if (this.bannerInFlightPromise && this.bannerActivePlacement === placementId) {
      await this.bannerInFlightPromise;
      return;
    }

    this.bannerActivePlacement = placementId;
    const task = (async () => {
      const ready = await this.initialize();
      if (!ready || !this.bannerRequested || this.bannerActivePlacement !== placementId) {
        return;
      }
      if (this.bannerActive) {
        return;
      }
      try {
        await this.plugin.showBanner({ placementId });
        if (this.bannerRequested && this.bannerActivePlacement === placementId) {
          this.bannerActive = true;
          safeLog(this.logger, `showBanner requested for "${placementId}"`);
        } else {
          // Hidden while native call was in flight
          await this.plugin.hideBanner();
          this.bannerActive = false;
        }
      } catch (err) {
        this.bannerActive = false;
        safeLog(this.logger, `showBanner failed: ${String(err)}`);
      }
    })();

    this.bannerInFlightPromise = task;
    try {
      await task;
    } finally {
      if (this.bannerInFlightPromise === task) {
        this.bannerInFlightPromise = null;
      }
    }
  }

  public async hideBanner(): Promise<void> {
    this.bannerRequested = false;
    this.bannerActive = false;
    this.bannerActivePlacement = null;
    if (!this.isNative()) {
      safeLog(this.logger, 'Web preview no-op: hideBanner()');
      return;
    }
    if (!this.initialized) return;
    try {
      await this.plugin.hideBanner();
    } catch (err) {
      safeLog(this.logger, `hideBanner failed: ${String(err)}`);
    }
  }

  private clearRetryTimer(kind: 'interstitial' | 'rewarded'): void {
    if (kind === 'interstitial' && this.interstitialRetryTimer) {
      clearTimeout(this.interstitialRetryTimer);
      this.interstitialRetryTimer = null;
    } else if (kind === 'rewarded' && this.rewardedRetryTimer) {
      clearTimeout(this.rewardedRetryTimer);
      this.rewardedRetryTimer = null;
    }
  }

  private scheduleRetryLoad(kind: 'interstitial' | 'rewarded', placementId: string): void {
    if (!this.isNative() || this.retryDelayMs <= 0) return;
    if (kind === 'interstitial') {
      if (this.interstitialRetries >= this.maxLoadRetries || this.interstitialRetryTimer) return;
      this.interstitialRetries += 1;
      const delay = this.retryDelayMs * this.interstitialRetries;
      this.interstitialRetryTimer = setTimeout(() => {
        this.interstitialRetryTimer = null;
        if (!this.interstitialLoaded) {
          void this.loadInterstitial(placementId);
        }
      }, delay);
    } else {
      if (this.rewardedRetries >= this.maxLoadRetries || this.rewardedRetryTimer) return;
      this.rewardedRetries += 1;
      const delay = this.retryDelayMs * this.rewardedRetries;
      this.rewardedRetryTimer = setTimeout(() => {
        this.rewardedRetryTimer = null;
        if (!this.rewardedLoaded) {
          void this.loadRewarded(placementId);
        }
      }, delay);
    }
  }

  public async loadInterstitial(placementId = this.interstitialPlacement): Promise<boolean> {
    if (!this.isNative()) {
      safeLog(this.logger, `Web preview no-op: loadInterstitial("${placementId}")`);
      return false;
    }
    if (this.interstitialLoaded) return true;
    if (this.interstitialLoadPromise) return this.interstitialLoadPromise;

    this.clearRetryTimer('interstitial');
    const task = (async () => {
      if (!this.initialized) {
        const ok = await this.initialize();
        if (!ok) return false;
      }
      try {
        const res = await this.plugin.loadInterstitial({ placementId });
        this.interstitialLoaded = Boolean(res?.loaded ?? true);
        if (this.interstitialLoaded) {
          this.interstitialRetries = 0;
          safeLog(this.logger, `Interstitial loaded ("${placementId}")`);
        } else {
          safeLog(
            this.logger,
            `loadInterstitial failed ("${placementId}"): [${res?.errorCode ?? 'UNKNOWN'}] ${res?.error ?? 'No fill'}`
          );
          this.scheduleRetryLoad('interstitial', placementId);
        }
        return this.interstitialLoaded;
      } catch (err) {
        this.interstitialLoaded = false;
        safeLog(this.logger, `loadInterstitial exception ("${placementId}"): ${String(err)}`);
        this.scheduleRetryLoad('interstitial', placementId);
        return false;
      }
    })();

    this.interstitialLoadPromise = task;
    try {
      return await task;
    } finally {
      if (this.interstitialLoadPromise === task) {
        this.interstitialLoadPromise = null;
      }
    }
  }

  public async showInterstitial(
    hooks?: UnityAdsAudioHooks,
    placementId = this.interstitialPlacement
  ): Promise<UnityAdsShowResult> {
    if (!this.isNative()) {
      safeLog(this.logger, `Web preview no-op: showInterstitial("${placementId}")`);
      return { completed: false, skipped: true };
    }
    if (this.fullscreenActive) {
      return { completed: false, skipped: true };
    }

    const ready = await this.initialize();
    if (!ready) return { completed: false, skipped: true };

    if (!this.interstitialLoaded) {
      const loaded = await withTimeout(
        this.loadInterstitial(placementId),
        this.showWaitTimeoutMs,
        false
      );
      if (!loaded) {
        safeLog(this.logger, `showInterstitial skipped — ad not loaded ("${placementId}")`);
        return { completed: false, skipped: true };
      }
    }

    this.fullscreenActive = true;
    hooks?.onBeforeFullscreenAd?.();
    try {
      this.interstitialLoaded = false;
      const result = await this.plugin.showInterstitial({ placementId });
      if (result && !result.completed && result.error) {
        safeLog(
          this.logger,
          `showInterstitial error ("${placementId}"): [${result.errorCode ?? 'UNKNOWN'}] ${result.error}`
        );
      }
      return result ?? { completed: true };
    } catch (err) {
      safeLog(this.logger, `showInterstitial exception ("${placementId}"): ${String(err)}`);
      return { completed: false, skipped: true };
    } finally {
      this.fullscreenActive = false;
      hooks?.onAfterFullscreenAd?.();
      this.interstitialRetries = 0;
      void this.loadInterstitial(placementId);
    }
  }

  public async loadRewarded(placementId = this.rewardedPlacement): Promise<boolean> {
    if (!this.isNative()) {
      safeLog(this.logger, `Web preview no-op: loadRewarded("${placementId}")`);
      return false;
    }
    if (this.rewardedLoaded) return true;
    if (this.rewardedLoadPromise) return this.rewardedLoadPromise;

    this.clearRetryTimer('rewarded');
    const task = (async () => {
      if (!this.initialized) {
        const ok = await this.initialize();
        if (!ok) return false;
      }
      try {
        const res = await this.plugin.loadRewarded({ placementId });
        this.rewardedLoaded = Boolean(res?.loaded ?? true);
        if (this.rewardedLoaded) {
          this.rewardedRetries = 0;
          safeLog(this.logger, `Rewarded loaded ("${placementId}")`);
        } else {
          safeLog(
            this.logger,
            `loadRewarded failed ("${placementId}"): [${res?.errorCode ?? 'UNKNOWN'}] ${res?.error ?? 'No fill'}`
          );
          this.scheduleRetryLoad('rewarded', placementId);
        }
        return this.rewardedLoaded;
      } catch (err) {
        this.rewardedLoaded = false;
        safeLog(this.logger, `loadRewarded exception ("${placementId}"): ${String(err)}`);
        this.scheduleRetryLoad('rewarded', placementId);
        return false;
      }
    })();

    this.rewardedLoadPromise = task;
    try {
      return await task;
    } finally {
      if (this.rewardedLoadPromise === task) {
        this.rewardedLoadPromise = null;
      }
    }
  }

  public async showRewarded(
    hooks?: UnityAdsAudioHooks,
    placementId = this.rewardedPlacement
  ): Promise<UnityAdsShowResult> {
    if (!this.isNative()) {
      safeLog(this.logger, `Web preview no-op: showRewarded("${placementId}")`);
      return { completed: false, skipped: true, rewarded: false };
    }
    if (this.fullscreenActive) {
      return { completed: false, skipped: true, rewarded: false };
    }

    const ready = await this.initialize();
    if (!ready) return { completed: false, skipped: true, rewarded: false };

    if (!this.rewardedLoaded) {
      const loaded = await withTimeout(
        this.loadRewarded(placementId),
        this.showWaitTimeoutMs,
        false
      );
      if (!loaded) {
        safeLog(this.logger, `showRewarded skipped — ad not loaded ("${placementId}")`);
        return { completed: false, skipped: true, rewarded: false };
      }
    }

    this.fullscreenActive = true;
    hooks?.onBeforeFullscreenAd?.();
    try {
      this.rewardedLoaded = false;
      const result = await this.plugin.showRewarded({ placementId });
      if (result && !result.completed && result.error) {
        safeLog(
          this.logger,
          `showRewarded error ("${placementId}"): [${result.errorCode ?? 'UNKNOWN'}] ${result.error}`
        );
      }
      return result ?? { completed: true, rewarded: true };
    } catch (err) {
      safeLog(this.logger, `showRewarded exception ("${placementId}"): ${String(err)}`);
      return { completed: false, skipped: true, rewarded: false };
    } finally {
      this.fullscreenActive = false;
      hooks?.onAfterFullscreenAd?.();
      this.rewardedRetries = 0;
      void this.loadRewarded(placementId);
    }
  }
}

export const unityAds = new UnityAdsController({
  plugin: UnityAds,
  isNativePlatform: () => Capacitor.isNativePlatform(),
});
