import { Capacitor, registerPlugin } from '@capacitor/core';

export const UNITY_GAME_ID_ANDROID = '800541801';
export const UNITY_BANNER_PLACEMENT = 'BP_Banner_Android';
export const UNITY_INTERSTITIAL_PLACEMENT = 'BP_Interstitial_Android';
export const UNITY_REWARDED_PLACEMENT = 'BP_Rewarded_Android';
export const UNITY_TEST_MODE = false;

export interface UnityAdsInitializeOptions {
  gameId: string;
  testMode: boolean;
}

export interface UnityAdsPlacementOptions {
  placementId: string;
}

export interface UnityAdsShowResult {
  completed: boolean;
  skipped?: boolean;
  rewarded?: boolean;
  state?: string;
}

export interface UnityAdsNativePlugin {
  initialize(options: UnityAdsInitializeOptions): Promise<{ initialized: boolean }>;
  showBanner(options: UnityAdsPlacementOptions): Promise<void>;
  hideBanner(): Promise<void>;
  loadInterstitial(options: UnityAdsPlacementOptions): Promise<{ loaded: boolean }>;
  showInterstitial(options: UnityAdsPlacementOptions): Promise<UnityAdsShowResult>;
  loadRewarded(options: UnityAdsPlacementOptions): Promise<{ loaded: boolean }>;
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
}

export const UnityAds = registerPlugin<UnityAdsNativePlugin>('UnityAds');

function safeLog(logger: (message: string) => void, message: string): void {
  logger(`[UnityAds] ${message}`);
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

  private initialized = false;
  private initPromise: Promise<boolean> | null = null;
  private bannerRequested = false;
  private interstitialLoaded = false;
  private rewardedLoaded = false;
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
        const res = await this.plugin.initialize({
          gameId: this.gameId,
          testMode: this.testMode,
        });
        this.initialized = Boolean(res?.initialized ?? true);
        if (this.initialized) {
          void this.preloadAll();
          if (this.bannerRequested) {
            await this.showBanner();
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
    const ready = await this.initialize();
    if (!ready || !this.bannerRequested) return;
    try {
      await this.plugin.showBanner({ placementId });
    } catch (err) {
      safeLog(this.logger, `showBanner failed: ${String(err)}`);
    }
  }

  public async hideBanner(): Promise<void> {
    this.bannerRequested = false;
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

  public async loadInterstitial(placementId = this.interstitialPlacement): Promise<boolean> {
    if (!this.isNative()) {
      safeLog(this.logger, `Web preview no-op: loadInterstitial("${placementId}")`);
      return false;
    }
    if (!this.initialized) {
      const ok = await this.initialize();
      if (!ok) return false;
    }
    try {
      const res = await this.plugin.loadInterstitial({ placementId });
      this.interstitialLoaded = Boolean(res?.loaded ?? true);
      return this.interstitialLoaded;
    } catch (err) {
      this.interstitialLoaded = false;
      safeLog(this.logger, `loadInterstitial failed: ${String(err)}`);
      return false;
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
      const loaded = await this.loadInterstitial(placementId);
      if (!loaded) {
        return { completed: false, skipped: true };
      }
    }

    this.fullscreenActive = true;
    hooks?.onBeforeFullscreenAd?.();
    try {
      this.interstitialLoaded = false;
      const result = await this.plugin.showInterstitial({ placementId });
      return result ?? { completed: true };
    } catch (err) {
      safeLog(this.logger, `showInterstitial failed: ${String(err)}`);
      return { completed: false, skipped: true };
    } finally {
      this.fullscreenActive = false;
      hooks?.onAfterFullscreenAd?.();
      void this.loadInterstitial(placementId);
    }
  }

  public async loadRewarded(placementId = this.rewardedPlacement): Promise<boolean> {
    if (!this.isNative()) {
      safeLog(this.logger, `Web preview no-op: loadRewarded("${placementId}")`);
      return false;
    }
    if (!this.initialized) {
      const ok = await this.initialize();
      if (!ok) return false;
    }
    try {
      const res = await this.plugin.loadRewarded({ placementId });
      this.rewardedLoaded = Boolean(res?.loaded ?? true);
      return this.rewardedLoaded;
    } catch (err) {
      this.rewardedLoaded = false;
      safeLog(this.logger, `loadRewarded failed: ${String(err)}`);
      return false;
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
      const loaded = await this.loadRewarded(placementId);
      if (!loaded) {
        return { completed: false, skipped: true, rewarded: false };
      }
    }

    this.fullscreenActive = true;
    hooks?.onBeforeFullscreenAd?.();
    try {
      this.rewardedLoaded = false;
      const result = await this.plugin.showRewarded({ placementId });
      return result ?? { completed: true, rewarded: true };
    } catch (err) {
      safeLog(this.logger, `showRewarded failed: ${String(err)}`);
      return { completed: false, skipped: true, rewarded: false };
    } finally {
      this.fullscreenActive = false;
      hooks?.onAfterFullscreenAd?.();
      void this.loadRewarded(placementId);
    }
  }
}

export const unityAds = new UnityAdsController({
  plugin: UnityAds,
  isNativePlatform: () => Capacitor.isNativePlatform(),
});
