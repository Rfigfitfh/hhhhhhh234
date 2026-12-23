import { Capacitor } from '@capacitor/core';

export const UNITY_GAME_ID_ANDROID = '800541801';
export const UNITY_TEST_MODE = false;
export const UNITY_BANNER_PLACEMENT = 'BP_Banner_Android';
export const UNITY_INTERSTITIAL_PLACEMENT = 'BP_Interstitial_Android';
export const UNITY_REWARDED_PLACEMENT = 'BP_Rewarded_Android';
export const INTERSTITIAL_COOLDOWN_MS = 60_000;

export interface UnityAdsInitOptions {
  gameId: string;
  testMode: boolean;
}

export interface UnityAdsPlacementOptions {
  placementId: string;
}

export interface UnityAdsBannerOptions extends UnityAdsPlacementOptions {
  position: 'bottom';
}

export interface UnityAdsLoadResult {
  loaded?: boolean;
  error?: string;
  errorCode?: string;
}

export interface UnityAdsShowResult {
  completed?: boolean;
  skipped?: boolean;
  rewarded?: boolean;
  error?: string;
  errorCode?: string;
}

export interface UnityAdsNativePlugin {
  initialize(options: UnityAdsInitOptions): Promise<{ initialized?: boolean; error?: string }>;
  showBanner(options: UnityAdsBannerOptions): Promise<void>;
  hideBanner(): Promise<void>;
  loadInterstitial?(options: UnityAdsPlacementOptions): Promise<UnityAdsLoadResult>;
  showInterstitial(options: UnityAdsPlacementOptions): Promise<UnityAdsShowResult>;
  loadRewarded?(options: UnityAdsPlacementOptions): Promise<UnityAdsLoadResult>;
  showRewarded(options: UnityAdsPlacementOptions): Promise<UnityAdsShowResult>;
}

export interface RewardedAdCallbacks {
  onReward: () => void;
  onClose?: () => void;
}

export interface UnityAdsServiceOptions {
  plugin?: () => UnityAdsNativePlugin | undefined;
  isNativePlatform?: () => boolean;
  now?: () => number;
  logger?: (message: string) => void;
  interstitialCooldownMs?: number;
}

function getCapacitorUnityAdsPlugin(): UnityAdsNativePlugin | undefined {
  const cap = Capacitor as unknown as {
    Plugins?: Record<string, UnityAdsNativePlugin | undefined>;
  };
  return cap.Plugins?.UnityAds;
}

