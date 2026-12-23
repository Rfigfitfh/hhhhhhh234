import { useCallback, useEffect, useRef, useState } from 'react';
import { CutsceneOverlay } from './components/CutsceneOverlay';
import { GameHUD } from './components/GameHUD';
import { GameModals } from './components/GameModals';
import { LoadingScreen } from './components/LoadingScreen';
import { OfflineOverlay } from './components/OfflineOverlay';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { TouchLayoutEditor } from './components/TouchLayoutEditor';
import { HollowHouseEngine } from './game/HollowHouseEngine';
import { ROOM_LABELS } from './game/houseLayout';
import {
  createInitialLocks,
  createInitialTrainEscape,
  createInitialYardGate,
  MAX_THROWABLES,
  TRANQ_MAX_AMMO,
} from './game/rules';
import {
  isSyntheticMouseMove,
  isTouchFirstMobileOrTablet,
  readBrowserDetectionEnv,
  shouldEnableTouchOnTouchStart,
} from './game/inputDetection';
import { GameSettings, loadSettings, saveSettings } from './game/settings';
import {
  loadTouchLayout,
  saveTouchLayout,
  TouchLayoutConfig,
} from './game/touchLayout';
import { GameHudState } from './game/types';
import {
  hideBanner,
  initUnityAds,
  showBanner,
  showInterstitial,
  showRewarded,
} from './services/unityAds';
import { useMenuRemoteNavigation } from './hooks/useMenuRemoteNavigation';

