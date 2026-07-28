import { contourLength, extractContours, smoothContour } from '@/lib/effects/marchingSquares';
import {
  LAND_THRESHOLD,
  gridToMap,
  sampleLand,
  type LandRaster,
} from '@/lib/effects/terrainRaster';

export type HachureSide = 'sea' | 'land';

export interface CoastlineOptions {
  /** Kontur üzerinde hachure örnekleme aralığı (harita px) */
  sampleSpacing: number;
  /** En uzun hachure çizgisinin boyu (harita px) */
  hachureLength: number;
  /** Hachure çizgileri karada mı denizde mi dursun */
  hachureSide: HachureSide;
  /** Bu uzunluğun altındaki konturlar gürültü sayılır, atılır */
  minContourLength: number;
}

export const DEFAULT_COASTLINE_OPTIONS: CoastlineOptions = {
  sampleSpacing: 9,
  hachureLength: 16,
  hachureSide: 'sea',
  minContourLength: 40,
};

export interface CoastlineGeometry {
  /** Kıyı konturları — harita koordinatlarında düz [x,y,...] dizileri */
  contours: { points: number[]; closed: boolean }[];
  /** Hachure segmentleri — her biri [x1, y1, x2, y2] */
  hachures: number[];
}

export const EMPTY_COASTLINE: CoastlineGeometry = { contours: [], hachures: [] };


interface HachureRow {
  /** Kıyıdan itibaren başlangıç mesafesi, hachureLength'in katı olarak */
  offset: number;
  /** Çizgi boyu, hachureLength'in katı olarak */
  length: number;
  /** Kaç örnekte bir çizilsin (1 = her örnek) */
  everyNth: number;
}

/** Kıyıdan uzaklaştıkça hem kısalan hem seyrekleşen çizgi sıraları. */
const HACHURE_ROWS: readonly HachureRow[] = [
  { offset: 0.05, length: 1, everyNth: 1 },
  { offset: 1.25, length: 0.55, everyNth: 2 },
  { offset: 2.1, length: 0.3, everyNth: 4 },
];

function pseudoRandom(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

function buildHachures(
  points: number[],
  closed: boolean,
  raster: LandRaster,
  options: CoastlineOptions,
): number[] {
  const count = points.length / 2;
  if (count < 3) return [];

  const segments: number[] = [];
  const limit = closed ? count : count - 1;
  let distanceSinceSample = options.sampleSpacing;
  let sampleIndex = 0;

  for (let i = 0; i < limit; i += 1) {
    const previous = (i - 1 + count) % count;
    const next = (i + 1) % count;
    const x = points[i * 2];
    const y = points[i * 2 + 1];

    const stepLength = Math.hypot(points[next * 2] - x, points[next * 2 + 1] - y);
    distanceSinceSample += stepLength;
    if (distanceSinceSample < options.sampleSpacing) continue;
    distanceSinceSample = 0;

    // Merkezi fark ile teğet, ondan normal.
    const tangentX = points[next * 2] - points[previous * 2];
    const tangentY = points[next * 2 + 1] - points[previous * 2 + 1];
    const tangentLength = Math.hypot(tangentX, tangentY);
    if (tangentLength < 1e-6) continue;

    let normalX = -tangentY / tangentLength;
    let normalY = tangentX / tangentLength;

    // Normali istenen tarafa (deniz/kara) çevir.
    const probe = raster.cellSize * 2;
    const isSeaward = sampleLand(raster, x + normalX * probe, y + normalY * probe) < LAND_THRESHOLD;
    const wantSeaward = options.hachureSide === 'sea';
    if (isSeaward !== wantSeaward) {
      normalX = -normalX;
      normalY = -normalY;
    }

    sampleIndex += 1;
    const jitter = pseudoRandom(sampleIndex + x * 0.017 + y * 0.031);

    for (const row of HACHURE_ROWS) {
      if (sampleIndex % row.everyNth !== 0) continue;
      const start = options.hachureLength * row.offset;
      const length = options.hachureLength * row.length * (0.6 + 0.55 * jitter);
      segments.push(
        x + normalX * start,
        y + normalY * start,
        x + normalX * (start + length),
        y + normalY * (start + length),
      );
    }
  }

  return segments;
}

/**
 * Arazi katmanından kıyı şeridi geometrisini üretir.
 * Türetilmiş veridir: undo/redo geçmişine girmez, her darbe sonrası yeniden hesaplanır.
 */
export function computeCoastline(
  raster: LandRaster,
  overrides: Partial<CoastlineOptions> = {},
): CoastlineGeometry {
  const options: CoastlineOptions = { ...DEFAULT_COASTLINE_OPTIONS, ...overrides };

  const rawContours = extractContours(raster, {
    threshold: LAND_THRESHOLD,
    toMapX: (gridX) => gridToMap(gridX, raster.cellSize),
    toMapY: (gridY) => gridToMap(gridY, raster.cellSize),
  });

  const contours: CoastlineGeometry['contours'] = [];
  const hachures: number[] = [];

  for (const contour of rawContours) {
    if (contourLength(contour.points, contour.closed) < options.minContourLength) continue;
    const smoothed = smoothContour(contour.points, contour.closed, 2);
    contours.push({ points: smoothed, closed: contour.closed });
    hachures.push(...buildHachures(smoothed, contour.closed, raster, options));
  }

  return { contours, hachures };
}
