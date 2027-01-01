import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CloudRain,
  CloudSun,
  Crown,
  Flame,
  Landmark,
  Moon,
  Snowflake,
  Sun,
  Sunset,
  Trees,
  Waves,
} from 'lucide-react';
import { applyKitVariant } from '../game/leagues';
import {
  GRASS_HEIGHT_LABELS,
  KIT_VARIANT_LABELS,
  type GrassHeight,
  type KitVariant,
  STADIUM_STYLE_LABELS,
  type StadiumStyle,
  type TeamKit,
  TIME_OF_DAY_LABELS,
  type TimeOfDay,
  WEATHER_LABELS,
  type Weather,
} from '../game/types';
import { JerseySwatch } from './JerseySwatch';
import { StadiumPreview3D } from './StadiumPreview3D';

interface AtmospherePickerProps {
  timeOfDay: TimeOfDay;
  weather: Weather;
  onChangeTimeOfDay: (next: TimeOfDay) => void;
  onChangeWeather: (next: Weather) => void;
  compact?: boolean;
}

export function AtmospherePicker({
  timeOfDay,
  weather,
  onChangeTimeOfDay,
  onChangeWeather,
  compact = false,
}: AtmospherePickerProps) {
  return (
    <div className={compact ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'space-y-3'}>
      <div>
        <span className="block text-xs font-medium text-indigo-200/80 mb-1.5">
          Período
        </span>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/25">
          {(['DAY', 'SUNSET', 'NIGHT'] as TimeOfDay[]).map((tod) => {
            const active = timeOfDay === tod;
            return (
              <button
                key={tod}
                type="button"
                onClick={() => onChangeTimeOfDay(tod)}
                aria-pressed={active}
                className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                  active
                    ? tod === 'DAY'
                      ? 'bg-[#f2cb38] text-[#180e36]'
                      : tod === 'SUNSET'
                        ? 'bg-gradient-to-r from-[#f97316] to-[#ec4899] text-white'
                        : 'bg-[#1bd2ec] text-[#0c1a2e]'
                    : 'text-indigo-200/80 hover:text-white hover:bg-white/10'
                }`}
              >
                {tod === 'DAY' ? (
                  <Sun className="w-3.5 h-3.5 shrink-0" />
                ) : tod === 'SUNSET' ? (
                  <Sunset className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Moon className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">{tod === 'SUNSET' ? 'Tarde' : TIME_OF_DAY_LABELS[tod]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="block text-xs font-medium text-indigo-200/80 mb-1.5">
          Clima
        </span>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/25">
          {(['CLEAR', 'RAIN', 'SNOW'] as Weather[]).map((w) => {
            const active = weather === w;
            return (
              <button
                key={w}
                type="button"
                onClick={() => onChangeWeather(w)}
                aria-pressed={active}
                className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                  active
                    ? w === 'CLEAR'
                      ? 'bg-[#14e0aa] text-[#0f172a]'
                      : w === 'RAIN'
                        ? 'bg-[#38bdf8] text-[#0c1a2e]'
                        : 'bg-slate-100 text-slate-900'
                    : 'text-indigo-200/80 hover:text-white hover:bg-white/10'
                }`}
              >
                {w === 'CLEAR' ? (
                  <CloudSun className="w-3.5 h-3.5 shrink-0" />
                ) : w === 'RAIN' ? (
                  <CloudRain className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Snowflake className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">{w === 'CLEAR' ? 'Firme' : WEATHER_LABELS[w]}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface GrassHeightPickerProps {
  value: GrassHeight;
  onChange: (next: GrassHeight) => void;
}

export function GrassHeightPicker({ value, onChange }: GrassHeightPickerProps) {
  return (
    <div>
      <span className="block text-xs font-medium text-indigo-200/80 mb-1.5">
        Tamanho da Grama
      </span>
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/25">
        {(['SHORT', 'NORMAL', 'LONG'] as GrassHeight[]).map((gh) => {
          const active = value === gh;
          return (
            <button
              key={gh}
              type="button"
              onClick={() => onChange(gh)}
              aria-pressed={active}
              className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                active
                  ? gh === 'SHORT'
                    ? 'bg-[#14e0aa] text-[#0f172a]'
                    : gh === 'NORMAL'
                      ? 'bg-[#f2cb38] text-[#180e36]'
                      : 'bg-[#f97316] text-[#180e36]'
                  : 'text-indigo-200/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <span className="truncate">
                {gh === 'SHORT' ? 'Baixo' : gh === 'NORMAL' ? 'Normal' : 'Alto'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface KitSelectorProps {
  team: TeamKit;
  value: KitVariant;
  onChange: (next: KitVariant) => void;
  label?: string;
  number?: number;
  accent?: 'GOLD' | 'CYAN';
}

export function KitSelector({
  team,
  value,
  onChange,
  label = 'Uniforme',
  number = 10,
  accent = 'GOLD',
}: KitSelectorProps) {
  const activeClass =
    accent === 'CYAN'
      ? 'bg-[#1bd2ec]/18 ring-2 ring-[#1bd2ec]'
      : 'bg-[#f2cb38]/18 ring-2 ring-[#f2cb38]';
  const labelAccent = accent === 'CYAN' ? 'text-[#1bd2ec]' : 'text-[#f2cb38]';

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-xs font-medium text-indigo-200/80 truncate">
          {label}
        </span>
        <span className={`text-xs font-semibold whitespace-nowrap ${labelAccent}`}>
          {KIT_VARIANT_LABELS[value]}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(['HOME', 'AWAY', 'THIRD'] as KitVariant[]).map((variant) => {
          const preview = applyKitVariant(team, variant);
          const active = value === variant;
          return (
            <button
              key={variant}
              type="button"
              onClick={() => onChange(variant)}
              aria-pressed={active}
              className={`min-h-[68px] rounded-xl py-1.5 px-1.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                active
                  ? activeClass
                  : 'bg-black/25 hover:bg-white/10'
              }`}
            >
              <JerseySwatch kit={preview} size={34} number={number} />
              <span
                className={`text-[11px] font-semibold whitespace-nowrap ${
                  active ? 'text-white' : 'text-indigo-200/75'
                }`}
              >
                {variant === 'HOME' ? 'Titular' : variant === 'AWAY' ? 'Reserva' : 'Alternativo'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface StadiumPickerProps {
  value: StadiumStyle;
  onChange: (next: StadiumStyle) => void;
}

interface StadiumOptionMeta {
  id: StadiumStyle;
  icon: typeof Trees;
  subtitle: string;
  capacityLabel: string;
  capacityLabelShort?: string;
  activeClass: string;
}

const STADIUM_OPTIONS: StadiumOptionMeta[] = [
  {
    id: 'TRAINING',
    icon: Trees,
    subtitle: 'Centro de treinamento com campo auxiliar e pavilhão.',
    capacityLabel: 'CT do Clube',
    activeClass: 'bg-[#14e0aa] text-[#0f172a]',
  },
  {
    id: 'CLASSIC',
    icon: Landmark,
    subtitle: 'Arquibancada de dois anéis e torres de iluminação.',
    capacityLabel: 'Arena Clássica',
    activeClass: 'bg-[#1bd2ec] text-[#0c1a2e]',
  },
  {
    id: 'MEGA',
    icon: Crown,
    subtitle: 'Catedral fechada de três anéis com telão e anel luminoso.',
    capacityLabel: 'Mega Estádio',
    activeClass: 'bg-[#f2cb38] text-[#180e36]',
  },
  {
    id: 'CAULDRON',
    icon: Flame,
    subtitle: 'Arquibancada vertical colada no gramado com bandeirões.',
    capacityLabel: 'Caldeirão',
    activeClass: 'bg-[#f97316] text-[#180e36]',
  },
  {
    id: 'COASTAL',
    icon: Waves,
    subtitle: 'Arena praiana com oceano, coqueiros e calçadão.',
    capacityLabel: 'Arena Litoral',
    capacityLabelShort: 'Litoral',
    activeClass: 'bg-[#38bdf8] text-[#0c1a2e]',
  },
];

export function StadiumPicker({ value, onChange }: StadiumPickerProps) {
  const activeIdx = Math.max(
    0,
    STADIUM_OPTIONS.findIndex((opt) => opt.id === value)
  );
  const current = STADIUM_OPTIONS[activeIdx];
  const CurrentIcon = current.icon;

  const stepStadium = (dir: -1 | 1) => {
    const nextIdx = (activeIdx + dir + STADIUM_OPTIONS.length) % STADIUM_OPTIONS.length;
    onChange(STADIUM_OPTIONS[nextIdx].id);
  };

  return (
    <div className="mb-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-indigo-200/80">
          Estádio da partida (Prévia 3D na Engine)
        </span>
        <span className="text-xs font-semibold tabular-nums text-indigo-200/90">
          {activeIdx + 1} / {STADIUM_OPTIONS.length}
        </span>
      </div>

      {/* Live In-Engine 3D Stadium Viewport Preview */}
      <div className="relative w-full aspect-[16/9] max-h-[190px] rounded-xl overflow-hidden border border-white/15 shadow-[0_10px_28px_rgba(0,0,0,0.45)] bg-[#0c081f]">
        <StadiumPreview3D style={value} className="h-full w-full" />

        {/* Quick Prev / Next angle navigation buttons */}
        <div className="absolute top-2 right-2 flex items-center gap-1 z-10">
          <button
            type="button"
            onClick={() => stepStadium(-1)}
            aria-label="Estádio anterior"
            className="h-8 w-8 rounded-lg bg-black/65 hover:bg-black/90 border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => stepStadium(1)}
            aria-label="Próximo estádio"
            className="h-8 w-8 rounded-lg bg-black/65 hover:bg-black/90 border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Bottom Metadata Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/85 via-black/40 to-transparent"
        />
        <div className="absolute inset-x-0 bottom-0 p-2.5 flex items-end justify-between gap-2 pointer-events-none">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#14e0aa]">
              <CurrentIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{current.capacityLabel}</span>
            </div>
            <h4 className="font-display text-base sm:text-lg font-extrabold text-white leading-tight truncate">
              {STADIUM_STYLE_LABELS[current.id]}
            </h4>
          </div>
          <span className="text-[10px] font-medium text-stone-300 bg-black/50 px-2 py-0.5 rounded border border-white/10 shrink-0">
            Arraste para girar 3D
          </span>
        </div>
      </div>

      {/* Interactive Stadium Selector Buttons */}
      <div className="grid grid-cols-5 gap-1.5">
        {STADIUM_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              aria-pressed={active}
              className={`min-h-[44px] rounded-lg px-1.5 py-1 text-[11px] font-semibold inline-flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                active
                  ? opt.activeClass
                  : 'bg-black/28 text-indigo-200/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate max-w-full">{STADIUM_STYLE_LABELS[opt.id]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
