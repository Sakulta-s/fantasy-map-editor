import { describe, expect, it } from 'vitest';
import { buildTaperedPolygon } from '@/lib/effects/riverGeometry';

/** Poligonun sınırlayıcı kutusu. */
function bounds(polygon: number[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < polygon.length; i += 2) {
    minX = Math.min(minX, polygon[i]);
    maxX = Math.max(maxX, polygon[i]);
    minY = Math.min(minY, polygon[i + 1]);
    maxY = Math.max(maxY, polygon[i + 1]);
  }
  return { minX, minY, maxX, maxY };
}

/** Kapalı çevrede birbirine karşılık gelen sol/sağ kenar noktalarının arasındaki mesafe. */
function widthAtIndex(polygon: number[], index: number, count: number): number {
  const leftX = polygon[index * 2];
  const leftY = polygon[index * 2 + 1];
  const mirror = 2 * count - 1 - index;
  const rightX = polygon[mirror * 2];
  const rightY = polygon[mirror * 2 + 1];
  return Math.hypot(leftX - rightX, leftY - rightY);
}

describe('buildTaperedPolygon', () => {
  it('düz yatay nehirde kaynakta dar, ağızda geniş bir şerit üretir', () => {
    // Yumuşatma devreye girmesin diye 2 nokta (< 6 sayı) kullanılıyor.
    const polygon = buildTaperedPolygon([0, 0, 100, 0], 10, 30);
    const count = polygon.length / 2 / 2;

    expect(count).toBe(2);
    expect(widthAtIndex(polygon, 0, count)).toBeCloseTo(10, 6);
    expect(widthAtIndex(polygon, 1, count)).toBeCloseTo(30, 6);

    const box = bounds(polygon);
    expect(box.minX).toBeCloseTo(0, 6);
    expect(box.maxX).toBeCloseTo(100, 6);
    // Yarı genişlikler ±15 -> toplam yükseklik 30
    expect(box.maxY - box.minY).toBeCloseTo(30, 6);
  });

  it('genişliği nokta indeksine değil yay uzunluğuna göre enterpole eder', () => {
    // Noktalar başta sık, sonda seyrek. Düz bir yolda yay uzunluğu x ile orantılı
    // olduğu için 0->100 daralmasında her noktanın genişliği kendi x'ine eşit olmalı.
    // İndekse göre enterpole edilseydi bu eşitlik bozulurdu.
    const polygon = buildTaperedPolygon([0, 0, 10, 0, 100, 0], 0, 100);
    const count = polygon.length / 2 / 2;

    // Yumuşatma nokta sayısını değiştirir, o yüzden indeks varsaymadan hepsini geziyoruz.
    expect(count).toBeGreaterThan(2);
    for (let i = 0; i < count; i += 1) {
      const x = polygon[i * 2];
      expect(widthAtIndex(polygon, i, count)).toBeCloseTo(x, 6);
    }
  });

  it('sabit genişlikte her yerde aynı kalınlığı korur', () => {
    const polygon = buildTaperedPolygon([0, 0, 50, 0, 100, 0], 20, 20);
    const count = polygon.length / 2 / 2;

    for (let i = 0; i < count; i += 1) {
      expect(widthAtIndex(polygon, i, count)).toBeCloseTo(20, 6);
    }
  });

  it('dikey nehirde de doğru yönde genişler', () => {
    const polygon = buildTaperedPolygon([0, 0, 0, 100], 8, 24);
    const count = polygon.length / 2 / 2;

    expect(widthAtIndex(polygon, 0, count)).toBeCloseTo(8, 6);
    expect(widthAtIndex(polygon, count - 1, count)).toBeCloseTo(24, 6);

    const box = bounds(polygon);
    // Dikey nehirde genişlik x eksenine yayılır
    expect(box.maxX - box.minX).toBeCloseTo(24, 6);
  });

  it('kıvrımlı nehri yumuşatır ve nokta sayısını artırır', () => {
    const zigzag = [0, 0, 20, 40, 40, 0, 60, 40];
    const polygon = buildTaperedPolygon(zigzag, 10, 10);

    // Chaikin uygulandığı için çevre orijinal 4 noktanın iki katından fazla nokta içerir
    expect(polygon.length / 2).toBeGreaterThan(zigzag.length);

    // Yumuşatma köşeleri kesip şekli orijinal sınırların içinde tutar
    const box = bounds(polygon);
    expect(box.minX).toBeGreaterThan(-10);
    expect(box.maxX).toBeLessThan(70);
  });

  it('yetersiz veya dejenere girdide boş döner, çökmez', () => {
    expect(buildTaperedPolygon([], 10, 20)).toHaveLength(0);
    expect(buildTaperedPolygon([5, 5], 10, 20)).toHaveLength(0);

    // Üst üste binen noktalar: sıfır uzunluklu yol
    const degenerate = buildTaperedPolygon([10, 10, 10, 10], 10, 20);
    expect(degenerate.every((value) => Number.isFinite(value))).toBe(true);
  });

  it('kapalı bir çevre üretir (sol kenar + ters sağ kenar)', () => {
    const polygon = buildTaperedPolygon([0, 0, 100, 0], 10, 30);
    // Her nokta için bir sol ve bir sağ karşılık
    expect(polygon.length % 4).toBe(0);
  });
});
