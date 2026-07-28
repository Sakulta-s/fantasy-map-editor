'use client';

import { Trash2 } from 'lucide-react';
import BrushSizeSlider from '@/components/editor/BrushSizeSlider';
import ColorPicker from '@/components/editor/ColorPicker';
import {
  LABEL_FONT_SIZE_MAX,
  LABEL_FONT_SIZE_MIN,
  useMapStore,
} from '@/lib/store/mapStore';
import {
  LABEL_CURVE_MAX,
  LABEL_CURVE_MIN,
  LABEL_CURVE_STEP,
} from '@/lib/text/curvedText';
import type { TextLabel } from '@/lib/types/map.types';

const FONT_STYLES: { value: TextLabel['fontStyle']; label: string; className: string }[] = [
  { value: 'normal', label: 'Düz', className: '' },
  { value: 'bold', label: 'Kalın', className: 'font-bold' },
  { value: 'italic', label: 'Eğik', className: 'italic' },
];

export default function LabelPanel() {
  const activeTool = useMapStore((s) => s.activeTool);
  const labels = useMapStore((s) => s.project.textLabels);
  const selection = useMapStore((s) => s.selection);
  const updateLabel = useMapStore((s) => s.updateLabel);
  const deleteSelection = useMapStore((s) => s.deleteSelection);

  const fontSize = useMapStore((s) => s.labelFontSize);
  const setFontSize = useMapStore((s) => s.setLabelFontSize);
  const color = useMapStore((s) => s.labelColor);
  const setColor = useMapStore((s) => s.setLabelColor);
  const fontStyle = useMapStore((s) => s.labelFontStyle);
  const setFontStyle = useMapStore((s) => s.setLabelFontStyle);

  const selected =
    selection?.kind === 'label'
      ? (labels.find((label) => label.id === selection.id) ?? null)
      : null;

  // Seçili etiket varsa onun değerleri, yoksa bir sonraki etiketin varsayılanları düzenlenir.
  const currentSize = selected ? selected.fontSize : fontSize;
  const currentColor = selected ? selected.color : color;
  const currentStyle = selected ? selected.fontStyle : fontStyle;

  const applySize = (value: number) =>
    selected ? updateLabel(selected.id, { fontSize: value }) : setFontSize(value);
  const applyColor = (value: string) =>
    selected ? updateLabel(selected.id, { color: value }) : setColor(value);
  const applyStyle = (value: TextLabel['fontStyle']) =>
    selected ? updateLabel(selected.id, { fontStyle: value }) : setFontStyle(value);

  if (activeTool !== 'label' && !selected) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">
        {selected ? 'Seçili Etiket' : 'Yeni Etiket'}
      </h2>
      <p className="text-[10px] leading-relaxed text-parchment/50">
        {selected
          ? 'Metni değiştirmek için haritada etikete çift tıkla. Sürükleyerek taşıyabilirsin.'
          : 'Haritaya tıkla; etiket eklenir ve yazı alanı açılır.'}
      </p>

      {selected && (
        <label className="block">
          <span className="text-xs text-parchment/70">Metin</span>
          <input
            value={selected.text}
            onChange={(event) => updateLabel(selected.id, { text: event.target.value })}
            className="mt-1.5 w-full rounded border border-ink bg-[#1c1815] px-2 py-1.5 text-xs text-parchment outline-none focus:border-plains"
          />
        </label>
      )}

      <BrushSizeSlider
        label="Yazı Boyutu"
        value={currentSize}
        min={LABEL_FONT_SIZE_MIN}
        max={LABEL_FONT_SIZE_MAX}
        onChange={applySize}
      />

      {selected && (
        <div className="space-y-1.5">
          <BrushSizeSlider
            label="Kavis"
            value={selected.curve ?? 0}
            min={LABEL_CURVE_MIN}
            max={LABEL_CURVE_MAX}
            step={LABEL_CURVE_STEP}
            suffix="°"
            onChange={(curve) => updateLabel(selected.id, { curve })}
          />
          <p className="text-[10px] leading-relaxed text-parchment/50">
            Haritadan da bükebilirsin: seçili etiketin üstündeki tutamağı yukarı/aşağı sürükle, çift
            tıklayınca düzleşir.
          </p>
          <div className="flex gap-1">
            {[
              { value: -60, label: 'Aşağı' },
              { value: 0, label: 'Düz' },
              { value: 60, label: 'Yukarı' },
            ].map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => updateLabel(selected.id, { curve: preset.value })}
                className="flex-1 rounded border border-ink px-1 py-1 text-[10px] text-parchment/60 transition-colors hover:border-plains hover:text-parchment"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <span className="text-xs text-parchment/70">Stil</span>
        <div className="mt-1.5 grid grid-cols-3 gap-1">
          {FONT_STYLES.map((style) => (
            <button
              key={style.value}
              type="button"
              onClick={() => applyStyle(style.value)}
              className={`rounded border px-2 py-1.5 text-[11px] transition-colors ${style.className} ${
                currentStyle === style.value
                  ? 'border-plains bg-ink text-parchment'
                  : 'border-ink text-parchment/70 hover:border-[#5b4a35]'
              }`}
            >
              {style.label}
            </button>
          ))}
        </div>
      </div>

      <ColorPicker label="Yazı rengi" value={currentColor} onChange={applyColor} />

      {selected && (
        <button
          type="button"
          onClick={deleteSelection}
          className="flex w-full items-center gap-2 rounded border border-ink px-3 py-2 text-xs text-parchment/80 transition-colors hover:border-[#8a4a3a] hover:text-parchment"
        >
          <Trash2 size={14} />
          Etiketi Sil <span className="ml-auto text-parchment/40">Delete</span>
        </button>
      )}
    </section>
  );
}
