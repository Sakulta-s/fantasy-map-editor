'use client';

import { useEffect, useRef, useState } from 'react';
import { Image as KonvaImage, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import type { MapIcon } from '@/lib/types/map.types';
import { ICON_LIBRARY, ICON_SCALE_MAX, ICON_SCALE_MIN, getIconDefinition } from '@/lib/constants/iconLibrary';

/** İkonun tıklama alanı harita px cinsinden bundan küçük olmasın. */
const MIN_HIT_SIZE = 34;

type IconImages = Record<string, HTMLImageElement>;

/** İkon SVG'lerini bir kez yükler; hepsi hazır olana kadar boş döner. */
export function useIconImages(): IconImages {
  const [images, setImages] = useState<IconImages>({});

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      ICON_LIBRARY.map(
        (icon) =>
          new Promise<[string, HTMLImageElement | null]>((resolve) => {
            const image = new window.Image();
            image.onload = () => resolve([icon.type, image]);
            image.onerror = () => resolve([icon.type, null]);
            image.src = icon.src;
          }),
      ),
    ).then((results) => {
      if (cancelled) return;
      const loaded: IconImages = {};
      for (const [type, image] of results) {
        if (image) loaded[type] = image;
      }
      setImages(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return images;
}

interface IconPlacerProps {
  icons: readonly MapIcon[];
  images: IconImages;
  selectedId: string | null;
  interactive: boolean;
  scale: number;
  onSelect: (id: string) => void;
  onChange: (id: string, patch: Partial<Omit<MapIcon, 'id'>>) => void;
  /** İkonun kâğıdın dışına sürüklenmesini engelleyen sınır fonksiyonu */
  dragBound: (position: { x: number; y: number }) => { x: number; y: number };
}

export default function IconPlacer({
  icons,
  images,
  selectedId,
  interactive,
  scale,
  onSelect,
  onChange,
  dragBound,
}: IconPlacerProps) {
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const nodesRef = useRef(new Map<string, Konva.Image>());

  // Seçim veya ikon listesi değiştikçe Transformer'ı doğru düğüme bağla.
  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;
    const node = selectedId ? nodesRef.current.get(selectedId) : undefined;
    transformer.nodes(node && interactive ? [node] : []);
    transformer.getLayer()?.batchDraw();
  }, [selectedId, interactive, icons]);

  const handleDragEnd = (icon: MapIcon) => (event: KonvaEventObject<DragEvent>) => {
    onChange(icon.id, { x: event.target.x(), y: event.target.y() });
  };

  const handleTransformEnd = (icon: MapIcon) => (event: KonvaEventObject<Event>) => {
    const node = event.target;
    const nextScale = Math.min(ICON_SCALE_MAX, Math.max(ICON_SCALE_MIN, node.scaleX()));
    // Ölçeği düğümde bırakmıyoruz; tek doğru kaynak store.
    node.scaleX(nextScale);
    node.scaleY(nextScale);
    onChange(icon.id, {
      x: node.x(),
      y: node.y(),
      scale: nextScale,
      rotation: node.rotation(),
    });
  };

  return (
    <>
      {icons.map((icon) => {
        const definition = getIconDefinition(icon.type);
        const image = images[icon.type];
        if (!image) return null;
        const width = definition.baseSize;
        const height = (definition.baseSize * image.height) / image.width;
        // Küçültülmüş ikonlar da rahat yakalansın diye tıklama alanına pay eklenir.
        const padding = Math.max(0, MIN_HIT_SIZE / Math.max(icon.scale, 0.01) - width) / 2;
        return (
          <KonvaImage
            key={icon.id}
            ref={(node) => {
              if (node) nodesRef.current.set(icon.id, node);
              else nodesRef.current.delete(icon.id);
            }}
            image={image}
            x={icon.x}
            y={icon.y}
            width={width}
            height={height}
            offsetX={width / 2}
            offsetY={height / 2}
            scaleX={icon.scale}
            scaleY={icon.scale}
            rotation={icon.rotation}
            draggable={interactive}
            listening={interactive}
            perfectDrawEnabled={false}
            dragBoundFunc={dragBound}
            hitFunc={(context, shape) => {
              context.beginPath();
              context.rect(-padding, -padding, width + padding * 2, height + padding * 2);
              context.closePath();
              context.fillStrokeShape(shape);
            }}
            onPointerDown={(event: KonvaEventObject<PointerEvent>) => {
              event.cancelBubble = true;
              onSelect(icon.id);
            }}
            onDragEnd={handleDragEnd(icon)}
            onTransformEnd={handleTransformEnd(icon)}
          />
        );
      })}

      <Transformer
        ref={transformerRef}
        rotateEnabled
        keepRatio
        enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right']}
        anchorSize={8 / scale}
        anchorStroke="#3d2b1f"
        anchorFill="#f2e2b6"
        borderStroke="#f2e2b6"
        borderDash={[4 / scale, 3 / scale]}
        rotateAnchorOffset={24 / scale}
        boundBoxFunc={(oldBox, newBox) => (newBox.width < 6 ? oldBox : newBox)}
      />
    </>
  );
}
