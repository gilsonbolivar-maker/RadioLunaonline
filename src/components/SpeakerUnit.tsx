import React, { useEffect, useState } from 'react';
import { RadioStation } from '../types/player';

interface SpeakerUnitProps {
  station: RadioStation | null;
  isPlaying: boolean;
  isBuffering: boolean;
  analyserNode: AnalyserNode | null;
  hasLiveSignal: boolean;
  styleLabel: string;
}

export const SpeakerUnit: React.FC<SpeakerUnitProps> = ({
  station,
  isPlaying,
  isBuffering,
  analyserNode,
  hasLiveSignal,
  styleLabel,
}) => {
  const [pulseScale, setPulseScale] = useState(1);

  useEffect(() => {
    if (!isPlaying) {
      setPulseScale(1);
      return;
    }

    let rafId = 0;
    let tick = 0;
    const data = analyserNode ? new Uint8Array(analyserNode.frequencyBinCount) : null;

    const animate = () => {
      tick += 0.14;
      let bass = 0;
      if (analyserNode && data && hasLiveSignal) {
        analyserNode.getByteFrequencyData(data);
        for (let i = 0; i < 8; i++) {
          bass += data[i] || 0;
        }
        bass = bass / (8 * 255);
      }
      if (bass < 0.03) {
        // Organic woofer excursion when stream is playing
        bass = 0.28 + 0.22 * Math.sin(tick * 1.8) + 0.12 * Math.cos(tick * 3.1);
      }
      setPulseScale(1 + Math.min(0.055, bass * 0.065));
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, analyserNode, hasLiveSignal]);

  return (
    <div className="relative rounded-2xl border border-purple-400/20 bg-[#120722] p-4 sm:p-5 shadow-[inset_0_4px_18px_rgba(0,0,0,0.85)]">
      {/* Top Station Telemetry Line */}
      <div className="mb-3 flex min-w-0 items-center justify-between gap-2 text-xs text-purple-200/75">
        <span className="truncate font-mono-lcd font-semibold text-[#f5b800]">
          {station ? `${station.frequency} · ${station.country}` : 'SEM SINTONIA'}
        </span>
        <span className="shrink-0 truncate max-w-[45%] text-right">{styleLabel}</span>
      </div>

      {/* Main Black & Yellow Acoustic Woofer + Dual Tweeters */}
      <div className="relative flex flex-col items-center py-2">
        {/* Large Central Woofer */}
        <div className="relative flex h-44 w-44 sm:h-52 sm:w-52 items-center justify-center rounded-full bg-gradient-to-b from-[#3b155b] via-[#130721] to-[#280b42] p-3 shadow-[0_14px_30px_rgba(0,0,0,0.85),inset_0_2px_3px_rgba(245,184,0,0.2)]">
          {/* Rubber Surround */}
          <div className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-[#0e0619] via-[#240b3a] to-[#08030f] p-3.5 shadow-[inset_0_4px_10px_rgba(0,0,0,0.9)]">
            {/* Vibrant Gold-Yellow Cone */}
            <div
              className="flex h-full w-full items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#fef08a_0%,#f5b800_48%,#ca8a04_90%,#854d0e_100%)] shadow-[inset_0_6px_16px_rgba(0,0,0,0.35)] transition-transform duration-75"
              style={{ transform: `scale(${pulseScale})` }}
            >
              {/* Glossy Black Dust Cap */}
              <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border-2 border-[#3f195e] bg-[radial-gradient(circle_at_35%_28%,#4c1d73_0%,#140824_48%,#05020a_100%)] shadow-[0_6px_14px_rgba(0,0,0,0.75)]">
                <div className="h-3 w-6 -translate-y-4 -rotate-12 rounded-full bg-white/15 blur-[1px]" />
              </div>
            </div>
          </div>
        </div>

        {/* Left & Right Yellow Tweeters flanking below */}
        <div className="mt-[-18px] flex w-full max-w-[270px] items-center justify-between px-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-b from-[#3a125c] to-[#11061e] p-1.5 shadow-[0_6px_12px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(245,184,0,0.2)]"
            >
              <div
                className="flex h-full w-full items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#fef08a_0%,#f5b800_65%,#a16207_100%)] transition-transform duration-75"
                style={{ transform: `scale(${1 + (pulseScale - 1) * 0.7})` }}
              >
                <div className="h-3 w-3 rounded-full bg-[#10061c] shadow-inner" />
              </div>
            </div>
          ))}
        </div>

        {/* Station Name & Description */}
        <div className="mt-3 w-full max-w-sm min-w-0 px-1 text-center">
          <h3 className="truncate font-display text-xl sm:text-2xl font-bold tracking-wide text-white">
            {station ? station.name : 'Selecione uma estação de rádio'}
          </h3>
          <p className="mt-0.5 truncate text-xs text-purple-200/75">
            {isBuffering
              ? 'Conectando à transmissão ao vivo...'
              : station?.description || 'Escolha um estilo musical ou adicione uma URL'}
          </p>
        </div>
      </div>
    </div>
  );
};
