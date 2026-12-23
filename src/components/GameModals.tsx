import React, { useEffect, useState } from 'react';
import { FastForward, HeartPulse, Lightbulb, Settings, X } from 'lucide-react';
import { countClearedLocks, countTrainEscapeParts } from '../game/rules';
import { DEFAULT_SETTINGS, GameSettings } from '../game/settings';
import { EscapeRouteType, GameHudState } from '../game/types';
import { BookOfEscapeModal } from './BookOfEscapeModal';

interface GameModalsProps {
  hud: GameHudState;
  settings: GameSettings;
  onChangeSettings: (next: GameSettings) => void;
  onOpenCustomizeControls: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onWatchAdForHint: () => void;
  onWatchAdToRevive: () => void;
  onCloseBook: () => void;
  onCloseClueNote: () => void;
  onCloseKeypad: () => void;
  onSubmitKeypad: (code: string) => boolean;
  onSkipCutscene: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

function routeDescription(route: EscapeRouteType | null): { title: string; subtitle: string } {
  switch (route) {
    case 'train_tunnel':
      return {
        title: 'Underground Train Escape',
        subtitle:
          'You repaired the maintenance railcar, pulled the railway lever, and sped down the dark tracks.',
      };
    case 'yard_gate':
      return {
        title: 'Backyard Gate Escape',
        subtitle:
          'You cut the rusted chain, unlocked the yard padlock, and slipped past the perimeter.',
      };
    default:
      return {
        title: 'Front Door Escape',
        subtitle: 'You pried the boards, powered the breaker, and slipped into the cold night air.',
      };
  }
}

export const GameModals: React.FC<GameModalsProps> = ({
  hud,
  settings,
  onChangeSettings,
  onOpenCustomizeControls,
  onResume,
  onRestart,
  onMainMenu,
  onWatchAdForHint,
  onWatchAdToRevive,
  onCloseBook,
  onCloseClueNote,
  onCloseKeypad,
  onSubmitKeypad,
  onSkipCutscene,
}) => {
  const [keypadInput, setKeypadInput] = useState('');
  const [keypadError, setKeypadError] = useState(false);
  const [pauseSettingsOpen, setPauseSettingsOpen] = useState(false);

  useEffect(() => {
    if (hud.phase !== 'paused') {
      setPauseSettingsOpen(false);
    }
  }, [hud.phase]);

  useEffect(() => {
    if (hud.keypadOpen) {
      setKeypadInput('');
      setKeypadError(false);
    }
  }, [hud.keypadOpen]);

  useEffect(() => {
    if (!hud.keypadOpen || hud.phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        setKeypadError(false);
        setKeypadInput((prev) => (prev.length < 4 ? prev + e.key : prev));
      } else if (e.key === 'Backspace') {
        setKeypadError(false);
        setKeypadInput((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter' && keypadInput.length === 4) {
        const ok = onSubmitKeypad(keypadInput);
        if (!ok) {
          setKeypadError(true);
          setKeypadInput('');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.keypadOpen, hud.phase, keypadInput, onSubmitKeypad]);

  if (hud.bookOpen && hud.phase === 'playing') {
    return <BookOfEscapeModal onClose={onCloseBook} />;
  }

  if (hud.keypadOpen && hud.phase === 'playing') {
    const pressDigit = (d: string) => {
      setKeypadError(false);
      setKeypadInput((prev) => (prev.length < 4 ? prev + d : prev));
    };
    const submit = () => {
      if (keypadInput.length !== 4) return;
      const ok = onSubmitKeypad(keypadInput);
      if (!ok) {
        setKeypadError(true);
        setKeypadInput('');
      }
    };
    return (
      <div
        role="dialog"
        aria-modal="true"
        data-testid="keypad-modal"
        aria-label="Relic Chamber Safe Keypad"
        className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060a]/88 p-4 pointer-events-auto"
      >
        <div className="horror-plate w-full max-w-xs rounded p-5 text-[#eadbc0]">
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#c9a366] mb-1">
            Relic Chamber Safe
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#f6ead2] mb-3">
            Enter 4-Digit Code
          </h2>
          <div
            className={`font-mono-num text-center text-2xl tracking-[0.45em] py-2.5 px-3 mb-3 rounded-sm bg-[#0c0e11] border ${
              keypadError ? 'border-[#d64545] text-[#f29696]' : 'border-[#b8925a]/40 text-[#e8d5a8]'
            }`}
          >
            {keypadInput.padEnd(4, '·')}
          </div>
          <div className="grid grid-cols-3 gap-2 mb-3">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (key === 'C') {
                    setKeypadError(false);
                    setKeypadInput('');
                  } else if (key === 'OK') {
                    submit();
                  } else {
                    pressDigit(key);
                  }
                }}
                className={`py-2.5 text-sm font-semibold rounded-sm cursor-pointer ${
                  key === 'OK'
                    ? 'horror-btn-primary'
                    : 'horror-btn-secondary'
                }`}
              >
                {key}
              </button>
            ))}
          </div>
          {keypadError && (
            <p className="text-xs text-[#e88a86] text-center mb-2">
              Incorrect code — check the Music Parlor note on 2F.
            </p>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onCloseKeypad}
              className="horror-btn-secondary px-4 py-1.5 text-xs rounded-sm cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.clueNoteOpen && hud.phase === 'playing') {
    const clueTitleMap: Record<typeof hud.activeClueKind, string> = {
      basement: 'The Hidden Basement Secret Door',
      start_room: 'Locked Master Bedroom Note',
      switches: 'Upper Wing Switch Sequence',
      keypad: 'Relic Safe Combination',
    };
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="clue-note-title"
        className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060a]/86 p-4 pointer-events-auto"
      >
        <div className="relative w-full max-w-lg rounded-lg bg-[#1c1510] border-2 border-[#6b502c]/70 shadow-2xl p-6 sm:p-7 text-[#eadbc0]">
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#b89760] mb-1">
            Weathered Caretaker&rsquo;s Note
          </p>
          <h2
            id="clue-note-title"
            className="font-display text-2xl font-semibold text-[#f6ead2] border-b border-[#6b502c]/45 pb-3 mb-4"
          >
            {clueTitleMap[hud.activeClueKind]}
          </h2>
          <p className="text-sm leading-relaxed text-[#dfd0b4] mb-6">
            &ldquo;{hud.activeClueText}&rdquo;
          </p>
          <div className="flex items-center justify-between pt-3 border-t border-[#6b502c]/45">
            <span className="text-xs text-[#9c8c73]">Press Esc or Close to continue</span>
            <button
              type="button"
              onClick={onCloseClueNote}
              className="horror-btn-primary py-2 px-5 text-sm font-semibold rounded-sm cursor-pointer"
            >
              Close Note
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'escape_cutscene') {
    const route = routeDescription(hud.escapeRoute);
    return (
      <div
        data-testid="escape-cutscene-overlay"
        className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-none overflow-hidden"
      >
        <div className="relative z-20 h-14 sm:h-16 bg-[#020305] border-b border-white/10 flex items-center justify-between px-4 sm:px-8">
          <span className="text-xs tracking-[0.2em] uppercase text-[#87b88d] font-medium">
            The 5th Day: Undead Manor · {route.title}
          </span>
          <button
            type="button"
            data-testid="skip-escape-cutscene-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onSkipCutscene();
            }}
            className="pointer-events-auto flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold tracking-wide text-[#f2ece3] bg-[#121620] hover:bg-[#2a5c3a] border border-white/18 rounded-md transition-colors cursor-pointer"
          >
            <FastForward className="w-4 h-4" />
            <span>Skip Cutscene</span>
          </button>
        </div>

