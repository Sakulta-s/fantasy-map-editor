'use client';

import { useCallback } from 'react';
import { Shape } from 'react-konva';
import type Konva from 'konva';
import { PALETTE } from '@/lib/constants/terrainTypes';
import type { CoastlineGeometry } from '@/lib/effects/coastlineEffect';

/**
 * Kıyıdan karaya doğru açılan gölge bantları.
 * Her bant konturun üzerine ortalanmış geniş bir çizgidir; kara maskesiyle kırpıldığı için
 * yalnızca kara tarafı görünür ve üst üste binen bantlar kıyıya yaklaştıkça koyulaşır.
 */
const SHADOW_BANDS: readonly { width: number; opacity: number }[] = [
  { width: 44, opacity: 0.045 },
  { width: 32, opacity: 0.05 },
  { width: 22, opacity: 0.055 },
  { width: 14, opacity: 0.06 },
  { width: 8, opacity: 0.06 },
  { width: 3.5, opacity: 0.07 },
];

function tracePath(context: Konva.Context, contours: CoastlineGeometry['contours']): void {
  context.beginPath();
  for (const contour of contours) {
    const { points } = contour;
    if (points.length < 4) continue;
    context.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) {
      context.lineTo(points[i], points[i + 1]);
    }
    if (contour.closed) context.closePath();
  }
}

interface CoastlineEffectProps {
  geometry: CoastlineGeometry;
}

export default function CoastlineEffect({ geometry }: CoastlineEffectProps) {
  const { contours, hachures } = geometry;

  const drawShadow = useCallback(
    (context: Konva.Context) => {
      const closed = contours.filter((contour) => contour.closed);
      if (closed.length === 0) return;
      context.save();
      // even-odd: göl/iç deniz gibi delikler otomatik olarak maskenin dışında kalır.
      tracePath(context, closed);
      context.clip('evenodd');
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.strokeStyle = PALETTE.ink;
      for (const band of SHADOW_BANDS) {
        context.lineWidth = band.width;
        context.globalAlpha = band.opacity;
        tracePath(context, closed);
        context.stroke();
      }
      context.restore();
    },
    [contours],
  );

  const drawCoastline = useCallback(
    (context: Konva.Context) => {
      if (contours.length === 0) return;
      context.save();
      context.strokeStyle = PALETTE.ink;
      context.lineWidth = 1.4;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.globalAlpha = 0.7;
      tracePath(context, contours);
      context.stroke();
      context.restore();
    },
    [contours],
  );

  const drawHachures = useCallback(
    (context: Konva.Context) => {
      if (hachures.length === 0) return;
      context.save();
      context.strokeStyle = PALETTE.ink;
      context.lineWidth = 0.9;
      context.lineCap = 'round';
      context.globalAlpha = 0.45;
      context.beginPath();
      for (let i = 0; i < hachures.length; i += 4) {
        context.moveTo(hachures[i], hachures[i + 1]);
        context.lineTo(hachures[i + 2], hachures[i + 3]);
      }
      context.stroke();
      context.restore();
    },
    [hachures],
  );

  return (
    <>
      <Shape sceneFunc={drawShadow} listening={false} perfectDrawEnabled={false} />
      <Shape sceneFunc={drawHachures} listening={false} perfectDrawEnabled={false} />
      <Shape sceneFunc={drawCoastline} listening={false} perfectDrawEnabled={false} />
    </>
  );
}
