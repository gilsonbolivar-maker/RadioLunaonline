import React, { useRef } from 'react';
import { Volume1, Volume2, VolumeX } from 'lucide-react';
import { ChassisSkin } from '../types/player';

interface HorizontalVolumeSliderProps {
  volume: number; // 0..100
  onChange: (nextVolume: number) => void;
  skin: ChassisSkin;
}

export const HorizontalVolumeSlider: React.FC<HorizontalVolumeSliderProps> = ({
  volume,
  onChange,
  skin,
}) => {
  const previousVolumeRef = useRef<number>(78);

  const handleToggleMute = () => {
    if (volume > 0) {
      previousVolumeRef.current = volume;
      onChange(0);
    } else {
      onChange(previousVolumeRef.current > 0 ? previousVolumeRef.current : 70);
    }
  };

  const VolumeIcon = volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;

  const isLightDeck = skin === 'gold' || skin === 'silver';
  const labelTextClass = isLightDeck ? 'text-[#140724]' : 'text-white';
  const trackBgClass = isLightDeck
    ? 'bg-black/25 border-black/25'
    : 'bg-[#0b0514] border-purple-400/20';
  const fillClass =
    skin === 'gold'
      ? 'bg-gradient-to-r from-[#2e0846] to-[#140724]'
      : skin === 'silver'
        ? 'bg-gradient-to-r from-[#d99b00] to-[#f5b800]'
        : 'bg-gradient-to-r from-[#f5b800] to-[#fde047]';

  const tickColorClass = isLightDeck ? 'bg-[#140724]/35' : 'bg-purple-300/40';

  return (
    <div
      className={`rounded-xl border px-3 py-2.5 ${
        isLightDeck
          ? 'border-black/20 bg-black/10'
          : 'border-purple-400/20 bg-[#120722]'
      }`}
    >
      <div className="flex items-center gap-3">
        {/* Mute / Unmute Button */}
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={volume === 0 ? 'Ativar som' : 'Silenciar'}
          title={volume === 0 ? 'Ativar som' : 'Silenciar'}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer ${
            isLightDeck
              ? 'bg-black/15 text-[#140724] hover:bg-black/25'
              : 'bg-[#2a0c46] text-[#f5b800] hover:bg-[#3b1263]'
          }`}
        >
          <VolumeIcon className="h-4 w-4" />
        </button>

        {/* Horizontal Notched Fader Track */}
        <div className="relative flex flex-1 flex-col justify-center">
          {/* Scale Ticks */}
          <div className="pointer-events-none mb-1 flex justify-between px-1">
            {Array.from({ length: 17 }, (_, i) => (
              <span
                key={i}
                className={`w-[1px] ${i % 4 === 0 ? 'h-2' : 'h-1'} ${tickColorClass}`}
              />
            ))}
          </div>

          <div className="relative flex h-6 items-center">
            {/* Visual Track */}
            <div
              className={`pointer-events-none relative h-2.5 w-full overflow-hidden rounded-full border shadow-inner ${trackBgClass}`}
            >
              <div
                className={`h-full rounded-full transition-[width] duration-75 ${fillClass}`}
                style={{ width: `${volume}%` }}
              />
            </div>

            {/* Metallic Slider Knob */}
            <div
              className="pointer-events-none absolute top-1/2 h-5 w-4 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-black/40 bg-gradient-to-b from-white via-[#f3eff8] to-[#b8aec9] shadow-[0_2px_5px_rgba(0,0,0,0.55)]"
              style={{ left: `calc(${volume}% * 0.96 + 2%)` }}
            >
              <div className="mx-auto mt-1 h-2.5 w-[2px] rounded-full bg-[#2e0846]" />
            </div>

            {/* Accessible Native Range Input Overlay */}
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={volume}
              aria-label="Seletor horizontal de volume"
              onChange={(e) => onChange(Number(e.target.value))}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
        </div>

        {/* Readout */}
        <span
          className={`w-11 shrink-0 text-right font-mono-lcd text-xs font-bold ${labelTextClass}`}
        >
          {volume}%
        </span>
      </div>
    </div>
  );
};