        <div className="relative z-20 pb-8 sm:pb-12 pt-5 px-6 bg-[#020305]/92 border-t border-white/10 text-center">
          <p className="font-display text-xl sm:text-3xl text-[#f2ece3] max-w-2xl mx-auto">
            {hud.escapeSubtitle || route.subtitle}
          </p>
        </div>
      </div>
    );
  }

  if (hud.phase === 'caught') {
    const lidPct = Math.min(48, Math.max(0, hud.caughtBlink) * 48);
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#180405]/65 pointer-events-none overflow-hidden">
        <div
          className="fixed top-0 left-0 right-0 bg-[#020305] transition-[height] duration-75"
          style={{ height: `${lidPct}%` }}
        />
        <div
          className="fixed bottom-0 left-0 right-0 bg-[#020305] transition-[height] duration-75"
          style={{ height: `${lidPct}%` }}
        />
        <div className="relative z-10 text-center px-6">
          <p className="text-xs tracking-[0.25em] uppercase text-[#d87c78] mb-2">
            The 5th Day: Undead Manor · It Found You
          </p>
          <h2 className="font-display text-4xl sm:text-5xl font-semibold text-[#f5ece5]">
            {hud.day >= hud.maxDays ? 'Final Night Over' : `Waking Up — Day ${hud.day + 1}`}
          </h2>
        </div>
      </div>
    );
  }

  if (hud.phase === 'execution') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col justify-between p-6 sm:p-10 pointer-events-none">
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, transparent 34%, rgba(65, 4, 6, 0.84) 100%)',
          }}
        />
        <div className="relative text-center mt-4">
          <p className="text-xs tracking-[0.28em] uppercase text-[#e07b77] mb-1">
            Day 5 · Basement Execution Room
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#f5ece5]">
            No Escape Left
          </h2>
        </div>
        <div className="relative text-center mb-4">
          <p className="text-xs sm:text-sm text-[#cbbab3] tracking-wide">
            Dragged beneath the house behind the locked iron gate...
          </p>
        </div>
      </div>
    );
  }

  if (hud.phase === 'paused') {
    const yardParts = Number(hud.yardGate.chainCut) + Number(hud.yardGate.padlockUnlocked);

    if (pauseSettingsOpen) {
      const updateSlider = (key: keyof GameSettings, value: number) => {
        onChangeSettings({ ...settings, [key]: value });
      };
      return (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pause Settings"
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080c]/86 p-3 sm:p-4 pointer-events-auto"
        >
          <div className="horror-plate w-full max-w-xl max-h-[calc(100dvh-16px)] overflow-y-auto rounded p-3.5 sm:p-5">
            <div className="flex items-center justify-between mb-3 border-b border-[#b8925a]/22 pb-2">
              <h2 className="font-display text-2xl font-semibold text-[#f4ecdf] leading-none">
                Settings
              </h2>
              <button
                type="button"
                aria-label="Close Settings"
                onClick={() => setPauseSettingsOpen(false)}
                className="p-1 rounded text-[#9c9489] hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5 mb-3.5">
              <label className="flex flex-col gap-1">
                <div className="flex justify-between text-xs text-[#d6cec3]">
                  <span>Master Volume</span>
                  <span className="font-mono-num">{Math.round(settings.masterVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.masterVolume * 100)}
                  onChange={(e) => updateSlider('masterVolume', Number(e.target.value) / 100)}
                  className="accent-[#b23631] cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between text-xs text-[#d6cec3]">
                  <span>SFX Volume</span>
                  <span className="font-mono-num">{Math.round(settings.sfxVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.sfxVolume * 100)}
                  onChange={(e) => updateSlider('sfxVolume', Number(e.target.value) / 100)}
                  className="accent-[#b23631] cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between text-xs text-[#d6cec3]">
                  <span>Music &amp; Ambience</span>
                  <span className="font-mono-num">{Math.round(settings.musicVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.musicVolume * 100)}
                  onChange={(e) => updateSlider('musicVolume', Number(e.target.value) / 100)}
                  className="accent-[#b23631] cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between text-xs text-[#d6cec3]">
                  <span>Mouse / Look Sensitivity</span>
                  <span className="font-mono-num">{settings.mouseSensitivity.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={250}
                  value={Math.round(settings.mouseSensitivity * 100)}
                  onChange={(e) => updateSlider('mouseSensitivity', Number(e.target.value) / 100)}
                  className="accent-[#c9a366] cursor-pointer"
                />
              </label>

              <button
                type="button"
                data-testid="pause-customize-controls-btn"
                onClick={onOpenCustomizeControls}
                className="horror-btn-secondary sm:col-span-2 w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold tracking-wide rounded-sm cursor-pointer mt-1"
              >
                <Settings className="w-3.5 h-3.5 text-[#c9a366]" />
                <span>Customize Controls</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[#b8925a]/22">
              <button
                type="button"
                onClick={() => onChangeSettings({ ...DEFAULT_SETTINGS })}
                className="horror-btn-secondary px-4 py-2 text-xs font-medium rounded-sm cursor-pointer"
              >
                Reset Defaults
              </button>
              <button
                type="button"
                onClick={() => setPauseSettingsOpen(false)}
                className="horror-btn-primary px-6 py-2 text-sm font-semibold rounded-sm cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080c]/82 p-4 pointer-events-auto">
        <div className="horror-plate w-full max-w-sm rounded p-6 shadow-2xl">
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#c5a36c] mb-1">
            The 5th Day: Undead Manor
          </p>
          <h2 className="font-display text-3xl font-semibold text-[#f2ece3] mb-1">
            Paused
          </h2>
          <p className="text-xs text-[#9c9489] mb-5 font-mono-num">
            Day {hud.day}/{hud.maxDays} · Door {countClearedLocks(hud.locks)}/3 · Yard {yardParts}/2
            {' · '}Train {countTrainEscapeParts(hud.trainEscape)}/3
          </p>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="horror-btn-primary w-full py-2.5 px-4 text-sm font-semibold rounded-sm cursor-pointer"
            >
              Resume
            </button>
            <button
              type="button"
              data-testid="pause-settings-btn"
              onClick={() => setPauseSettingsOpen(true)}
              className="horror-btn-secondary w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium rounded-sm cursor-pointer"
            >
              <Settings className="w-4 h-4 text-[#c9a366]" />
              <span>Settings</span>
            </button>
            <button
              type="button"
              data-testid="hint-ad-btn"
              onClick={onWatchAdForHint}
              className="horror-btn-secondary w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium rounded-sm cursor-pointer"
            >
              <Lightbulb className="w-4 h-4 text-[#e0b868]" />
              <span>Watch Ad for Hint</span>
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="horror-btn-secondary w-full py-2.5 px-4 text-sm font-medium rounded-sm cursor-pointer"
            >
              Restart Mansion
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="w-full py-2 px-4 text-sm font-medium text-[#9f978c] hover:text-white rounded-sm transition-colors cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'gameover') {
    const escaped = hud.outcome === 'escaped';
    const route = routeDescription(hud.escapeRoute);

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080c]/88 p-4 pb-[max(60px,calc(54px+env(safe-area-inset-bottom)))] pointer-events-auto">
        <div className="w-full max-w-md max-h-full overflow-y-auto bg-[#0d1118] border border-white/12 rounded-lg p-6 sm:p-7 shadow-2xl">
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#c5a36c] mb-1.5">
            The 5th Day: Undead Manor
          </p>
          <p
            className={`text-xs tracking-[0.2em] uppercase mb-2 ${
              escaped ? 'text-[#87b88d]' : 'text-[#cf6c68]'
            }`}
          >
            {escaped
              ? `SURVIVED IN ${hud.day} ${hud.day === 1 ? 'DAY' : 'DAYS'} · ${route.title}`
              : 'Lost Inside'}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#f2ece3] mb-2">
            {escaped ? 'YOU ESCAPED' : 'YOU DIED — TRAPPED FOREVER'}
          </h2>
          <p className="text-sm text-[#a69e93] mb-5">
            {escaped
              ? route.subtitle
              : 'The zombie dragged you into the locked basement execution room on the final night.'}
          </p>

          <div className="grid grid-cols-3 gap-3 mb-5 py-3 px-4 rounded-md bg-[#121721] border border-white/8">
            <div>
              <div className="text-[11px] text-[#8c857b]">Days</div>
              <div className="text-lg font-semibold text-[#f2ece3] font-mono-num">
                {hud.day}/{hud.maxDays}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8c857b]">Door Locks</div>
              <div className="text-lg font-semibold text-[#f2ece3] font-mono-num">
                {countClearedLocks(hud.locks)}/3
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8c857b]">Time</div>
              <div className="text-lg font-semibold text-[#f2ece3] font-mono-num">
                {formatDuration(hud.elapsedSeconds)}
              </div>
            </div>
          </div>

          {!escaped && (
            <button
              type="button"
              data-testid="revive-ad-btn"
              onClick={onWatchAdToRevive}
              className="horror-btn-secondary w-full flex items-center justify-center gap-2 py-2.5 px-4 mb-3 text-sm font-semibold rounded-md cursor-pointer"
            >
              <HeartPulse className="w-4 h-4 text-[#e0b868]" />
              <span>Watch Ad to Revive / Extra Life</span>
            </button>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="flex-1 py-3 px-5 text-sm font-semibold text-[#f5efe6] bg-[#8f2622] hover:bg-[#a82e29] rounded-md transition-colors cursor-pointer"
            >
              {escaped ? 'Play Again' : 'Next Day / Retry'}
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="py-3 px-5 text-sm font-medium text-[#cfc7bc] bg-[#171d27] hover:bg-[#202836] border border-white/10 rounded-md transition-colors cursor-pointer"
            >
              Home Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
