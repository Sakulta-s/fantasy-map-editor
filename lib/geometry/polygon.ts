export interface Point {
  x: number;
  y: number;
}

/**
 * Poligonun alan ağırlıklı ağırlık merkezi (shoelace formülü).
 *
 * Köşe ortalaması yerine bunu kullanmanın sebebi: köşelerin bir kenarda sıklaştığı
 * şekillerde ortalama o kenara doğru kayar, alan ağırlıklı merkez kaymaz — bölge adı
 * gerçekten şeklin ortasında durur.
 *
 * Dejenere (sıfır alanlı) poligonlarda köşe ortalamasına düşer.
 */
export function polygonCentroid(points: number[]): Point {
  const count = points.length / 2;
  if (count === 0) return { x: 0, y: 0 };
  if (count < 3) {
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < count; i += 1) {
      sumX += points[i * 2];
      sumY += points[i * 2 + 1];
    }
    return { x: sumX / count, y: sumY / count };
  }

  let twiceArea = 0;
  let x = 0;
  let y = 0;

  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    const x0 = points[i * 2];
    const y0 = points[i * 2 + 1];
    const x1 = points[j * 2];
    const y1 = points[j * 2 + 1];
    const cross = x0 * y1 - x1 * y0;
    twiceArea += cross;
    x += (x0 + x1) * cross;
    y += (y0 + y1) * cross;
  }

  if (Math.abs(twiceArea) < 1e-9) {
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < count; i += 1) {
      sumX += points[i * 2];
      sumY += points[i * 2 + 1];
    }
    return { x: sumX / count, y: sumY / count };
  }

  return { x: x / (3 * twiceArea), y: y / (3 * twiceArea) };
}
