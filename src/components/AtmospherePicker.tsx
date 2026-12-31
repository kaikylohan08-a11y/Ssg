import { CloudRain, CloudSun, Crown, Landmark, Moon, Snowflake, Sun, Trees } from 'lucide-react';
import { applyKitVariant } from '../game/leagues';
import {
  KIT_VARIANT_LABELS,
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
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/25">
          {(['DAY', 'NIGHT'] as TimeOfDay[]).map((tod) => {
            const active = timeOfDay === tod;
            return (
              <button
                key={tod}
                type="button"
                onClick={() => onChangeTimeOfDay(tod)}
                aria-pressed={active}
                className={`min-h-[38px] rounded-lg px-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                  active
                    ? tod === 'DAY'
                      ? 'bg-[#f2cb38] text-[#180e36]'
                      : 'bg-[#1bd2ec] text-[#0c1a2e]'
                    : 'text-indigo-200/80 hover:text-white hover:bg-white/10'
                }`}
              >
                {tod === 'DAY' ? (
                  <Sun className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Moon className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{TIME_OF_DAY_LABELS[tod]}</span>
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

export function StadiumPicker({ value, onChange }: StadiumPickerProps) {
  const options: Array<{ id: StadiumStyle; icon: typeof Trees; activeClass: string }> = [
    {
      id: 'TRAINING',
      icon: Trees,
      activeClass: 'bg-[#14e0aa] text-[#0f172a]',
    },
    {
      id: 'CLASSIC',
      icon: Landmark,
      activeClass: 'bg-[#1bd2ec] text-[#0c1a2e]',
    },
    {
      id: 'MEGA',
      icon: Crown,
      activeClass: 'bg-[#f2cb38] text-[#180e36]',
    },
  ];

  return (
    <div className="mb-3">
      <span className="block text-xs font-medium text-indigo-200/80 mb-1.5">
        Modelo de campo
      </span>
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/25">
        {options.map(({ id, icon: Icon, activeClass }) => {
          const active = value === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-pressed={active}
              className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                active
                  ? activeClass
                  : 'text-indigo-200/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{STADIUM_STYLE_LABELS[id]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

