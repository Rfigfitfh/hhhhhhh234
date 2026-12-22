import React from 'react';
import { BookOpen, X } from 'lucide-react';

interface BookOfEscapeModalProps {
  onClose: () => void;
}

export const BookOfEscapeModal: React.FC<BookOfEscapeModalProps> = ({ onClose }) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-of-escape-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060a]/86 p-4 pointer-events-auto"
    >
      <div className="relative w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-lg bg-[#1c1510] border-2 border-[#6b502c]/70 shadow-2xl p-6 sm:p-8 text-[#eadbc0]">
        <div className="flex items-start justify-between gap-4 border-b border-[#6b502c]/45 pb-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md bg-[#332216] border border-[#8c6b3b]/60 flex items-center justify-center text-[#d7b573]">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#b89760]">
                Recovered Estate Journal
              </p>
              <h2
                id="book-of-escape-title"
                className="font-display text-2xl sm:text-3xl font-semibold text-[#f6ead2]"
              >
                Book of Escape
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Book of Escape"
            className="p-2 rounded-md text-[#b8a58b] hover:text-[#fff5e2] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm leading-relaxed text-[#d2c1a4] italic mb-6">
          &ldquo;Whoever wakes behind the locked oak door has five nights before the cellar
          claims them. Every drawer and nailed crate shifts each night, yet three ways out of
          the Undead Manor remain:&rdquo;
        </p>

        <div className="space-y-4">
          <section className="rounded-md bg-[#140f0b] border border-[#5e4628]/45 p-4">
            <h3 className="font-display text-lg font-semibold text-[#efd9ae] mb-1">
              I. The Main Front Door (Grand Foyer)
            </h3>
            <p className="text-sm leading-relaxed text-[#c9b99e]">
              Clear the two heavy planks with an <span className="text-[#f4e4c4] font-medium">Iron Crowbar</span>,
              restore the maglock by fitting a <span className="text-[#f4e4c4] font-medium">Power Fuse</span> into
              the hallway Circuit Breaker, and unlock the brass deadbolt with the{' '}
              <span className="text-[#f4e4c4] font-medium">Master Exit Key</span>.
            </p>
          </section>

          <section className="rounded-md bg-[#140f0b] border border-[#5e4628]/45 p-4">
            <h3 className="font-display text-lg font-semibold text-[#efd9ae] mb-1">
              II. The Backyard Gate (North Courtyard)
            </h3>
            <p className="text-sm leading-relaxed text-[#c9b99e]">
              Slip past the chained hound by crouching quietly or silencing it, sever the rusted gate
              chain with <span className="text-[#f4e4c4] font-medium">Bolt Cutters</span>, and turn
              the <span className="text-[#f4e4c4] font-medium">Rusty Key</span> in the gate padlock.
              That same key opens the Garden Shed.
            </p>
          </section>

          <section className="rounded-md bg-[#140f0b] border border-[#5e4628]/45 p-4">
            <h3 className="font-display text-lg font-semibold text-[#efd9ae] mb-1">
              III. The Underground Maintenance Train (Basement Tunnel)
            </h3>
            <p className="text-sm leading-relaxed text-[#c9b99e]">
              Break through the boarded basement door and iron tunnel bars with the{' '}
              <span className="text-[#f4e4c4] font-medium">Iron Crowbar</span>, then restore the
              locomotive with a <span className="text-[#f4e4c4] font-medium">Spark Plug</span>,{' '}
              <span className="text-[#f4e4c4] font-medium">Gasoline Can</span>, and{' '}
              <span className="text-[#f4e4c4] font-medium">Railway Lever</span>. Beware what prowls
              the flooded tracks.
            </p>
          </section>

          <section className="rounded-md bg-[#140f0b] border border-[#5e4628]/45 p-4">
            <h3 className="font-display text-lg font-semibold text-[#efd9ae] mb-1">
              IV. The Basement Secret Door &amp; Hidden Lower Vault
            </h3>
            <p className="text-sm leading-relaxed text-[#c9b99e]">
              Behind the heavy iron-strapped door on the north wall of the{' '}
              <span className="text-[#f4e4c4] font-medium">Basement Wine Cellar</span> lies a sealed
              supply vault. Search upstairs and downstairs drawers for the tarnished{' '}
              <span className="text-[#96e4b4] font-medium">Basement Secret Key</span> (or use the
              Skeleton Key) to unlock it and claim extra survival gear and escape parts.
            </p>
          </section>

          <section className="rounded-md bg-[#231912] border border-[#7c4833]/55 p-4">
            <h3 className="text-xs uppercase tracking-[0.18em] font-semibold text-[#e09878] mb-1">
              Survival Notes
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed text-[#cbb99d]">
              Find the <span className="text-[#f4e4c4] font-medium">Gun Cabinet Key</span> to claim the
              Tranquilizer Pistol in the Trophy Room (stuns threats for 10 seconds). Throw bottles,
              bricks, or cans <span className="font-mono-num text-[#f4e4c4]">[G]</span> to lure it
              away, or hide inside wardrobes, lockers, and under beds—entering a hiding spot sends
              the zombie back to its bedroom.
            </p>
          </section>
        </div>

        <div className="mt-6 flex items-center justify-between pt-4 border-t border-[#6b502c]/45">
          <span className="text-xs text-[#9c8c73]">Press Esc or Close to return</span>
          <button
            type="button"
            onClick={onClose}
            className="py-2 px-5 text-sm font-semibold text-[#f5ece0] bg-[#7d2520] hover:bg-[#962d27] rounded-md transition-colors cursor-pointer"
          >
            Close Book
          </button>
        </div>
      </div>
    </div>
  );
};
