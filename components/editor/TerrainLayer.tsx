'use client';

import { useMemo, useRef } from 'react';
import { Shape } from 'react-konva';
import type Konva from 'konva';
import type { River, TerrainStroke } from '@/lib/types/map.types';
import { riverPolygon } from '@/lib/effects/riverGeometry';

/** Bulanıklığın kâğıt kenarında sönmemesi için raster'a bırakılan pay çarpanı. */
const PADDING_FACTOR = 3;

function paintStrokes(
  context: CanvasRenderingContext2D,
  strokes: readonly TerrainStroke[],
): void {
  context.lineCap = 'round';
  context.lineJoin = 'round';

  for (const stroke of strokes) {
    context.globalCompositeOperation = stroke.erase ? 'destination-out' : 'source-over';
    context.strokeStyle = stroke.color;
    context.fillStyle = stroke.color;
    context.lineWidth = stroke.brushSize;

    const points = stroke.points;
    const isDot = points.length <= 4 && points[0] === points[2] && points[1] === points[3];
    context.beginPath();
    if (isDot) {
      context.arc(points[0], points[1], stroke.brushSize / 2, 0, Math.PI * 2);
      context.fill();
      continue;
    }
    context.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) {
      context.lineTo(points[i], points[i + 1]);
    }
    context.stroke();
  }
}

/** Nehirler arazinin üstüne çizilir; arazi yumuşatma bulanıklığına onlar da dahil olur. */
function paintRivers(context: CanvasRenderingContext2D, rivers: readonly River[]): void {
  context.globalCompositeOperation = 'source-over';
  for (const river of rivers) {
    const polygon = riverPolygon(river);
    if (polygon.length < 6) continue;
    context.fillStyle = river.color;
    context.beginPath();
    context.moveTo(polygon[0], polygon[1]);
    for (let i = 2; i < polygon.length; i += 2) {
      context.lineTo(polygon[i], polygon[i + 1]);
    }
    context.closePath();
    context.fill();
  }
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

interface TerrainLayerProps {
  strokes: readonly TerrainStroke[];
  draft: TerrainStroke | null;
  rivers: readonly River[];
  width: number;
  height: number;
  /** Arazi tipleri arasındaki geçiş yumuşaklığı (harita px). 0 = keskin. */
  softness: number;
}

/**
 * Araziyi tek bir birleşik raster olarak çizer, sonra o raster'ı bulanıklıkla haritaya basar.
 *
 * Darbe darbe yumuşatmak yerine hepsini önce tam opaklıkta birleştirmenin sebebi:
 * aynı arazi tipinden komşu iki darbenin yarı saydam kenarları üst üste binince
 * dikiş izi oluşurdu. Tek seferde birleştirip tek seferde bulanıklaştırınca sadece
 * *farklı* arazi tipleri arasındaki sınır yumuşuyor, tip içi hiçbir iz kalmıyor.
 *
 * Tamamlanmış darbeler ayrı bir kanvasta önbelleklenir; çizim sürerken yalnızca
 * o önbellek kopyalanıp üstüne aktif darbe çiziliyor, yani her fare hareketinde
 * tüm harita yeniden çizilmiyor.
 */
export default function TerrainLayer({
  strokes,
  draft,
  rivers,
  width,
  height,
  softness,
}: TerrainLayerProps) {
  const padding = Math.ceil(softness * PADDING_FACTOR) + 2;
  const rasterWidth = width + padding * 2;
  const rasterHeight = height + padding * 2;

  const committed = useMemo(() => {
    const canvas = createCanvas(rasterWidth, rasterHeight);
    const context = canvas.getContext('2d');
    if (!context) return canvas;
    context.translate(padding, padding);
    paintStrokes(context, strokes);
    paintRivers(context, rivers);
    return canvas;
  }, [strokes, rivers, rasterWidth, rasterHeight, padding]);

  const workingRef = useRef<HTMLCanvasElement | null>(null);

  const draw = (context: Konva.Context) => {
    let source = committed;

    if (draft) {
      let working = workingRef.current;
      if (!working || working.width !== rasterWidth || working.height !== rasterHeight) {
        working = createCanvas(rasterWidth, rasterHeight);
        workingRef.current = working;
      }
      const workingContext = working.getContext('2d');
      if (workingContext) {
        workingContext.globalCompositeOperation = 'source-over';
        workingContext.clearRect(0, 0, rasterWidth, rasterHeight);
        workingContext.drawImage(committed, 0, 0);
        workingContext.save();
        workingContext.translate(padding, padding);
        paintStrokes(workingContext, [draft]);
        workingContext.restore();
        source = working;
      }
    }

    // Konva.Context `filter` özelliğini yansıtmadığı için alttaki tuval bağlamına
    // doğrudan erişiyoruz. Tarayıcı desteklemezse efekt sessizce keskin kalır.
    const native = context._context;
    const previousFilter = native.filter;
    if (softness > 0) native.filter = `blur(${softness}px)`;
    context.drawImage(source, -padding, -padding, rasterWidth, rasterHeight);
    native.filter = previousFilter;
  };

  return <Shape sceneFunc={draw} listening={false} perfectDrawEnabled={false} />;
}
