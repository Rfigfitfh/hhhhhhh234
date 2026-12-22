#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const UNITY_ADS_DEPENDENCY = "implementation 'com.unity3d.ads:unity-ads:4.22.0'";
const UNITY_ADS_DEPENDENCY_KTS = 'implementation("com.unity3d.ads:unity-ads:4.22.0")';
const PLUGIN_PACKAGE = 'com.sumitdal.undeadmanor';

const PROGUARD_RULES_BLOCK = `# Unity Ads & Capacitor Bridge Keep Rules
-keep class com.unity3d.services.** { *; }
-keep class com.unity3d.ads.** { *; }
-keep class ${PLUGIN_PACKAGE}.UnityAdsPlugin { *; }
-dontwarn com.unity3d.**
`;

const UNITY_ADS_PLUGIN_JAVA = `package ${PLUGIN_PACKAGE};

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.unity3d.ads.IUnityAdsInitializationListener;
import com.unity3d.ads.IUnityAdsLoadListener;
import com.unity3d.ads.IUnityAdsShowListener;
import com.unity3d.ads.UnityAds;
import com.unity3d.ads.UnityAdsShowOptions;
import com.unity3d.services.banners.BannerErrorInfo;
import com.unity3d.services.banners.BannerView;
import com.unity3d.services.banners.UnityBannerSize;
import java.util.ArrayList;
import java.util.List;

@CapacitorPlugin(name = "UnityAds")
public class UnityAdsPlugin extends Plugin {
    private static final String TAG = "UnityAdsPlugin";
    private static final int BANNER_WIDTH_DP = 320;
    private static final int BANNER_HEIGHT_DP = 50;
    private static final int MAX_BANNER_RETRIES = 3;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final List<PluginCall> pendingInitCalls = new ArrayList<>();

    private FrameLayout bannerContainer;
    private BannerView bannerView;
    private String activeBannerPlacement = null;
    private boolean bannerRequested = false;
    private boolean bannerLoaded = false;
    private boolean bannerLoading = false;
    private int bannerRetryCount = 0;

    private boolean initialized = false;
    private boolean initializing = false;

    private int dpToPx(Activity activity, int dp) {
        DisplayMetrics metrics = activity.getResources().getDisplayMetrics();
        return Math.round(dp * metrics.density);
    }

    private void resolvePendingInitCalls(boolean success, String errorMessage) {
        List<PluginCall> calls;
        synchronized (pendingInitCalls) {
            calls = new ArrayList<>(pendingInitCalls);
            pendingInitCalls.clear();
            initializing = false;
            if (success) {
                initialized = true;
            }
        }
        for (PluginCall pending : calls) {
            if (success) {
                JSObject ret = new JSObject();
                ret.put("initialized", true);
                pending.resolve(ret);
            } else {
                pending.reject(errorMessage);
            }
        }
    }

    @PluginMethod
    public void initialize(PluginCall call) {
        final String gameId = call.getString("gameId", "800541801");
        final boolean testMode = call.getBoolean("testMode", false);

        if (initialized || UnityAds.isInitialized()) {
            initialized = true;
            JSObject ret = new JSObject();
            ret.put("initialized", true);
            call.resolve(ret);
            return;
        }

        final Activity activity = getActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            call.reject("Activity unavailable for UnityAds initialization");
            return;
        }

        synchronized (pendingInitCalls) {
            pendingInitCalls.add(call);
            if (initializing) {
                return;
            }
            initializing = true;
        }

        Log.i(TAG, "Initializing UnityAds gameId=" + gameId + " testMode=" + testMode);
        activity.runOnUiThread(() -> {
            try {
                UnityAds.initialize(
                    activity.getApplicationContext(),
                    gameId,
                    testMode,
                    new IUnityAdsInitializationListener() {
                        @Override
                        public void onInitializationComplete() {
                            Log.i(TAG, "UnityAds initialization complete");
                            resolvePendingInitCalls(true, null);
                            if (bannerRequested && activeBannerPlacement != null) {
                                mainHandler.post(() -> loadAndAttachBanner(activeBannerPlacement));
                            }
                        }

                        @Override
                        public void onInitializationFailed(
                            UnityAds.UnityAdsInitializationError error,
                            String message
                        ) {
                            String fullMsg = "UnityAds init failed [" + error + "]: " + message;
                            Log.e(TAG, fullMsg);
                            resolvePendingInitCalls(false, fullMsg);
                        }
                    }
                );
            } catch (Exception e) {
                String fullMsg = "UnityAds initialize exception: " + e.getMessage();
                Log.e(TAG, fullMsg, e);
                resolvePendingInitCalls(false, fullMsg);
            }
        });
    }

    private void ensureBannerContainer(Activity activity) {
        ViewGroup root = activity.findViewById(android.R.id.content);
        if (root == null) return;

        if (bannerContainer == null || bannerContainer.getParent() == null) {
            bannerContainer = new FrameLayout(activity);
            bannerContainer.setClickable(false);
            bannerContainer.setFocusable(false);
            bannerContainer.setVisibility(View.VISIBLE);

            FrameLayout.LayoutParams containerParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL
            );
            root.addView(bannerContainer, containerParams);

            ViewCompat.setElevation(bannerContainer, 1000f);
            bannerContainer.setTranslationZ(1000f);
            ViewCompat.setOnApplyWindowInsetsListener(bannerContainer, (view, windowInsets) -> {
                Insets navInsets = windowInsets.getInsets(
                    WindowInsetsCompat.Type.navigationBars() | WindowInsetsCompat.Type.displayCutout()
                );
                view.setPadding(navInsets.left, 0, navInsets.right, navInsets.bottom);
                return windowInsets;
            });
            ViewCompat.requestApplyInsets(bannerContainer);
        }

        bannerContainer.setVisibility(View.VISIBLE);
        bannerContainer.bringToFront();
        bannerContainer.requestLayout();
    }

    private void loadAndAttachBanner(String placementId) {
        final Activity activity = getActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            return;
        }
        if (!bannerRequested) {
            return;
        }
        if (!initialized && !UnityAds.isInitialized()) {
            Log.i(TAG, "Deferring banner load until UnityAds initialization finishes: " + placementId);
            return;
        }

        activity.runOnUiThread(() -> {
            try {
                // Avoid destroying an already loading or loaded banner for the same placement
                if (
                    bannerView != null &&
                    placementId.equals(activeBannerPlacement) &&
                    (bannerLoading || bannerLoaded)
                ) {
                    ensureBannerContainer(activity);
                    bannerView.setVisibility(View.VISIBLE);
                    bannerView.bringToFront();
                    bannerContainer.bringToFront();
                    return;
                }

                removeBannerViewOnly();
                ensureBannerContainer(activity);
                if (bannerContainer == null) {
                    Log.e(TAG, "Banner container unavailable (android.R.id.content missing)");
                    return;
                }

                activeBannerPlacement = placementId;
                bannerLoading = true;
                bannerLoaded = false;

                final BannerView nextBanner = new BannerView(
                    activity,
                    placementId,
                    new UnityBannerSize(BANNER_WIDTH_DP, BANNER_HEIGHT_DP)
                );
                bannerView = nextBanner;

                nextBanner.setListener(new BannerView.IListener() {
                    @Override
                    public void onBannerLoaded(BannerView bannerAdView) {
                        activity.runOnUiThread(() -> {
                            if (bannerView != nextBanner || !bannerRequested) {
                                return;
                            }
                            bannerLoading = false;
                            bannerLoaded = true;
                            bannerRetryCount = 0;
                            Log.i(TAG, "Banner loaded: " + placementId);
                            if (bannerContainer != null) {
                                bannerContainer.setVisibility(View.VISIBLE);
                                bannerContainer.bringToFront();
                            }
                            if (bannerAdView != null) {
                                bannerAdView.setVisibility(View.VISIBLE);
                                bannerAdView.bringToFront();
                                bannerAdView.requestLayout();
                                bannerAdView.invalidate();
                            }
                            if (bannerContainer != null) {
                                bannerContainer.requestLayout();
                                bannerContainer.invalidate();
                            }
                        });
                    }

                    @Override
                    public void onBannerShown(BannerView bannerAdView) {
                        activity.runOnUiThread(() -> {
                            if (bannerView != nextBanner) return;
                            Log.i(TAG, "Banner shown: " + placementId);
                            if (bannerContainer != null) {
                                bannerContainer.bringToFront();
                            }
                        });
                    }

                    @Override
                    public void onBannerClick(BannerView bannerAdView) {
                        Log.i(TAG, "Banner clicked: " + placementId);
                    }

                    @Override
                    public void onBannerFailedToLoad(BannerView bannerAdView, BannerErrorInfo errorInfo) {
                        activity.runOnUiThread(() -> {
                            if (bannerView != nextBanner) return;
                            bannerLoading = false;
                            bannerLoaded = false;
                            String code = errorInfo != null && errorInfo.errorCode != null
                                ? errorInfo.errorCode.name()
                                : "UNKNOWN";
                            String msg = errorInfo != null ? errorInfo.errorMessage : "Unknown error";
                            Log.e(TAG, "Banner failed to load (" + placementId + "): [" + code + "] " + msg);
                            if (bannerRequested && bannerRetryCount < MAX_BANNER_RETRIES) {
                                bannerRetryCount++;
                                long delayMs = 3000L * bannerRetryCount;
                                Log.i(TAG, "Retrying banner load in " + delayMs + "ms (attempt " + bannerRetryCount + ")");
                                mainHandler.postDelayed(() -> {
                                    if (bannerRequested && placementId.equals(activeBannerPlacement)) {
                                        loadAndAttachBanner(placementId);
                                    }
                                }, delayMs);
                            }
                        });
                    }

                    @Override
                    public void onBannerLeftApplication(BannerView bannerAdView) {
                        // no-op
                    }
                });

                FrameLayout.LayoutParams bannerParams = new FrameLayout.LayoutParams(
                    dpToPx(activity, BANNER_WIDTH_DP),
                    dpToPx(activity, BANNER_HEIGHT_DP),
                    Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL
                );
                bannerContainer.removeAllViews();
                bannerContainer.addView(nextBanner, bannerParams);
                bannerContainer.bringToFront();
                nextBanner.setVisibility(View.VISIBLE);
                Log.i(TAG, "Loading banner placement=" + placementId);
                nextBanner.load();
            } catch (Exception e) {
                bannerLoading = false;
                bannerLoaded = false;
                Log.e(TAG, "Failed to show banner: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void showBanner(PluginCall call) {
        String placementId = call.getString("placementId", "BP_Banner_Android");
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            call.reject("Activity unavailable for banner");
            return;
        }

        bannerRequested = true;
        if (!placementId.equals(activeBannerPlacement)) {
            bannerRetryCount = 0;
        }
        activeBannerPlacement = placementId;
        loadAndAttachBanner(placementId);
        call.resolve();
    }

    @PluginMethod
    public void hideBanner(PluginCall call) {
        bannerRequested = false;
        bannerRetryCount = 0;
        mainHandler.removeCallbacksAndMessages(null);
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(() -> {
            removeBannerInternal();
            call.resolve();
        });
    }

    private void removeBannerViewOnly() {
        bannerLoading = false;
        bannerLoaded = false;
        if (bannerView != null) {
            ViewGroup parent = (ViewGroup) bannerView.getParent();
            if (parent != null) {
                parent.removeView(bannerView);
            }
            bannerView.destroy();
            bannerView = null;
        }
    }

    private void removeBannerInternal() {
        removeBannerViewOnly();
        activeBannerPlacement = null;
        if (bannerContainer != null) {
            bannerContainer.setVisibility(View.GONE);
            ViewGroup parent = (ViewGroup) bannerContainer.getParent();
            if (parent != null) {
                parent.removeView(bannerContainer);
            }
            bannerContainer = null;
        }
    }

    @PluginMethod
    public void loadInterstitial(PluginCall call) {
        loadAdPlacement(call, call.getString("placementId", "BP_Interstitial_Android"));
    }

    @PluginMethod
    public void loadRewarded(PluginCall call) {
        loadAdPlacement(call, call.getString("placementId", "BP_Rewarded_Android"));
    }

    private void loadAdPlacement(PluginCall call, String placementId) {
        if (!initialized && !UnityAds.isInitialized()) {
            Log.e(TAG, "Cannot load placement before init: " + placementId);
            JSObject ret = new JSObject();
            ret.put("loaded", false);
            ret.put("errorCode", "NOT_INITIALIZED");
            ret.put("error", "UnityAds SDK is not initialized yet");
            call.resolve(ret);
            return;
        }

        Log.i(TAG, "Loading placement: " + placementId);
        UnityAds.load(placementId, new IUnityAdsLoadListener() {
            @Override
            public void onUnityAdsAdLoaded(String id) {
                Log.i(TAG, "Placement loaded: " + id);
                JSObject ret = new JSObject();
                ret.put("loaded", true);
                call.resolve(ret);
            }

            @Override
            public void onUnityAdsFailedToLoad(String id, UnityAds.UnityAdsLoadError error, String message) {
                String code = error != null ? error.name() : "UNKNOWN";
                Log.e(TAG, "Placement failed to load (" + id + "): [" + code + "] " + message);
                JSObject ret = new JSObject();
                ret.put("loaded", false);
                ret.put("errorCode", code);
                ret.put("error", message);
                call.resolve(ret);
            }
        });
    }

    @PluginMethod
    public void showInterstitial(PluginCall call) {
        showAdPlacement(call, call.getString("placementId", "BP_Interstitial_Android"), false);
    }

    @PluginMethod
    public void showRewarded(PluginCall call) {
        showAdPlacement(call, call.getString("placementId", "BP_Rewarded_Android"), true);
    }

    private void showAdPlacement(PluginCall call, String placementId, boolean isRewarded) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            JSObject ret = new JSObject();
            ret.put("completed", false);
            ret.put("skipped", true);
            ret.put("rewarded", false);
            ret.put("errorCode", "NO_ACTIVITY");
            ret.put("error", "Activity unavailable");
            call.resolve(ret);
            return;
        }

        if (!initialized && !UnityAds.isInitialized()) {
            JSObject ret = new JSObject();
            ret.put("completed", false);
            ret.put("skipped", true);
            ret.put("rewarded", false);
            ret.put("errorCode", "NOT_INITIALIZED");
            ret.put("error", "UnityAds SDK is not initialized yet");
            call.resolve(ret);
            return;
        }

        Log.i(TAG, "Showing placement: " + placementId);
        activity.runOnUiThread(() -> UnityAds.show(activity, placementId, new UnityAdsShowOptions(), new IUnityAdsShowListener() {
            @Override
            public void onUnityAdsShowFailure(String id, UnityAds.UnityAdsShowError error, String message) {
                String code = error != null ? error.name() : "UNKNOWN";
                Log.e(TAG, "Placement show failure (" + id + "): [" + code + "] " + message);
                JSObject ret = new JSObject();
                ret.put("completed", false);
                ret.put("skipped", true);
                ret.put("rewarded", false);
                ret.put("errorCode", code);
                ret.put("error", message);
                call.resolve(ret);
            }

            @Override
            public void onUnityAdsShowStart(String id) {
                Log.i(TAG, "Placement show start: " + id);
            }

            @Override
            public void onUnityAdsShowClick(String id) {
                Log.i(TAG, "Placement clicked: " + id);
            }

            @Override
            public void onUnityAdsShowComplete(String id, UnityAds.UnityAdsShowCompletionState state) {
                boolean completed = state == UnityAds.UnityAdsShowCompletionState.COMPLETED;
                Log.i(TAG, "Placement show complete (" + id + "): " + state);
                JSObject ret = new JSObject();
                ret.put("completed", completed);
                ret.put("skipped", state == UnityAds.UnityAdsShowCompletionState.SKIPPED);
                ret.put("rewarded", isRewarded && completed);
                ret.put("state", state != null ? state.name() : "UNKNOWN");
                call.resolve(ret);
            }
        }));
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (bannerRequested && activeBannerPlacement != null && (initialized || UnityAds.isInitialized())) {
            Activity activity = getActivity();
            if (activity != null && !activity.isFinishing()) {
                activity.runOnUiThread(() -> {
                    if (bannerContainer != null && bannerView != null && bannerLoaded) {
                        bannerContainer.setVisibility(View.VISIBLE);
                        bannerContainer.bringToFront();
                        bannerView.setVisibility(View.VISIBLE);
                        bannerView.bringToFront();
                    } else if (!bannerLoading) {
                        loadAndAttachBanner(activeBannerPlacement);
                    }
                });
            }
        }
    }

    @Override
    protected void handleOnDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        removeBannerInternal();
        super.handleOnDestroy();
    }
}
`;

