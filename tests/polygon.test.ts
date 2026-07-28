import { describe, expect, it } from 'vitest';
import { polygonCentroid } from '@/lib/geometry/polygon';

describe('polygonCentroid', () => {
  it('karenin merkezini verir', () => {
    const centroid = polygonCentroid([0, 0, 10, 0, 10, 10, 0, 10]);
    expect(centroid.x).toBeCloseTo(5, 10);
    expect(centroid.y).toBeCloseTo(5, 10);
  });

  it('üçgende köşelerin ortalamasına eşittir', () => {
    const centroid = polygonCentroid([0, 0, 12, 0, 0, 9]);
    expect(centroid.x).toBeCloseTo(4, 10);
    expect(centroid.y).toBeCloseTo(3, 10);
  });

  it('sarma yönünden bağımsızdır', () => {
    const clockwise = polygonCentroid([0, 0, 10, 0, 10, 10, 0, 10]);
    const counterClockwise = polygonCentroid([0, 10, 10, 10, 10, 0, 0, 0]);
    expect(clockwise.x).toBeCloseTo(counterClockwise.x, 10);
    expect(clockwise.y).toBeCloseTo(counterClockwise.y, 10);
  });

  it('bir kenarda sıklaşan köşelerden etkilenmez', () => {
    // Aynı kare; üst kenara fazladan köşeler eklenmiş.
    const plain = polygonCentroid([0, 0, 10, 0, 10, 10, 0, 10]);
    const denseTopEdge = polygonCentroid([
      0, 0, 2.5, 0, 5, 0, 7.5, 0, 10, 0, 10, 10, 0, 10,
    ]);

    // Köşe ortalaması olsaydı merkez üst kenara kayardı; alan ağırlıklı merkez kaymaz.
    expect(denseTopEdge.x).toBeCloseTo(plain.x, 10);
    expect(denseTopEdge.y).toBeCloseTo(plain.y, 10);
  });

  it('dejenere ve boş girdilerde çökmez', () => {
    // Sıfır alanlı (tüm noktalar aynı doğruda) -> köşe ortalamasına düşer
    const collinear = polygonCentroid([0, 0, 5, 0, 10, 0]);
    expect(collinear.x).toBeCloseTo(5, 10);
    expect(collinear.y).toBeCloseTo(0, 10);

    expect(polygonCentroid([])).toEqual({ x: 0, y: 0 });
    expect(polygonCentroid([3, 4])).toEqual({ x: 3, y: 4 });
  });

  it('konum kaydırmasıyla birlikte kayar', () => {
    const base = polygonCentroid([0, 0, 10, 0, 10, 10, 0, 10]);
    const shifted = polygonCentroid([100, 50, 110, 50, 110, 60, 100, 60]);
    expect(shifted.x).toBeCloseTo(base.x + 100, 10);
    expect(shifted.y).toBeCloseTo(base.y + 50, 10);
  });
});
