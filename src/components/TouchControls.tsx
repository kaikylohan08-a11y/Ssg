import { useRef, useState } from 'react';
import type { SoccerEngine3D } from '../game/engine3d';
import type { SkillMoveKind } from '../game/types';

interface TouchControlsProps {
  engineRef: React.RefObject<SoccerEngine3D | null>;
  hasBall: boolean;
  shotCharge: number;
  chargeKind?: 'SHOT' | 'PASS' | 'LOB' | null;
  isCrossCharge?: boolean;
  isChipCharge?: boolean;
  isFinesseCharge?: boolean;
  isLoftedThroughCharge?: boolean;
  canCallPass?: boolean;
  isChargingShot?: boolean;
  visible: boolean;
  starMode?: boolean;
  isPenaltyDefend?: boolean;
  secondManPressActive?: boolean;
  offsideTrapActive?: boolean;
}

const STICK_RADIUS = 42;
const CROSS_DRAG_THRESHOLD = 12;
const SKILL_DRAG_THRESHOLD = 18;

const SKILL_LABELS: Record<SkillMoveKind, string> = {
  RAINBOW: 'Lambreta',
  PULLBACK: 'Puxada',
  STEPOVER_LEFT: 'Pedalada ◄',
  STEPOVER_RIGHT: 'Pedalada ►',
};

/** Four subtle directional triangles inside the button rim, matching eFootball/PES style */
function ButtonPips() {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-[7px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[3.5px] border-l-transparent border-r-[3.5px] border-r-transparent border-b-[4.5px] border-b-white/80"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[7px] left-1/2 -translate-x-1/2 w-0 h-0 border-l-[3.5px] border-l-transparent border-r-[3.5px] border-r-transparent border-t-[4.5px] border-t-white/80"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-[7px] top-1/2 -translate-y-1/2 w-0 h-0 border-t-[3.5px] border-t-transparent border-b-[3.5px] border-b-transparent border-r-[4.5px] border-r-white/80"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-[7px] top-1/2 -translate-y-1/2 w-0 h-0 border-t-[3.5px] border-t-transparent border-b-[3.5px] border-b-transparent border-l-[4.5px] border-l-white/80"
      />
    </>
  );
}

interface ChargeRingProps {
  charge: number;
  color: string;
}

