#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const UNITY_ADS_DEPENDENCY = "implementation 'com.unity3d.ads:unity-ads:4.22.0'";
const UNITY_ADS_DEPENDENCY_KTS = 'implementation("com.unity3d.ads:unity-ads:4.22.0")';
const PLUGIN_PACKAGE = 'com.sumitdal.undeadmanor';

const UNITY_ADS_PLUGIN_JAVA = `package ${PLUGIN_PACKAGE};

import android.app.Activity;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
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

@CapacitorPlugin(name = "UnityAds")
public class UnityAdsPlugin extends Plugin {
    private BannerView bannerView;
    private boolean initialized = false;

    @PluginMethod
    public void initialize(PluginCall call) {
        String gameId = call.getString("gameId", "800541801");
        boolean testMode = call.getBoolean("testMode", false);

        if (initialized || UnityAds.isInitialized()) {
            initialized = true;
            JSObject ret = new JSObject();
            ret.put("initialized", true);
            call.resolve(ret);
            return;
        }

        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable for UnityAds initialization");
            return;
        }

        UnityAds.initialize(activity.getApplicationContext(), gameId, testMode, new IUnityAdsInitializationListener() {
            @Override
            public void onInitializationComplete() {
                initialized = true;
                JSObject ret = new JSObject();
                ret.put("initialized", true);
                call.resolve(ret);
            }

            @Override
            public void onInitializationFailed(UnityAds.UnityAdsInitializationError error, String message) {
                call.reject("UnityAds init failed [" + error + "]: " + message);
            }
        });
    }

    @PluginMethod
    public void showBanner(PluginCall call) {
        String placementId = call.getString("placementId", "BP_Banner_Android");
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable for banner");
            return;
        }

        activity.runOnUiThread(() -> {
            try {
                removeBannerInternal();

                bannerView = new BannerView(activity, placementId, new UnityBannerSize(320, 50));
                bannerView.setListener(new BannerView.IListener() {
                    @Override
                    public void onBannerLoaded(BannerView bannerAdView) {
                        if (bannerAdView != null) {
                            bannerAdView.setVisibility(View.VISIBLE);
                        }
                    }

                    @Override
                    public void onBannerShown(BannerView bannerAdView) {
                        // no-op
                    }

                    @Override
                    public void onBannerClick(BannerView bannerAdView) {
                        // no-op
                    }

                    @Override
                    public void onBannerFailedToLoad(BannerView bannerAdView, BannerErrorInfo errorInfo) {
                        // Keep UI unobstructed if banner fails offline
                    }

                    @Override
                    public void onBannerLeftApplication(BannerView bannerAdView) {
                        // no-op
                    }
                });

                FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL
                );
                activity.addContentView(bannerView, params);
                bannerView.load();
                call.resolve();
            } catch (Exception e) {
                call.reject("Failed to show banner: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void hideBanner(PluginCall call) {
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

    private void removeBannerInternal() {
        if (bannerView != null) {
            ViewGroup parent = (ViewGroup) bannerView.getParent();
            if (parent != null) {
                parent.removeView(bannerView);
            }
            bannerView.destroy();
            bannerView = null;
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
        UnityAds.load(placementId, new IUnityAdsLoadListener() {
            @Override
            public void onUnityAdsAdLoaded(String id) {
                JSObject ret = new JSObject();
                ret.put("loaded", true);
                call.resolve(ret);
            }

            @Override
            public void onUnityAdsFailedToLoad(String id, UnityAds.UnityAdsLoadError error, String message) {
                JSObject ret = new JSObject();
                ret.put("loaded", false);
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
        if (activity == null) {
            JSObject ret = new JSObject();
            ret.put("completed", false);
            ret.put("skipped", true);
            ret.put("rewarded", false);
            call.resolve(ret);
            return;
        }

        activity.runOnUiThread(() -> UnityAds.show(activity, placementId, new UnityAdsShowOptions(), new IUnityAdsShowListener() {
            @Override
            public void onUnityAdsShowFailure(String id, UnityAds.UnityAdsShowError error, String message) {
                JSObject ret = new JSObject();
                ret.put("completed", false);
                ret.put("skipped", true);
                ret.put("rewarded", false);
                ret.put("error", message);
                call.resolve(ret);
            }

            @Override
            public void onUnityAdsShowStart(String id) {
                // Fullscreen ad displayed
            }

            @Override
            public void onUnityAdsShowClick(String id) {
                // no-op
            }

            @Override
            public void onUnityAdsShowComplete(String id, UnityAds.UnityAdsShowCompletionState state) {
                boolean completed = state == UnityAds.UnityAdsShowCompletionState.COMPLETED;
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
    protected void handleOnDestroy() {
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
    console.log(`  - MainActivity: ${result.mainActivityPath} (${result.activityUpdated ? 'updated' : 'already registered'})`);
    console.log(
      `  - Manifest: ${result.manifestPath} (${
        fs.existsSync(result.manifestPath)
          ? result.manifestUpdated
            ? 'updated (sensorLandscape + internet permissions)'
            : 'already configured'
          : 'not found'
      })`
    );
  } catch (err) {
    console.error(`[setup-unity-ads] Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
