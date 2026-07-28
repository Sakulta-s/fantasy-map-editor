'use client';

import { Trash2 } from 'lucide-react';
import BrushSizeSlider from '@/components/editor/BrushSizeSlider';
import { useMapStore } from '@/lib/store/mapStore';
import { ICON_LIBRARY, ICON_SCALE_MAX, ICON_SCALE_MIN } from '@/lib/constants/iconLibrary';

export default function IconPanel() {
  const activeTool = useMapStore((s) => s.activeTool);
  const activeIconType = useMapStore((s) => s.activeIconType);
  const setActiveIconType = useMapStore((s) => s.setActiveIconType);
  const icons = useMapStore((s) => s.project.icons);
  const selection = useMapStore((s) => s.selection);
  const updateIcon = useMapStore((s) => s.updateIcon);
  const deleteSelection = useMapStore((s) => s.deleteSelection);

  const selected =
    selection?.kind === 'icon' ? (icons.find((icon) => icon.id === selection.id) ?? null) : null;

  return (
    <>
      {activeTool === 'icon' && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">
            İkon Paleti
          </h2>
          <p className="text-[10px] leading-relaxed text-parchment/50">
            Bir ikon seç, sonra haritaya tıklayarak yerleştir. Taşımak, döndürmek ve boyutlandırmak
            için Seçim aracına geç.
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {ICON_LIBRARY.map((icon) => (
              <button
                key={icon.type}
                type="button"
                title={icon.label}
                onClick={() => setActiveIconType(icon.type)}
                className={`flex flex-col items-center gap-1 rounded border px-1 py-2 text-[10px] transition-colors ${
                  activeIconType === icon.type
                    ? 'border-plains bg-ink text-parchment'
                    : 'border-ink text-parchment/60 hover:border-[#5b4a35] hover:text-parchment'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={icon.src} alt="" className="h-7 w-7 opacity-90 invert-[0.85]" />
                {icon.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {selected && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">
            Seçili İkon
          </h2>
          <BrushSizeSlider
            label="Boyut"
            value={Math.round(selected.scale * 100) / 100}
            min={ICON_SCALE_MIN}
            max={ICON_SCALE_MAX}
            step={0.05}
            suffix="×"
            onChange={(scale) => updateIcon(selected.id, { scale })}
          />
          <BrushSizeSlider
            label="Dönüş"
            value={Math.round(selected.rotation)}
            min={-180}
            max={180}
            suffix="°"
            onChange={(rotation) => updateIcon(selected.id, { rotation })}
          />
          <button
            type="button"
            onClick={deleteSelection}
            className="flex w-full items-center gap-2 rounded border border-ink px-3 py-2 text-xs text-parchment/80 transition-colors hover:border-[#8a4a3a] hover:text-parchment"
          >
            <Trash2 size={14} />
            İkonu Sil <span className="ml-auto text-parchment/40">Delete</span>
          </button>
        </section>
      )}
    </>
  );
}
