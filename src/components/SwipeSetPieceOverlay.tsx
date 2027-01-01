import { type PointerEvent as ReactPointerEvent, type RefObject, useRef, useState } from 'react';
import type { SoccerEngine3D } from '../game/engine3d';

export interface SwipePathPoint {
  dx: number; // normalized lateral offset from stroke start (negative = left, positive = right)
  dy: number; // normalized forward offset from stroke start (positive = upward toward goal)
}

interface StrokePoint {
  x: number;
  y: number;
}

interface SwipeSetPieceOverlayProps {
  engineRef: RefObject<SoccerEngine3D | null>;
  kind: 'FREE_KICK' | 'PENALTY';
}

function buildNormalizedPath(
  points: StrokePoint[],
  viewportW: number,
  viewportH: number
): SwipePathPoint[] | null {
  if (points.length < 2) return null;
  const start = points[0];
  const end = points[points.length - 1];
  const chordLen = Math.hypot(end.x - start.x, end.y - start.y);
  if (chordLen < 16) return null;

  const refSpan = Math.max(210, Math.min(viewportW, viewportH) * 0.56);
  const path: SwipePathPoint[] = points.map((p) => ({
    dx: (p.x - start.x) / refSpan,
    dy: (start.y - p.y) / refSpan,
  }));

  // Ensure the stroke has meaningful forward intent toward the pitch (dy > 0)
  const maxDy = path.reduce((m, pt) => Math.max(m, pt.dy), -Infinity);
  if (maxDy < 0.04) return null;

  return path;
}

function buildSvgPath(points: StrokePoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) * 0.5;
    const midY = (points[i].y + points[i + 1].y) * 0.5;
    d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

function computeDisplayPower(path: SwipePathPoint[], durationMs?: number): number {
  let arcLen = 0;
  for (let i = 1; i < path.length; i++) {
    arcLen += Math.hypot(path[i].dx - path[i - 1].dx, path[i].dy - path[i - 1].dy);
  }
  const durSec = durationMs ? Math.max(0.08, Math.min(1.35, durationMs / 1000)) : 0.38;
  const vel = arcLen / durSec;
  const speedFactor = durationMs ? Math.max(-0.14, Math.min(0.28, (vel - 1.15) / 2.6)) : 0;
  return Math.max(0.2, Math.min(1, (arcLen / 0.92) * (1 + speedFactor * 0.55)));
}

