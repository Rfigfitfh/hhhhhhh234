import React, { useEffect, useState } from 'react';
import { Settings, ShieldCheck, Mail, X, Play, Copy, Check } from 'lucide-react';
import { DEFAULT_SETTINGS, GameSettings } from '../game/settings';
import { ActiveInputDevice, GameDifficulty } from '../game/types';
import { useMenuRemoteNavigation } from '../hooks/useMenuRemoteNavigation';
import { HollowHouseCrest } from './ItemIcons';

interface TitleScreenProps {
  onStart: () => void;
  settings: GameSettings;
  onChangeSettings: (next: GameSettings) => void;
  onOpenCustomizeControls: () => void;
  detectedInput: ActiveInputDevice;
}

type ActiveModal = 'none' | 'settings' | 'privacy' | 'contact';
const CONTACT_EMAIL = 'sumitdal125@gmail.com';
const DIFFICULTIES: { mode: GameDifficulty; label: string }[] = [
  { mode: 'easy', label: 'Easy' },
  { mode: 'hard', label: 'Hard' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  settings,
  onChangeSettings,
  onOpenCustomizeControls,
  detectedInput,
}) => {
  const [modal, setModal] = useState<ActiveModal>('none');
  const [contactSent, setContactSent] = useState(false);
  const [emailCopied, setEmailCopied] = useState(false);

  useMenuRemoteNavigation({
    enabled: true,
    onBack: modal !== 'none' ? () => setModal('none') : undefined,
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modal !== 'none') {
        if (e.code === 'Escape') {
          e.preventDefault();
          setModal('none');
        }
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      const isFocusedOtherBtn =
        active && active !== document.body && active.dataset.start !== 'true';
      if ((e.code === 'Enter' || e.code === 'Space') && !isFocusedOtherBtn) {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, onStart]);

  const updateSlider = (key: keyof GameSettings, value: number) => {
    onChangeSettings({
      ...settings,
      [key]: value,
    });
  };

  const controlsHintText =
    detectedInput === 'touch'
      ? 'Left Stick Move · Right Stick / Drag Look · Sprint · Use / Hide · Crouch · Drop · Throw'
      : detectedInput === 'gamepad'
        ? 'L-Stick Move · R-Stick Look · LT Sprint · A Use/Hide · B Crouch · X Drop · Y Throw · LB/RB Tranq · RT Fire · Start Pause'
        : detectedInput === 'fire_tv'
          ? 'D-Pad Up/Down Move · Left/Right Turn · Select Interact · Back / Play-Pause Pause'
          : 'W/A/S/D Move · Shift Sprint · C Crouch · E Interact · G / RMB Throw · 1 / Click Tranq · Q Drop · P Pause';

  return (
    <div
      data-testid="title-screen"
      className="title-screen-shell fixed inset-0 z-20 flex flex-col justify-between pointer-events-auto"
    >
      {/* Atmospheric vignette, candle/moonlight rim lighting & film grain */}
      <div className="horror-vignette fixed inset-0 -z-10" aria-hidden="true" />
      <div className="horror-grain fixed inset-0 -z-10" aria-hidden="true" />

      {/* Top Victorian header rail */}
      <div className="flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="h-[1px] w-6 bg-[#b8925a]/60 shrink-0" aria-hidden="true" />
          <span className="text-[10px] sm:text-xs tracking-[0.26em] text-[#c2ab83] uppercase truncate font-medium">
            5-Day Survival Horror
          </span>
        </div>
      </div>

      {/* Main content area */}
      <div className="title-main-content my-auto min-h-0">
        <div className="min-w-0">
          <div className="title-crest text-[#c9a366]">
            <HollowHouseCrest className="w-full h-full drop-shadow-[0_2px_10px_rgba(196,136,68,0.3)]" />
          </div>
          <h1 className="title-heading horror-title-glow font-display font-semibold tracking-tight text-[#f4ecdf] mb-3.5">
            The 5th Day: Undead Manor
          </h1>
          <p className="title-desc text-[#c0b5a4] max-w-md mb-5 line-clamp-2 sm:line-clamp-3">
            Unlock the bedroom, cross five haunted floors, solve the Ghost Room riddle, and escape
            via Front Door, Yard Gate, or Underground Train.
          </p>
        </div>

        <div className="title-actions-panel">
          <div className="title-difficulty-bar horror-plate inline-flex items-center gap-1 p-1 rounded mb-4">
            <span className="px-2.5 text-[11px] uppercase tracking-[0.14em] text-[#b39c79]">
              Difficulty
            </span>
            <div data-testid="title-difficulty" className="flex items-center gap-1">
              {DIFFICULTIES.map((entry) => (
                <button
                  key={entry.mode}
                  type="button"
                  data-title-difficulty={entry.mode}
                  onClick={() =>
                    onChangeSettings({
                      ...settings,
                      difficulty: entry.mode,
                    })
                  }
                  className={`px-3.5 py-1 text-xs font-semibold rounded-sm transition-colors cursor-pointer ${
                    settings.difficulty === entry.mode
                      ? 'bg-[#7d1f1c] text-[#f8efe2] border border-[#c96e52]/60'
                      : 'text-[#afa494] hover:text-[#f5ece0] border border-transparent'
                  }`}
                >
                  {entry.label}
                </button>
              ))}
            </div>
          </div>

          <div className="title-buttons-row flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="title-play-btn horror-btn-primary flex items-center justify-center gap-2.5 px-7 py-3 text-sm font-semibold tracking-[0.12em] uppercase rounded-sm cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>Play</span>
            </button>

            <button
              type="button"
              onClick={() => setModal('settings')}
              className="title-secondary-btn horror-btn-secondary flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-medium rounded-sm cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-4 h-4 text-[#c9a366] shrink-0" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              onClick={() => setModal('privacy')}
              className="title-secondary-btn horror-btn-secondary flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-medium rounded-sm cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4 text-[#9ea8b6] shrink-0" />
              <span>Privacy Policy</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setContactSent(false);
                setEmailCopied(false);
                setModal('contact');
              }}
              className="title-secondary-btn horror-btn-secondary flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-medium rounded-sm cursor-pointer whitespace-nowrap"
            >
              <Mail className="w-4 h-4 text-[#9ea8b6] shrink-0" />
              <span>Contact Us</span>
            </button>
          </div>
        </div>
      </div>

      {/* Controls Hint & Dedicated Reserved Banner Safe-Area Slot */}
      <div className="shrink-0 flex flex-col">
        <div
          data-testid="title-controls-hint"
          className="title-controls-footer text-xs text-[#a59987] tracking-wide border-t border-[#b8925a]/22 pt-2.5 pb-1.5"
        >
          {controlsHintText}
        </div>
        <div
          data-testid="banner-safe-slot"
          className="banner-safe-slot"
          aria-hidden="true"
        />
      </div>

      {/* Settings Modal (automatic device input detection only) */}
      {modal === 'settings' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game Settings"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#040508]/88 p-3 sm:p-4"
        >
          <div className="horror-plate w-full max-w-xl max-h-[calc(100dvh-16px)] overflow-y-auto rounded p-3.5 sm:p-5">
            <div className="flex items-center justify-between mb-3 border-b border-[#b8925a]/22 pb-2">
              <h2 className="font-display text-2xl font-semibold text-[#f4ecdf] leading-none">
                Settings
              </h2>
              <button
                type="button"
                aria-label="Close Settings"
                onClick={() => setModal('none')}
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

              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-xs text-[#d6cec3]">
                  <span>Difficulty</span>
                  <span className="font-mono-num uppercase text-[#c9a366]">
                    {settings.difficulty}
                  </span>
                </div>
                <div
                  data-testid="settings-difficulty"
                  className="grid grid-cols-2 gap-1 p-1 rounded-sm bg-[#0f0e10] border border-[#b8925a]/25"
                >
                  {DIFFICULTIES.map((entry) => (
                    <button
                      key={entry.mode}
                      type="button"
                      data-difficulty={entry.mode}
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          difficulty: entry.mode,
                        })
                      }
                      className={`py-1.5 px-2 text-xs font-semibold rounded-sm transition-colors cursor-pointer ${
                        settings.difficulty === entry.mode
                          ? 'bg-[#7d1f1c] text-[#f8efe2]'
                          : 'text-[#b5ada2] hover:text-white'
                      }`}
                    >
                      {entry.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-end">
                <button
                  type="button"
                  data-testid="title-customize-controls-btn"
                  onClick={onOpenCustomizeControls}
                  className="horror-btn-secondary w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold tracking-wide rounded-sm cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-[#c9a366]" />
                  <span>Customize Controls</span>
                </button>
              </div>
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
                onClick={() => setModal('none')}
                className="horror-btn-primary px-6 py-2 text-sm font-semibold rounded-sm cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Privacy Policy Modal */}
      {modal === 'privacy' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Privacy Policy"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#040508]/88 p-4"
        >
          <div className="horror-plate w-full max-w-lg max-h-[calc(100dvh-24px)] overflow-y-auto rounded p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#b8925a]/22">
              <div>
                <p className="text-[11px] tracking-[0.2em] uppercase text-[#c9a366]">
                  The 5th Day: Undead Manor
                </p>
                <h2 className="font-display text-3xl font-semibold text-[#f4ecdf]">Privacy Policy</h2>
              </div>
              <button
                type="button"
                aria-label="Close Privacy Policy"
                onClick={() => setModal('none')}
                className="p-1.5 rounded text-[#9c9489] hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4 text-sm text-[#c2b8a8] leading-relaxed mb-6">
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#e2c286] mb-1">
                  1. Information We Collect
                </h3>
                <p>
                  <strong className="text-[#f4ecdf] font-medium">The 5th Day: Undead Manor</strong>{' '}
                  runs locally in your web browser. We do not require user accounts and do not
                  collect, store, or transmit personal names, passwords, microphone audio, webcam
                  video, gameplay recordings, or sensitive personal information.
                </p>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#e2c286] mb-1">
                  2. Local Storage &amp; Game Settings
                </h3>
                <p>
                  Your Master, SFX, and Music volume sliders along with mouse sensitivity settings
                  are saved strictly on your own device via browser{' '}
                  <code className="font-mono-num text-xs text-[#e6dfd4]">localStorage</code>{' '}
                  (<code className="font-mono-num text-xs text-[#e6dfd4]">hollow_house_settings_v1</code>{' '}
                  and <code className="font-mono-num text-xs text-[#e6dfd4]">undead_manor_touch_layout_v1</code>).
                  No tracking cookies or cross-site advertising profiles are used, and you can
                  reset saved settings anytime inside the Settings menu.
                </p>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#e2c286] mb-1">
                  3. Audio, 3D Graphics &amp; Hosting Logs
                </h3>
                <p>
                  Real-time 3D rendering (WebGL) and procedural audio (Web Audio API) execute
                  entirely on your device. Standard web hosting infrastructure may temporarily
                  process basic technical request metadata (such as asset requests and browser
                  compatibility errors) solely to serve game files reliably.
                </p>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#e2c286] mb-1">
                  4. Children&rsquo;s Privacy &amp; Policy Updates
                </h3>
                <p>
                  This survival horror title is intended for teen and mature audiences and is not
                  directed at children under 13. We do not knowingly collect personal data from
                  children. Any future updates to this policy will appear in this notice. For
                  privacy questions, contact{' '}
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="text-[#e2c286] underline hover:text-white"
                  >
                    {CONTACT_EMAIL}
                  </a>
                  .
                </p>
              </section>
            </div>
            <div className="flex justify-end pt-3 border-t border-[#b8925a]/22">
              <button
                type="button"
                onClick={() => setModal('none')}
                className="horror-btn-primary px-6 py-2 text-sm font-semibold rounded-sm cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contact Us Modal */}
      {modal === 'contact' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Contact Us"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#040508]/88 p-4"
        >
          <div className="horror-plate w-full max-w-md max-h-[calc(100dvh-24px)] overflow-y-auto rounded p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4 border-b border-[#b8925a]/22 pb-3">
              <div>
                <p className="text-[11px] tracking-[0.2em] uppercase text-[#c9a366]">
                  The 5th Day: Undead Manor
                </p>
                <h2 className="font-display text-3xl font-semibold text-[#f4ecdf]">Contact Us</h2>
              </div>
              <button
                type="button"
                aria-label="Close Contact Us"
                onClick={() => setModal('none')}
                className="p-1.5 rounded text-[#9c9489] hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#c2b8a8] leading-relaxed mb-3">
              Found a bug inside the Undead Manor or want to share feedback? Reach the developer
              directly at:
            </p>
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-sm bg-[#0f0e10] border border-[#b8925a]/28 mb-4">
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="text-sm font-medium text-[#e2c286] hover:text-white underline truncate"
              >
                {CONTACT_EMAIL}
              </a>
              <button
                type="button"
                data-testid="copy-email-btn"
                onClick={() => {
                  try {
                    if (navigator.clipboard?.writeText) {
                      navigator.clipboard.writeText(CONTACT_EMAIL).catch(() => {
                        // Fallback when clipboard permission is restricted in embedded frames
                      });
                    }
                  } catch {
                    // Ignore clipboard permission errors in restricted contexts
                  }
                  setEmailCopied(true);
                }}
                className="horror-btn-secondary flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-sm cursor-pointer shrink-0"
              >
                {emailCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#6ee79c]" />
                    <span className="text-[#8ef2b4]">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Email</span>
                  </>
                )}
              </button>
            </div>
            {contactSent ? (
              <div className="p-3.5 rounded-sm bg-[#122419] border border-[#3e8558]/40 text-xs text-[#a5e0b8] mb-5">
                Message noted locally. Thank you for playing The 5th Day: Undead Manor — for direct
                support, email {CONTACT_EMAIL}.
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setContactSent(true);
                }}
                className="flex flex-col gap-3 mb-5"
              >
                <input
                  type="email"
                  required
                  placeholder="your.email@example.com"
                  className="px-3 py-2 text-sm rounded-sm bg-[#0f0e10] border border-[#b8925a]/25 text-[#f4ecdf] placeholder:text-[#7a7062] focus:outline-none focus:border-[#c9a366]"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Describe your feedback or bug report..."
                  className="px-3 py-2 text-sm rounded-sm bg-[#0f0e10] border border-[#b8925a]/25 text-[#f4ecdf] placeholder:text-[#7a7062] focus:outline-none focus:border-[#c9a366] resize-none"
                />
                <button
                  type="submit"
                  className="horror-btn-primary py-2.5 px-4 text-sm font-semibold rounded-sm cursor-pointer"
                >
                  Send Feedback
                </button>
              </form>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setModal('none')}
                className="horror-btn-secondary px-5 py-2 text-xs font-medium rounded-sm cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
