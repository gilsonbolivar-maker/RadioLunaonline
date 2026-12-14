import React, { useEffect, useRef } from 'react';
import { formatLcdClock } from '../utils/audioUtils';

interface AmberLcdDisplayProps {
  isPlaying: boolean;
  isBuffering?: boolean;
  mode: 'radio' | 'folders';
  sampleRate: string;
  bitrate: string;
  codec: string;
  elapsedSeconds: number;
  title: string;
  subtitle: string;
  styleLabel: string;
  sizeLabel?: string;
  analyserNode: AnalyserNode | null;
  hasLiveSignal: boolean;
}

const BAND_COUNT = 22;
const SEGMENTS_PER_BAND = 14;
const VU_SEGMENTS = 18;

export const AmberLcdDisplay: React.FC<AmberLcdDisplayProps> = ({
  isPlaying,
  isBuffering = false,
  mode,
  sampleRate,
  bitrate,
  codec,
  elapsedSeconds,
  title,
  subtitle,
  styleLabel,
  sizeLabel,
  analyserNode,
  hasLiveSignal,
}) => {
  const spectrumCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const vuCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const peaksRef = useRef<number[]>(new Array(BAND_COUNT).fill(0));
  const levelsRef = useRef<number[]>(new Array(BAND_COUNT).fill(0));
  const vuRef = useRef<{ left: number; right: number }>({ left: 0, right: 0 });

  useEffect(() => {
    let rafId = 0;
    const freqData = analyserNode ? new Uint8Array(analyserNode.frequencyBinCount) : null;
    let phase = 0;

    const renderFrame = () => {
      phase += 0.085;

      // Update spectrum band levels
      if (isPlaying && analyserNode && freqData && hasLiveSignal) {
        analyserNode.getByteFrequencyData(freqData);
        // Check if real signal has energy (CORS streams may return all zeros)
        let energy = 0;
        for (let i = 0; i < Math.min(freqData.length, 64); i++) {
          energy += freqData[i];
        }

        if (energy > 12) {
          const step = Math.max(1, Math.floor((freqData.length * 0.68) / BAND_COUNT));
          for (let b = 0; b < BAND_COUNT; b++) {
            let sum = 0;
            const start = b * step;
            for (let k = 0; k < step; k++) {
              sum += freqData[Math.min(freqData.length - 1, start + k)] || 0;
            }
            const norm = Math.min(1, (sum / step / 235) * (1 + b * 0.015));
            levelsRef.current[b] = levelsRef.current[b] * 0.45 + norm * 0.55;
            if (levelsRef.current[b] >= peaksRef.current[b]) {
              peaksRef.current[b] = levelsRef.current[b];
            } else {
              peaksRef.current[b] = Math.max(0, peaksRef.current[b] - 0.018);
            }
          }
          const avgL =
            (levelsRef.current[1] + levelsRef.current[3] + levelsRef.current[6] + levelsRef.current[10]) / 4;
          const avgR =
            (levelsRef.current[2] + levelsRef.current[4] + levelsRef.current[8] + levelsRef.current[12]) / 4;
          vuRef.current.left = Math.min(1, avgL * 1.25);
          vuRef.current.right = Math.min(1, avgR * 1.25);
        } else {
          // Gentle reactive fallback when remote radio CORS blocks raw PCM inspection
          for (let b = 0; b < BAND_COUNT; b++) {
            const wave =
              0.38 +
              0.28 * Math.sin(phase * 1.4 + b * 0.55) +
              0.2 * Math.cos(phase * 2.3 - b * 0.35);
            const contour = 1 - (b / BAND_COUNT) * 0.35;
            const target = Math.max(0.08, Math.min(0.95, wave * contour));
            levelsRef.current[b] = levelsRef.current[b] * 0.65 + target * 0.35;
            if (levelsRef.current[b] >= peaksRef.current[b]) {
              peaksRef.current[b] = levelsRef.current[b];
            } else {
              peaksRef.current[b] = Math.max(0, peaksRef.current[b] - 0.015);
            }
          }
          vuRef.current.left = 0.52 + 0.28 * Math.sin(phase * 2.1);
          vuRef.current.right = 0.5 + 0.28 * Math.cos(phase * 1.9);
        }
      } else if (isPlaying) {
        // Playing without analyser (CORS stream)
        for (let b = 0; b < BAND_COUNT; b++) {
          const wave =
            0.35 +
            0.26 * Math.sin(phase * 1.3 + b * 0.52) +
            0.18 * Math.cos(phase * 2.1 - b * 0.4);
          const contour = 1 - (b / BAND_COUNT) * 0.32;
          const target = Math.max(0.08, Math.min(0.92, wave * contour));
          levelsRef.current[b] = levelsRef.current[b] * 0.65 + target * 0.35;
          if (levelsRef.current[b] >= peaksRef.current[b]) {
            peaksRef.current[b] = levelsRef.current[b];
          } else {
            peaksRef.current[b] = Math.max(0, peaksRef.current[b] - 0.015);
          }
        }
        vuRef.current.left = 0.48 + 0.25 * Math.sin(phase * 2.0);
        vuRef.current.right = 0.46 + 0.25 * Math.cos(phase * 1.85);
      } else {
        for (let b = 0; b < BAND_COUNT; b++) {
          levelsRef.current[b] = Math.max(0, levelsRef.current[b] * 0.82);
          peaksRef.current[b] = Math.max(0, peaksRef.current[b] - 0.025);
        }
        vuRef.current.left = Math.max(0, vuRef.current.left * 0.8);
        vuRef.current.right = Math.max(0, vuRef.current.right * 0.8);
      }

      // Draw Spectrum Canvas
      const sCanvas = spectrumCanvasRef.current;
      if (sCanvas) {
        const ctx = sCanvas.getContext('2d');
        if (ctx) {
          const w = sCanvas.width;
          const h = sCanvas.height;
          ctx.clearRect(0, 0, w, h);

          const colGap = 2;
          const colW = (w - colGap * (BAND_COUNT - 1)) / BAND_COUNT;
          const segGap = 1.5;
          const segH = (h - segGap * (SEGMENTS_PER_BAND - 1)) / SEGMENTS_PER_BAND;

          for (let b = 0; b < BAND_COUNT; b++) {
            const x = b * (colW + colGap);
            const activeCount = Math.round(levelsRef.current[b] * SEGMENTS_PER_BAND);
            const peakSeg = Math.min(
              SEGMENTS_PER_BAND - 1,
              Math.floor(peaksRef.current[b] * SEGMENTS_PER_BAND)
            );

            for (let s = 0; s < SEGMENTS_PER_BAND; s++) {
              const y = h - (s + 1) * segH - s * segGap;
              const isPeak = peaksRef.current[b] > 0.04 && s === peakSeg;
              const isLit = s < activeCount;

              if (isPeak) {
                ctx.fillStyle = 'rgba(26, 12, 0, 0.92)';
              } else if (isLit) {
                ctx.fillStyle = s > SEGMENTS_PER_BAND - 4 ? 'rgba(62, 22, 0, 0.88)' : 'rgba(255, 228, 175, 0.86)';
              } else {
                ctx.fillStyle = 'rgba(130, 48, 0, 0.22)';
              }
              ctx.fillRect(x, y, colW, segH);
            }
          }
        }
      }

      // Draw VU Meter Canvas
      const vCanvas = vuCanvasRef.current;
      if (vCanvas) {
        const ctx = vCanvas.getContext('2d');
        if (ctx) {
          const w = vCanvas.width;
          const h = vCanvas.height;
          ctx.clearRect(0, 0, w, h);

          const barW = (w - 6) / 2;
          const segGap = 1.5;
          const segH = (h - segGap * (VU_SEGMENTS - 1)) / VU_SEGMENTS;
          const vals = [vuRef.current.left, vuRef.current.right];

          for (let ch = 0; ch < 2; ch++) {
            const x = ch * (barW + 6);
            const litCount = Math.round(vals[ch] * VU_SEGMENTS);
            for (let s = 0; s < VU_SEGMENTS; s++) {
              const y = h - (s + 1) * segH - s * segGap;
              if (s < litCount) {
                ctx.fillStyle = s >= VU_SEGMENTS - 3 ? 'rgba(40, 12, 0, 0.92)' : 'rgba(255, 232, 182, 0.9)';
              } else {
                ctx.fillStyle = 'rgba(120, 44, 0, 0.24)';
              }
              ctx.fillRect(x, y, barW, segH);
            }
          }
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, analyserNode, hasLiveSignal]);

  const statusText = isBuffering
    ? 'CONECTANDO...'
    : isPlaying
      ? mode === 'radio'
        ? 'NO AR · RÁDIO'
        : 'REPRODUZINDO'
      : 'EM ESPERA';

  return (
    <div className="rounded-xl border-2 border-[#4a1c6e] bg-[#10061d] p-1.5 shadow-inner">
      <div className="lcd-amber overflow-hidden rounded-lg border border-[#7c3500]/60 text-[#230e00]">
        {/* Top Amber Sub-Header Bar (44100Hz | Stereo | 192Kbit | MP3) */}
        <div className="lcd-amber-header flex flex-wrap items-center justify-between gap-2 border-b border-[#9a4600]/45 px-3 py-1 font-mono-lcd text-[11px] font-semibold tracking-tight text-[#2b1100]">
          <div className="flex items-center gap-3">
            <span>{sampleRate}</span>
            <span>Stereo</span>
            <span>{bitrate}</span>
            <span>{codec}</span>
          </div>
          <span className="truncate max-w-[140px] text-right">{styleLabel}</span>
        </div>

        {/* Main LCD Body */}
        <div className="grid grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)_auto] items-stretch gap-2 p-2.5 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_auto] sm:gap-3 sm:p-3">
          {/* Spectrum Analyzer + Track Status */}
          <div className="flex flex-col justify-between gap-1.5 min-w-0">
            <div className="relative h-16 sm:h-20 w-full border-x border-[#4e1d00]/40 px-1.5 py-1 bg-[#d85800]/25 rounded-sm">
              <canvas
                ref={spectrumCanvasRef}
                width={220}
                height={72}
                className="h-full w-full block"
                aria-label="Analisador de espectro de áudio"
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold leading-tight">
              <span className="truncate text-[#fff1d6] drop-shadow-[0_1px_0_rgba(80,25,0,0.45)]">
                {statusText}
              </span>
              {sizeLabel && (
                <span className="font-mono-lcd shrink-0 text-[10px] text-[#2a1000]/85">
                  {sizeLabel}
                </span>
              )}
            </div>
          </div>

          {/* Digital Clock + Active Artist/Station Info */}
          <div className="flex flex-col justify-between items-end sm:items-center text-right sm:text-center min-w-0 col-span-1">
            <div className="font-mono-lcd text-xl sm:text-[26px] font-bold leading-none tracking-tight text-[#1a0900] drop-shadow-[0_1px_0_rgba(255,205,130,0.45)]">
              {formatLcdClock(elapsedSeconds)}
            </div>

            <div className="mt-1 flex items-center gap-1.5">
              <span className="inline-block bg-[#1e0c00] px-2 py-0.5 font-mono-lcd text-[10px] font-bold tracking-wider text-[#ff9f38] rounded-xs">
                {mode === 'radio' ? 'TUNER' : 'DECK A'}
              </span>
              <span className="inline-block border border-[#3a1600]/40 bg-[#ffd59b]/35 px-1.5 py-0.5 font-mono-lcd text-[10px] font-semibold text-[#2a1000] rounded-xs">
                {isPlaying ? 'EQ ON' : 'STBY'}
              </span>
            </div>

            <div className="mt-1.5 w-full min-w-0">
              <p className="truncate text-xs font-bold text-[#1f0b00]">{title}</p>
              <p className="truncate text-[11px] font-medium text-[#4a1b00]">{subtitle}</p>
            </div>
          </div>

          {/* Right Vertical L/R Stereo VU Meter */}
          <div className="flex flex-col items-center justify-between border-l border-[#8f3b00]/35 pl-2 sm:pl-2.5">
            <div className="h-16 sm:h-20 w-5 sm:w-7">
              <canvas
                ref={vuCanvasRef}
                width={28}
                height={80}
                className="h-full w-full block"
                aria-label="Medidor de nível estéreo L e R"
              />
            </div>
            <div className="flex w-5 sm:w-7 justify-between px-0.5 font-mono-lcd text-[9px] font-bold text-[#2b1100]">
              <span>L</span>
              <span>R</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
