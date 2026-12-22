import React from 'react';
import { HollowHouseCrest } from './ItemIcons';

interface LoadingScreenProps {
  progress: number;
  label: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ progress, label }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      data-testid="loading-screen"
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#04060b] px-6 pointer-events-auto"
    >
      <div className="w-full max-w-md flex flex-col items-center text-center">
        <div className="text-[#c5a36c] mb-5 opacity-90">
          <HollowHouseCrest className="w-14 h-14" />
        </div>

        <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#f2ece3] mb-2">
          The 5th Day: Undead Manor
        </h1>
        <p className="text-xs tracking-[0.22em] uppercase text-[#8f877d] mb-8">
          Preparing the Estate
        </p>

        {/* Real-time 0%-100% Progress Bar */}
        <div className="w-full h-2.5 rounded-sm bg-[#11151f] border border-white/12 overflow-hidden mb-3">
          <div
            data-testid="loading-bar-fill"
            className="h-full bg-gradient-to-r from-[#7c211d] via-[#b83630] to-[#d49658] transition-all duration-150"
            style={{ width: `${clamped}%` }}
          />
        </div>

        <div className="w-full flex items-center justify-between text-xs text-[#a59d93]">
          <span className="truncate max-w-[75%]">{label}</span>
          <span data-testid="loading-percent" className="font-mono-num font-semibold text-[#e6dfd4]">
            {clamped}%
          </span>
        </div>
      </div>
    </div>
  );
};
