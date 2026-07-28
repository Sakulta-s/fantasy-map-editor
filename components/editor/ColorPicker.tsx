'use client';

import { BORDER_PALETTE } from '@/lib/constants/borderPalette';

interface ColorPickerProps {
  label: string;
  value: string;
  onChange: (color: string) => void;
  /** Gösterilecek hazır renkler. Verilmezse siyasi sınır paleti kullanılır. */
  palette?: readonly { color: string; label: string }[];
}

export default function ColorPicker({ label, value, onChange, palette }: ColorPickerProps) {
  const swatches = palette ?? BORDER_PALETTE;
  const normalized = value.toLowerCase();

  return (
    <div>
      <span className="text-xs text-parchment/70">{label}</span>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {swatches.map((entry) => (
          <button
            key={entry.color}
            type="button"
            title={entry.label}
            onClick={() => onChange(entry.color)}
            className={`h-6 w-6 rounded-sm border transition-transform hover:scale-110 ${
              normalized === entry.color.toLowerCase()
                ? 'border-parchment ring-1 ring-plains'
                : 'border-ink'
            }`}
            style={{ backgroundColor: entry.color }}
          />
        ))}
        <label
          title="Özel renk"
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm border border-ink bg-[#1c1815] text-[10px] text-parchment/60 hover:border-plains"
        >
          +
          <input
            type="color"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="sr-only"
          />
        </label>
      </div>
    </div>
  );
}
