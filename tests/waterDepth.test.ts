import { beforeAll, describe, expect, it } from 'vitest';
import { alphaAt, imageOf, installCanvasStub } from './canvasStub';
import type { LandRaster } from '@/lib/effects/terrainRaster';

beforeAll(() => {
  installCanvasStub();
});

const CELL_SIZE = 4;

async function loadComputeWaterDepth() {
  // Modül yüklenirken document'a ihtiyaç duyulmuyor ama tutarlılık için stub kurulduktan sonra alınır.
  const module = await import('@/lib/effects/waterDepth');
  return module.computeWaterDepth;
}

function makeRaster(cols: number, rows: number, isLand: (col: number, row: number) => boolean): LandRaster {
  const data = new Float32Array(cols * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      data[row * cols + col] = isLand(col, row) ? 1 : 0;
    }
  }
  return { data, cols, rows, cellSize: CELL_SIZE };
}

describe('computeWaterDepth', () => {
  it('tamamen su olan haritada uzak noktalar tam derinliğe ulaşır', async () => {
    const computeWaterDepth = await loadComputeWaterDepth();
    const cols = 200;
    const canvas = computeWaterDepth(makeRaster(cols, 120, () => false));

    expect(canvas).not.toBeNull();
    // Varsayılan maxOpacity 0.5 -> 128/255
    expect(alphaAt(imageOf(canvas), cols, cols - 1, 119)).toBe(Math.round(0.5 * 255));
  });

  it('tamamen kara olan haritada maske üretmez', async () => {
    const computeWaterDepth = await loadComputeWaterDepth();
    expect(computeWaterDepth(makeRaster(60, 60, () => true))).toBeNull();
  });

  it('kara hücrelerini hiç boyamaz', async () => {
    const computeWaterDepth = await loadComputeWaterDepth();
    const cols = 160;
    const rows = 100;
    const image = imageOf(computeWaterDepth(makeRaster(cols, rows, (col) => col < 40)));

    let maxLandAlpha = 0;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < 40; col += 1) {
        maxLandAlpha = Math.max(maxLandAlpha, alphaAt(image, cols, col, row));
      }
    }
    expect(maxLandAlpha).toBe(0);
  });

  it('kıyıdan açığa doğru kademesiz ve monoton koyulaşır', async () => {
    const computeWaterDepth = await loadComputeWaterDepth();
    const cols = 300;
    const image = imageOf(computeWaterDepth(makeRaster(cols, 40, (col) => col < 20)));
    const row = 20;

    expect(alphaAt(image, cols, 20, row)).toBe(0);

    let previous = alphaAt(image, cols, 20, row);
    let maxJump = 0;
    for (let col = 21; col < cols; col += 1) {
      const alpha = alphaAt(image, cols, col, row);
      expect(alpha).toBeGreaterThanOrEqual(previous);
      maxJump = Math.max(maxJump, alpha - previous);
      previous = alpha;
    }

    // "Tak diye geçiş" olmadığının ölçüsü: komşu hücreler arası fark çok küçük kalmalı.
    expect(maxJump).toBeLessThanOrEqual(4);
    // Doygunluktan sonra sabit
    expect(alphaAt(image, cols, 250, row)).toBe(alphaAt(image, cols, 299, row));
  });

  it('dar nehri sığ bırakır, geniş körfezi derinleştirir', async () => {
    const computeWaterDepth = await loadComputeWaterDepth();
    const cols = 300;
    const rows = 200;

    // 3 hücre = 12 harita px genişliğinde nehir
    const riverImage = imageOf(
      computeWaterDepth(makeRaster(cols, rows, (_col, row) => !(row >= 98 && row <= 100))),
    );
    const riverAlpha = alphaAt(riverImage, cols, 150, 99);

    // 61 hücre = 244 harita px genişliğinde körfez
    const bayImage = imageOf(
      computeWaterDepth(makeRaster(cols, rows, (_col, row) => !(row >= 70 && row <= 130))),
    );
    const bayAlpha = alphaAt(bayImage, cols, 150, 100);

    expect(riverAlpha).toBeLessThan(12);
    expect(bayAlpha).toBeGreaterThan(riverAlpha * 4);
  });

  it('ada çevresinde her yönde simetrik derinleşir', async () => {
    const computeWaterDepth = await loadComputeWaterDepth();
    const cols = 200;
    const image = imageOf(
      computeWaterDepth(
        makeRaster(cols, 200, (col, row) => Math.hypot(col - 100, row - 100) <= 25),
      ),
    );

    const right = alphaAt(image, cols, 160, 100);
    const left = alphaAt(image, cols, 40, 100);
    const top = alphaAt(image, cols, 100, 40);

    expect(Math.abs(right - left)).toBeLessThanOrEqual(1);
    expect(Math.abs(right - top)).toBeLessThanOrEqual(1);
    // Kıyıya yakın nokta açıktaki noktadan sığ olmalı
    expect(alphaAt(image, cols, 127, 100)).toBeLessThan(right);
  });
});
