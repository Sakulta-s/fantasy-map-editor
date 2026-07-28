'use client';

import BrushSizeSlider from '@/components/editor/BrushSizeSlider';
import { useMapStore } from '@/lib/store/mapStore';
import {
  BRUSH_SIZE_MAX,
  BRUSH_SIZE_MIN,
  SYMBOL_DENSITY_MAX,
  SYMBOL_DENSITY_MIN,
  SYMBOL_SCALE_MAX,
  SYMBOL_SCALE_MIN,
  SYMBOL_SCALE_STEP,
  TERRAIN_TYPES,
  getTerrain,
} from '@/lib/constants/terrainTypes';

export default function TerrainPanel() {
  const activeTerrain = useMapStore((s) => s.activeTerrain);
  const setActiveTerrain = useMapStore((s) => s.setActiveTerrain);
  const activeTool = useMapStore((s) => s.activeTool);
  const brushSize = useMapStore((s) => s.brushSize);
  const setBrushSize = useMapStore((s) => s.setBrushSize);
  const symbolDensity = useMapStore((s) => s.symbolDensity);
  const setSymbolDensity = useMapStore((s) => s.setSymbolDensity);
  const symbolScale = useMapStore((s) => s.symbolScale);
  const setSymbolScale = useMapStore((s) => s.setSymbolScale);

  const showSymbolControls = activeTool === 'terrain-brush' && getTerrain(activeTerrain).hasSymbols;

  return (
    <>
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-plains">
          Arazi Tipi
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {TERRAIN_TYPES.map((terrain) => {
            const isActive = activeTool === 'terrain-brush' && activeTerrain === terrain.type;
            return (
              <button
                key={terrain.type}
                type="button"
                onClick={() => setActiveTerrain(terrain.type)}
                className={`flex items-center gap-2 rounded border px-2 py-2 text-left text-xs transition-colors ${
                  isActive
                    ? 'border-plains bg-ink text-parchment'
                    : 'border-ink text-parchment/70 hover:border-[#5b4a35] hover:text-parchment'
                }`}
              >
                <span
                  className="h-5 w-5 shrink-0 rounded-sm border border-ink"
                  style={{ backgroundColor: terrain.color }}
                />
                {terrain.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">Fırça</h2>
        <BrushSizeSlider
          label="Fırça Boyutu"
          value={brushSize}
          min={BRUSH_SIZE_MIN}
          max={BRUSH_SIZE_MAX}
          onChange={setBrushSize}
        />
        {showSymbolControls && (
          <div className="space-y-3">
            <BrushSizeSlider
              label="Sembol Yoğunluğu"
              value={symbolDensity}
              min={SYMBOL_DENSITY_MIN}
              max={SYMBOL_DENSITY_MAX}
              suffix=""
              onChange={setSymbolDensity}
            />
            <BrushSizeSlider
              label="Sembol Boyutu"
              value={symbolScale}
              min={SYMBOL_SCALE_MIN}
              max={SYMBOL_SCALE_MAX}
              step={SYMBOL_SCALE_STEP}
              suffix="×"
              onChange={setSymbolScale}
            />
            <p className="text-[10px] leading-snug text-parchment/40">
              Her fırça darbesi kendi yoğunluk ve boyutunu saklar; bu ayarlar bundan sonra
              çizeceklerini etkiler.
            </p>
          </div>
        )}
      </section>
    </>
  );
}
