import type Konva from 'konva';
import type { MapProject } from '@/lib/types/map.types';
import { mapFileName } from '@/lib/export/exportToJSON';

/** Retina/baskı kalitesi için varsayılan çarpan. */
export const DEFAULT_PIXEL_RATIO = 2;

/**
 * Stage'i harita koordinatlarında (zoom/pan'dan bağımsız) PNG'ye çevirir.
 * Ölçek ve konum geçici olarak sıfırlanır, dosya her zaman kanvasın tam boyutunda çıkar.
 * Arayüz katmanlarının (imleç, seçim, Transformer) çağrıdan önce gizlenmesi gerekir.
 */
export function exportStageToPNG(
  stage: Konva.Stage,
  project: MapProject,
  pixelRatio: number = DEFAULT_PIXEL_RATIO,
): void {
  const previous = {
    scaleX: stage.scaleX(),
    scaleY: stage.scaleY(),
    x: stage.x(),
    y: stage.y(),
  };

  stage.scale({ x: 1, y: 1 });
  stage.position({ x: 0, y: 0 });
  stage.draw();

  let dataUrl: string;
  try {
    dataUrl = stage.toDataURL({
      x: 0,
      y: 0,
      width: project.canvasWidth,
      height: project.canvasHeight,
      pixelRatio,
      mimeType: 'image/png',
    });
  } finally {
    stage.scale({ x: previous.scaleX, y: previous.scaleY });
    stage.position({ x: previous.x, y: previous.y });
    stage.draw();
  }

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = mapFileName(project, 'png');
  document.body.appendChild(link);
  link.click();
  link.remove();
}
