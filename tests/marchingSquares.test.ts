import { describe, expect, it } from 'vitest';
import {
  contourLength,
  extractContours,
  smoothContour,
  type ScalarGrid,
} from '@/lib/effects/marchingSquares';

const identity = (value: number) => value;

function makeGrid(cols: number, rows: number, fill: (col: number, row: number) => number): ScalarGrid {
  const data = new Float32Array(cols * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      data[row * cols + col] = fill(col, row);
    }
  }
  return { data, cols, rows };
}

/** Kenarı yumuşak (antialiaslı) daire — üretimde raster bulanıklaştırıldığı için gerçekçi olan bu. */
function softCircle(cols: number, rows: number, cx: number, cy: number, radius: number): ScalarGrid {
  return makeGrid(cols, rows, (col, row) => {
    const distance = Math.hypot(col - cx, row - cy);
    return Math.min(1, Math.max(0, radius + 0.5 - distance));
  });
}

const defaultOptions = { threshold: 0.5, toMapX: identity, toMapY: identity };

describe('extractContours', () => {
  it('tek daireden tek kapalı kontur çıkarır', () => {
    const grid = makeGrid(60, 60, (col, row) => (Math.hypot(col - 30, row - 30) <= 20 ? 1 : 0));
    const contours = extractContours(grid, defaultOptions);

    expect(contours).toHaveLength(1);
    expect(contours[0].closed).toBe(true);

    let minRadius = Infinity;
    let maxRadius = -Infinity;
    const { points } = contours[0];
    for (let i = 0; i < points.length; i += 2) {
      const distance = Math.hypot(points[i] - 30, points[i + 1] - 30);
      minRadius = Math.min(minRadius, distance);
      maxRadius = Math.max(maxRadius, distance);
    }
    expect(minRadius).toBeGreaterThan(19);
    expect(maxRadius).toBeLessThan(21.5);
  });

  it('yumuşak kenarlı dairede çevre teorik 2πR değerini verir', () => {
    const radius = 20;
    const contour = extractContours(softCircle(60, 60, 30, 30, radius), defaultOptions)[0];
    const perimeter = contourLength(smoothContour(contour.points, true, 2), true);

    // Interpolasyon doğruysa sapma %1'in altında kalır.
    expect(perimeter).toBeCloseTo(2 * Math.PI * radius, 0);
  });

  it('halkada dış sınır ve delik için iki kontur üretir', () => {
    const grid = makeGrid(80, 80, (col, row) => {
      const distance = Math.hypot(col - 40, row - 40);
      return distance <= 30 && distance >= 12 ? 1 : 0;
    });
    const contours = extractContours(grid, defaultOptions);

    expect(contours).toHaveLength(2);
    expect(contours.every((contour) => contour.closed)).toBe(true);
  });

  it('ayrı iki adayı ayrı konturlar olarak verir', () => {
    const grid = makeGrid(100, 50, (col, row) =>
      Math.hypot(col - 20, row - 25) <= 12 || Math.hypot(col - 75, row - 25) <= 15 ? 1 : 0,
    );
    expect(extractContours(grid, defaultOptions)).toHaveLength(2);
  });

  it('tamamen boş ve tamamen dolu gridlerde kontur üretmez', () => {
    expect(extractContours(makeGrid(30, 30, () => 0), defaultOptions)).toHaveLength(0);
    expect(extractContours(makeGrid(30, 30, () => 1), defaultOptions)).toHaveLength(0);
  });

  it('koordinat dönüşümünü uygular', () => {
    const grid = softCircle(40, 40, 20, 20, 10);
    const scaled = extractContours(grid, {
      threshold: 0.5,
      toMapX: (x) => x * 4,
      toMapY: (y) => y * 4,
    })[0];
    const perimeter = contourLength(smoothContour(scaled.points, true, 2), true);

    expect(perimeter).toBeCloseTo(4 * 2 * Math.PI * 10, 0);
  });
});

describe('smoothContour', () => {
  it('her turda nokta sayısını ikiye katlar ve merkezi korur', () => {
    const square = [0, 0, 10, 0, 10, 10, 0, 10];
    const smoothed = smoothContour(square, true, 2);

    expect(smoothed).toHaveLength(square.length * 4);

    const centerX =
      smoothed.filter((_, index) => index % 2 === 0).reduce((sum, x) => sum + x, 0) /
      (smoothed.length / 2);
    expect(centerX).toBeCloseTo(5, 10);
  });

  it('açık polyline\'da uç noktaları yerinde bırakır', () => {
    const line = [0, 0, 10, 10, 20, 0];
    const smoothed = smoothContour(line, false, 2);

    expect(smoothed[0]).toBe(0);
    expect(smoothed[1]).toBe(0);
    expect(smoothed[smoothed.length - 2]).toBe(20);
    expect(smoothed[smoothed.length - 1]).toBe(0);
  });
});
