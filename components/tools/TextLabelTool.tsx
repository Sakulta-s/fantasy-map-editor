'use client';

import { useMemo } from 'react';
import { Circle, Line, Shape } from 'react-konva';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import type { TextLabel } from '@/lib/types/map.types';
import {
  LABEL_HIT_PADDING,
  curveToHandleOffset,
  handleOffsetToCurve,
  labelFontString,
  layoutLabel,
  type LabelLayout,
} from '@/lib/text/curvedText';
import { PALETTE } from '@/lib/constants/terrainTypes';

const SELECTION_COLOR = '#f2e2b6';

interface LabelShapeProps {
  label: TextLabel;
  isSelected: boolean;
  isEditing: boolean;
  interactive: boolean;
  scale: number;
  onSelect: (id: string) => void;
  onEdit: (id: string) => void;
  onChange: (id: string, patch: Partial<Omit<TextLabel, 'id'>>) => void;
  dragBound: (position: { x: number; y: number }) => { x: number; y: number };
}

function LabelShape({
  label,
  isSelected,
  isEditing,
  interactive,
  scale,
  onSelect,
  onEdit,
  onChange,
  dragBound,
}: LabelShapeProps) {
  const layout: LabelLayout = useMemo(
    () => layoutLabel(label.text, label.fontSize, label.fontStyle, label.curve ?? 0),
    [label.text, label.fontSize, label.fontStyle, label.curve],
  );

  const { minX, minY, maxX, maxY } = layout.bounds;
  const padding = LABEL_HIT_PADDING;

  const drawScene = (context: Konva.Context) => {
    if (isEditing) return;
    context.save();
    context.font = labelFontString(label.fontSize, label.fontStyle);
    context.fillStyle = label.color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const glyph of layout.glyphs) {
      context.save();
      context.translate(glyph.x, glyph.y);
      if (glyph.rotation !== 0) context.rotate(glyph.rotation);
      context.fillText(glyph.char, 0, 0);
      context.restore();
    }
    context.restore();

    if (isSelected) {
      const inset = 3 / scale;
      context.save();
      context.strokeStyle = SELECTION_COLOR;
      context.lineWidth = 1.2 / scale;
      context.setLineDash([5 / scale, 4 / scale]);
      context.strokeRect(
        minX - inset,
        minY - inset,
        maxX - minX + inset * 2,
        maxY - minY + inset * 2,
      );
      context.restore();
    }
  };

  // Tıklama alanı harflerin dar sınırları değil, cömert bir dikdörtgen:
  // küçük ve kavisli etiketleri yakalamayı kolaylaştırır.
  const drawHit = (context: Konva.Context, shape: Konva.Shape) => {
    context.beginPath();
    context.rect(
      minX - padding,
      minY - padding,
      maxX - minX + padding * 2,
      maxY - minY + padding * 2,
    );
    context.closePath();
    context.fillStrokeShape(shape);
  };

  const screenUnit = 1 / scale;
  const curve = label.curve ?? 0;
  const handleBaseY = label.y + label.fontSize / 2;
  const handleX = label.x + layout.width / 2;
  const handleY = handleBaseY + curveToHandleOffset(curve, layout.width);
  const showHandle = interactive && isSelected && !isEditing && layout.width > 0;

  return (
    <>
      <Shape
        x={label.x}
        y={label.y}
        sceneFunc={drawScene}
        hitFunc={drawHit}
        fillEnabled
        fill={label.color}
        draggable={interactive}
        listening={interactive}
        perfectDrawEnabled={false}
        dragBoundFunc={dragBound}
        onPointerDown={(event: KonvaEventObject<PointerEvent>) => {
          event.cancelBubble = true;
          onSelect(label.id);
        }}
        onDblClick={(event: KonvaEventObject<MouseEvent>) => {
          event.cancelBubble = true;
          onEdit(label.id);
        }}
        onDblTap={() => onEdit(label.id)}
        onDragEnd={(event: KonvaEventObject<DragEvent>) => {
          onChange(label.id, { x: event.target.x(), y: event.target.y() });
        }}
      />

      {/* Kavis tutamağı: yukarı çek yukarı kavislensin, aşağı çek aşağı.
          Çift tıklama düz hâline döndürür. */}
      {showHandle && (
        <>
          <Line
            points={[handleX, handleBaseY, handleX, handleY]}
            stroke={SELECTION_COLOR}
            strokeWidth={1 * screenUnit}
            dash={[3 * screenUnit, 3 * screenUnit]}
            opacity={0.7}
            listening={false}
          />
          <Circle
            x={handleX}
            y={handleY}
            radius={5 * screenUnit}
            fill={SELECTION_COLOR}
            stroke={PALETTE.ink}
            strokeWidth={screenUnit}
            draggable
            onPointerDown={(event: KonvaEventObject<PointerEvent>) => {
              event.cancelBubble = true;
            }}
            onDragMove={(event: KonvaEventObject<DragEvent>) => {
              // Tutamak yalnızca dikeyde hareket eder; yana kaçması kavis hissini bozardı.
              event.target.x(handleX);
              const offset = event.target.y() - handleBaseY;
              onChange(label.id, { curve: handleOffsetToCurve(offset, layout.width) });
            }}
            onDblClick={(event: KonvaEventObject<MouseEvent>) => {
              event.cancelBubble = true;
              onChange(label.id, { curve: 0 });
            }}
          />
        </>
      )}
    </>
  );
}

interface TextLabelToolProps {
  labels: readonly TextLabel[];
  selectedId: string | null;
  editingId: string | null;
  interactive: boolean;
  scale: number;
  onSelect: (id: string) => void;
  onEdit: (id: string) => void;
  onChange: (id: string, patch: Partial<Omit<TextLabel, 'id'>>) => void;
  dragBound: (position: { x: number; y: number }) => { x: number; y: number };
}

export default function TextLabelTool({
  labels,
  selectedId,
  editingId,
  interactive,
  scale,
  onSelect,
  onEdit,
  onChange,
  dragBound,
}: TextLabelToolProps) {
  return (
    <>
      {labels.map((label) => (
        <LabelShape
          key={label.id}
          label={label}
          isSelected={label.id === selectedId}
          isEditing={label.id === editingId}
          interactive={interactive}
          scale={scale}
          onSelect={onSelect}
          onEdit={onEdit}
          onChange={onChange}
          dragBound={dragBound}
        />
      ))}
    </>
  );
}
