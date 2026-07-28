'use client';

import { Droplets, Trash2 } from 'lucide-react';
import BrushSizeSlider from '@/components/editor/BrushSizeSlider';
import ColorPicker from '@/components/editor/ColorPicker';
import { useMapStore } from '@/lib/store/mapStore';
import { RIVER_WIDTH_MAX, RIVER_WIDTH_MIN, WATER_PALETTE } from '@/lib/effects/riverGeometry';

export default function RiverPanel() {
  const activeTool = useMapStore((s) => s.activeTool);
  const rivers = useMapStore((s) => s.project.rivers);
  const selection = useMapStore((s) => s.selection);
  const updateRiver = useMapStore((s) => s.updateRiver);
  const deleteSelection = useMapStore((s) => s.deleteSelection);

  const startWidth = useMapStore((s) => s.riverStartWidth);
  const setStartWidth = useMapStore((s) => s.setRiverStartWidth);
  const endWidth = useMapStore((s) => s.riverEndWidth);
  const setEndWidth = useMapStore((s) => s.setRiverEndWidth);
  const color = useMapStore((s) => s.riverColor);
  const setColor = useMapStore((s) => s.setRiverColor);
  const applyRiverColorToAll = useMapStore((s) => s.applyRiverColorToAll);

  const draftPointCount = useMapStore((s) => (s.draftPolylinePoints?.length ?? 0) / 2);
  const selected =
    selection?.kind === 'river' ? (rivers.find((river) => river.id === selection.id) ?? null) : null;

  if (activeTool !== 'river' && !selected) return null;

  // Seçili nehir varsa onun değerleri, yoksa bir sonraki nehrin varsayılanları düzenlenir.
  const currentStart = selected ? selected.startWidth : startWidth;
  const currentEnd = selected ? selected.endWidth : endWidth;
  const currentColor = selected ? selected.color : color;

  const applyStart = (value: number) =>
    selected ? updateRiver(selected.id, { startWidth: value }) : setStartWidth(value);
  const applyEnd = (value: number) =>
    selected ? updateRiver(selected.id, { endWidth: value }) : setEndWidth(value);
  const applyColor = (value: string) =>
    selected ? updateRiver(selected.id, { color: value }) : setColor(value);

  return (
    <section className="space-y-3">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">
        {selected ? 'Seçili Nehir' : 'Yeni Nehir'}
      </h2>

      {!selected && (
        <p className="text-[10px] leading-relaxed text-parchment/50">
          Fırça gibi çiz: fareyi basılı tutup <strong>kaynaktan denize doğru</strong> sürükle,
          bırakınca nehir oluşur. Başladığın uç kaynak sayılır, oradan ağza doğru genişler.
        </p>
      )}
      {!selected && draftPointCount > 0 && (
        <p className="text-[11px] text-plains">çiziliyor…</p>
      )}

      <BrushSizeSlider
        label="Kaynak Genişliği"
        value={currentStart}
        min={RIVER_WIDTH_MIN}
        max={RIVER_WIDTH_MAX}
        onChange={applyStart}
      />
      <BrushSizeSlider
        label="Ağız Genişliği"
        value={currentEnd}
        min={RIVER_WIDTH_MIN}
        max={RIVER_WIDTH_MAX}
        onChange={applyEnd}
      />
      <ColorPicker
        label="Su rengi"
        value={currentColor}
        onChange={applyColor}
        palette={WATER_PALETTE}
      />

      {rivers.length > 0 && (
        <button
          type="button"
          onClick={() => applyRiverColorToAll(currentColor)}
          className="flex w-full items-center gap-2 rounded border border-ink px-3 py-2 text-xs text-parchment/80 transition-colors hover:border-plains hover:text-parchment"
        >
          <Droplets size={14} />
          Bu rengi tüm nehirlere uygula
          <span className="ml-auto text-parchment/40">{rivers.length}</span>
        </button>
      )}

      <p className="text-[10px] leading-snug text-parchment/40">
        Nehir su sayılır: kıyı efekti ve su derinliği onu tanır. Dar kaldığı için doğal olarak
        sığ, yani açık renkte durur.
      </p>

      {selected && (
        <button
          type="button"
          onClick={deleteSelection}
          className="flex w-full items-center gap-2 rounded border border-ink px-3 py-2 text-xs text-parchment/80 transition-colors hover:border-[#8a4a3a] hover:text-parchment"
        >
          <Trash2 size={14} />
          Nehri Sil <span className="ml-auto text-parchment/40">Delete</span>
        </button>
      )}
    </section>
  );
}
