import React, { useState } from 'react';
import { ChevronDown, Disc3, SlidersHorizontal } from 'lucide-react';
import { MUSIC_STYLES } from '../data/radioStations';
import { MusicStyleId } from '../types/player';

interface StylesMenuProps {
  selectedStyle: MusicStyleId;
  onSelectStyle: (style: MusicStyleId) => void;
  autoSyncEq: boolean;
  onToggleAutoSyncEq: () => void;
  countsByStyle: Record<MusicStyleId, number>;
}

export const StylesMenu: React.FC<StylesMenuProps> = ({
  selectedStyle,
  onSelectStyle,
  autoSyncEq,
  onToggleAutoSyncEq,
  countsByStyle,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeOption =
    MUSIC_STYLES.find((s) => s.id === selectedStyle) || MUSIC_STYLES[0];

  return (
    <div className="rounded-xl border border-purple-400/20 bg-[#170b29]/95 p-3 sm:p-4">
      {/* Header Row with Dropdown Trigger on Mobile */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Disc3 className="h-4 w-4 text-[#f5b800] shrink-0" />
          <h2 className="font-display text-lg font-bold tracking-wide text-white">
            Menu de Estilos Musicais
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleAutoSyncEq}
            title="Aplicar equalização recomendada automaticamente ao mudar de estilo"
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              autoSyncEq
                ? 'bg-[#f5b800]/20 text-[#facc15] ring-1 ring-[#f5b800]/45'
                : 'bg-white/5 text-purple-200/75 hover:bg-white/10 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Auto-EQ</span>
          </button>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#f5b800]/40 bg-[#f5b800]/15 px-3 py-1.5 text-xs font-semibold text-[#fde047] lg:hidden cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{activeOption.shortLabel}</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${mobileMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Interactive Style Selector Menu (Always visible on Desktop, expandable menu on Mobile) */}
      <div
        className={`${
          mobileMenuOpen ? 'mt-3 grid' : 'hidden lg:mt-3 lg:grid'
        } grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-1.5`}
      >
        {MUSIC_STYLES.map((style) => {
          const isSelected = style.id === selectedStyle;
          const count = countsByStyle[style.id] ?? 0;

          return (
            <button
              key={style.id}
              type="button"
              onClick={() => {
                onSelectStyle(style.id);
                setMobileMenuOpen(false);
              }}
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
