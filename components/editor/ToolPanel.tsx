'use client';

import { RefreshCw, Trash2 } from 'lucide-react';
import BorderPanel from '@/components/editor/BorderPanel';
import CanvasSizePanel from '@/components/editor/CanvasSizePanel';
import IconPanel from '@/components/editor/IconPanel';
import LabelPanel from '@/components/editor/LabelPanel';
import LayerPanel from '@/components/editor/LayerPanel';
import RiverPanel from '@/components/editor/RiverPanel';
import TerrainPanel from '@/components/editor/TerrainPanel';
import { useMapStore } from '@/lib/store/mapStore';
import BrushSizeSlider from '@/components/editor/BrushSizeSlider';
import {
  TERRAIN_SOFTNESS_MAX,
  TERRAIN_SOFTNESS_MIN,
  TERRAIN_TYPES,
} from '@/lib/constants/terrainTypes';

export default function ToolPanel() {
  const activeTool = useMapStore((s) => s.activeTool);
  const regeneratePaper = useMapStore((s) => s.regeneratePaper);
  const clearTerrain = useMapStore((s) => s.clearTerrain);
  const strokeCount = useMapStore((s) => s.project.terrainStrokes.length);
  const coastlineEnabled = useMapStore((s) => s.project.coastlineEffectEnabled);
  const setCoastlineEffectEnabled = useMapStore((s) => s.setCoastlineEffectEnabled);
  const hachureSide = useMapStore((s) => s.hachureSide);
  const setHachureSide = useMapStore((s) => s.setHachureSide);
  const baseTerrain = useMapStore((s) => s.project.baseTerrain);
  const setBaseTerrain = useMapStore((s) => s.setBaseTerrain);
  const terrainSoftness = useMapStore((s) => s.project.terrainSoftness);
  const setTerrainSoftness = useMapStore((s) => s.setTerrainSoftness);

  const isPaintTool = activeTool === 'terrain-brush' || activeTool === 'eraser';

  return (
    <aside className="flex w-64 shrink-0 flex-col gap-6 overflow-y-auto border-l border-ink bg-[#231e19] p-4">
      {isPaintTool && <TerrainPanel />}
      {(activeTool === 'border' || activeTool === 'select') && <BorderPanel />}
      {(activeTool === 'river' || activeTool === 'select') && <RiverPanel />}
      {(activeTool === 'icon' || activeTool === 'select') && <IconPanel />}
      {(activeTool === 'label' || activeTool === 'select') && <LabelPanel />}

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">Kıyı Efekti</h2>
        <label className="flex cursor-pointer items-center justify-between text-xs text-parchment/80">
          Otomatik kıyı gölgesi
          <input
            type="checkbox"
            checked={coastlineEnabled}
            onChange={(event) => setCoastlineEffectEnabled(event.target.checked)}
            className="h-4 w-4 accent-plains"
          />
        </label>
        <div>
          <span className="text-xs text-parchment/60">Tarama çizgileri</span>
          <div className="mt-1.5 grid grid-cols-2 gap-1">
            {(
              [
                { value: 'sea', label: 'Deniz tarafı' },
                { value: 'land', label: 'Kara tarafı' },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                disabled={!coastlineEnabled}
                onClick={() => setHachureSide(option.value)}
                className={`rounded border px-2 py-1.5 text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  hachureSide === option.value
                    ? 'border-plains bg-ink text-parchment'
                    : 'border-ink text-parchment/70 hover:border-[#5b4a35]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">
          Arazi Geçişleri
        </h2>
        <BrushSizeSlider
          label="Geçiş Yumuşaklığı"
          value={terrainSoftness}
          min={TERRAIN_SOFTNESS_MIN}
          max={TERRAIN_SOFTNESS_MAX}
          onChange={setTerrainSoftness}
        />
        <p className="text-[10px] leading-snug text-parchment/40">
          Arazi tipleri arasındaki sınırın yumuşaklığı. 0 = keskin geçiş. Kıyı çizgisi ve
          semboller bundan etkilenmez.
        </p>
      </section>

      <CanvasSizePanel />

      <section className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">Zemin</h2>
        <p className="text-[10px] leading-snug text-parchment/40">
          Boyanmamış alanın arazisi. Silgi buraya kadar siler, daha derine inmez.
        </p>
        <select
          value={baseTerrain}
          onChange={(event) => setBaseTerrain(event.target.value as typeof baseTerrain)}
          className="w-full rounded border border-ink bg-[#1c1815] px-2 py-1.5 text-xs text-parchment/80 outline-none focus:border-plains"
        >
          {TERRAIN_TYPES.map((terrain) => (
            <option key={terrain.type} value={terrain.type}>
              {terrain.label}
            </option>
          ))}
        </select>
      </section>

      <section className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">Kâğıt</h2>
        <button
          type="button"
          onClick={regeneratePaper}
          className="flex w-full items-center gap-2 rounded border border-ink px-3 py-2 text-xs text-parchment/80 transition-colors hover:border-[#5b4a35] hover:text-parchment"
        >
          <RefreshCw size={14} />
          Kâğıdı Yenile
        </button>
        <button
          type="button"
          onClick={clearTerrain}
          disabled={strokeCount === 0}
          className="flex w-full items-center gap-2 rounded border border-ink px-3 py-2 text-xs text-parchment/80 transition-colors hover:border-[#8a4a3a] hover:text-parchment disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-ink"
        >
          <Trash2 size={14} />
          Araziyi Temizle
        </button>
      </section>

      <LayerPanel />
    </aside>
  );
}
