import React from 'react';
import { EQ_PRESETS } from '../data/radioStations';
import { EqPreset } from '../types/player';

interface EqualizerPanelProps {
  bands: [number, number, number, number, number];
  activePresetId: string;
  eqEnabled: boolean;
  bassBoost: boolean;
  virtualizer: boolean;
  onBandChange: (index: number, value: number) => void;
  onSelectPreset: (preset: EqPreset) => void;
  onToggleEq: () => void;
  onToggleBass: () => void;
  onToggleVirt: () => void;
}

const BAND_LABELS = ['60Hz', '230Hz', '910Hz', '3.6k', '14k'];

export const EqualizerPanel: React.FC<EqualizerPanelProps> = ({
  bands,
  activePresetId,
  eqEnabled,
  bassBoost,
  virtualizer,
  onBandChange,
  onSelectPreset,
  onToggleEq,
  onToggleBass,
  onToggleVirt,
}) => {
  return (
    <div className="rounded-xl border border-purple-400/20 bg-[#170b29]/95 p-4 shadow-inner">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-display text-base font-bold tracking-wide text-white">
            Equalizador de 5 Bandas
          </h4>
          <p className="text-xs text-purple-200/70">
            Ajuste fino aplicado em tempo real às faixas e rádios compatíveis
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleEq}
            className={`min-h-[36px] rounded-md px-3 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              eqEnabled
                ? 'bg-[#f5b800] text-[#140724]'
                : 'border border-purple-400/25 bg-white/5 text-purple-100 hover:bg-white/10'
            }`}
          >
            EQ {eqEnabled ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={onToggleBass}
            className={`min-h-[36px] rounded-md px-3 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              bassBoost
                ? 'bg-[#facc15] text-[#140724]'
                : 'border border-purple-400/25 bg-white/5 text-purple-100 hover:bg-white/10'
            }`}
          >
            BASS
          </button>
          <button
            type="button"
            onClick={onToggleVirt}
            className={`min-h-[36px] rounded-md px-3 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              virtualizer
                ? 'bg-[#fde047] text-[#140724]'
                : 'border border-purple-400/25 bg-white/5 text-purple-100 hover:bg-white/10'
            }`}
          >
            VIRT
          </button>
        </div>
      </div>

      {/* Presets Row */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {EQ_PRESETS.map((preset) => {
          const isActive = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#f5b800]/20 text-[#facc15] ring-1 ring-[#f5b800]/55'
                  : 'bg-white/5 text-purple-200/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              {preset.name}
            </button>
          );
        })}
      </div>

      {/* 5 Vertical Sliders */}
      <div className="grid grid-cols-5 gap-2 sm:gap-4 rounded-lg bg-[#0f071c] p-3 border border-purple-400/15">
        {bands.map((val, idx) => (
          <div key={BAND_LABELS[idx]} className="flex flex-col items-center gap-2">
            <span className="font-mono-lcd text-[11px] font-semibold text-[#facc15]">
              {val > 0 ? `+${val}` : val}dB
            </span>
            <div className="relative flex h-28 w-full items-center justify-center">
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={val}
                aria-label={`Banda ${BAND_LABELS[idx]}`}
                onChange={(e) => onBandChange(idx, Number(e.target.value))}
                className="h-24 w-2 cursor-pointer appearance-none rounded-full bg-[#2e0c4a] accent-[#f5b800] [writing-mode:vertical-lr] [direction:rtl]"
              />
            </div>
            <span className="font-mono-lcd text-[11px] text-purple-200/75">{BAND_LABELS[idx]}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