export function patchGradleDependencies(gradlePath) {
  let content = fs.readFileSync(gradlePath, 'utf8');
  const isKts = gradlePath.endsWith('.kts');
  const depLine = isKts ? UNITY_ADS_DEPENDENCY_KTS : UNITY_ADS_DEPENDENCY;

  if (content.includes('com.unity3d.ads:unity-ads:')) {
    return false;
  }

  const depRegex = /(dependencies\s*\{)/;
  if (!depRegex.test(content)) {
    throw new Error(`Could not find dependencies { } block in ${gradlePath}`);
  }

  content = content.replace(depRegex, `$1\n    ${depLine}`);
  fs.writeFileSync(gradlePath, content, 'utf8');
  return true;
}

export function writeUnityAdsPlugin(androidRoot) {
  const packageDir = path.join(
    androidRoot,
    'app',
    'src',
    'main',
    'java',
    ...PLUGIN_PACKAGE.split('.')
  );
  fs.mkdirSync(packageDir, { recursive: true });
  const targetFile = path.join(packageDir, 'UnityAdsPlugin.java');
  fs.writeFileSync(targetFile, UNITY_ADS_PLUGIN_JAVA, 'utf8');
  return targetFile;
}

export function patchProguardRules(androidRoot) {
  const proguardPath = path.join(androidRoot, 'app', 'proguard-rules.pro');
  if (fs.existsSync(proguardPath)) {
    const existing = fs.readFileSync(proguardPath, 'utf8');
    if (existing.includes('com.unity3d.services.**')) {
      return false;
    }
    fs.writeFileSync(proguardPath, `${existing.trimEnd()}\n\n${PROGUARD_RULES_BLOCK}`, 'utf8');
    return true;
  }
  fs.writeFileSync(proguardPath, PROGUARD_RULES_BLOCK, 'utf8');
  return true;
}

export function findMainActivity(javaRoot) {
  if (!fs.existsSync(javaRoot)) return null;
  const entries = fs.readdirSync(javaRoot, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(javaRoot, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(full);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java') {
      return full;
    }
  }
  return null;
}

export function patchMainActivity(mainActivityPath) {
  let content = fs.readFileSync(mainActivityPath, 'utf8');
  if (content.includes('registerPlugin(UnityAdsPlugin.class)')) {
    return false;
  }

  const packageMatch = content.match(/^package\s+([\w.]+);/m);
  const currentPackage = packageMatch ? packageMatch[1] : '';

  if (currentPackage !== PLUGIN_PACKAGE && !content.includes(`import ${PLUGIN_PACKAGE}.UnityAdsPlugin;`)) {
    if (packageMatch) {
      content = content.replace(
        packageMatch[0],
        `${packageMatch[0]}\n\nimport ${PLUGIN_PACKAGE}.UnityAdsPlugin;`
      );
    }
  }

  if (!content.includes('import android.os.Bundle;')) {
    const afterPkg = content.match(/^package\s+[\w.]+;\s*/m);
    if (afterPkg) {
      content = content.replace(
        afterPkg[0],
        `${afterPkg[0]}import android.os.Bundle;\n`
      );
    }
  }

  if (/public\s+void\s+onCreate\s*\(\s*Bundle\s+savedInstanceState\s*\)/.test(content)) {
    content = content.replace(
      /(super\.onCreate\s*\(\s*savedInstanceState\s*\)\s*;)/,
      'registerPlugin(UnityAdsPlugin.class);\n        $1'
    );
  } else {
    content = content.replace(
      /(public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{)/,
      `$1\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        registerPlugin(UnityAdsPlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n`
    );
  }

  fs.writeFileSync(mainActivityPath, content, 'utf8');
  return true;
}

export function patchAndroidManifest(manifestPath) {
  let content = fs.readFileSync(manifestPath, 'utf8');
  let changed = false;

  const requiredPermissions = [
    'android.permission.INTERNET',
    'android.permission.ACCESS_NETWORK_STATE',
    'com.google.android.gms.permission.AD_ID',
  ];

  const missingPermLines = requiredPermissions
    .filter((perm) => !content.includes(`android:name="${perm}"`))
    .map((perm) => `    <uses-permission android:name="${perm}" />`);

  if (missingPermLines.length > 0) {
    if (/<application\b/.test(content)) {
      content = content.replace(
        /<application\b/,
        `${missingPermLines.join('\n')}\n\n    <application`
      );
      changed = true;
    } else if (/<\/manifest>/.test(content)) {
      content = content.replace(
        /<\/manifest>/,
        `${missingPermLines.join('\n')}\n</manifest>`
      );
      changed = true;
    }
  }

  // Match the opening <activity ...> tag that hosts MainActivity
  const activityRegex = /<activity\b[^>]*android:name="[^"]*\.?MainActivity"[^>]*>/;
  const match = content.match(activityRegex);
  if (match) {
    const tag = match[0];
    let nextTag = tag;
    if (/android:screenOrientation="[^"]*"/.test(tag)) {
      nextTag = tag.replace(
        /android:screenOrientation="[^"]*"/,
        'android:screenOrientation="sensorLandscape"'
      );
    } else {
      nextTag = tag.replace(
        /<activity\b/,
        '<activity\n            android:screenOrientation="sensorLandscape"'
      );
    }
    if (nextTag !== tag) {
      content = content.replace(tag, nextTag);
      changed = true;
    }
  }

  if (changed) {
    fs.writeFileSync(manifestPath, content, 'utf8');
  }
  return changed;
}

