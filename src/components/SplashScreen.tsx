import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, Volume2, VolumeX } from 'lucide-react';
import splashHeroImg from '../assets/images/golaco_press_start_art_1798827239483.jpg';
import { sound } from '../game/audio';

interface SplashScreenProps {
  muted: boolean;
  onToggleMute: () => void;
  onEnterMenu: () => void;
}

export function SplashScreen({ muted, onToggleMute, onEnterMenu }: SplashScreenProps) {
  const [exiting, setExiting] = useState(false);
  const [imgError, setImgError] = useState(false);
  const triggeredRef = useRef(false);

  const handleTriggerStart = useCallback(() => {
    if (triggeredRef.current) return;
    triggeredRef.current = true;
    sound.unlock();
    sound.playSplashStart();
    setExiting(true);
    window.setTimeout(() => {
      onEnterMenu();
    }, 250);
  }, [onEnterMenu]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Shift' ||
        e.key === 'Control' ||
        e.key === 'Alt' ||
        e.key === 'Meta' ||
        e.key === 'CapsLock' ||
        e.key === 'Tab'
      ) {
        return;
      }
      e.preventDefault();
      handleTriggerStart();
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTriggerStart]);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Toque ou pressione qualquer tecla para iniciar o jogo"
      onClick={handleTriggerStart}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleTriggerStart();
        }
      }}
      className={`fixed inset-0 z-50 overflow-hidden bg-[#1a0f40] text-white select-none cursor-pointer focus-visible:outline-none ${
        exiting ? 'animate-splash-exit' : 'animate-menu-enter'
      }`}
    >
      {/* Bespoke 16:9 Key Art matching TitleMenu's indigo dome & vibrant stadium ribbons */}
      <div className="pointer-events-none fixed inset-0 z-0">
        {!imgError ? (
          <img
            src={splashHeroImg}
            alt="Jogador chutando a bola sob os refletores de um estádio lotado"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-[66%_center] sm:object-center"
          />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(circle_at_68%_45%,#2d1b6e_0%,#1e1146_58%,#120930_100%)]" />
        )}
      </div>

      {/* Measured contrast scrims preserving center-right striker & glowing ball */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] bg-gradient-to-r from-[#140a33]/86 via-[#1a0f42]/38 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] bg-gradient-to-t from-[#11082b]/92 via-transparent to-[#140a33]/55"
      />

      {/* Subtle sweeping corner accent ribbons echoing TitleMenu */}
      <svg
        viewBox="0 0 1440 810"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full z-[2] opacity-80"
      >
        <path
          d="M -60 -40 L 145 -40 C 35 160 15 585 215 850 L 95 850 C -55 595 -45 180 -60 -40 Z"
          fill="#14e0aa"
          opacity="0.22"
        />
        <path
          d="M -20 -40 L 75 -40 C -5 165 -20 580 155 850 L 75 850 C -55 600 -40 175 -20 -40 Z"
          fill="#1bd2ec"
          opacity="0.26"
        />
      </svg>

      {/* Main Content Layer */}
      <div className="relative z-10 flex h-full w-full flex-col justify-between pt-safe pb-safe px-5 sm:px-10 lg:px-14">
        {/* Top Row: Architectural stripe + Mute toggle */}
        <header className="flex items-center justify-between pt-2 sm:pt-3">
          <div
            aria-hidden="true"
            className="h-1.5 w-16 rounded-full bg-gradient-to-r from-[#14e0aa] via-[#1bd2ec] to-[#f2cb38]"
          />

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMute();
            }}
            aria-label={muted ? 'Ativar som' : 'Desativar som'}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-white/20 bg-[#180d3a]/75 text-white hover:bg-white/15 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </header>

        {/* Center-Left Brand Hero */}
        <main className="my-auto max-w-xl pr-4">
          <h1 className="font-display text-6xl sm:text-7xl lg:text-[92px] font-extrabold italic tracking-tight text-white leading-[0.9] drop-shadow-[0_6px_26px_rgba(10,5,28,0.85)]">
            Golaço!{' '}
            <span className="text-[#f2cb38] drop-shadow-[0_4px_18px_rgba(242,203,56,0.35)]">
              3D
            </span>
          </h1>

          <div
            aria-hidden="true"
            className="mt-3 sm:mt-4 h-1 w-32 sm:w-44 rounded-full bg-gradient-to-r from-[#14e0aa] via-[#f2cb38] to-[#e2485c]"
          />

          <p className="mt-3 text-sm sm:text-base font-medium text-indigo-100/95 max-w-sm leading-snug drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
            Futebol 3D completo com ligas, copas, carreira e estádios iluminados.
          </p>
        </main>

        {/* Bottom Softly Blinking "Press Anywhere to Start" Prompt */}
        <footer className="pb-3 sm:pb-6 flex justify-center">
          <div className="animate-press-blink inline-flex items-center justify-center gap-2 rounded-xl border border-[#f2cb38]/40 bg-[#150b35]/80 px-4 sm:px-7 py-2 sm:py-3 max-w-[94vw] shadow-[0_8px_28px_rgba(10,4,28,0.65)]">
            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-[#f2cb38] shrink-0" />
            <span className="font-display text-sm sm:text-xl md:text-2xl font-bold italic tracking-[0.06em] uppercase text-white text-center leading-tight">
              Toque ou pressione qualquer tecla para iniciar
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
