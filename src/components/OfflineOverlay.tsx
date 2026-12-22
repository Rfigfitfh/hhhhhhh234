import { RefreshCw, WifiOff } from 'lucide-react';

interface OfflineOverlayProps {
  onRetry: () => void;
  stillOffline?: boolean;
}

export function OfflineOverlay({ onRetry, stillOffline = false }: OfflineOverlayProps) {
  return (
    <div
      data-testid="offline-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="offline-title"
      aria-describedby="offline-message"
      className="fixed inset-0 z-[999] flex items-center justify-center bg-[#04060c]/95 px-6 backdrop-blur-md"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(circle at center, rgba(127, 29, 29, 0.24) 0%, rgba(4, 6, 12, 0.92) 65%)',
        }}
      />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center border border-red-900/50 bg-[#0b0e17]/90 px-8 py-9 text-center shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-red-800/60 bg-red-950/40 text-red-400 shadow-[0_0_28px_rgba(185,28,28,0.28)]">
          <WifiOff className="h-8 w-8" />
        </div>

        <h2
          id="offline-title"
          className="font-serif text-2xl font-bold tracking-[0.06em] text-red-100 uppercase sm:text-3xl"
        >
          Internet Connection Required
        </h2>

        <p
          id="offline-message"
          className="mt-3 text-sm leading-relaxed text-zinc-300 sm:text-base"
        >
          Please turn on your Wi-Fi or mobile data to play The 5th Day: Undead Manor.
        </p>

        {stillOffline && (
          <p className="mt-3 text-xs tracking-wide text-red-400">
            Still offline. Check your Wi-Fi or mobile data and try again.
          </p>
        )}

        <button
          type="button"
          onClick={onRetry}
          className="mt-7 inline-flex items-center justify-center gap-2 border border-red-700/80 bg-red-950/70 px-6 py-3 text-sm font-semibold tracking-[0.12em] text-red-100 uppercase transition hover:bg-red-900/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 active:scale-[0.98]"
        >
          <RefreshCw className="h-4 w-4" />
          Retry Connection
        </button>
      </div>
    </div>
  );
}
