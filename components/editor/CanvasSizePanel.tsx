'use client';

import { useEffect, useState } from 'react';
import { useMapStore } from '@/lib/store/mapStore';
import {
  CANVAS_SIZE_MAX,
  CANVAS_SIZE_MIN,
  CANVAS_SIZE_PRESETS,
  clampCanvasSize,
} from '@/lib/constants/canvasSizes';
import { requestFitToScreen } from '@/lib/viewEvents';

export default function CanvasSizePanel() {
  const canvasWidth = useMapStore((s) => s.project.canvasWidth);
  const canvasHeight = useMapStore((s) => s.project.canvasHeight);
  const setCanvasSize = useMapStore((s) => s.setCanvasSize);

  // Yazarken ara değerler geçersiz olabildiği için giriş alanları yerel tutulur;
  // belgeye yalnızca alandan çıkıldığında ya da Enter'a basıldığında yazılır.
  const [draftWidth, setDraftWidth] = useState(String(canvasWidth));
  const [draftHeight, setDraftHeight] = useState(String(canvasHeight));

  useEffect(() => {
    setDraftWidth(String(canvasWidth));
    setDraftHeight(String(canvasHeight));
  }, [canvasWidth, canvasHeight]);

  const applySize = (width: number, height: number) => {
    setCanvasSize(width, height);
    requestFitToScreen();
  };

  const commitDrafts = () => {
    applySize(clampCanvasSize(Number(draftWidth)), clampCanvasSize(Number(draftHeight)));
  };

  return (
    <section className="space-y-2">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-plains">Harita Boyutu</h2>

      <div className="grid grid-cols-2 gap-1">
        {CANVAS_SIZE_PRESETS.map((preset) => {
          const isActive = preset.width === canvasWidth && preset.height === canvasHeight;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => applySize(preset.width, preset.height)}
              className={`rounded border px-2 py-1.5 text-[11px] transition-colors ${
                isActive
                  ? 'border-plains bg-ink text-parchment'
                  : 'border-ink text-parchment/70 hover:border-[#5b4a35] hover:text-parchment'
              }`}
            >
              {preset.label}
              <span className="block text-[9px] text-parchment/40">
                {preset.width}×{preset.height}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="number"
          aria-label="Genişlik"
          min={CANVAS_SIZE_MIN}
          max={CANVAS_SIZE_MAX}
          value={draftWidth}
          onChange={(event) => setDraftWidth(event.target.value)}
          onBlur={commitDrafts}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
          className="w-full rounded border border-ink bg-[#1c1815] px-2 py-1.5 text-xs text-parchment outline-none focus:border-plains"
        />
        <span className="text-xs text-parchment/40">×</span>
        <input
          type="number"
          aria-label="Yükseklik"
          min={CANVAS_SIZE_MIN}
          max={CANVAS_SIZE_MAX}
          value={draftHeight}
          onChange={(event) => setDraftHeight(event.target.value)}
          onBlur={commitDrafts}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
          className="w-full rounded border border-ink bg-[#1c1815] px-2 py-1.5 text-xs text-parchment outline-none focus:border-plains"
        />
      </div>

      <p className="text-[10px] leading-snug text-parchment/40">
        {CANVAS_SIZE_MIN}–{CANVAS_SIZE_MAX} px. Küçültünce dışarıda kalan çizim silinmez, sadece
        gizlenir — tekrar büyütünce geri gelir.
      </p>
    </section>
  );
}
