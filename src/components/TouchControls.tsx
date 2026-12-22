import React, { useRef, useState } from 'react';
import {
  Crosshair,
  Eye,
  Footprints,
  Hand,
  PackageMinus,
  Send,
  Zap,
} from 'lucide-react';
import { TOUCH_CONTROL_META, TouchControlId, TouchLayoutConfig } from '../game/touchLayout';
import { ItemType } from '../game/types';

interface TouchControlsProps {
  layout: TouchLayoutConfig;
  onMove: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onLookStick: (x: number, y: number) => void;
  onSprintToggle: () => void;
  onInteract: () => void;
  onShoot: () => void;
  onToggleTranquilizer: () => void;
  onCrouch: () => void;
  onDrop: () => void;
  onThrow: () => void;
  isCrouching: boolean;
  isSprinting: boolean;
  useLabel?: string;
  hasItem: boolean;
  throwableCount: number;
  heldThrowable: ItemType | null;
  hasTranquilizer: boolean;
  tranquilizerEquipped: boolean;
  dartAmmo: number;
  maxDartAmmo: number;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  layout,
  onMove,
  onLookDelta,
  onLookStick,
  onSprintToggle,
  onInteract,
  onShoot,
  onToggleTranquilizer,
  onCrouch,
  onDrop,
  onThrow,
  isCrouching,
  isSprinting,
  useLabel = 'Use',
  hasItem,
  throwableCount,
  heldThrowable,
  hasTranquilizer,
  tranquilizerEquipped,
  dartAmmo,
  maxDartAmmo,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [moveActive, setMoveActive] = useState(false);
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });

  const [lookStickOffset, setLookStickOffset] = useState({ x: 0, y: 0 });
  const [lookPadActive, setLookPadActive] = useState(false);
  const lookStickPointerId = useRef<number | null>(null);
  const lookStickCenter = useRef({ x: 0, y: 0 });

  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });

  const scale = layout.buttonScale;
  const moveSize = Math.round(TOUCH_CONTROL_META.move.baseSize * scale);
  const lookSize = Math.round(TOUCH_CONTROL_META.look.baseSize * scale);
  const maxMoveRadius = moveSize * 0.36;
  const maxLookRadius = lookSize * 0.35;

  const controlStyle = (id: TouchControlId, sizePx?: number): React.CSSProperties => {
    const pos = layout.positions[id];
    const d = sizePx ?? Math.round(TOUCH_CONTROL_META[id].baseSize * scale);
    return {
      position: 'absolute',
      left: `${pos.x * 100}%`,
      top: `${pos.y * 100}%`,
      width: `${d}px`,
      height: `${d}px`,
      transform: 'translate(-50%, -50%)',
      opacity: layout.opacity,
    };
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    let dx = clientX - joyCenter.current.x;
    let dy = clientY - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxMoveRadius) {
      dx = (dx / dist) * maxMoveRadius;
      dy = (dy / dist) * maxMoveRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    onMove(dx / maxMoveRadius, -dy / maxMoveRadius);
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    setMoveActive(true);
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setMoveActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const updateLookStick = (clientX: number, clientY: number) => {
    let dx = clientX - lookStickCenter.current.x;
    let dy = clientY - lookStickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxLookRadius) {
      dx = (dx / dist) * maxLookRadius;
      dy = (dy / dist) * maxLookRadius;
    }
    setLookStickOffset({ x: dx, y: dy });
    onLookStick(dx / maxLookRadius, -dy / maxLookRadius);
  };

  const handleLookStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    lookStickPointerId.current = e.pointerId;
    setLookPadActive(true);
    const rect = e.currentTarget.getBoundingClientRect();
    lookStickCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateLookStick(e.clientX, e.clientY);
  };

  const handleLookStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookStickPointerId.current !== e.pointerId) return;
    updateLookStick(e.clientX, e.clientY);
  };

  const handleLookStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookStickPointerId.current !== e.pointerId) return;
    lookStickPointerId.current = null;
    setLookPadActive(false);
    setLookStickOffset({ x: 0, y: 0 });
    onLookStick(0, 0);
  };

  const handleFreeLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
  };

  const handleFreeLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastLookPos.current.x;
    const dy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx, dy);
  };

  const handleFreeLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  const iconPx = (base: number) => Math.max(14, Math.round(base * scale));
  const labelSize = Math.max(9, Math.round(10 * Math.min(1.15, scale)));

  return (
    <div
      data-testid="touch-controls-root"
      className="touch-safe-container z-15 pointer-events-none touch-none select-none"
    >
      <div className="relative w-full h-full">
        {/* Free-Space Right-Half Drag-to-Look Surface */}
        <div
          className="absolute top-16 right-0 bottom-0 left-[38%] pointer-events-auto touch-none"
          onPointerDown={handleFreeLookDown}
          onPointerMove={handleFreeLookMove}
          onPointerUp={handleFreeLookUp}
          onPointerCancel={handleFreeLookUp}
          aria-label="Look camera drag zone"
        />

      {/* Move Joystick (Left Thumb) */}
      <div
        data-testid="touch-move-stick"
        style={controlStyle('move', moveSize)}
        className={`touch-glass-pad rounded-full flex items-center justify-center pointer-events-auto touch-none ${
          moveActive ? 'border-[#d86c5a]/65 shadow-[0_0_18px_rgba(170,48,42,0.38)]' : ''
        }`}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        aria-label="Movement virtual joystick"
      >
        {/* Subtle cardinal direction hairline ticks */}
        <span className="absolute top-2.5 w-1.5 h-1.5 border-t border-l border-[#d8cbb6]/35 rotate-45 pointer-events-none" />
        <span className="absolute bottom-2.5 w-1.5 h-1.5 border-b border-r border-[#d8cbb6]/35 rotate-45 pointer-events-none" />
        <span className="absolute left-2.5 w-1.5 h-1.5 border-b border-l border-[#d8cbb6]/35 rotate-45 pointer-events-none" />
        <span className="absolute right-2.5 w-1.5 h-1.5 border-t border-r border-[#d8cbb6]/35 rotate-45 pointer-events-none" />
        <div
          className="touch-glass-knob rounded-full pointer-events-none"
          style={{
            width: `${Math.round(moveSize * 0.42)}px`,
            height: `${Math.round(moveSize * 0.42)}px`,
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
        />
      </div>

      {/* Sprint Toggle (Spaced Above/Right of Move Stick) */}
      <button
        type="button"
        data-testid="touch-sprint-btn"
        style={controlStyle('sprint')}
        onPointerDown={(e) => {
          e.stopPropagation();
          onSprintToggle();
        }}
        aria-label="Toggle sprint"
        aria-pressed={isSprinting}
        className={`rounded-full flex flex-col items-center justify-center gap-0.5 pointer-events-auto cursor-pointer ${
          isSprinting ? 'touch-glass-btn touch-glass-btn-active' : 'touch-glass-btn'
        }`}
      >
        <Zap style={{ width: iconPx(18), height: iconPx(18) }} strokeWidth={1.85} />
        <span
          className="font-medium leading-none tracking-wide"
          style={{ fontSize: `${labelSize}px` }}
        >
          Sprint
        </span>
      </button>

      {/* Look Pad (Unobtrusive Dark Glass Camera Circle) */}
      <div
        data-testid="touch-look-stick"
        style={controlStyle('look', lookSize)}
        className={`touch-glass-pad rounded-full flex items-center justify-center pointer-events-auto touch-none ${
          lookPadActive ? 'border-[#d86c5a]/65 shadow-[0_0_16px_rgba(170,48,42,0.35)]' : ''
        }`}
        onPointerDown={handleLookStickDown}
        onPointerMove={handleLookStickMove}
        onPointerUp={handleLookStickUp}
        onPointerCancel={handleLookStickUp}
        aria-label="Look camera pad"
      >
        <Eye
          className="absolute top-2 text-[#d8cbb6]/42 pointer-events-none"
          style={{ width: iconPx(12), height: iconPx(12) }}
        />
        <div
          className="touch-glass-knob rounded-full pointer-events-none"
          style={{
            width: `${Math.round(lookSize * 0.4)}px`,
            height: `${Math.round(lookSize * 0.4)}px`,
            transform: `translate3d(${lookStickOffset.x}px, ${lookStickOffset.y}px, 0)`,
          }}
        />
      </div>

      {/* Primary Use / Hide / Exit Button (Right Thumb Anchor) */}
      <button
        type="button"
        data-testid="touch-use-btn"
        style={controlStyle('use')}
        onPointerDown={(e) => {
          e.stopPropagation();
          onInteract();
        }}
        aria-label={useLabel}
        className="touch-glass-btn touch-glass-btn-use rounded-full flex flex-col items-center justify-center gap-0.5 pointer-events-auto cursor-pointer"
      >
        <Hand style={{ width: iconPx(21), height: iconPx(21) }} strokeWidth={1.9} />
        <span
          className="font-semibold leading-none tracking-wide"
          style={{ fontSize: `${labelSize}px` }}
        >
          {useLabel}
        </span>
      </button>

      {/* Crouch Toggle */}
      <button
        type="button"
        data-testid="touch-crouch-btn"
        style={controlStyle('crouch')}
        onPointerDown={(e) => {
          e.stopPropagation();
          onCrouch();
        }}
        aria-label="Toggle crouch"
        aria-pressed={isCrouching}
        className={`rounded-full flex flex-col items-center justify-center gap-0.5 pointer-events-auto cursor-pointer ${
          isCrouching ? 'touch-glass-btn touch-glass-btn-active' : 'touch-glass-btn'
        }`}
      >
        <Footprints style={{ width: iconPx(18), height: iconPx(18) }} strokeWidth={1.85} />
        <span
          className="font-medium leading-none tracking-wide"
          style={{ fontSize: `${labelSize}px` }}
        >
          Crouch
        </span>
      </button>

      {/* Drop Held Item */}
      <button
        type="button"
        data-testid="touch-drop-btn"
        disabled={!hasItem}
        style={{
          ...controlStyle('drop'),
          opacity: hasItem ? layout.opacity : Math.max(0.22, layout.opacity * 0.42),
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (hasItem) onDrop();
        }}
        aria-label="Drop held item"
        className="touch-glass-btn rounded-full flex flex-col items-center justify-center gap-0.5 pointer-events-auto cursor-pointer disabled:pointer-events-none"
      >
        <PackageMinus style={{ width: iconPx(17), height: iconPx(17) }} strokeWidth={1.8} />
        <span
          className="font-medium leading-none tracking-wide"
          style={{ fontSize: `${labelSize}px` }}
        >
          Drop
        </span>
      </button>

      {/* Throw Distraction (visible when player carries a throwable) */}
      {throwableCount > 0 && (
        <button
          type="button"
          data-testid="touch-throw-btn"
          style={controlStyle('throw')}
          onPointerDown={(e) => {
            e.stopPropagation();
            onThrow();
          }}
          aria-label={`Throw distraction${heldThrowable ? ` (${heldThrowable.replace('_', ' ')})` : ''}`}
          className="touch-glass-btn rounded-full flex flex-col items-center justify-center gap-0.5 pointer-events-auto cursor-pointer border-[#c9a366]/55"
        >
          <Send style={{ width: iconPx(17), height: iconPx(17) }} strokeWidth={1.85} />
          <span
            className="font-medium leading-none font-mono-num"
            style={{ fontSize: `${labelSize}px` }}
          >
            {throwableCount}
          </span>
        </button>
      )}

      {/* Tranquilizer Utility (tucked neatly below top-right Pause/Mute, clear of Day HUD & thumb arc) */}
      {hasTranquilizer && (
        <div
          className="absolute right-3 top-16 sm:right-5 sm:top-20 flex items-center gap-2 pointer-events-auto"
          style={{ opacity: layout.opacity }}
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleTranquilizer();
            }}
            aria-label="Swap Tranquilizer Pistol"
            className={`px-3 h-10 rounded-full text-[11px] font-medium border cursor-pointer ${
              tranquilizerEquipped
                ? 'bg-[#10242c]/90 border-[#45d3e6] text-[#d6f9ff]'
                : 'bg-[#0b0d12]/82 border-[#d6c6ae]/28 text-[#e5dccf]'
            }`}
          >
            {tranquilizerEquipped ? 'Hands' : 'Tranq'}
          </button>

          {tranquilizerEquipped && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onShoot();
              }}
              aria-label="Fire Tranquilizer Pistol"
              className="w-12 h-12 rounded-full bg-[#134c57]/90 border border-[#5be3f5]/75 text-white flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold font-mono-num active:scale-95 cursor-pointer"
            >
              <Crosshair className="w-4 h-4" />
              <span>
                {dartAmmo}/{maxDartAmmo}
              </span>
            </button>
          )}
        </div>
      )}
      </div>
    </div>
  );
};
