import type { River, TerrainStroke, TerrainType } from '@/lib/types/map.types';
import { getTerrain } from '@/lib/constants/terrainTypes';
import { riverPolygon } from '@/lib/effects/riverGeometry';

/** Bu değerin üstü kara, altı su sayılır. */
export const LAND_THRESHOLD = 0.5;
/** Raster hücre boyutu (harita px). Küçük = daha detaylı, daha yavaş. */
export const RASTER_CELL_SIZE = 4;

export interface LandRaster {
  /** rows * cols, satır öncelikli; 1 = kara, 0 = su */
  data: Float32Array;
  cols: number;
  rows: number;
  cellSize: number;
}

/**
 * Arazi darbelerini düşük çözünürlüklü bir "kara/su" raster'ına çevirir.
 * Kara tipleri boyar, okyanus ve silgi darbeleri (destination-out) karayı siler —
 * yani ekranda görülen sonuçla birebir aynı sırayla işlenir.
 * Grid'in çevresinde 1 hücrelik su payı bırakılır ki kenara değen karalar da kapansın.
 *
 * Hem kıyı şeridi konturu hem su derinliği bu tek raster'dan türetilir.
 *
 * Nehirler her zaman **en son** oyulur: karanın üstünden geçerler, yani bir nehri
 * kara boyayarak kapatamazsın — kapatmak için nehri silmek gerekir.
 */
export function rasterizeLand(
  strokes: readonly TerrainStroke[],
  width: number,
  height: number,
  cellSize: number,
  baseTerrain: TerrainType,
  rivers: readonly River[] = [],
): LandRaster {
  const innerCols = Math.max(1, Math.ceil(width / cellSize));
  const innerRows = Math.max(1, Math.ceil(height / cellSize));

  const canvas = document.createElement('canvas');
  canvas.width = innerCols;
  canvas.height = innerRows;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('2D context alınamadı');

  if (getTerrain(baseTerrain).isLand) {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, innerCols, innerRows);
  }

  context.scale(1 / cellSize, 1 / cellSize);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = '#ffffff';

  for (const stroke of strokes) {
    const removes = stroke.erase === true || !getTerrain(stroke.type).isLand;
    context.globalCompositeOperation = removes ? 'destination-out' : 'source-over';
    context.lineWidth = stroke.brushSize;
    context.beginPath();
    context.moveTo(stroke.points[0], stroke.points[1]);
    let moved = false;
    for (let i = 2; i < stroke.points.length; i += 2) {
      context.lineTo(stroke.points[i], stroke.points[i + 1]);
      moved = true;
    }
    if (!moved) {
      // Tek tıklama: yuvarlak nokta olarak bas.
      context.arc(stroke.points[0], stroke.points[1], stroke.brushSize / 2, 0, Math.PI * 2);
      context.fillStyle = '#ffffff';
      context.fill();
    } else {
      context.stroke();
    }
  }

  // Nehirler su olduğu için karayı oyar; darbelerden sonra uygulanır.
  context.globalCompositeOperation = 'destination-out';
  context.fillStyle = '#ffffff';
  for (const river of rivers) {
    const polygon = riverPolygon(river);
    if (polygon.length < 6) continue;
    context.beginPath();
    context.moveTo(polygon[0], polygon[1]);
    for (let i = 2; i < polygon.length; i += 2) {
      context.lineTo(polygon[i], polygon[i + 1]);
    }
    context.closePath();
    context.fill();
  }

  const pixels = context.getImageData(0, 0, innerCols, innerRows).data;

  const cols = innerCols + 2;
  const rows = innerRows + 2;
  const raw = new Float32Array(cols * rows);
  for (let r = 0; r < innerRows; r += 1) {
    for (let c = 0; c < innerCols; c += 1) {
      raw[(r + 1) * cols + (c + 1)] = pixels[(r * innerCols + c) * 4 + 3] / 255;
    }
  }

  // Hafif 3x3 kutu bulanıklık: merdiven basamaklarını yumuşatıp konturu doğallaştırır.
  const data = new Float32Array(cols * rows);
  for (let r = 1; r < rows - 1; r += 1) {
    for (let c = 1; c < cols - 1; c += 1) {
      let sum = 0;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          sum += raw[(r + dr) * cols + (c + dc)];
        }
      }
      data[r * cols + c] = sum / 9;
    }
  }

  return { data, cols, rows, cellSize };
}

/** Grid koordinatı -> harita koordinatı (1 hücrelik dolgu payı hesaba katılır). */
export function gridToMap(gridCoordinate: number, cellSize: number): number {
  return (gridCoordinate - 0.5) * cellSize;
}

/** Harita koordinatındaki noktanın kara değeri (0-1). Dışarısı su sayılır. */
export function sampleLand(raster: LandRaster, mapX: number, mapY: number): number {
  const c = Math.round(mapX / raster.cellSize + 0.5);
  const r = Math.round(mapY / raster.cellSize + 0.5);
  if (c < 0 || c >= raster.cols || r < 0 || r >= raster.rows) return 0;
  return raster.data[r * raster.cols + c];
}
