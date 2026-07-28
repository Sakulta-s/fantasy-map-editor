'use client';

import { Trash2 } from 'lucide-react';
import BrushSizeSlider from '@/components/editor/BrushSizeSlider';
import ColorPicker from '@/components/editor/ColorPicker';
import { useMapStore } from '@/lib/store/mapStore';
import {
  BORDER_STROKE_STYLES,
  BORDER_STROKE_WIDTH_MAX,
  BORDER_STROKE_WIDTH_MIN,
  BORDER_STROKE_WIDTH_STEP,
  BORDER_TENSION_MAX,
  BORDER_TENSION_MIN,
  BORDER_TENSION_STEP,
  DEFAULT_REGION_NAME_FONT_SIZE,
  REGION_NAME_FONT_SIZE_MAX,
  REGION_NAME_FONT_SIZE_MIN,
} from '@/lib/constants/borderPalette';

export default function BorderPanel() {
  const activeTool = useMapStore((s) => s.activeTool);
  const regions = useMapStore((s) => s.project.borderRegions);
  const selection = useMapStore((s) => s.selection);
  const select = useMapStore((s) => s.select);
  const updateRegion = useMapStore((s) => s.updateRegion);
  const deleteSelection = useMapStore((s) => s.deleteSelection);
  const setActiveTool = useMapStore((s) => s.setActiveTool);
  const selectedRegionId = selection?.kind === 'region' ? selection.id : null;

  const fillColor = useMapStore((s) => s.borderFillColor);
  const setFillColor = useMapStore((s) => s.setBorderFillColor);
  const strokeColor = useMapStore((s) => s.borderStrokeColor);
  const setStrokeColor = useMapStore((s) => s.setBorderStrokeColor);
  const strokeWidth = useMapStore((s) => s.borderStrokeWidth);
  const setStrokeWidth = useMapStore((s) => s.setBorderStrokeWidth);
  const tension = useMapStore((s) => s.borderTension);
  const setTension = useMapStore((s) => s.setBorderTension);

  const draftPointCount = useMapStore((s) => (s.draftPolylinePoints?.length ?? 0) / 2);
  const selected = regions.find((region) => region.id === selectedRegionId) ?? null;

  return (
    <>
      {activeTool === 'border' && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">
            Yeni Bölge
          </h2>
          <p className="text-[10px] leading-relaxed text-parchment/50">
            Tıklayarak köşe ekle. Kapatmak için ilk köşeye tıkla, çift tıkla ya da{' '}
            <kbd className="rounded bg-ink px-1">Enter</kbd>. Son köşeyi silmek{' '}
            <kbd className="rounded bg-ink px-1">Backspace</kbd>, iptal{' '}
            <kbd className="rounded bg-ink px-1">Esc</kbd>.
          </p>
          {draftPointCount > 0 && (
            <p className="text-[11px] text-plains">{draftPointCount} köşe kondu</p>
          )}
          <ColorPicker label="Dolgu rengi" value={fillColor} onChange={setFillColor} />
          <ColorPicker label="Kontur rengi" value={strokeColor} onChange={setStrokeColor} />
          <BrushSizeSlider
            label="Kontur Kalınlığı"
            value={strokeWidth}
            min={BORDER_STROKE_WIDTH_MIN}
            max={BORDER_STROKE_WIDTH_MAX}
            step={BORDER_STROKE_WIDTH_STEP}
            onChange={setStrokeWidth}
          />
          <BrushSizeSlider
            label="Kenar Kavisi"
            value={tension}
            min={BORDER_TENSION_MIN}
            max={BORDER_TENSION_MAX}
            step={BORDER_TENSION_STEP}
            suffix=""
            onChange={setTension}
          />
        </section>
      )}

      {activeTool === 'select' && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">
            Seçili Bölge
          </h2>
          {!selected && (
            <p className="text-[10px] leading-relaxed text-parchment/50">
              Düzenlemek için haritadan bir bölgeye tıkla.
            </p>
          )}
          {selected && (
            <>
              <label className="block">
                <span className="text-xs text-parchment/70">Ad</span>
                <input
                  value={selected.name}
                  onChange={(event) => updateRegion(selected.id, { name: event.target.value })}
                  className="mt-1.5 w-full rounded border border-ink bg-[#1c1815] px-2 py-1.5 text-xs text-parchment outline-none focus:border-plains"
                />
              </label>
              <ColorPicker
                label="Dolgu rengi"
                value={selected.fillColor}
                onChange={(color) => updateRegion(selected.id, { fillColor: color })}
              />
              <ColorPicker
                label="Kontur rengi"
                value={selected.strokeColor}
                onChange={(color) => updateRegion(selected.id, { strokeColor: color })}
              />
              <BrushSizeSlider
                label="Kontur Kalınlığı"
                value={selected.strokeWidth}
                min={BORDER_STROKE_WIDTH_MIN}
                max={BORDER_STROKE_WIDTH_MAX}
                step={BORDER_STROKE_WIDTH_STEP}
                onChange={(width) => updateRegion(selected.id, { strokeWidth: width })}
              />
              <BrushSizeSlider
                label="Kenar Kavisi"
                value={selected.tension ?? 0}
                min={BORDER_TENSION_MIN}
                max={BORDER_TENSION_MAX}
                step={BORDER_TENSION_STEP}
                suffix=""
                onChange={(value) => updateRegion(selected.id, { tension: value })}
              />
              <div>
                <span className="text-xs text-parchment/70">Çizgi stili</span>
                <div className="mt-1.5 grid grid-cols-3 gap-1">
                  {BORDER_STROKE_STYLES.map((style) => (
                    <button
                      key={style.value}
                      type="button"
                      onClick={() => updateRegion(selected.id, { strokeStyle: style.value })}
                      className={`rounded border px-2 py-1.5 text-[11px] transition-colors ${
                        (selected.strokeStyle ?? 'solid') === style.value
                          ? 'border-plains bg-ink text-parchment'
                          : 'border-ink text-parchment/70 hover:border-[#5b4a35]'
                      }`}
                    >
                      {style.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between text-xs text-parchment/80">
                Adı haritada göster
                <input
                  type="checkbox"
                  checked={selected.showName !== false}
                  onChange={(event) =>
                    updateRegion(selected.id, { showName: event.target.checked })
                  }
                  className="h-4 w-4 accent-plains"
                />
              </label>

              {selected.showName !== false && (
                <BrushSizeSlider
                  label="Ad Yazı Boyutu"
                  value={selected.nameFontSize ?? DEFAULT_REGION_NAME_FONT_SIZE}
                  min={REGION_NAME_FONT_SIZE_MIN}
                  max={REGION_NAME_FONT_SIZE_MAX}
                  onChange={(size) => updateRegion(selected.id, { nameFontSize: size })}
                />
              )}

              <p className="text-[10px] leading-relaxed text-parchment/50">
                Köşeleri sürükleyerek şekli değiştir. Kenar ortasındaki soluk noktaya tıklayınca yeni
                köşe eklenir, bir köşeye çift tıklayınca silinir.
              </p>
              <button
                type="button"
                onClick={deleteSelection}
                className="flex w-full items-center gap-2 rounded border border-ink px-3 py-2 text-xs text-parchment/80 transition-colors hover:border-[#8a4a3a] hover:text-parchment"
              >
                <Trash2 size={14} />
                Bölgeyi Sil <span className="ml-auto text-parchment/40">Delete</span>
              </button>
            </>
          )}
        </section>
      )}

      {regions.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">
            Bölgeler ({regions.length})
          </h2>
          <ul className="space-y-1">
            {regions.map((region) => (
              <li key={region.id}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTool('select');
                    select({ kind: 'region', id: region.id });
                  }}
                  className={`flex w-full items-center gap-2 rounded border px-2 py-1.5 text-left text-xs transition-colors ${
                    region.id === selectedRegionId
                      ? 'border-plains bg-ink text-parchment'
                      : 'border-transparent text-parchment/60 hover:border-ink hover:text-parchment'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-sm border"
                    style={{ backgroundColor: region.fillColor, borderColor: region.strokeColor }}
                  />
                  <span className="truncate">{region.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
