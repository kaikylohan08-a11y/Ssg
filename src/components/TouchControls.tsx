import { useRef, useState } from 'react';
import type { SoccerEngine3D } from '../game/engine3d';

interface TouchControlsProps {
  engineRef: React.RefObject<SoccerEngine3D | null>;
  hasBall: boolean;
  shotCharge: number;
  chargeKind?: 'SHOT' | 'PASS' | 'LOB' | null;
  visible: boolean;
  starMode?: boolean;
}

const STICK_RADIUS = 42;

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
  visible,
  starMode = false,
}: TouchControlsProps) {
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const [shootPressed, setShootPressed] = useState(false);
  const [passPressed, setPassPressed] = useState(false);
  const [lobPressed, setLobPressed] = useState(false);
  const [sprintPressed, setSprintPressed] = useState(false);

  const stickPointerId = useRef<number | null>(null);
  const stickCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const shootPointerId = useRef<number | null>(null);
  const passPointerId = useRef<number | null>(null);
  const lobPointerId = useRef<number | null>(null);
  const sprintPointerId = useRef<number | null>(null);

  if (!visible) return null;

  const updateStick = (clientX: number, clientY: number) => {
    const dx = clientX - stickCenter.current.x;
    const dy = clientY - stickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, STICK_RADIUS);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;

    setStickOffset({ x: ox, y: oy });

    const deadzone = 5;
    if (dist < deadzone) {
      engineRef.current?.setInputState({ moveX: 0, moveY: 0 });
    } else {
      engineRef.current?.setInputState({
        moveX: ox / STICK_RADIUS,
        moveY: oy / STICK_RADIUS,
      });
    }
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    stickPointerId.current = e.pointerId;
    stickCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    setStickActive(true);
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    stickPointerId.current = null;
    setStickActive(false);
    setStickOffset({ x: 0, y: 0 });
    engineRef.current?.setInputState({ moveX: 0, moveY: 0 });
  };

  const shootStartY = useRef<number>(0);
  const isFinesseRef = useRef<boolean>(false);
  const [isFinesse, setIsFinesse] = useState(false);
  const [shootDragY, setShootDragY] = useState(0);

  const handleShootDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    shootPointerId.current = e.pointerId;
    shootStartY.current = e.clientY;
    isFinesseRef.current = false;
    setIsFinesse(false);
    setShootDragY(0);
    setShootPressed(true);
    engineRef.current?.triggerShootDown();
  };

  const handleShootMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (shootPointerId.current !== e.pointerId) return;
    const dy = e.clientY - shootStartY.current;
    setShootDragY(Math.max(0, Math.min(18, dy)));
    const finesseActive = dy > 12;
    if (finesseActive !== isFinesseRef.current) {
      isFinesseRef.current = finesseActive;
      setIsFinesse(finesseActive);
      engineRef.current?.setFinesseShot(finesseActive);
    }
  };

  const handleShootUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (shootPointerId.current !== e.pointerId) return;
    shootPointerId.current = null;
    setShootPressed(false);
    isFinesseRef.current = false;
    setIsFinesse(false);
    setShootDragY(0);
    // Keep engine isFinesseShot latched until performShot() consumes and clears it on the next frame
    engineRef.current?.triggerShootUp();
  };

  const handleShootCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (shootPointerId.current !== e.pointerId) return;
    shootPointerId.current = null;
    setShootPressed(false);
    isFinesseRef.current = false;
    setIsFinesse(false);
    setShootDragY(0);
    engineRef.current?.setFinesseShot(false);
    engineRef.current?.triggerShootUp();
  };

  const handlePassDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    passPointerId.current = e.pointerId;
    setPassPressed(true);
    engineRef.current?.triggerPassDown();
  };

  const handlePassUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (passPointerId.current !== e.pointerId) return;
    passPointerId.current = null;
    setPassPressed(false);
    engineRef.current?.triggerPassUp();
  };

  const handleLobDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    lobPointerId.current = e.pointerId;
    setLobPressed(true);
    engineRef.current?.triggerLobDown();
  };

  const handleLobUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (lobPointerId.current !== e.pointerId) return;
    lobPointerId.current = null;
    setLobPressed(false);
    engineRef.current?.triggerLobUp();
  };

  const handleSprintDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    sprintPointerId.current = e.pointerId;
    setSprintPressed(true);
    engineRef.current?.triggerSprint(true);
  };

  const handleSprintUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (sprintPointerId.current !== e.pointerId) return;
    sprintPointerId.current = null;
    setSprintPressed(false);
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

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-2 z-30 flex items-end justify-between px-3 pb-safe pl-safe pr-safe sm:px-6 sm:bottom-3">
      {/* Left Thumb: Analog Joystick (no backdrop-blur over WebGL) */}
      <div
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        style={{ touchAction: 'none' }}
        className={`pointer-events-auto relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-full border-2 transition-colors ${
          stickActive
            ? 'border-[#8FC292]/85 bg-[#1e3e24]/55'
            : 'border-white/35 bg-[#1e3e24]/38'
        }`}
        aria-label="Analógico de movimento"
      >
        <span className="pointer-events-none absolute top-2 h-2 w-0.5 bg-white/35 rounded-full" />
        <span className="pointer-events-none absolute bottom-2 h-2 w-0.5 bg-white/35 rounded-full" />
        <span className="pointer-events-none absolute left-2 h-0.5 w-2 bg-white/35 rounded-full" />
        <span className="pointer-events-none absolute right-2 h-0.5 w-2 bg-white/35 rounded-full" />

        <div
          style={{
            transform: `translate3d(${stickOffset.x}px, ${stickOffset.y}px, 0)`,
          }}
          className={`pointer-events-none h-12 w-12 sm:h-14 sm:w-14 rounded-full border-2 ${
            stickActive
              ? 'border-white/90 bg-[#6ca272]/60'
              : 'border-white/75 bg-white/25'
          }`}
        />
      </div>

      {/* Right Thumb: 4-Button eFootball/PES Action Cluster */}
      <div className="pointer-events-auto relative h-[178px] w-[206px] sm:h-[206px] sm:w-[238px]">
        {/* Lançam. (mid-left / upper-center) */}
        <button
          type="button"
          onPointerDown={handleLobDown}
          onPointerUp={handleLobUp}
          onPointerCancel={handleLobUp}
          style={{ touchAction: 'none' }}
          className={`${baseDiscClass} right-[82px] top-[22px] h-[70px] w-[70px] sm:right-[96px] sm:top-[26px] sm:h-[82px] sm:w-[82px] ${
            lobPressed ? activeDiscClass : idleDiscClass
          }`}
        >
          <ButtonPips />
          {chargeKind === 'LOB' && <ChargeRing charge={shotCharge} color="#34D399" />}
          <span className="text-[11px] sm:text-[12.5px] font-bold tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
            {hasBall ? 'Lançam.' : starMode ? 'Correr' : 'Trocar'}
          </span>
        </button>

        {/* Chute (top-right) */}
        <button
          type="button"
          onPointerDown={handleShootDown}
          onPointerMove={handleShootMove}
          onPointerUp={handleShootUp}
          onPointerCancel={handleShootCancel}
          style={{
            touchAction: 'none',
            transform: shootDragY > 0 ? `translate3d(0, ${shootDragY * 0.65}px, 0)` : undefined,
          }}
          className={`${baseDiscClass} right-0 top-0 h-[70px] w-[70px] sm:h-[82px] sm:w-[82px] ${
            hasBall && isFinesse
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
              color={hasBall && isFinesse ? finesseRingColor : shotRingColor}
            />
          )}
          <div className="flex flex-col items-center justify-center">
            <span className="text-[12px] sm:text-[13.5px] font-bold tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
              {hasBall ? 'Chute' : 'Carrinho'}
            </span>
            {hasBall && isFinesse && (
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
            )}
          </div>
        </button>

        {/* Passe (bottom-left) */}
        <button
          type="button"
          onPointerDown={handlePassDown}
          onPointerUp={handlePassUp}
          onPointerCancel={handlePassUp}
          style={{ touchAction: 'none' }}
          className={`${baseDiscClass} right-[108px] bottom-0 h-[70px] w-[70px] sm:right-[126px] sm:h-[82px] sm:w-[82px] ${
            passPressed ? activeDiscClass : idleDiscClass
          }`}
        >
          <ButtonPips />
          {chargeKind === 'PASS' && <ChargeRing charge={shotCharge} color="#38BDF8" />}
          <span className="text-[12px] sm:text-[13.5px] font-bold tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
            {hasBall ? 'Passe' : starMode ? 'Pedir' : 'Marcar'}
          </span>
        </button>

        {/* Acelerar (bottom-right, slightly larger) */}
        <button
          type="button"
          onPointerDown={handleSprintDown}
          onPointerUp={handleSprintUp}
          onPointerCancel={handleSprintUp}
          style={{ touchAction: 'none' }}
          className={`${baseDiscClass} right-[6px] bottom-0 h-[76px] w-[76px] sm:right-[8px] sm:h-[88px] sm:w-[88px] ${
            sprintPressed ? activeDiscClass : idleDiscClass
          }`}
          aria-label="Segurar para acelerar"
        >
          <ButtonPips />
          <span className="text-[12px] sm:text-[13.5px] font-bold tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
            Acelerar
          </span>
        </button>
      </div>
    </div>
  );
}
