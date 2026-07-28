'use client';

import { useCallback, useEffect, useState } from 'react';
import { Shape } from 'react-konva';
import type Konva from 'konva';
import { symbolDrawSize, type ScatteredSymbol } from '@/lib/effects/terrainSymbolScatter';

const SYMBOL_SOURCES = {
  mountain: '/symbols/mountain-symbol.svg',
  tree: '/symbols/tree-symbol.svg',
} as const;

/** Semboller hafif saydam çizilir; altındaki arazi tonu ve kâğıt greni okunmaya devam eder. */
const SYMBOL_OPACITY: Record<keyof typeof SYMBOL_SOURCES, number> = {
  mountain: 0.82,
  tree: 0.78,
};

type SymbolImages = Partial<Record<keyof typeof SYMBOL_SOURCES, HTMLImageElement>>;

function useSymbolImages(): SymbolImages {
  const [images, setImages] = useState<SymbolImages>({});

  useEffect(() => {
    let cancelled = false;
    const entries = Object.entries(SYMBOL_SOURCES) as [keyof typeof SYMBOL_SOURCES, string][];
    Promise.all(
      entries.map(
        ([kind, src]) =>
          new Promise<[keyof typeof SYMBOL_SOURCES, HTMLImageElement | null]>((resolve) => {
            const image = new window.Image();
            image.onload = () => resolve([kind, image]);
            image.onerror = () => resolve([kind, null]);
            image.src = src;
          }),
      ),
    ).then((results) => {
      if (cancelled) return;
      const loaded: SymbolImages = {};
      for (const [kind, image] of results) {
        if (image) loaded[kind] = image;
      }
      setImages(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return images;
}

interface TerrainSymbolsProps {
  symbols: readonly ScatteredSymbol[];
}

export default function TerrainSymbols({ symbols }: TerrainSymbolsProps) {
  const images = useSymbolImages();

  const draw = useCallback(
    (context: Konva.Context) => {
      if (symbols.length === 0) return;
      for (const symbol of symbols) {
        const image = images[symbol.kind];
        if (!image) continue;
        const { width, height } = symbolDrawSize(symbol.kind);
        context.save();
        context.globalAlpha = SYMBOL_OPACITY[symbol.kind];
        context.translate(symbol.x, symbol.y);
        context.rotate((symbol.rotation * Math.PI) / 180);
        context.scale(symbol.scale, symbol.scale);
        // Taban noktası sembolün altına denk gelsin.
        context.drawImage(image, -width / 2, -height, width, height);
        context.restore();
      }
    },
    [symbols, images],
  );

  return <Shape sceneFunc={draw} listening={false} perfectDrawEnabled={false} />;
}