const INITIAL_HUD: GameHudState = {
  phase: 'loading',
  loadingProgress: 0,
  loadingLabel: 'Initializing estate...',
  cutsceneStage: 'done',
  cutsceneBlink: 0,
  cutsceneSubtitle: '',
  caughtBlink: 0,
  escapeSubtitle: '',
  heartbeatPulse: 0,
  undergroundKilledToday: false,
  outcome: 'none',
  escapeRoute: null,
  day: 1,
  maxDays: 5,
  heldItem: null,
  heldThrowable: null,
  throwableCount: 0,
  maxThrowables: MAX_THROWABLES,
  hasTranquilizer: false,
  tranquilizerEquipped: false,
  dartAmmo: 0,
  maxDartAmmo: TRANQ_MAX_AMMO,
  zombieStunSeconds: 0,
  undergroundStunSeconds: 0,
  gunCabinetUnlocked: false,
  guardDogAlive: true,
  guardDogBarking: false,
  isEnraged: false,
  isCrouching: false,
  isSprinting: false,
  isHiding: false,
  hidingLabel: '',
  zombieSearchingNearby: false,
  currentRoomLabel: ROOM_LABELS.master_bedroom,
  noiseLevel: 0,
  stalkerProximity: 0,
  stalkerState: 'PATROL',
  zombieAnim: 'idle',
  zombieSpawnRoom: ROOM_LABELS.zombie_bedroom,
  locks: createInitialLocks(),
  trainEscape: createInitialTrainEscape(),
  yardGate: createInitialYardGate(),
  basementPlanksRemaining: 1,
  prompt: null,
  elapsedSeconds: 0,
  pointerLocked: false,
  statusMessage: null,
  bookOpen: false,
  clueNoteOpen: false,
  activeClueKind: 'basement',
  activeClueText: '',
  startRoomUnlocked: false,
  keypadOpen: false,
  keypadUnlocked: false,
  switchPuzzleCount: 0,
  switchPuzzleSolved: false,
  ghostRequestActive: false,
  ghostQuestDone: false,
  basementSecretUnlocked: false,
  difficulty: 'easy',
  controlMode: 'auto',
  detectedInput: 'pc',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HollowHouseEngine | null>(null);
  const lastTouchMsRef = useRef(0);

  const [hud, setHud] = useState<GameHudState>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [autoShowTouch, setAutoShowTouch] = useState<boolean>(() =>
    isTouchFirstMobileOrTablet(readBrowserDetectionEnv())
  );
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [touchLayout, setTouchLayout] = useState<TouchLayoutConfig>(() => loadTouchLayout());
  const [editorOpen, setEditorOpen] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [stillOfflineHint, setStillOfflineHint] = useState(false);

  useEffect(() => {
    const syncFromDeviceEnv = () => {
      setAutoShowTouch(isTouchFirstMobileOrTablet(readBrowserDetectionEnv()));
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      lastTouchMsRef.current = performance.now();
      if (shouldEnableTouchOnTouchStart(readBrowserDetectionEnv())) {
        setAutoShowTouch(true);
      }
    };

    const onKeyDown = () => {
      setAutoShowTouch(false);
    };

    const onMouseMove = (e: MouseEvent) => {
      const caps = (e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } })
        .sourceCapabilities;
      if (
        isSyntheticMouseMove(
          performance.now(),
          lastTouchMsRef.current,
          Boolean(caps?.firesTouchEvents)
        )
      ) {
        return;
      }
      if (e.movementX !== 0 || e.movementY !== 0) {
        setAutoShowTouch(false);
      }
    };

    const onGamepadConnected = () => {
      setAutoShowTouch(false);
    };

    let coarseQuery: MediaQueryList | null = null;
    try {
      coarseQuery = window.matchMedia?.('(pointer: coarse)') ?? null;
      coarseQuery?.addEventListener?.('change', syncFromDeviceEnv);
    } catch {
      coarseQuery = null;
    }

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('gamepadconnected', onGamepadConnected);

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('gamepadconnected', onGamepadConnected);
      coarseQuery?.removeEventListener?.('change', syncFromDeviceEnv);
    };
  }, []);

  useEffect(() => {
    if (hud.detectedInput === 'gamepad' || hud.detectedInput === 'fire_tv') {
      setAutoShowTouch(false);
    }
  }, [hud.detectedInput]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setStillOfflineHint(false);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setStillOfflineHint(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    setIsOnline(navigator.onLine);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setOfflineBlocked(!isOnline);
  }, [isOnline]);

  useEffect(() => {
    void initUnityAds();
  }, []);

  useEffect(() => {
    if (isOnline && (hud.phase === 'title' || hud.phase === 'gameover')) {
      void showBanner();
    } else {
      void hideBanner();
    }
  }, [hud.phase, isOnline]);

  useEffect(() => {
    if (!isOnline || hud.phase !== 'gameover') return;
    if (hud.outcome === 'escaped') {
      void showInterstitial();
      return;
    }
    if (hud.outcome === 'captured') {
      const timer = window.setTimeout(() => {
        void showInterstitial();
      }, 1000);
      return () => {
        window.clearTimeout(timer);
      };
    }
  }, [hud.phase, hud.outcome, isOnline]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const params = new URLSearchParams(window.location.search);
    const autoStartImmediately = params.get('autostart') === '1';

    document.body.dataset.state = 'loading';
    const engine = new HollowHouseEngine(
      el,
      (nextHud) => {
        setHud(nextHud);
      },
      {
        autoStartImmediately,
        initialSettings: loadSettings(),
      }
    );
    engineRef.current = engine;
    engine.setOfflineBlocked(!navigator.onLine);
    engine.setTouchLookSensitivity(loadTouchLayout().lookSensitivity);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setTouchLookSensitivity(touchLayout.lookSensitivity);
  }, [touchLayout.lookSensitivity]);

  const handleChangeSettings = useCallback((next: GameSettings) => {
    const saved = saveSettings(next);
    setSettings(saved);
    engineRef.current?.applySettings(saved);
  }, []);

  const handleSaveTouchLayout = useCallback((next: TouchLayoutConfig) => {
    const saved = saveTouchLayout(next);
    setTouchLayout(saved);
    engineRef.current?.setTouchLookSensitivity(saved.lookSensitivity);
    setEditorOpen(false);
  }, []);

  const handleToggleMute = useCallback(() => {
    if (!engineRef.current) return;
    setMuted(engineRef.current.toggleMute());
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && !e.repeat) {
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleToggleMute]);

  const handleStart = useCallback(() => {
    engineRef.current?.startNewGame();
  }, []);

  const handleRestart = useCallback(() => {
    if (hud.phase === 'gameover' && hud.outcome !== 'escaped') {
      void showInterstitial().finally(() => {
        engineRef.current?.startNewGame();
      });
      return;
    }
    engineRef.current?.startNewGame();
  }, [hud.phase, hud.outcome]);

  const handleWatchAdForHint = useCallback(() => {
    void showRewarded({
      onReward: () => {
        engineRef.current?.grantHint();
        engineRef.current?.resumeGame();
      },
    });
  }, []);

  const handleWatchAdToRevive = useCallback(() => {
    void showRewarded({
      onReward: () => {
        engineRef.current?.revivePlayer();
      },
    });
  }, []);

  const handleSkipCutscene = useCallback(() => {
    engineRef.current?.skipCutscene();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

  const handlePause = useCallback(() => {
    if (hud.phase === 'paused') {
      engineRef.current?.resumeGame();
    } else {
      engineRef.current?.pauseGame();
    }
  }, [hud.phase]);

  const handleMainMenu = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleRetryConnection = useCallback(() => {
    const online = typeof navigator === 'undefined' ? true : navigator.onLine;
    setIsOnline(online);
    setStillOfflineHint(!online);
  }, []);

  const menuOverlayOpen =
    editorOpen ||
    hud.phase === 'paused' ||
    hud.phase === 'gameover' ||
    (hud.phase === 'playing' && (hud.bookOpen || hud.clueNoteOpen || hud.keypadOpen));

  useMenuRemoteNavigation({
    enabled: menuOverlayOpen,
    onBack: editorOpen
      ? () => setEditorOpen(false)
      : hud.phase === 'paused'
        ? handleResume
        : hud.phase === 'gameover'
          ? handleMainMenu
          : hud.phase === 'playing' && hud.bookOpen
            ? () => engineRef.current?.closeBookOfEscape()
            : hud.phase === 'playing' && hud.keypadOpen
              ? () => engineRef.current?.closeKeypad()
              : hud.phase === 'playing' && hud.clueNoteOpen
                ? () => engineRef.current?.closeClueNote()
                : undefined,
  });

  const showTouchControls = hud.phase === 'playing' && autoShowTouch;

  const touchUseLabel = hud.isHiding
    ? 'Exit'
    : hud.prompt?.label.toLowerCase().includes('hide')
      ? 'Hide'
      : 'Use';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#040710] select-none">
      {/* Isolated WebGL Canvas Mount */}
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {hud.phase === 'loading' && (
        <LoadingScreen progress={hud.loadingProgress} label={hud.loadingLabel} />
      )}

      {hud.phase === 'title' && (
        <TitleScreen
          onStart={handleStart}
          settings={settings}
          onChangeSettings={handleChangeSettings}
          onOpenCustomizeControls={() => setEditorOpen(true)}
          detectedInput={hud.detectedInput}
        />
      )}

      {hud.phase === 'cutscene' && (
        <CutsceneOverlay
          stage={hud.cutsceneStage}
          blink={hud.cutsceneBlink}
          subtitle={hud.cutsceneSubtitle}
          onSkip={handleSkipCutscene}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'caught') && (
        <GameHUD
          hud={hud}
          muted={muted}
          touchActive={showTouchControls}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onToggleTranquilizer={() => engineRef.current?.toggleTranquilizerEquip()}
          onThrow={() => engineRef.current?.throwDistraction()}
          onRequestLock={() => engineRef.current?.requestPointerLock()}
        />
      )}

      {showTouchControls && !editorOpen && (
        <TouchControls
          layout={touchLayout}
          onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onLookDelta={(dx, dy) => engineRef.current?.addTouchLook(dx, dy)}
          onLookStick={(x, y) => engineRef.current?.setTouchLookStick(x, y)}
          onSprintToggle={() => engineRef.current?.toggleSprint()}
          onInteract={() => engineRef.current?.triggerInteract()}
          onShoot={() => engineRef.current?.fireTranquilizer()}
          onToggleTranquilizer={() => engineRef.current?.toggleTranquilizerEquip()}
          onCrouch={() => engineRef.current?.toggleCrouch()}
          onDrop={() => engineRef.current?.triggerDrop()}
          onThrow={() => engineRef.current?.throwDistraction()}
          isCrouching={hud.isCrouching}
          isSprinting={hud.isSprinting}
          useLabel={touchUseLabel}
          hasItem={hud.heldItem !== null}
          throwableCount={hud.throwableCount}
          heldThrowable={hud.heldThrowable}
          hasTranquilizer={hud.hasTranquilizer}
          tranquilizerEquipped={hud.tranquilizerEquipped}
          dartAmmo={hud.dartAmmo}
          maxDartAmmo={hud.maxDartAmmo}
        />
      )}

      <GameModals
        hud={hud}
        settings={settings}
        onChangeSettings={handleChangeSettings}
        onOpenCustomizeControls={() => setEditorOpen(true)}
        onResume={handleResume}
        onRestart={handleRestart}
        onMainMenu={handleMainMenu}
        onWatchAdForHint={handleWatchAdForHint}
        onWatchAdToRevive={handleWatchAdToRevive}
        onCloseBook={() => engineRef.current?.closeBookOfEscape()}
        onCloseClueNote={() => engineRef.current?.closeClueNote()}
        onCloseKeypad={() => engineRef.current?.closeKeypad()}
        onSubmitKeypad={(code) => engineRef.current?.submitKeypadCode(code) ?? false}
        onSkipCutscene={handleSkipCutscene}
      />

      {editorOpen && (
        <TouchLayoutEditor
          initialLayout={touchLayout}
          onSave={handleSaveTouchLayout}
          onClose={() => setEditorOpen(false)}
        />
      )}

      {!isOnline && (
        <OfflineOverlay onRetry={handleRetryConnection} stillOffline={stillOfflineHint} />
      )}
    </div>
  );
}
