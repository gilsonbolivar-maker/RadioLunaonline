import React from 'react';
import { FolderOpen } from 'lucide-react';

interface CassetteDeckProps {
  artistName: string;
  trackTitle: string;
  folderName: string;
  codec: string;
  isPlaying: boolean;
  progressRatio: number; // 0..1
  onSelectFolderClick: () => void;
}

export const CassetteDeck: React.FC<CassetteDeckProps> = ({
  artistName,
  trackTitle,
  folderName,
  codec,
  isPlaying,
  progressRatio,
  onSelectFolderClick,
}) => {
  const clamped = Math.max(0, Math.min(1, progressRatio || 0));
  // Supply (left) and take-up (right) magnetic tape spool radii in SVG units
  const leftSpoolRadius = 29 - clamped * 9;
  const rightSpoolRadius = 20 + clamped * 9;

  return (
    <div className="relative rounded-2xl border border-purple-400/20 bg-[#120722] p-3 sm:p-5 shadow-[inset_0_4px_16px_rgba(0,0,0,0.85)]">
      {/* Top Deck Strip */}
      <div className="mb-3 flex items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="shrink-0 text-purple-200/75">Pasta:</span>
          <span className="truncate font-medium text-[#f5b800]" title={folderName}>
            {folderName || 'Fita Demo'}
          </span>
        </div>
        <button
          type="button"
          onClick={onSelectFolderClick}
          className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-[#f5b800]/40 bg-[#f5b800]/15 px-2.5 py-1 text-xs font-medium text-[#fde047] transition-colors hover:bg-[#f5b800]/25 whitespace-nowrap cursor-pointer"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          <span>Abrir Pasta</span>
        </button>
      </div>

      {/* Proportionally Locked C60 Cassette Tape Shell (Container-Query Scaled) */}
      <div
        className="relative mx-auto w-full max-w-[430px] select-none"
        style={{ containerType: 'inline-size' }}
      >
        <div className="relative aspect-[440/280] w-full overflow-hidden rounded-xl shadow-[0_14px_32px_rgba(0,0,0,0.78)]">
          {/* Precision SVG Cassette Mechanics */}
          <svg
            viewBox="0 0 440 280"
            className="block h-full w-full"
            role="img"
            aria-label={`Fita cassete tocando ${artistName} - ${trackTitle}`}
          >
            <defs>
              <linearGradient id="cassetteBodyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#262a32" />
                <stop offset="50%" stopColor="#16181d" />
                <stop offset="100%" stopColor="#0d0e12" />
              </linearGradient>
              <linearGradient id="cassetteBlueStripe" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#2e0846" />
                <stop offset="50%" stopColor="#4c0d75" />
                <stop offset="100%" stopColor="#2e0846" />
              </linearGradient>
              <linearGradient id="cassetteBridgeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#240b38" />
                <stop offset="100%" stopColor="#10051b" />
              </linearGradient>
              <linearGradient id="screwGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#d6c8e8" />
                <stop offset="100%" stopColor="#584670" />
              </linearGradient>
              <clipPath id="tapeWindowClip">
                <rect x="108" y="114" width="224" height="50" rx="25" />
              </clipPath>
            </defs>

            {/* Main Plastic Shell */}
            <rect
              x="2"
              y="2"
              width="436"
              height="276"
              rx="14"
              fill="url(#cassetteBodyGrad)"
              stroke="#4b2369"
              strokeWidth="2.5"
            />
            <rect
              x="7"
              y="7"
              width="426"
              height="266"
              rx="10"
              fill="none"
              stroke="rgba(245,184,0,0.16)"
              strokeWidth="1"
            />

            {/* 4 Corner Screws */}
            {[
              { cx: 16, cy: 16 },
              { cx: 424, cy: 16 },
              { cx: 16, cy: 264 },
              { cx: 424, cy: 264 },
            ].map((s, idx) => (
              <g key={idx} transform={`translate(${s.cx}, ${s.cy})`}>
                <circle r="5.5" fill="url(#screwGrad)" stroke="#090a0d" strokeWidth="1" />
                <line x1="-3" y1="-3" x2="3" y2="3" stroke="#1c1917" strokeWidth="1.4" />
              </g>
            ))}

            {/* Paper Label Card */}
            <rect
              x="26"
              y="20"
              width="388"
              height="182"
              rx="8"
              fill="#f3eff8"
              stroke="#6b5685"
              strokeWidth="1.2"
            />

            {/* Ruled Lines on Top Paper Area */}
            <line x1="40" y1="73" x2="400" y2="73" stroke="#d8cde6" strokeWidth="1" />
            <line x1="40" y1="98" x2="400" y2="98" stroke="#d8cde6" strokeWidth="1" />

            {/* Purple Center Stripe */}
            <rect x="26.5" y="106" width="387" height="66" fill="url(#cassetteBlueStripe)" />

            {/* Left HI-FI Badge */}
            <g transform="translate(65, 139)">
              <circle r="17" fill="#180529" stroke="#f5b800" strokeWidth="1.3" />
              <text
                x="0"
                y="3.5"
                textAnchor="middle"
                fill="#facc15"
                fontSize="9.5"
                fontWeight="700"
                fontFamily="Barlow Condensed, sans-serif"
                letterSpacing="0.8"
              >
                HI-FI
              </text>
            </g>

            {/* Right C60 / TYPE II Mark */}
            <text
              x="396"
              y="139"
              textAnchor="end"
              fill="#f5b800"
              fontSize="20"
              fontWeight="700"
              fontFamily="Barlow Condensed, sans-serif"
            >
              C60
            </text>
            <text
              x="396"
              y="153"
              textAnchor="end"
              fill="rgba(255, 255, 255, 0.88)"
              fontSize="8.5"
              fontWeight="600"
              fontFamily="DM Sans, sans-serif"
              letterSpacing="0.8"
            >
              TYPE II
            </text>

            {/* Dark Recessed Tape Inspection Window */}
            <rect
              x="106"
              y="112"
              width="228"
              height="54"
              rx="27"
              fill="#0e1014"
              stroke="#07080a"
              strokeWidth="2.5"
            />

            {/* Clipped Internal Tape Spools & Moving Hubs */}
            <g clipPath="url(#tapeWindowClip)">
              {/* Connecting Tape Ribbon Strip */}
              <rect
                x="140"
                y="126"
                width="160"
                height="26"
                fill="#07080b"
                stroke="#292524"
                strokeWidth="1"
              />

              {/* Left Supply Tape Spool */}
              <circle
                cx="143"
                cy="139"
                r={leftSpoolRadius}
                fill="#26170f"
                stroke="#451a03"
                strokeWidth="1.2"
              />

              {/* Right Take-up Tape Spool */}
              <circle
                cx="297"
                cy="139"
                r={rightSpoolRadius}
                fill="#26170f"
                stroke="#451a03"
                strokeWidth="1.2"
              />

              {/* Left Spinning Hub */}
              <g
                style={{
                  transformOrigin: '143px 139px',
                }}
                className={isPlaying ? 'animate-reel-spin' : 'animate-reel-paused'}
              >
                <circle cx="143" cy="139" r="18" fill="#e7e5e4" stroke="#a8a29e" strokeWidth="1.5" />
                <circle cx="143" cy="139" r="8.5" fill="#13151a" />
                {[0, 60, 120, 180, 240, 300].map((deg) => (
                  <rect
                    key={deg}
                    x="141.5"
                    y="127"
                    width="3"
                    height="5"
                    fill="#1c1917"
                    transform={`rotate(${deg} 143 139)`}
                  />
                ))}
              </g>

              {/* Right Spinning Hub */}
              <g
                style={{
                  transformOrigin: '297px 139px',
                }}
                className={isPlaying ? 'animate-reel-spin' : 'animate-reel-paused'}
              >
                <circle cx="297" cy="139" r="18" fill="#e7e5e4" stroke="#a8a29e" strokeWidth="1.5" />
                <circle cx="297" cy="139" r="8.5" fill="#13151a" />
                {[0, 60, 120, 180, 240, 300].map((deg) => (
                  <rect
                    key={deg}
                    x="295.5"
                    y="127"
                    width="3"
                    height="5"
                    fill="#1c1917"
                    transform={`rotate(${deg} 297 139)`}
                  />
                ))}
              </g>

              {/* Center Window Inspection Ticks */}
              <line x1="210" y1="130" x2="210" y2="135" stroke="#a8a29e" strokeWidth="1.2" />
              <line x1="220" y1="128" x2="220" y2="136" stroke="#fcd34d" strokeWidth="1.4" />
              <line x1="230" y1="130" x2="230" y2="135" stroke="#a8a29e" strokeWidth="1.2" />
              <text
                x="220"
                y="148"
                textAnchor="middle"
                fill="#a8a29e"
                fontSize="8"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
                letterSpacing="1.2"
              >
                TAPE
              </text>
            </g>

            {/* Bottom Paper Strip */}
            <rect x="26.5" y="172" width="387" height="29" rx="0" fill="#e2ded3" />
            <text
              x="40"
              y="190"
              fill="#57534e"
              fontSize="8.5"
              fontWeight="700"
              fontFamily="DM Sans, sans-serif"
              letterSpacing="0.7"
            >
              CHROME BIAS 70µs EQ
            </text>
            <text
              x="400"
              y="190"
              textAnchor="end"
              fill="#57534e"
              fontSize="8.5"
              fontWeight="700"
              fontFamily="DM Sans, sans-serif"
              letterSpacing="0.7"
            >
              NOISE REDUCTION
            </text>

            {/* Trapezoidal Bottom Head Engagement Bridge */}
            <path
              d="M 68 278 L 82 222 L 358 222 L 372 278 Z"
              fill="url(#cassetteBridgeGrad)"
              stroke="#3f4450"
              strokeWidth="1.4"
            />
            {/* Capstan & Guide Holes */}
            <circle cx="122" cy="252" r="7" fill="#090a0d" stroke="#52525b" strokeWidth="1.3" />
            <rect x="160" y="246" width="16" height="11" rx="2.5" fill="#090a0d" stroke="#52525b" strokeWidth="1.2" />
            <rect x="202" y="245" width="36" height="10" rx="2" fill="#78350f" stroke="#d97706" strokeWidth="1" />
            <rect x="264" y="246" width="16" height="11" rx="2.5" fill="#090a0d" stroke="#52525b" strokeWidth="1.2" />
            <circle cx="318" cy="252" r="7" fill="#090a0d" stroke="#52525b" strokeWidth="1.3" />
          </svg>

          {/* Proportional HTML Overlay for Crisp Dynamic Artist & Track Name */}
          <div className="pointer-events-none absolute top-[8.2%] left-[9%] right-[9%] flex flex-col justify-between text-stone-900">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-[1.5cqw]">
                <span className="inline-flex h-[3.8cqw] w-[3.8cqw] items-center justify-center rounded-[2px] bg-stone-900 font-mono-lcd text-[2.4cqw] font-bold text-amber-300">
                  A
                </span>
                <span className="text-[2.2cqw] font-bold uppercase tracking-wider text-stone-500">
                  Artista em reprodução
                </span>
              </div>
              <span className="font-mono-lcd text-[2.2cqw] font-bold text-stone-700">
                {codec} · C60
              </span>
            </div>

            <div className="mt-[1.1cqw]">
              <p
                className="truncate font-display text-[4.8cqw] font-bold leading-tight tracking-wide text-stone-950"
                title={artistName}
              >
                {artistName || 'Artista Desconhecido'}
              </p>
            </div>

            <div className="mt-[1.3cqw]">
              <p
                className="truncate text-[2.9cqw] font-medium leading-tight text-stone-700"
                title={trackTitle}
              >
                {trackTitle || 'Selecione uma faixa ou pasta'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