export function SwipeSetPieceOverlay({ engineRef, kind }: SwipeSetPieceOverlayProps) {
  const [points, setPoints] = useState<StrokePoint[]>([]);
  const [powerPct, setPowerPct] = useState<number | null>(null);
  const activePointerId = useRef<number | null>(null);
  const pointsRef = useRef<StrokePoint[]>([]);
  const strokeStartTimeRef = useRef<number>(0);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = { x: e.clientX, y: e.clientY };
    pointsRef.current = [p];
    strokeStartTimeRef.current = performance.now();
    setPoints([p]);
    setPowerPct(null);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    const pts = pointsRef.current;
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(e.clientX - last.x, e.clientY - last.y) >= 6) {
      const next = [...pts, { x: e.clientX, y: e.clientY }];
      pointsRef.current = next;
      setPoints(next);
      const path = buildNormalizedPath(next, window.innerWidth, window.innerHeight);
      if (path) {
        const elapsedMs = Math.max(80, performance.now() - strokeStartTimeRef.current);
        setPowerPct(Math.round(computeDisplayPower(path, elapsedMs) * 100));
        engineRef.current?.previewSetPieceSwipe(path, elapsedMs);
      } else {
        setPowerPct(null);
        engineRef.current?.previewSetPieceSwipe(null);
      }
    }
  };

  const finishStroke = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (activePointerId.current !== e.pointerId) return;
    activePointerId.current = null;
    const pts = pointsRef.current;
    const elapsedMs = Math.max(80, performance.now() - strokeStartTimeRef.current);
    pointsRef.current = [];
    setPoints([]);
    setPowerPct(null);

    if (cancelled || pts.length < 2) {
      engineRef.current?.previewSetPieceSwipe(null);
      return;
    }

    const path = buildNormalizedPath(pts, window.innerWidth, window.innerHeight);
    if (path) {
      engineRef.current?.executeSetPieceSwipe(path, elapsedMs);
    } else {
      engineRef.current?.previewSetPieceSwipe(null);
    }
  };

  const pathD = buildSvgPath(points);
  const startPt = points[0];
  const endPt = points.length > 1 ? points[points.length - 1] : null;
  const strokeColor =
    powerPct !== null && powerPct > 84 ? '#f97316' : '#f5b700';

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishStroke(e, false)}
      onPointerCancel={(e) => finishStroke(e, true)}
      className="fixed inset-0 z-30 touch-none cursor-crosshair select-none"
      aria-label={kind === 'PENALTY' ? 'Arraste para bater o pênalti' : 'Arraste para bater a falta'}
    >
      {/* Live exact finger trail SVG */}
      {pathD && (
        <svg className="pointer-events-none fixed inset-0 h-full w-full overflow-visible">
          <path
            d={pathD}
            fill="none"
            stroke="rgba(11, 26, 19, 0.55)"
            strokeWidth={11}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={pathD}
            fill="none"
            stroke={strokeColor}
            strokeWidth={5.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {startPt && (
            <circle
              cx={startPt.x}
              cy={startPt.y}
              r={8}
              fill="rgba(255,255,255,0.2)"
              stroke="#ffffff"
              strokeWidth={2}
            />
          )}
          {endPt && (
            <circle
              cx={endPt.x}
              cy={endPt.y}
              r={9}
              fill={strokeColor}
              stroke="#0B1A13"
              strokeWidth={2.5}
            />
          )}
        </svg>
      )}

      {/* Minimal live power indicator while drawing */}
      {powerPct !== null ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-16 z-40 flex justify-center">
          <div className="rounded-xl bg-[#0B1A13]/92 border border-white/15 px-3.5 py-1.5 text-xs font-bold tabular-nums text-white">
            Força do traçado{' '}
            <strong className={powerPct > 84 ? 'text-orange-400' : 'text-[#F5B700]'}>
              {powerPct}%
            </strong>
          </div>
        </div>
      ) : (
        <div className="pointer-events-none fixed inset-x-0 bottom-16 z-40 flex justify-center px-3">
          <div className="rounded-xl bg-[#0B1A13]/88 border border-[#F5B700]/55 px-4 py-1.5 text-center">
            <span className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wide text-[#F5B700]">
              {kind === 'PENALTY'
                ? 'Desenhe a trajetória exata do pênalti'
                : 'Desenhe a trajetória exata da falta'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export function PenaltyDiveSwipeOverlay({ engineRef }: { engineRef: RefObject<SoccerEngine3D | null> }) {
  const [drag, setDrag] = useState<{ sx: number; sy: number; cx: number; cy: number } | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const startRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const triggeredRef = useRef<boolean>(false);

  const handleDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    startRef.current = { x: e.clientX, y: e.clientY };
    triggeredRef.current = false;
    setDrag({ sx: e.clientX, sy: e.clientY, cx: e.clientX, cy: e.clientY });
  };

  const dispatchDive = (dxPx: number, dyPx: number) => {
    const span = Math.max(120, Math.min(window.innerWidth, window.innerHeight) * 0.28);
    const dxNorm = Math.max(-1.2, Math.min(1.2, dxPx / span));
    const dyNorm = Math.max(-1.0, Math.min(1.0, -dyPx / span));
    engineRef.current?.triggerPenaltyDive(dxNorm, dyNorm);
    triggeredRef.current = true;
  };

  const handleMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    setDrag({ sx: startRef.current.x, sy: startRef.current.y, cx: e.clientX, cy: e.clientY });
    if (!triggeredRef.current) {
      const dx = e.clientX - startRef.current.x;
      const dy = e.clientY - startRef.current.y;
      if (Math.hypot(dx, dy) >= 44) {
        dispatchDive(dx, dy);
      }
    }
  };

  const handleEnd = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    if (!cancelled && !triggeredRef.current) {
      const dx = e.clientX - startRef.current.x;
      const dy = e.clientY - startRef.current.y;
      if (Math.hypot(dx, dy) >= 20) {
        dispatchDive(dx, dy);
      }
    }
    setDrag(null);
  };

  return (
    <div
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={(e) => handleEnd(e, false)}
      onPointerCancel={(e) => handleEnd(e, true)}
      className="fixed inset-x-0 top-14 bottom-24 z-20 touch-none cursor-grab select-none"
      aria-label="Arraste na direção da bola para pular e defender o pênalti"
    >
      {drag && Math.hypot(drag.cx - drag.sx, drag.cy - drag.sy) >= 12 ? (
        <svg className="pointer-events-none fixed inset-0 h-full w-full overflow-visible">
          <line
            x1={drag.sx}
            y1={drag.sy}
            x2={drag.cx}
            y2={drag.cy}
            stroke="rgba(11, 26, 19, 0.55)"
            strokeWidth={10}
            strokeLinecap="round"
          />
          <line
            x1={drag.sx}
            y1={drag.sy}
            x2={drag.cx}
            y2={drag.cy}
            stroke="#38BDF8"
            strokeWidth={5}
            strokeLinecap="round"
          />
          <circle cx={drag.cx} cy={drag.cy} r={8} fill="#38BDF8" stroke="#0B1A13" strokeWidth={2.5} />
        </svg>
      ) : (
        <div className="pointer-events-none fixed inset-x-0 bottom-20 flex justify-center px-3">
          <div className="rounded-xl bg-[#0B1A13]/88 border border-sky-400/55 px-3.5 py-1.5 text-center">
            <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide text-sky-300">
              Arraste no gol para pular e defender
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
