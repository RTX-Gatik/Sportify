import React from 'react';
import { RotateCcw, Sliders, X } from 'lucide-react';
import type { EqPresetKey } from '../types/music';
import { EQ_BANDS, EQ_PRESETS } from '../utils/playerLogic';

interface EqualizerModalProps {
  open: boolean;
  preset: EqPresetKey;
  gains: [number, number, number, number, number];
  onSelectPreset: (preset: Exclude<EqPresetKey, 'Custom'>) => void;
  onChangeBand: (bandIndex: number, gainDb: number) => void;
  onClose: () => void;
}

export const EqualizerModal: React.FC<EqualizerModalProps> = ({
  open,
  preset,
  gains,
  onSelectPreset,
  onChangeBand,
  onClose,
}) => {
  if (!open) return null;

  // Compute smooth SVG curve across the 5 frequency bands
  const pts = gains.map((g, i) => {
    const x = 32 + i * 74;
    const y = 44 - (g / 12) * 32;
    return { x, y };
  });

  const pathD = pts
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = pts[i - 1];
      const cx = (prev.x + pt.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    })
    .join(' ');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="eq-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#141418] border border-white/10 rounded-xl p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-[#1ed760]" />
            <h2 id="eq-modal-title" className="text-base font-bold text-white">
              5-Band Studio Equalizer
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectPreset('Flat')}
              aria-label="Reset equalizer to Flat"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close equalizer"
              className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preset selector */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Equalizer presets">
          {(Object.keys(EQ_PRESETS) as Exclude<EqPresetKey, 'Custom'>[]).map((key) => {
            const active = preset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectPreset(key)}
                aria-pressed={active}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#1ed760] text-black font-semibold'
                    : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.11] hover:text-white'
                }`}
              >
                {key}
              </button>
            );
          })}
        </div>

        {/* Visual Frequency Response Curve */}
        <div className="bg-[#0c0c0f] border border-white/[0.06] rounded-lg p-3">
          <svg
            viewBox="0 0 360 88"
            className="w-full h-20 overflow-visible"
            aria-hidden="true"
          >
            <line x1="16" y1="44" x2="344" y2="44" stroke="rgba(255,255,255,0.1)" strokeDasharray="3 3" />
            <line x1="16" y1="12" x2="344" y2="12" stroke="rgba(255,255,255,0.04)" />
            <line x1="16" y1="76" x2="344" y2="76" stroke="rgba(255,255,255,0.04)" />
            <path
              d={pathD}
              fill="none"
              stroke="#1ed760"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            {pts.map((pt, idx) => (
              <circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r="4"
                fill="#09090b"
                stroke="#1ed760"
                strokeWidth="2"
              />
            ))}
          </svg>
        </div>

        {/* 5 Vertical Band Sliders */}
        <div className="grid grid-cols-5 gap-2 pt-1">
          {EQ_BANDS.map((band, idx) => {
            const val = gains[idx];
            return (
              <div key={band.freq} className="flex flex-col items-center gap-2">
                <span className="text-[11px] font-mono tabular-nums text-zinc-300">
                  {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)} dB
                </span>
                <input
                  type="range"
                  aria-label={`${band.label} ${band.role} gain`}
                  min={-12}
                  max={12}
                  step={0.5}
                  value={val}
                  onChange={(e) => onChangeBand(idx, parseFloat(e.target.value))}
                  className="eq-vertical"
                />
                <div className="text-center">
                  <div className="text-xs font-mono text-white">{band.label}</div>
                  <div className="text-[10px] text-zinc-500">{band.role}</div>
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-zinc-500 pt-1">
          Changes apply in real time via Web Audio Biquad filters and sync automatically when signed in.
        </p>
      </div>
    </div>
  );
};
