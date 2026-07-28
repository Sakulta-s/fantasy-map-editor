'use client';

import { Eye, EyeOff, Lock, LockOpen } from 'lucide-react';
import { useMapStore } from '@/lib/store/mapStore';
import type { LayerLocks, LayerVisibility } from '@/lib/types/map.types';

interface LayerRow {
  label: string;
  visibilityKey: keyof LayerVisibility | null;
  lockKey: keyof LayerLocks | null;
  /** Girintili gösterilen türetilmiş katmanlar */
  derived?: boolean;
}

const LAYER_ROWS: readonly LayerRow[] = [
  { label: 'Etiketler', visibilityKey: 'labels', lockKey: 'labels' },
  { label: 'İkonlar', visibilityKey: 'icons', lockKey: 'icons' },
  { label: 'Sınırlar', visibilityKey: 'borders', lockKey: 'borders' },
  { label: 'Arazi Sembolleri', visibilityKey: 'terrainSymbols', lockKey: null, derived: true },
  { label: 'Kıyı Efekti', visibilityKey: 'coastlineEffects', lockKey: null, derived: true },
  { label: 'Su Derinliği', visibilityKey: 'waterDepth', lockKey: null, derived: true },
  { label: 'Nehirler', visibilityKey: 'rivers', lockKey: 'rivers' },
  { label: 'Arazi', visibilityKey: 'terrain', lockKey: 'terrain' },
  { label: 'Kâğıt', visibilityKey: null, lockKey: null },
];

export default function LayerPanel() {
  const visibility = useMapStore((s) => s.project.layerVisibility);
  const locks = useMapStore((s) => s.project.layerLocks);
  const setLayerVisibility = useMapStore((s) => s.setLayerVisibility);
  const setLayerLock = useMapStore((s) => s.setLayerLock);

  return (
    <section className="space-y-2">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">Katmanlar</h2>
      <p className="text-[10px] leading-snug text-parchment/40">
        Üstteki katman haritada en üstte çizilir. Kâğıt sabittir, gizlenemez.
      </p>
      <ul className="divide-y divide-ink/60 rounded border border-ink">
        {LAYER_ROWS.map((row) => {
          const isVisible = row.visibilityKey ? visibility[row.visibilityKey] : true;
          const isLocked = row.lockKey ? locks[row.lockKey] : false;
          return (
            <li
              key={row.label}
              className={`flex items-center gap-2 px-2 py-1.5 text-xs ${
                isVisible ? 'text-parchment/80' : 'text-parchment/35'
              }`}
            >
              <span className={`flex-1 truncate ${row.derived ? 'pl-3 text-[11px]' : ''}`}>
                {row.label}
              </span>

              <button
                type="button"
                title={row.visibilityKey ? 'Görünürlük' : 'Kâğıt katmanı her zaman görünür'}
                disabled={!row.visibilityKey}
                onClick={() =>
                  row.visibilityKey && setLayerVisibility(row.visibilityKey, !isVisible)
                }
                className="rounded p-1 text-parchment/60 transition-colors hover:bg-ink hover:text-parchment disabled:cursor-not-allowed disabled:opacity-25 disabled:hover:bg-transparent"
              >
                {isVisible ? <Eye size={13} /> : <EyeOff size={13} />}
              </button>

              <button
                type="button"
                title={row.lockKey ? 'Kilit' : 'Türetilmiş katman, doğrudan düzenlenmez'}
                disabled={!row.lockKey}
                onClick={() => row.lockKey && setLayerLock(row.lockKey, !isLocked)}
                className={`rounded p-1 transition-colors hover:bg-ink hover:text-parchment disabled:cursor-not-allowed disabled:opacity-25 disabled:hover:bg-transparent ${
                  isLocked ? 'text-plains' : 'text-parchment/60'
                }`}
              >
                {isLocked ? <Lock size={13} /> : <LockOpen size={13} />}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
