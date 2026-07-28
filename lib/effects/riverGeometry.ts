import { smoothContour } from '@/lib/effects/marchingSquares';
import type { River } from '@/lib/types/map.types';

export const RIVER_WIDTH_MIN = 2;
export const RIVER_WIDTH_MAX = 60;
export const DEFAULT_RIVER_START_WIDTH = 5;
export const DEFAULT_RIVER_END_WIDTH = 20;

/**
 * Nehirlerin varsayılan rengi. Okyanus tonundan (#8fa39c) ayrı tutuluyor:
 * o ton yeşile çalıyor, tatlı su biraz daha mavi okunmalı. Yine de desatüre —
 * parşömen üzerinde çığlık atan bir mavi olmamalı.
 */
export const DEFAULT_RIVER_COLOR = '#8ba4b3';

/** Nehir renk seçicisinde gösterilen su tonları. */
export const WATER_PALETTE: readonly { color: string; label: string }[] = [
  { color: '#8ba4b3', label: 'Nehir' },
  { color: '#a6bcc6', label: 'Sığ su' },
  { color: '#6d8b9c', label: 'Derin su' },
  { color: '#8fa39c', label: 'Okyanus' },
  { color: '#b9cbd2', label: 'Buz suyu' },
  { color: '#7b8f83', label: 'Bataklık' },
];
/** Nehir çizgisini yumuşatan Chaikin tur sayısı — kıyı konturuyla aynı fonksiyon. */
const SMOOTHING_PASSES = 2;
/**
 * Serbest çizim zaten sık noktalı ve pürüzsüz gelir. Bu sayının üstünde tek tur
 * yeterli; iki tur nokta sayısını dört katına çıkarıp boşuna yük bindirirdi.
 */
const DENSE_INPUT_POINT_COUNT = 40;

/**
 * Nehir polyline'ını, boyu boyunca genişliği değişen kapalı bir poligona çevirir.
 *
 * Yöntem: her noktada yol yönüne dik normal hesaplanır ve nokta bu normal boyunca
 * ±yarı genişlik kadar ötelenir. Sol kenar baştan sona, sağ kenar sondan başa
 * yazılarak tek bir kapalı çevre elde edilir.
 *
 * Genişlik kaynaktan ağza doğru **yay uzunluğuna göre** enterpole edilir; nokta
 * indeksine göre değil. Aksi halde noktaların sık olduğu kıvrımlarda nehir
 * beklenmedik biçimde hızlı genişlerdi.
 */
export function buildTaperedPolygon(
  points: number[],
  startWidth: number,
  endWidth: number,
): number[] {
  const inputCount = points.length / 2;
  const passes = inputCount > DENSE_INPUT_POINT_COUNT ? 1 : SMOOTHING_PASSES;
  const smoothed = points.length >= 6 ? smoothContour(points, false, passes) : points;
  const count = smoothed.length / 2;
  if (count < 2) return [];

  // Kümülatif yay uzunlukları
  const distances = new Float64Array(count);
  for (let i = 1; i < count; i += 1) {
    distances[i] =
      distances[i - 1] +
      Math.hypot(
        smoothed[i * 2] - smoothed[(i - 1) * 2],
        smoothed[i * 2 + 1] - smoothed[(i - 1) * 2 + 1],
      );
  }
  const total = distances[count - 1];

  const left: number[] = [];
  const right: number[] = [];

  for (let i = 0; i < count; i += 1) {
    const x = smoothed[i * 2];
    const y = smoothed[i * 2 + 1];

    // Teğet: uçlarda tek yönlü, aradaki noktalarda merkezi fark.
    const previous = Math.max(0, i - 1);
    const next = Math.min(count - 1, i + 1);
    let tangentX = smoothed[next * 2] - smoothed[previous * 2];
    let tangentY = smoothed[next * 2 + 1] - smoothed[previous * 2 + 1];
    const length = Math.hypot(tangentX, tangentY);
    if (length < 1e-9) {
      tangentX = 1;
      tangentY = 0;
    } else {
      tangentX /= length;
      tangentY /= length;
    }

    const t = total > 0 ? distances[i] / total : 0;
    const halfWidth = (startWidth + (endWidth - startWidth) * t) / 2;
    const normalX = -tangentY * halfWidth;
    const normalY = tangentX * halfWidth;

    left.push(x + normalX, y + normalY);
    right.push(x - normalX, y - normalY);
  }

  // Sağ kenarı ters çevirip ekleyerek çevreyi kapat.
  const polygon = [...left];
  for (let i = count - 1; i >= 0; i -= 1) {
    polygon.push(right[i * 2], right[i * 2 + 1]);
  }
  return polygon;
}

export function riverPolygon(river: River): number[] {
  return buildTaperedPolygon(river.points, river.startWidth, river.endWidth);
}
