'use client';

import { Circle, Line, Shape } from 'react-konva';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import type { BorderRegion } from '@/lib/types/map.types';
import {
  BORDER_FILL_OPACITY,
  DEFAULT_REGION_NAME_FONT_SIZE,
  hexToRgba,
  strokeDashPattern,
} from '@/lib/constants/borderPalette';
import { PALETTE } from '@/lib/constants/terrainTypes';
import { polygonCentroid } from '@/lib/geometry/polygon';
import { labelFontString, layoutLabel } from '@/lib/text/curvedText';

/** Seçili bölgeyi vurgulayan ikinci konturun rengi. */
const SELECTION_COLOR = '#f2e2b6';
/** İlk köşeye bu kadar yaklaşınca poligon kapanır (ekran px). */
export const REGION_SNAP_RADIUS = 12;
/** En az 3 köşe (6 sayı) olmadan önizleme dolgusu çizmenin anlamı yok. */
const MIN_PREVIEW_FILL_POINTS = 6;

interface Point {
  x: number;
  y: number;
}

/**
 * Bölge adını merkeze yazar. Metin yerleşimi için etiketlerle aynı `layoutLabel`
 * kullanılır, böylece yazı tipi ve görünüm tüm haritada tutarlı kalır.
 */
function RegionName({ region }: { region: BorderRegion }) {
  const fontSize = region.nameFontSize ?? DEFAULT_REGION_NAME_FONT_SIZE;
  const center = polygonCentroid(region.points);
  const layout = layoutLabel(region.name, fontSize, 'normal', 0);

  const draw = (context: Konva.Context) => {
    if (layout.glyphs.length === 0) return;
    context.save();
    context.font = labelFontString(fontSize, 'normal');
    context.fillStyle = region.strokeColor;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.globalAlpha = 0.85;
    for (const glyph of layout.glyphs) {
      context.fillText(glyph.char, glyph.x, glyph.y);
    }
    context.restore();
  };

  return (
    <Shape
      // Yerleşim (0,0)'dan başladığı için metni merkeze oturtacak kaydırma burada yapılır.
      x={center.x - layout.width / 2}
      y={center.y - fontSize / 2}
      sceneFunc={draw}
      listening={false}
      perfectDrawEnabled={false}
    />
  );
}

interface BorderToolProps {
  regions: readonly BorderRegion[];
  draftPoints: number[] | null;
  /** Yeni bölge çizilirken uygulanacak kavis — önizleme sonucu birebir göstersin diye */
  draftTension: number;
  cursor: Point | null;
  selectedId: string | null;
  /** Bölgeler tıklanabilir mi (yalnızca seçim aracında) */
  interactive: boolean;
  /** Stage ölçeği — çizgi kalınlıklarını ekranda sabit tutmak için */
  scale: number;
  onSelect: (id: string) => void;
  onMoveVertex: (id: string, index: number, x: number, y: number) => void;
  onInsertVertex: (id: string, index: number, x: number, y: number) => void;
  onRemoveVertex: (id: string, index: number) => void;
  /** Köşeleri kâğıdın içinde tutan sürükleme sınırı (ekran koordinatlarında) */
  dragBound: (position: Point) => Point;
  /** Ekran koordinatını harita koordinatına çevirir */
  toMapPoint: (position: Point) => Point;
}

