import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  Footprints,
  Hand,
  PackageMinus,
  RotateCcw,
  Save,
  Send,
  X,
  Zap,
} from 'lucide-react';
import {
  clampTouchControlPos,
  cloneTouchLayout,
  DEFAULT_TOUCH_LAYOUT,
  findOverlappingControls,
  MAX_BUTTON_SCALE,
  MAX_TOUCH_OPACITY,
  MAX_TOUCH_SENSITIVITY,
  MIN_BUTTON_SCALE,
  MIN_TOUCH_OPACITY,
  MIN_TOUCH_SENSITIVITY,
  TOUCH_CONTROL_IDS,
  TOUCH_CONTROL_META,
  TouchControlId,
  TouchLayoutConfig,
} from '../game/touchLayout';

interface TouchLayoutEditorProps {
  initialLayout: TouchLayoutConfig;
  onSave: (next: TouchLayoutConfig) => void;
  onClose: () => void;
}

const CONTROL_ICONS: Record<TouchControlId, React.ReactNode> = {
  move: null,
  look: <Eye className="w-4 h-4 text-[#e5d8c3]" />,
  sprint: <Zap className="w-4 h-4 text-[#e5d8c3]" />,
  crouch: <Footprints className="w-4 h-4 text-[#e5d8c3]" />,
  use: <Hand className="w-5 h-5 text-[#fdf4e8]" />,
  throw: <Send className="w-4 h-4 text-[#e5d8c3]" />,
  drop: <PackageMinus className="w-4 h-4 text-[#e5d8c3]" />,
};

