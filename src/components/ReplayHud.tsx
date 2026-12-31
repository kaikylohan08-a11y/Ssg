import { type MutableRefObject, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FastForward,
  Pause,
  Play,
  Rewind,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { SoccerEngine3D } from '../game/engine3d';
import type { ReplayCameraMode, ReplayStateSnapshot } from '../game/types';
import { sound } from '../game/audio';

const SPEEDS = [0.25, 0.5, 1, 2];

const CAMERA_MODES: Array<{ id: ReplayCameraMode; label: string }> = [
  { id: 'ORBIT', label: 'Livre' },
  { id: 'BROADCAST', label: 'TV' },
  { id: 'BALL', label: 'Bola' },
  { id: 'PLAYER', label: 'Jogador' },
];

function formatSec(sec: number): string {
  const s = Math.max(0, sec);
  return `${s.toFixed(1)}s`;
}

interface ReplayHudProps {
  engineRef: MutableRefObject<SoccerEngine3D | null>;
  state: ReplayStateSnapshot;
  hudHidden: boolean;
  onToggleHudHidden: () => void;
  onExit: () => void;
}

export function ReplayHud({
  engineRef,
  state,
  hudHidden,
  onToggleHudHidden,
  onExit,
}: ReplayHudProps) {
  const [dragging, setDragging] = useState(false);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);

  const canOrbit = state.cameraMode === 'ORBIT' || state.cameraMode === 'PLAYER';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      pinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (pinchDistRef.current !== null) {
        const delta = (pinchDistRef.current - dist) * 0.055;
        engineRef.current?.adjustReplayZoom(delta);
      }
      pinchDistRef.current = dist;
    } else if (pointersRef.current.size === 1 && canOrbit) {
      engineRef.current?.adjustReplayOrbit(-dx * 0.0075, dy * 0.0055);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchDistRef.current = null;
    if (pointersRef.current.size === 0) setDragging(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!canOrbit) return;
    engineRef.current?.adjustReplayZoom(e.deltaY * 0.015);
  };

  const cycleSpeed = () => {
    sound.playTap();
    const curIdx = SPEEDS.findIndex((s) => Math.abs(s - state.speed) < 0.05);
    const next = SPEEDS[(curIdx + 1) % SPEEDS.length];
    engineRef.current?.setReplaySpeed(next);
  };

  return (
    <div
      className={`fixed inset-0 z-40 select-none ${canOrbit ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : ''}`}
      style={{ touchAction: 'none' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
    >
      {/* Top Broadcast Corner Badge */}
      {!hudHidden ? (
        <div className="pointer-events-none fixed top-3 left-3 right-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 rounded-xl bg-[#07130E]/90 border border-[#F5B700]/45 px-3 py-1.5">
            <span className="font-display text-lg font-extrabold italic tracking-wide text-[#F5B700] leading-none">
              REPLAY
            </span>
            <span className="h-3.5 w-px bg-white/20" />
            <span className="text-[11px] font-bold text-white tabular-nums">
              {state.speed}×
            </span>
            <span className="h-3.5 w-px bg-white/20 hidden sm:inline-block" />
            <span className="text-[11px] font-semibold text-emerald-300 hidden sm:inline-block truncate max-w-[180px]">
              {state.focusLabel}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sound.playTap();
                onToggleHudHidden();
              }}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-[#07130E]/90 border border-white/15 text-xs font-semibold text-stone-200 hover:bg-[#10231A] transition-colors cursor-pointer"
              title="Ocultar controles (H)"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ocultar</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playTap();
                onExit();
              }}
              className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl bg-rose-600/90 border border-rose-400/40 text-xs font-bold text-white hover:bg-rose-500 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            sound.playTap();
            onToggleHudHidden();
          }}
          className="fixed bottom-3 right-3 inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-[#07130E]/82 border border-white/20 text-xs font-semibold text-white hover:bg-[#10231A] transition-colors cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5 text-[#F5B700]" />
          <span>Mostrar controles</span>
        </button>
      )}

      {/* Subtle Bottom PES Replay Control Dock */}
      {!hudHidden && (
        <div className="pointer-events-none fixed inset-x-0 bottom-3 flex flex-col items-center px-2 sm:px-4 pb-safe">
          {canOrbit && (
            <div className="mb-1.5 text-[10px] font-medium text-white/75 tracking-wide bg-black/55 px-2.5 py-0.5 rounded-md">
              Arraste para girar 360° · Pinça / scroll ou + / − para aproximar
            </div>
          )}

          <div className="pointer-events-auto w-full max-w-3xl rounded-2xl bg-[#07130E]/92 border border-white/15 px-3 py-2.5 sm:px-4 sm:py-3 space-y-2.5">
            {/* Timeline Scrubber */}
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-bold text-[#F5B700] tabular-nums w-10 text-right">
                {formatSec(state.currentTimeSec)}
              </span>
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(state.progress * 1000)}
                onChange={(e) => {
                  const p = Number(e.target.value) / 1000;
                  engineRef.current?.setReplayProgress(p);
                }}
                aria-label="Linha do tempo do replay"
                className="flex-1 h-1.5 accent-[#F5B700] cursor-pointer"
              />
              <span className="text-[11px] font-semibold text-stone-400 tabular-nums w-10">
                {formatSec(state.durationSec)}
              </span>
            </div>

            {/* Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Transport */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    sound.playTap();
                    engineRef.current?.setReplayProgress(0);
                  }}
                  className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/8 text-stone-200 hover:bg-white/16 transition-colors cursor-pointer"
                  title="Voltar ao início"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playTap();
                    engineRef.current?.stepReplayTime(-1.5);
                  }}
                  className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/8 text-stone-200 hover:bg-white/16 transition-colors cursor-pointer"
                  title="Retroceder 1.5s"
                >
                  <Rewind className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playTap();
                    engineRef.current?.setReplayPlaying(!state.playing);
                  }}
                  className="flex items-center justify-center w-9 h-9 rounded-xl bg-[#F5B700] text-[#0B1A13] hover:bg-[#ffc61a] transition-colors cursor-pointer"
                  title={state.playing ? 'Pausar (Espaço)' : 'Reproduzir (Espaço)'}
                >
                  {state.playing ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playTap();
                    engineRef.current?.stepReplayTime(1.5);
                  }}
                  className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/8 text-stone-200 hover:bg-white/16 transition-colors cursor-pointer"
                  title="Avançar 1.5s"
                >
                  <FastForward className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={cycleSpeed}
                  className="min-w-[44px] h-8 px-2 rounded-lg bg-white/10 border border-white/12 text-[11px] font-extrabold text-[#F5B700] hover:bg-white/18 tabular-nums transition-colors cursor-pointer"
                  title="Velocidade do replay"
                >
                  {state.speed}×
                </button>
              </div>

              {/* Camera Mode Switcher */}
              <div className="flex items-center gap-1 rounded-xl bg-black/40 p-1 border border-white/10">
                <Camera className="w-3.5 h-3.5 text-stone-400 ml-1 mr-0.5 hidden sm:block" />
                {CAMERA_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      sound.playTap();
                      engineRef.current?.setReplayCameraMode(m.id);
                    }}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      state.cameraMode === m.id
                        ? 'bg-[#F5B700] text-[#0B1A13]'
                        : 'text-stone-300 hover:bg-white/10'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Focus & Zoom */}
              <div className="flex items-center gap-1">
                {canOrbit && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playTap();
                        engineRef.current?.cycleReplayFocus(-1);
                      }}
                      className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/8 text-stone-200 hover:bg-white/16 transition-colors cursor-pointer"
                      title="Alvo anterior"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playTap();
                        engineRef.current?.cycleReplayFocus(1);
                      }}
                      className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/8 text-stone-200 hover:bg-white/16 transition-colors cursor-pointer"
                      title="Próximo jogador / bola"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.adjustReplayZoom(2.6)}
                      className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/8 text-stone-200 hover:bg-white/16 transition-colors cursor-pointer"
                      title="Afastar câmera"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.adjustReplayZoom(-2.6)}
                      className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/8 text-stone-200 hover:bg-white/16 transition-colors cursor-pointer"
                      title="Aproximar câmera"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