function defaultIsNativePlatform(): boolean {
  try {
    return typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export class UnityAdsService {
  private readonly getPlugin: () => UnityAdsNativePlugin | undefined;
  private readonly isNativePlatform: () => boolean;
  private readonly now: () => number;
  private readonly logger: (message: string) => void;
  private readonly interstitialCooldownMs: number;

  private initialized = false;
  private initPromise: Promise<boolean> | null = null;
  private bannerVisible = false;
  private bannerInFlight: Promise<void> | null = null;
  private lastInterstitialAt = -Infinity;
  private fullscreenInFlight = false;

  constructor(options: UnityAdsServiceOptions = {}) {
    this.getPlugin = options.plugin ?? getCapacitorUnityAdsPlugin;
    this.isNativePlatform = options.isNativePlatform ?? defaultIsNativePlatform;
    this.now = options.now ?? (() => Date.now());
    this.logger = options.logger ?? ((msg: string) => console.info(`[UnityAds] ${msg}`));
    this.interstitialCooldownMs = options.interstitialCooldownMs ?? INTERSTITIAL_COOLDOWN_MS;
  }

  private resolveNativePlugin(): UnityAdsNativePlugin | null {
    if (!this.isNativePlatform()) {
      return null;
    }
    const plugin = this.getPlugin();
    if (!plugin) {
      this.logger('Native UnityAds plugin is not registered.');
      return null;
    }
    return plugin;
  }

  public async initUnityAds(): Promise<boolean> {
    if (this.initialized) return true;
    if (this.initPromise) return this.initPromise;

    const plugin = this.resolveNativePlugin();
    if (!plugin) {
      this.logger('Web preview detected; skipping Unity Ads initialization.');
      return false;
    }

    this.initPromise = (async () => {
      try {
        const result = await plugin.initialize({
          gameId: UNITY_GAME_ID_ANDROID,
          testMode: UNITY_TEST_MODE,
        });
        this.initialized = result?.initialized !== false;
        if (!this.initialized && result?.error) {
          this.logger(`Initialization failed: ${result.error}`);
        }
        return this.initialized;
      } catch (err) {
        this.logger(`Initialization error: ${err instanceof Error ? err.message : String(err)}`);
        return false;
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  public async showBanner(): Promise<void> {
    if (this.bannerVisible) return;
    if (this.bannerInFlight) return this.bannerInFlight;

    const plugin = this.resolveNativePlugin();
    if (!plugin) {
      this.logger(`Web preview no-op: showBanner(${UNITY_BANNER_PLACEMENT})`);
      return;
    }

    this.bannerInFlight = (async () => {
      try {
        const ready = await this.initUnityAds();
        if (!ready) return;
        await plugin.showBanner({
          placementId: UNITY_BANNER_PLACEMENT,
          position: 'bottom',
        });
        this.bannerVisible = true;
      } catch (err) {
        this.logger(`Banner show error: ${err instanceof Error ? err.message : String(err)}`);
      } finally {
        this.bannerInFlight = null;
      }
    })();

    return this.bannerInFlight;
  }

  public async hideBanner(): Promise<void> {
    const plugin = this.resolveNativePlugin();
    this.bannerVisible = false;
    if (!plugin) {
      return;
    }

    try {
      await plugin.hideBanner();
    } catch (err) {
      this.logger(`Banner hide error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  public getInterstitialCooldownRemainingMs(): number {
    const elapsed = this.now() - this.lastInterstitialAt;
    return Math.max(0, this.interstitialCooldownMs - elapsed);
  }

  public async showInterstitial(): Promise<boolean> {
    if (this.fullscreenInFlight) return false;

    const remaining = this.getInterstitialCooldownRemainingMs();
    if (remaining > 0) {
      this.logger(`Interstitial skipped (cooldown ${Math.ceil(remaining / 1000)}s remaining).`);
      return false;
    }

    const plugin = this.resolveNativePlugin();
    if (!plugin) {
      this.logger(`Web preview no-op: showInterstitial(${UNITY_INTERSTITIAL_PLACEMENT})`);
      return false;
    }

    this.fullscreenInFlight = true;
    try {
      const ready = await this.initUnityAds();
      if (!ready) return false;

      if (plugin.loadInterstitial) {
        const loadResult = await plugin.loadInterstitial({
          placementId: UNITY_INTERSTITIAL_PLACEMENT,
        });
        if (loadResult?.loaded === false) {
          this.logger(
            `Interstitial load failed [${loadResult.errorCode ?? 'ERROR'}]: ${loadResult.error ?? 'unavailable'}`
          );
          return false;
        }
      }

      const showResult = await plugin.showInterstitial({
        placementId: UNITY_INTERSTITIAL_PLACEMENT,
      });

      if (showResult?.error) {
        this.logger(
          `Interstitial show failed [${showResult.errorCode ?? 'ERROR'}]: ${showResult.error}`
        );
        return false;
      }

      this.lastInterstitialAt = this.now();
      return showResult?.completed !== false;
    } catch (err) {
      this.logger(`Interstitial error: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    } finally {
      this.fullscreenInFlight = false;
    }
  }

  public async showRewarded(callbacks: RewardedAdCallbacks): Promise<boolean> {
    if (this.fullscreenInFlight) {
      callbacks.onClose?.();
      return false;
    }

    const plugin = this.resolveNativePlugin();
    if (!plugin) {
      this.logger(`Web preview no-op: showRewarded(${UNITY_REWARDED_PLACEMENT})`);
      callbacks.onClose?.();
      return false;
    }

    this.fullscreenInFlight = true;
    let granted = false;
    try {
      const ready = await this.initUnityAds();
      if (!ready) return false;

      if (plugin.loadRewarded) {
        const loadResult = await plugin.loadRewarded({
          placementId: UNITY_REWARDED_PLACEMENT,
        });
        if (loadResult?.loaded === false) {
          this.logger(
            `Rewarded load failed [${loadResult.errorCode ?? 'ERROR'}]: ${loadResult.error ?? 'unavailable'}`
          );
          return false;
        }
      }

      const showResult = await plugin.showRewarded({
        placementId: UNITY_REWARDED_PLACEMENT,
      });

      if (showResult?.error) {
        this.logger(
          `Rewarded show failed [${showResult.errorCode ?? 'ERROR'}]: ${showResult.error}`
        );
        return false;
      }

      granted =
        !showResult?.skipped && (showResult?.rewarded === true || showResult?.completed === true);

      if (granted) {
        callbacks.onReward();
      }
      return granted;
    } catch (err) {
      this.logger(`Rewarded error: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    } finally {
      this.fullscreenInFlight = false;
      callbacks.onClose?.();
    }
  }
}

export const unityAdsService = new UnityAdsService();

export function initUnityAds(): Promise<boolean> {
  return unityAdsService.initUnityAds();
}

export function showBanner(): Promise<void> {
  return unityAdsService.showBanner();
}

export function hideBanner(): Promise<void> {
  return unityAdsService.hideBanner();
}

export function showInterstitial(): Promise<boolean> {
  return unityAdsService.showInterstitial();
}

export function showRewarded(callbacks: RewardedAdCallbacks): Promise<boolean> {
  return unityAdsService.showRewarded(callbacks);
}