export const TouchLayoutEditor: React.FC<TouchLayoutEditorProps> = ({
  initialLayout,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<TouchLayoutConfig>(() => cloneTouchLayout(initialLayout));
  const [selectedId, setSelectedId] = useState<TouchControlId | null>('use');
  const [draggingId, setDraggingId] = useState<TouchControlId | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window === 'undefined' ? 844 : window.innerWidth,
    h: typeof window === 'undefined' ? 390 : window.innerHeight,
  }));
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragOffsetRef = useRef({ dx: 0, dy: 0 });

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const overlappingSet = new Set<TouchControlId>();
  for (const [a, b] of findOverlappingControls(draft, viewport.w, viewport.h, 2)) {
    overlappingSet.add(a);
    overlappingSet.add(b);
  }

  const startDrag = (id: TouchControlId, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedId(id);
    setDraggingId(id);
    const curX = rect.left + draft.positions[id].x * rect.width;
    const curY = rect.top + draft.positions[id].y * rect.height;
    dragOffsetRef.current = { dx: e.clientX - curX, dy: e.clientY - curY };
  };

  const moveDrag = (id: TouchControlId, e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingId !== id) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nextX = (e.clientX - dragOffsetRef.current.dx - rect.left) / rect.width;
    const nextY = (e.clientY - dragOffsetRef.current.dy - rect.top) / rect.height;
    const clamped = clampTouchControlPos(
      { x: nextX, y: nextY },
      id,
      draft.buttonScale,
      rect.width,
      rect.height
    );
    setDraft((prev) => ({
      ...prev,
      positions: {
        ...prev.positions,
        [id]: clamped,
      },
    }));
  };

  const endDrag = (id: TouchControlId, e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingId !== id) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDraggingId(null);
  };

  const handleScaleChange = (nextScale: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    const w = rect?.width ?? viewport.w;
    const h = rect?.height ?? viewport.h;
    setDraft((prev) => {
      const positions = { ...prev.positions };
      for (const id of TOUCH_CONTROL_IDS) {
        positions[id] = clampTouchControlPos(positions[id], id, nextScale, w, h);
      }
      return { ...prev, buttonScale: nextScale, positions };
    });
  };

  const handleReset = () => {
    setDraft(cloneTouchLayout(DEFAULT_TOUCH_LAYOUT));
    setSelectedId('use');
  };

  const handleSave = () => {
    onSave(cloneTouchLayout(draft));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customize Touch Controls"
      data-testid="touch-layout-editor"
      className="fixed inset-0 z-50 bg-[#050609]/92 touch-none select-none overflow-hidden pointer-events-auto"
    >
      {/* Interactive Drag Stage */}
      <div
        ref={stageRef}
        className="touch-editor-grid fixed inset-0"
        onPointerDown={() => setSelectedId(null)}
      >
        {/* Center Reticle Reference */}
        <div
          aria-hidden="true"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border border-dashed border-white/28 pointer-events-none"
        />

        {/* Compact Top Floating Toolbar */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="horror-plate fixed top-2 left-1/2 -translate-x-1/2 z-20 w-[min(96vw,760px)] rounded px-3 py-2 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-baseline gap-2.5">
              <h2 className="font-display text-lg sm:text-xl font-semibold text-[#f4ecdf] leading-none whitespace-nowrap">
                Customize Controls
              </h2>
              <span className="hidden sm:inline text-[11px] text-[#b3a48e] truncate">
                Drag any circle to reposition
                {overlappingSet.size > 0 ? ' · Overlapping controls highlighted' : ''}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="touch-editor-reset"
                onClick={handleReset}
                className="horror-btn-secondary flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-sm cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset to Default</span>
                <span className="sm:hidden">Reset</span>
              </button>
              <button
                type="button"
                data-testid="touch-editor-cancel"
                onClick={onClose}
                aria-label="Cancel layout editing"
                className="horror-btn-secondary flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-sm cursor-pointer whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                data-testid="touch-editor-save"
                onClick={handleSave}
                className="horror-btn-primary flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-sm cursor-pointer whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>
          </div>

          {/* Sliders Row */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4 pt-1 border-t border-[#b8925a]/18">
            <label className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#d6cec3] whitespace-nowrap">
                <span>Button Size</span>
                <span className="font-mono-num text-[#e6c58b]">
                  {Math.round(draft.buttonScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                data-testid="touch-size-slider"
                min={Math.round(MIN_BUTTON_SCALE * 100)}
                max={Math.round(MAX_BUTTON_SCALE * 100)}
                value={Math.round(draft.buttonScale * 100)}
                onChange={(e) => handleScaleChange(Number(e.target.value) / 100)}
                className="w-full accent-[#b23631] cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#d6cec3] whitespace-nowrap">
                <span>Transparency</span>
                <span className="font-mono-num text-[#e6c58b]">
                  {Math.round(draft.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                data-testid="touch-opacity-slider"
                min={Math.round(MIN_TOUCH_OPACITY * 100)}
                max={Math.round(MAX_TOUCH_OPACITY * 100)}
                value={Math.round(draft.opacity * 100)}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    opacity: Number(e.target.value) / 100,
                  }))
                }
                className="w-full accent-[#b23631] cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#d6cec3] whitespace-nowrap">
                <span>Look Sens</span>
                <span className="font-mono-num text-[#e6c58b]">
                  {draft.lookSensitivity.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                data-testid="touch-sens-slider"
                min={Math.round(MIN_TOUCH_SENSITIVITY * 100)}
                max={Math.round(MAX_TOUCH_SENSITIVITY * 100)}
                value={Math.round(draft.lookSensitivity * 100)}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    lookSensitivity: Number(e.target.value) / 100,
                  }))
                }
                className="w-full accent-[#c9a366] cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* All 7 Draggable Control Previews */}
        {TOUCH_CONTROL_IDS.map((id) => {
          const meta = TOUCH_CONTROL_META[id];
          const size = Math.round(meta.baseSize * draft.buttonScale);
          const pos = draft.positions[id];
          const isSelected = selectedId === id;
          const isDragging = draggingId === id;
          const isOverlapping = overlappingSet.has(id);
          const isPad = id === 'move' || id === 'look';

          return (
            <div
              key={id}
              data-testid={`editor-control-${id}`}
              onPointerDown={(e) => startDrag(id, e)}
              onPointerMove={(e) => moveDrag(id, e)}
              onPointerUp={(e) => endDrag(id, e)}
              onPointerCancel={(e) => endDrag(id, e)}
              style={{
                position: 'fixed',
                left: `${pos.x * 100}%`,
                top: `${pos.y * 100}%`,
                width: `${size}px`,
                height: `${size}px`,
                transform: 'translate(-50%, -50%)',
                opacity: draft.opacity,
                zIndex: isDragging ? 30 : isSelected ? 25 : 15,
              }}
              className={`rounded-full flex flex-col items-center justify-center gap-0.5 cursor-grab active:cursor-grabbing touch-none ${
                isPad ? 'touch-glass-pad' : id === 'use' ? 'touch-glass-btn touch-glass-btn-use' : 'touch-glass-btn'
              } ${
                isOverlapping
                  ? 'ring-2 ring-[#e04c44] shadow-[0_0_20px_rgba(224,76,68,0.6)]'
                  : isSelected
                    ? 'ring-2 ring-[#e2c286]'
                    : ''
              }`}
              aria-label={`Drag ${meta.label}`}
            >
              {isPad ? (
                <>
                  <div
                    className="touch-glass-knob rounded-full flex items-center justify-center pointer-events-none"
                    style={{
                      width: `${Math.round(size * 0.42)}px`,
                      height: `${Math.round(size * 0.42)}px`,
                    }}
                  >
                    {CONTROL_ICONS[id]}
                  </div>
                  <span className="absolute -bottom-5 text-[10px] font-medium text-[#ede3d2] bg-[#0a0c10]/90 px-1.5 py-0.5 rounded whitespace-nowrap pointer-events-none">
                    {meta.label}
                  </span>
                </>
              ) : (
                <>
                  {CONTROL_ICONS[id]}
                  <span className="text-[9px] font-medium leading-none pointer-events-none">
                    {id === 'throw' ? 'Throw' : meta.label}
                  </span>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