function ChargeRing({ charge, color }: ChargeRingProps) {
  if (charge <= 0.02) return null;
  const r = 36;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - Math.min(1, charge));
  return (
    <svg className="pointer-events-none absolute inset-[-2px] -rotate-90" viewBox="0 0 80 80">
      <circle
        cx="40"
        cy="40"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TouchControls({
  engineRef,
  hasBall,
  shotCharge,
  chargeKind = null,
  isCrossCharge = false,
  isChipCharge = false,
  isFinesseCharge = false,
  isLoftedThroughCharge = false,
  canCallPass = false,
  isChargingShot = false,
  visible,
  starMode = false,
  isPenaltyDefend = false,
  secondManPressActive = false,
  offsideTrapActive = false,
}: TouchControlsProps) {
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const [shootPressed, setShootPressed] = useState(false);
  const [passPressed, setPassPressed] = useState(false);
  const [lobPressed, setLobPressed] = useState(false);
  const [sprintPressed, setSprintPressed] = useState(false);
  const [superCancelFlash, setSuperCancelFlash] = useState(false);

  const stickPointerId = useRef<number | null>(null);
  const stickCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const stickLastSample = useRef<{ x: number; y: number; t: number }>({ x: 0, y: 0, t: 0 });
  const superCancelTriggeredRef = useRef<boolean>(false);
  const superCancelTimerRef = useRef<number | null>(null);

  const shootPointerId = useRef<number | null>(null);
  const passPointerId = useRef<number | null>(null);
  const lobPointerId = useRef<number | null>(null);
  const sprintPointerId = useRef<number | null>(null);

  // Chute -> Drag DOWN for Colocado (Finesse Shot), Drag UP for Cavadinha (Chip Shot)
  const shootStartY = useRef<number>(0);
  const isFinesseRef = useRef<boolean>(false);
  const isChipRef = useRef<boolean>(false);
  const [isFinesse, setIsFinesse] = useState(false);
  const [isChip, setIsChip] = useState(false);
  const [shootDragY, setShootDragY] = useState(0);

  // Passe -> Drag UP for Cruzamento (Lofted Cross / Long Lob)
  const passStartY = useRef<number>(0);
  const isCrossRef = useRef<boolean>(false);
  const [isCross, setIsCross] = useState(false);
  const [passDragY, setPassDragY] = useState(0);

  // Enfiada -> Drag UP for Enfiada por Cima (Lofted Through Ball)
  const lobStartY = useRef<number>(0);
  const isLoftedRef = useRef<boolean>(false);
  const [isLofted, setIsLofted] = useState(false);
  const [lobDragY, setLobDragY] = useState(0);

  // Acelerar & Finta -> Hold to sprint, drag in 4 directions for distinct skill moves
  const sprintStartPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const sprintSkillFiredRef = useRef<boolean>(false);
  const [sprintDragOffset, setSprintDragOffset] = useState({ x: 0, y: 0 });
  const [activeSkillKind, setActiveSkillKind] = useState<SkillMoveKind | null>(null);

  if (!visible) return null;

  const updateStick = (clientX: number, clientY: number, checkFlick = false) => {
    const dx = clientX - stickCenter.current.x;
    const dy = clientY - stickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, STICK_RADIUS);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;

    setStickOffset({ x: ox, y: oy });

    const deadzone = 5;
    const normX = dist < deadzone ? 0 : ox / STICK_RADIUS;
    const normY = dist < deadzone ? 0 : oy / STICK_RADIUS;
    engineRef.current?.setInputState({ moveX: normX, moveY: normY });

    const now = performance.now();
    if (checkFlick && (shootPointerId.current !== null || isChargingShot) && !superCancelTriggeredRef.current) {
      const stepDx = clientX - stickLastSample.current.x;
      const stepDy = clientY - stickLastSample.current.y;
      const stepDist = Math.hypot(stepDx, stepDy);
      const dtSec = Math.max(0.008, (now - stickLastSample.current.t) / 1000);
      const vel = stepDist / dtSec;
      if (vel > 280 && stepDist >= 11 && dist >= 10) {
        const flickLen = Math.hypot(stepDx, stepDy) || 1;
        const canceled = engineRef.current?.triggerSuperCancel(stepDx / flickLen, stepDy / flickLen);
        if (canceled) {
          superCancelTriggeredRef.current = true;
          setSuperCancelFlash(true);
          if (superCancelTimerRef.current !== null) window.clearTimeout(superCancelTimerRef.current);
          superCancelTimerRef.current = window.setTimeout(() => setSuperCancelFlash(false), 520);
        }
      }
    }
    stickLastSample.current = { x: clientX, y: clientY, t: now };
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    stickPointerId.current = e.pointerId;
    stickCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    stickLastSample.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    setStickActive(true);
    updateStick(e.clientX, e.clientY, false);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateStick(e.clientX, e.clientY, true);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    stickPointerId.current = null;
    setStickActive(false);
    setStickOffset({ x: 0, y: 0 });
    engineRef.current?.setInputState({ moveX: 0, moveY: 0 });
  };

  const handleShootDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    shootPointerId.current = e.pointerId;
    shootStartY.current = e.clientY;
    isFinesseRef.current = false;
    isChipRef.current = false;
    superCancelTriggeredRef.current = false;
    setIsFinesse(false);
    setIsChip(false);
    setShootDragY(0);
    setShootPressed(true);
    engineRef.current?.triggerShootDown();
  };

  const handleShootMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (shootPointerId.current !== e.pointerId) return;
    const dy = e.clientY - shootStartY.current;
    setShootDragY(Math.max(-18, Math.min(18, dy)));
    const finesseActive = dy > 12;
    const chipActive = dy < -12;
    if (finesseActive !== isFinesseRef.current) {
      isFinesseRef.current = finesseActive;
      setIsFinesse(finesseActive);
      engineRef.current?.setFinesseShot(finesseActive);
    }
    if (chipActive !== isChipRef.current) {
      isChipRef.current = chipActive;
      setIsChip(chipActive);
      engineRef.current?.setChipShot(chipActive);
    }
  };

  const handleShootUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (shootPointerId.current !== e.pointerId) return;
    shootPointerId.current = null;
    superCancelTriggeredRef.current = false;
    setShootPressed(false);
    isFinesseRef.current = false;
    isChipRef.current = false;
    setIsFinesse(false);
    setIsChip(false);
    setShootDragY(0);
    // Keep engine isFinesseShot / isChipShot latched until performShot() consumes them on the next frame
    engineRef.current?.triggerShootUp();
  };

  const handleShootCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (shootPointerId.current !== e.pointerId) return;
    shootPointerId.current = null;
    superCancelTriggeredRef.current = false;
    setShootPressed(false);
    isFinesseRef.current = false;
    isChipRef.current = false;
    setIsFinesse(false);
    setIsChip(false);
    setShootDragY(0);
    engineRef.current?.cancelActionCharge('SHOT');
  };

  const handlePassDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    passPointerId.current = e.pointerId;
    passStartY.current = e.clientY;
    isCrossRef.current = false;
    setIsCross(false);
    setPassDragY(0);
    setPassPressed(true);
    engineRef.current?.triggerPassDown();
  };

  const handlePassMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (passPointerId.current !== e.pointerId) return;
    const dy = e.clientY - passStartY.current;
    setPassDragY(Math.min(0, Math.max(-18, dy)));
    const crossActive = dy < -CROSS_DRAG_THRESHOLD;
    if (crossActive !== isCrossRef.current) {
      isCrossRef.current = crossActive;
      setIsCross(crossActive);
      engineRef.current?.setCrossPass(crossActive);
    }
  };

  const handlePassUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (passPointerId.current !== e.pointerId) return;
    passPointerId.current = null;
    setPassPressed(false);
    isCrossRef.current = false;
    setIsCross(false);
    setPassDragY(0);
    // Keep engine isCrossPass latched until pendingAction/performPass consumes and clears it
    engineRef.current?.triggerPassUp();
  };

  const handlePassCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (passPointerId.current !== e.pointerId) return;
    passPointerId.current = null;
    setPassPressed(false);
    isCrossRef.current = false;
    setIsCross(false);
    setPassDragY(0);
    engineRef.current?.cancelActionCharge('PASS');
  };

  const handleLobDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    lobPointerId.current = e.pointerId;
    lobStartY.current = e.clientY;
    isLoftedRef.current = false;
    setIsLofted(false);
    setLobDragY(0);
    setLobPressed(true);
    engineRef.current?.triggerLobDown();
  };

  const handleLobMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (lobPointerId.current !== e.pointerId) return;
    const dy = e.clientY - lobStartY.current;
    setLobDragY(Math.min(0, Math.max(-18, dy)));
    const loftedActive = dy < -CROSS_DRAG_THRESHOLD;
    if (loftedActive !== isLoftedRef.current) {
      isLoftedRef.current = loftedActive;
      setIsLofted(loftedActive);
      engineRef.current?.setLoftedThrough(loftedActive);
    }
  };

  const handleLobUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (lobPointerId.current !== e.pointerId) return;
    lobPointerId.current = null;
    setLobPressed(false);
    isLoftedRef.current = false;
    setIsLofted(false);
    setLobDragY(0);
    engineRef.current?.triggerLobUp();
  };

  const handleLobCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (lobPointerId.current !== e.pointerId) return;
    lobPointerId.current = null;
    setLobPressed(false);
    isLoftedRef.current = false;
    setIsLofted(false);
    setLobDragY(0);
    engineRef.current?.cancelActionCharge('LOB');
  };

  const handleSprintDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    sprintPointerId.current = e.pointerId;
    sprintStartPos.current = { x: e.clientX, y: e.clientY };
    sprintSkillFiredRef.current = false;
    setSprintDragOffset({ x: 0, y: 0 });
    setActiveSkillKind(null);
    setSprintPressed(true);
    engineRef.current?.triggerSprint(true);
  };

  const handleSprintMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (sprintPointerId.current !== e.pointerId) return;
    const dx = e.clientX - sprintStartPos.current.x;
    const dy = e.clientY - sprintStartPos.current.y;
    const dist = Math.hypot(dx, dy);
    const maxShift = 16;
    const scale = dist > maxShift ? maxShift / dist : 1;
    setSprintDragOffset({ x: dx * scale, y: dy * scale });

    // Re-arm swipe if thumb returns close to center
    if (dist < 10) {
      sprintSkillFiredRef.current = false;
      setActiveSkillKind(null);
      return;
    }

    if (hasBall && !sprintSkillFiredRef.current && dist >= SKILL_DRAG_THRESHOLD) {
      let kind: SkillMoveKind;
      if (Math.abs(dy) >= Math.abs(dx)) {
        kind = dy < 0 ? 'RAINBOW' : 'PULLBACK';
      } else {
        kind = dx < 0 ? 'STEPOVER_LEFT' : 'STEPOVER_RIGHT';
      }
      sprintSkillFiredRef.current = true;
      setActiveSkillKind(kind);
      engineRef.current?.triggerSkill(kind);
    }
  };

  const handleSprintUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (sprintPointerId.current !== e.pointerId) return;
    sprintPointerId.current = null;
    sprintSkillFiredRef.current = false;
    setSprintPressed(false);
    setSprintDragOffset({ x: 0, y: 0 });
    setActiveSkillKind(null);
    engineRef.current?.triggerSprint(false);
  };

  const baseDiscClass =
    'absolute rounded-full border-[2.5px] flex items-center justify-center select-none transition-transform shadow-[inset_0_4px_10px_rgba(255,255,255,0.22),inset_0_-6px_12px_rgba(0,0,0,0.38),0_3px_10px_rgba(0,0,0,0.35)]';
  const idleDiscClass =
    'border-[#2b4d30]/75 bg-[radial-gradient(circle_at_50%_28%,rgba(128,170,130,0.78),rgba(55,98,62,0.78)_58%,rgba(30,62,36,0.82)_100%)] text-white';
  const activeDiscClass =
    'scale-95 border-white/80 bg-[radial-gradient(circle_at_50%_32%,rgba(165,212,167,0.92),rgba(78,136,86,0.90)_60%,rgba(44,86,52,0.92)_100%)] text-white';

  const shotRingColor =
    shotCharge > 0.78 ? '#EF4444' : shotCharge > 0.45 ? '#F97316' : '#F5B700';
  const finesseRingColor =
    shotCharge > 0.78 ? '#EF4444' : shotCharge >= 0.3 ? '#38BDF8' : '#F5B700';
  const chipRingColor =
    shotCharge > 0.76 ? '#EF4444' : '#FB7185';
  const crossRingColor =
    shotCharge > 0.8 ? '#EF4444' : shotCharge >= 0.28 ? '#34D399' : '#F5B700';
  const showCrossStyle = hasBall && (isCross || (chargeKind === 'PASS' && isCrossCharge));
  const showChipStyle = hasBall && (isChip || (chargeKind === 'SHOT' && isChipCharge));
  const showFinesseStyle = hasBall && !showChipStyle && (isFinesse || (chargeKind === 'SHOT' && isFinesseCharge));
  const showLoftedStyle = hasBall && (isLofted || (chargeKind === 'LOB' && isLoftedThroughCharge));

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-2 z-30 flex items-end justify-between px-3 pb-safe pl-safe pr-safe sm:px-6 sm:bottom-3">
      {/* Left Thumb: Analog Joystick (hold Shoot + rapid flick triggers Super Cancel!) */}
      <div
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        style={{ touchAction: 'none' }}
        className={`pointer-events-auto relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-full border-2 transition-colors ${
          superCancelFlash
            ? 'border-amber-300 bg-amber-500/35 shadow-[0_0_16px_rgba(251,191,36,0.75)]'
            : stickActive
              ? 'border-[#8FC292]/85 bg-[#1e3e24]/55'
              : 'border-white/35 bg-[#1e3e24]/38'
        }`}
        aria-label="Analógico de movimento"
      >
        {superCancelFlash && (
          <span className="pointer-events-none absolute -top-3 whitespace-nowrap rounded-full bg-amber-300 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-slate-950 shadow-md">
            Cancel
          </span>
        )}
        <span className="pointer-events-none absolute top-2 h-2 w-0.5 bg-white/35 rounded-full" />
        <span className="pointer-events-none absolute bottom-2 h-2 w-0.5 bg-white/35 rounded-full" />
        <span className="pointer-events-none absolute left-2 h-0.5 w-2 bg-white/35 rounded-full" />
        <span className="pointer-events-none absolute right-2 h-0.5 w-2 bg-white/35 rounded-full" />

        <div
          style={{
            transform: `translate3d(${stickOffset.x}px, ${stickOffset.y}px, 0)`,
          }}
          className={`pointer-events-none h-12 w-12 sm:h-14 sm:w-14 rounded-full border-2 ${
            superCancelFlash
              ? 'border-amber-200 bg-amber-400/55'
              : stickActive
                ? 'border-white/90 bg-[#6ca272]/60'
                : 'border-white/75 bg-white/25'
          }`}
        />
      </div>

      {/* Right Thumb: 4-Button eFootball/PES Action Cluster + Compact Defensive Tactical Triggers */}
      <div className="pointer-events-auto relative h-[178px] w-[206px] sm:h-[206px] sm:w-[238px]">
        {!hasBall && !starMode && !isPenaltyDefend && (
          <div className="absolute right-0 -top-9 flex items-center gap-1.5">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                engineRef.current?.triggerSecondManPress(true);
              }}
              onPointerUp={() => engineRef.current?.triggerSecondManPress(false)}
              onPointerCancel={() => engineRef.current?.triggerSecondManPress(false)}
              style={{ touchAction: 'none' }}
              className={`min-h-[30px] rounded-full border px-2.5 text-[10px] font-extrabold uppercase tracking-wider transition-colors ${
                secondManPressActive
                  ? 'border-amber-300 bg-amber-500/80 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.65)]'
                  : 'border-white/35 bg-[#10231A]/85 text-white/90'
              }`}
              aria-label="Segurar para pressionar com segundo marcador"
            >
              2º Marc.
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                engineRef.current?.triggerOffsideTrap();
              }}
              style={{ touchAction: 'none' }}
              className={`min-h-[30px] rounded-full border px-2.5 text-[10px] font-extrabold uppercase tracking-wider transition-colors ${
                offsideTrapActive
                  ? 'border-sky-300 bg-sky-400/85 text-slate-950 shadow-[0_0_12px_rgba(56,189,248,0.65)]'
                  : 'border-white/35 bg-[#10231A]/85 text-white/90'
              }`}
              aria-label="Ativar linha de impedimento"
            >
              Imped.
            </button>
          </div>
        )}
        {/* Enfiada / Profundidade (arrastar para cima = Enfiada por cima!) */}
        <button
          type="button"
          data-touch-pad="true"
          onPointerDown={handleLobDown}
          onPointerMove={handleLobMove}
          onPointerUp={handleLobUp}
          onPointerCancel={handleLobCancel}
          style={{
            touchAction: 'none',
            transform: lobDragY < 0 ? `translate3d(0, ${lobDragY * 0.65}px, 0)` : undefined,
          }}
          className={`${baseDiscClass} right-[82px] top-[22px] h-[70px] w-[70px] sm:right-[96px] sm:top-[26px] sm:h-[82px] sm:w-[82px] ${
            showLoftedStyle
              ? 'border-cyan-300 bg-[radial-gradient(circle_at_50%_32%,rgba(34,211,238,0.92),rgba(8,145,178,0.9)_60%,rgba(22,78,99,0.92)_100%)] shadow-[0_0_15px_rgba(34,211,238,0.65)]'
              : lobPressed
                ? activeDiscClass
                : idleDiscClass
          }`}
        >
          <ButtonPips />
          {chargeKind === 'LOB' && (
            <ChargeRing charge={shotCharge} color={showLoftedStyle ? '#22D3EE' : '#A3E635'} />
          )}
          <div className="flex flex-col items-center justify-center">
            <span className="text-[11px] sm:text-[12.5px] font-bold tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
              {hasBall ? 'Enfiada' : starMode ? 'Correr' : 'Trocar'}
            </span>
            {showLoftedStyle && (
              <span className="absolute -top-3 whitespace-nowrap text-[9px] font-extrabold px-1.5 py-0.5 rounded-full uppercase tracking-wider shadow-md bg-cyan-300 text-slate-950">
                Por Cima
              </span>
            )}
          </div>
        </button>

        {/* Chute (arrastar para baixo = Colocado, arrastar para cima = Cavadinha) */}
        <button
          type="button"
          data-touch-pad="true"
          onPointerDown={handleShootDown}
          onPointerMove={handleShootMove}
          onPointerUp={handleShootUp}
          onPointerCancel={handleShootCancel}
          style={{
            touchAction: 'none',
            transform: shootDragY !== 0 ? `translate3d(0, ${shootDragY * 0.65}px, 0)` : undefined,
          }}
          className={`${baseDiscClass} right-0 top-0 h-[70px] w-[70px] sm:h-[82px] sm:w-[82px] ${
            showChipStyle
              ? 'border-rose-300 bg-[radial-gradient(circle_at_50%_32%,rgba(251,113,133,0.92),rgba(190,18,60,0.9)_60%,rgba(76,5,25,0.92)_100%)] shadow-[0_0_15px_rgba(251,113,133,0.65)]'
              : showFinesseStyle
                ? 'border-cyan-400 bg-[radial-gradient(circle_at_50%_32%,rgba(56,189,248,0.92),rgba(14,116,144,0.9)_60%,rgba(8,51,68,0.92)_100%)] shadow-[0_0_15px_rgba(56,189,248,0.65)]'
                : shootPressed
                  ? activeDiscClass
                  : idleDiscClass
          }`}
        >
          <ButtonPips />
          {(chargeKind === 'SHOT' || (chargeKind === null && shotCharge > 0.02)) && (
            <ChargeRing
              charge={shotCharge}
              color={showChipStyle ? chipRingColor : showFinesseStyle ? finesseRingColor : shotRingColor}
            />
          )}
          <div className="flex flex-col items-center justify-center">
            <span className="text-[12px] sm:text-[13.5px] font-bold tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
              {hasBall ? 'Chute' : 'Carrinho'}
            </span>
            {showChipStyle ? (
              <span
                className={`absolute -top-3 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full uppercase tracking-wider shadow-md ${
                  shotCharge > 0.76 ? 'bg-red-500 text-white' : 'bg-rose-400 text-slate-950'
                }`}
              >
                Cavadinha
              </span>
            ) : (
              showFinesseStyle && (
                <span
                  className={`absolute -top-3 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full uppercase tracking-wider shadow-md ${
                    shotCharge > 0.78
                      ? 'bg-red-500 text-white'
                      : shotCharge >= 0.3
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  Colocado
                </span>
              )
            )}
          </div>
        </button>

        {/* Passe / Marcar (arrastar para cima = Cruzamento / Lançamento alto) */}
        <button
          type="button"
          data-touch-pad="true"
          onPointerDown={handlePassDown}
          onPointerMove={handlePassMove}
          onPointerUp={handlePassUp}
          onPointerCancel={handlePassCancel}
          style={{
            touchAction: 'none',
            transform: passDragY < 0 ? `translate3d(0, ${passDragY * 0.65}px, 0)` : undefined,
          }}
          className={`${baseDiscClass} right-[108px] bottom-0 h-[70px] w-[70px] sm:right-[126px] sm:h-[82px] sm:w-[82px] ${
            showCrossStyle
              ? 'border-emerald-300 bg-[radial-gradient(circle_at_50%_32%,rgba(52,211,153,0.92),rgba(5,150,105,0.9)_60%,rgba(6,78,59,0.92)_100%)] shadow-[0_0_15px_rgba(52,211,153,0.65)]'
              : passPressed
              ? activeDiscClass
              : idleDiscClass
          }`}
        >
          <ButtonPips />
          {chargeKind === 'PASS' && (
            <ChargeRing charge={shotCharge} color={showCrossStyle ? crossRingColor : '#38BDF8'} />
          )}
          <div className="flex flex-col items-center justify-center">
            <span className="text-[12px] sm:text-[13.5px] font-bold tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
              {hasBall ? 'Passe' : starMode && canCallPass ? 'Pedir' : 'Marcar'}
            </span>
            {showCrossStyle && (
              <span
                className={`absolute -top-3 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full uppercase tracking-wider shadow-md ${
                  shotCharge > 0.8
                    ? 'bg-red-500 text-white'
                    : shotCharge >= 0.28
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-amber-400 text-slate-950'
                }`}
              >
                Cruzamento
              </span>
            )}
          </div>
        </button>

        {/* Acelerar & Finta (bottom-right) — segurar acelera, arrastar em 4 direções executa fintas */}
        <button
          type="button"
          data-touch-pad="true"
          onPointerDown={handleSprintDown}
          onPointerMove={handleSprintMove}
          onPointerUp={handleSprintUp}
          onPointerCancel={handleSprintUp}
          style={{
            touchAction: 'none',
            transform:
              sprintDragOffset.x !== 0 || sprintDragOffset.y !== 0
                ? `translate3d(${sprintDragOffset.x * 0.55}px, ${sprintDragOffset.y * 0.55}px, 0)`
                : undefined,
          }}
          className={`${baseDiscClass} right-[6px] bottom-0 h-[76px] w-[76px] sm:right-[8px] sm:h-[88px] sm:w-[88px] ${
            activeSkillKind
              ? 'border-amber-300 bg-[radial-gradient(circle_at_50%_32%,rgba(251,191,36,0.9),rgba(180,83,9,0.88)_62%,rgba(69,26,3,0.92)_100%)] shadow-[0_0_16px_rgba(251,191,36,0.65)]'
              : sprintPressed
              ? activeDiscClass
              : idleDiscClass
          }`}
          aria-label="Segurar para acelerar ou arrastar em 4 direções para fintar"
        >
          <ButtonPips />
          <div className="flex flex-col items-center justify-center">
            <span className="text-[11px] sm:text-[12px] font-bold tracking-tight leading-tight text-center drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
              {hasBall ? 'Acel./Finta' : 'Acelerar'}
            </span>
            {activeSkillKind && (
              <span className="absolute -top-3 whitespace-nowrap text-[9px] font-extrabold px-1.5 py-0.5 rounded-full uppercase tracking-wider shadow-md bg-amber-300 text-slate-950">
                {SKILL_LABELS[activeSkillKind]}
              </span>
            )}
          </div>
        </button>
      </div>
    </div>
  );
}