export default function BorderTool({
  regions,
  draftPoints,
  draftTension,
  cursor,
  selectedId,
  interactive,
  scale,
  onSelect,
  onMoveVertex,
  onInsertVertex,
  onRemoveVertex,
  dragBound,
  toMapPoint,
}: BorderToolProps) {
  const screenUnit = 1 / scale;
  const selected = selectedId ? regions.find((region) => region.id === selectedId) : undefined;
  const showHandles = interactive && selected !== undefined;

  const previewPoints =
    draftPoints && cursor ? [...draftPoints, cursor.x, cursor.y] : (draftPoints ?? []);

  return (
    <>
      {regions.map((region) => {
        const isSelected = region.id === selectedId;
        return (
          <Line
            key={region.id}
            points={region.points}
            closed
            // tension > 0 iken Konva köşelerden geçen yumuşak bir spline çizer.
            tension={region.tension ?? 0}
            fill={hexToRgba(region.fillColor, BORDER_FILL_OPACITY)}
            stroke={isSelected ? SELECTION_COLOR : region.strokeColor}
            strokeWidth={region.strokeWidth}
            dash={strokeDashPattern(region.strokeStyle, region.strokeWidth)}
            lineJoin="round"
            lineCap={region.strokeStyle === 'dotted' ? 'round' : 'butt'}
            listening={interactive}
            perfectDrawEnabled={false}
            shadowForStrokeEnabled={false}
            onPointerDown={(event: KonvaEventObject<PointerEvent>) => {
              event.cancelBubble = true;
              onSelect(region.id);
            }}
          />
        );
      })}

      {/* Bölge adları — poligonun alan ağırlıklı merkezinde */}
      {regions.map((region) => {
        if (region.showName === false || region.name.trim() === '') return null;
        return <RegionName key={`${region.id}-name`} region={region} />;
      })}

      {/* Kenar ortası tutamakları: tıklayınca oraya yeni köşe eklenir */}
      {showHandles &&
        selected &&
        Array.from({ length: selected.points.length / 2 }, (_, index) => {
          const next = (index + 1) % (selected.points.length / 2);
          const midX = (selected.points[index * 2] + selected.points[next * 2]) / 2;
          const midY = (selected.points[index * 2 + 1] + selected.points[next * 2 + 1]) / 2;
          return (
            <Circle
              key={`${selected.id}-m${index}`}
              x={midX}
              y={midY}
              radius={3 * screenUnit}
              fill={PALETTE.parchment}
              stroke={PALETTE.ink}
              strokeWidth={0.8 * screenUnit}
              opacity={0.55}
              onPointerDown={(event: KonvaEventObject<PointerEvent>) => {
                event.cancelBubble = true;
                onInsertVertex(selected.id, index + 1, midX, midY);
              }}
            />
          );
        })}

      {/* Köşe tutamakları: sürükleyerek taşı, çift tıklayarak sil */}
      {showHandles &&
        selected &&
        Array.from({ length: selected.points.length / 2 }, (_, index) => (
          <Circle
            key={`${selected.id}-v${index}`}
            x={selected.points[index * 2]}
            y={selected.points[index * 2 + 1]}
            radius={5 * screenUnit}
            fill={SELECTION_COLOR}
            stroke={PALETTE.ink}
            strokeWidth={screenUnit}
            draggable
            dragBoundFunc={dragBound}
            onPointerDown={(event: KonvaEventObject<PointerEvent>) => {
              event.cancelBubble = true;
            }}
            onDragMove={(event: KonvaEventObject<DragEvent>) => {
              const point = toMapPoint({ x: event.target.x(), y: event.target.y() });
              onMoveVertex(selected.id, index, point.x, point.y);
            }}
            onDblClick={(event: KonvaEventObject<MouseEvent>) => {
              event.cancelBubble = true;
              onRemoveVertex(selected.id, index);
            }}
          />
        ))}

      {/* Çizilmekte olan poligon */}
      {draftPoints && draftPoints.length >= 2 && (
        <>
          {draftPoints.length >= MIN_PREVIEW_FILL_POINTS && (
            <Line
              points={draftPoints}
              closed
              tension={draftTension}
              fill={hexToRgba(PALETTE.ink, 0.1)}
              listening={false}
            />
          )}
          <Line
            points={previewPoints}
            closed={false}
            tension={draftTension}
            stroke={PALETTE.ink}
            strokeWidth={1.5 * screenUnit}
            dash={[6 * screenUnit, 4 * screenUnit]}
            lineJoin="round"
            listening={false}
          />
          {Array.from({ length: draftPoints.length / 2 }, (_, index) => {
            const isFirst = index === 0;
            return (
              <Circle
                key={`draft-v${index}`}
                x={draftPoints[index * 2]}
                y={draftPoints[index * 2 + 1]}
                radius={(isFirst ? 5.5 : 3) * screenUnit}
                fill={isFirst ? SELECTION_COLOR : PALETTE.parchment}
                stroke={PALETTE.ink}
                strokeWidth={screenUnit}
                listening={false}
              />
            );
          })}
        </>
      )}
    </>
  );
}