export function setupUnityAds(projectRoot = process.cwd()) {
  const androidRoot = path.join(projectRoot, 'android');
  if (!fs.existsSync(androidRoot)) {
    throw new Error(
      `Missing android/ directory at ${androidRoot}. Run "npx cap add android" first.`
    );
  }

  const groovyGradle = path.join(androidRoot, 'app', 'build.gradle');
  const ktsGradle = path.join(androidRoot, 'app', 'build.gradle.kts');
  const gradlePath = fs.existsSync(groovyGradle)
    ? groovyGradle
    : fs.existsSync(ktsGradle)
      ? ktsGradle
      : null;
  if (!gradlePath) {
    throw new Error(`Could not find android/app/build.gradle(.kts) under ${androidRoot}`);
  }

  const gradleUpdated = patchGradleDependencies(gradlePath);
  const pluginPath = writeUnityAdsPlugin(androidRoot);
  const proguardUpdated = patchProguardRules(androidRoot);

  const javaRoot = path.join(androidRoot, 'app', 'src', 'main', 'java');
  const mainActivityPath = findMainActivity(javaRoot);
  if (!mainActivityPath) {
    throw new Error(`Could not find MainActivity.java under ${javaRoot}`);
  }
  const activityUpdated = patchMainActivity(mainActivityPath);

  const manifestPath = path.join(androidRoot, 'app', 'src', 'main', 'AndroidManifest.xml');
  const manifestUpdated = fs.existsSync(manifestPath)
    ? patchAndroidManifest(manifestPath)
    : false;

  return {
    gradlePath,
    gradleUpdated,
    pluginPath,
    proguardUpdated,
    mainActivityPath,
    activityUpdated,
    manifestPath,
    manifestUpdated,
  };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isDirectRun) {
  try {
    const result = setupUnityAds(process.cwd());
    console.log('[setup-unity-ads] Complete:');
    console.log(`  - Gradle: ${result.gradlePath} (${result.gradleUpdated ? 'updated' : 'already configured'})`);
    console.log(`  - Plugin: ${result.pluginPath} (written)`);
    console.log(`  - ProGuard: ${result.proguardUpdated ? 'updated' : 'already configured'}`);
    console.log(`  - MainActivity: ${result.mainActivityPath} (${result.activityUpdated ? 'updated' : 'already registered'})`);
    console.log(
      `  - Manifest: ${result.manifestPath} (${
        fs.existsSync(result.manifestPath)
          ? result.manifestUpdated
            ? 'updated (sensorLandscape + internet + AD_ID permissions)'
            : 'already configured'
          : 'not found'
      })`
    );
  } catch (err) {
    console.error(`[setup-unity-ads] Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
