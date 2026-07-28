import { LAND_THRESHOLD, type LandRaster } from '@/lib/effects/terrainRaster';

export interface WaterDepthOptions {
  /** Bu mesafeden (harita px) uzaktaki su tam derin sayılır. */
  fullDepthDistance: number;
  /** En derin noktadaki koyuluk (0-1). */
  maxOpacity: number;
  /** Derin su rengi — sığdan derine bu renge doğru gidilir. */
  deepColor: { r: number; g: number; b: number };
}

export const DEFAULT_WATER_DEPTH_OPTIONS: WaterDepthOptions = {
  fullDepthDistance: 260,
  maxOpacity: 0.5,
  // Okyanus tabanının (#8fa39c) desatüre, koyu karşılığı.
  deepColor: { r: 58, g: 78, b: 76 },
};

/**
 * Chamfer (3-4) mesafe dönüşümü: her su hücresinin en yakın karaya uzaklığı, hücre cinsinden.
 * İki geçiş (ileri + geri) yeterli; Öklid mesafesine yaklaşık %2 hatayla yaklaşır.
 */
function distanceToLand(raster: LandRaster): Float32Array {
  const { data, cols, rows } = raster;
  const distance = new Float32Array(cols * rows);
  const INFINITY_VALUE = 1e9;

  for (let i = 0; i < data.length; i += 1) {
    distance[i] = data[i] >= LAND_THRESHOLD ? 0 : INFINITY_VALUE;
  }

  const ORTHOGONAL = 3;
  const DIAGONAL = 4;

  // İleri geçiş: sol-üst komşulardan
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const index = r * cols + c;
      if (distance[index] === 0) continue;
      let best = distance[index];
      if (r > 0) {
        best = Math.min(best, distance[index - cols] + ORTHOGONAL);
        if (c > 0) best = Math.min(best, distance[index - cols - 1] + DIAGONAL);
        if (c < cols - 1) best = Math.min(best, distance[index - cols + 1] + DIAGONAL);
      }
      if (c > 0) best = Math.min(best, distance[index - 1] + ORTHOGONAL);
      distance[index] = best;
    }
  }

  // Geri geçiş: sağ-alt komşulardan
  for (let r = rows - 1; r >= 0; r -= 1) {
    for (let c = cols - 1; c >= 0; c -= 1) {
      const index = r * cols + c;
      if (distance[index] === 0) continue;
      let best = distance[index];
      if (r < rows - 1) {
        best = Math.min(best, distance[index + cols] + ORTHOGONAL);
        if (c > 0) best = Math.min(best, distance[index + cols - 1] + DIAGONAL);
        if (c < cols - 1) best = Math.min(best, distance[index + cols + 1] + DIAGONAL);
      }
      if (c < cols - 1) best = Math.min(best, distance[index + 1] + ORTHOGONAL);
      distance[index] = best;
    }
  }

  // Chamfer birimlerinden hücreye
  for (let i = 0; i < distance.length; i += 1) distance[i] /= ORTHOGONAL;
  return distance;
}

/** Smoothstep: kıyıda ve derinde türevi sıfır, yani hiçbir yerde "tak" diye geçiş olmaz. */
function smoothstep(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return clamped * clamped * (3 - 2 * clamped);
}

/**
 * Karaya uzaklığa göre suyu kademesizce koyulaştıran bir maske üretir.
 * Grid çözünürlüğünde (örn. 4px hücre) küçük bir kanvas döner; haritaya
 * bilineer büyütmeyle çizildiği için geçişler tamamen yumuşak olur.
 *
 * Nehirler ayrı bir işlem gerektirmez: dar bir su kanalı her yerde karaya yakın
 * kaldığı için doğal olarak sığ, yani açık kalır.
 */
export function computeWaterDepth(
  raster: LandRaster,
  overrides: Partial<WaterDepthOptions> = {},
): HTMLCanvasElement | null {
  const options = { ...DEFAULT_WATER_DEPTH_OPTIONS, ...overrides };
  const { cols, rows, cellSize, data } = raster;

  const distance = distanceToLand(raster);
  const maxCells = options.fullDepthDistance / cellSize;
  if (maxCells <= 0) return null;

  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const context = canvas.getContext('2d');
  if (!context) return null;

  const image = context.createImageData(cols, rows);
  const { r, g, b } = options.deepColor;
  let hasWater = false;

  for (let i = 0; i < distance.length; i += 1) {
    const offset = i * 4;
    image.data[offset] = r;
    image.data[offset + 1] = g;
    image.data[offset + 2] = b;

    if (data[i] >= LAND_THRESHOLD) {
      image.data[offset + 3] = 0;
      continue;
    }
    // Kara-su geçişinde raster zaten yumuşak; kısmi kara hücrelerinde maskeyi de kıs.
    const landFade = 1 - data[i] / LAND_THRESHOLD;
    const depth = smoothstep(distance[i] / maxCells) * landFade;
    image.data[offset + 3] = Math.round(depth * options.maxOpacity * 255);
    if (depth > 0) hasWater = true;
  }

  if (!hasWater) return null;
  context.putImageData(image, 0, 0);
  return canvas;
}
