'use client';

import { useMemo } from 'react';
import { Circle, Line } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import type { River } from '@/lib/types/map.types';
import { buildTaperedPolygon, riverPolygon } from '@/lib/effects/riverGeometry';
import { PALETTE } from '@/lib/constants/terrainTypes';

const SELECTION_COLOR = '#f2e2b6';

interface RiverShapeProps {
  river: River;
  isSelected: boolean;
  interactive: boolean;
  scale: number;
  onSelect: (id: string) => void;
}

function RiverShape({ river, isSelected, interactive, scale, onSelect }: RiverShapeProps) {
  const polygon = useMemo(() => riverPolygon(river), [river]);
  if (polygon.length < 6) return null;

  return (
    <Line
      points={polygon}
      closed
      fill={river.color}
      stroke={isSelected ? SELECTION_COLOR : undefined}
      strokeWidth={isSelected ? 1.5 / scale : 0}
      dash={isSelected ? [6 / scale, 4 / scale] : undefined}
      lineJoin="round"
      listening={interactive}
      perfectDrawEnabled={false}
      shadowForStrokeEnabled={false}
      onPointerDown={(event: KonvaEventObject<PointerEvent>) => {
        event.cancelBubble = true;
        onSelect(river.id);
      }}
    />
  );
}

interface RiverToolProps {
  rivers: readonly River[];
  draftPoints: number[] | null;
  /** Taslak için kullanılacak genişlikler — önizleme sonucu birebir göstersin diye */
  draftStartWidth: number;
  draftEndWidth: number;
  draftColor: string;
  selectedId: string | null;
  interactive: boolean;
  scale: number;
  onSelect: (id: string) => void;
}

export default function RiverTool({
  rivers,
  draftPoints,
  draftStartWidth,
  draftEndWidth,
  draftColor,
  selectedId,
  interactive,
  scale,
  onSelect,
}: RiverToolProps) {
  const screenUnit = 1 / scale;

  // Serbest çizimde imleç zaten son noktayı üretiyor; ayrıca eklemeye gerek yok.
  const previewPolygon =
    draftPoints && draftPoints.length >= 4
      ? buildTaperedPolygon(draftPoints, draftStartWidth, draftEndWidth)
      : null;

  return (
    <>
      {rivers.map((river) => (
        <RiverShape
          key={river.id}
          river={river}
          isSelected={river.id === selectedId}
          interactive={interactive}
          scale={scale}
          onSelect={onSelect}
        />
      ))}

      {previewPolygon && previewPolygon.length >= 6 && (
        <Line points={previewPolygon} closed fill={draftColor} opacity={0.7} listening={false} />
      )}

      {/* Kaynağı işaretle: nehrin hangi uçtan başladığı, dolayısıyla hangi yöne
          genişlediği çizim sırasında görünsün. */}
      {draftPoints && draftPoints.length >= 2 && (
        <Circle
          x={draftPoints[0]}
          y={draftPoints[1]}
          radius={4 * screenUnit}
          fill={SELECTION_COLOR}
          stroke={PALETTE.ink}
          strokeWidth={screenUnit}
          listening={false}
        />
      )}
    </>
  );
}
