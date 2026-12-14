import React from 'react';
import { Disc3 } from 'lucide-react';
import { MUSIC_STYLES } from '../data/radioStations';
import { MusicStyleId } from '../types/player';

interface StylesMenuProps {
  selectedStyle: MusicStyleId;
  onSelectStyle: (style: MusicStyleId) => void;
  countsByStyle: Record<MusicStyleId, number>;
}

export const StylesMenu: React.FC<StylesMenuProps> = ({
  selectedStyle,
  onSelectStyle,
  countsByStyle,
}) => {
  const activeOption =
    MUSIC_STYLES.find((s) => s.id === selectedStyle) || MUSIC_STYLES[0];

  return (
    <div className="rounded-xl border border-purple-400/20 bg-[#170b29]/95 p-3 sm:p-4">
      <div className="flex items-center gap-2">
        <Disc3 className="h-4 w-4 text-[#f5b800] shrink-0" />
        <h2 className="font-display text-lg font-bold tracking-wide text-white">
          Menu de Estilos Musicais
        </h2>
      </div>

      {/* Interactive Style Selector Menu (sempre visível) */}
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-1.5">
        {MUSIC_STYLES.map((style) => {
          const isSelected = style.id === selectedStyle;
          const count = countsByStyle[style.id] ?? 0;

          return (
            <button
              key={style.id}
              type="button"
              onClick={() => onSelectStyle(style.id)}
              className={`flex min-h-[44px] items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#f5b800] text-[#140724] font-bold shadow-sm'
                  : 'bg-[#0f071c] text-purple-100/90 hover:bg-[#2a0c46] hover:text-white border border-purple-400/15'
              }`}
            >
              <span className="truncate">{style.shortLabel}</span>
              <span
                className={`font-mono-lcd text-[11px] shrink-0 ${
                  isSelected ? 'text-[#140724]/80' : 'text-purple-300/60'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-2.5 text-xs text-purple-200/75 truncate">
        {activeOption.label} — {activeOption.description}
      </p>
    </div>
  );
};
