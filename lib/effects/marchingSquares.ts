/**
 * Skaler bir grid'den izo-kontur (polyline) çıkarımı — marching squares.
 * Harici bağımlılık yok; grid hücreleri arasında lineer interpolasyon yapar,
 * çıkan segmentleri kenar kimliği üzerinden birleştirip kapalı/açık yollar üretir.
 */

export interface ScalarGrid {
  /** rows * cols uzunluğunda, satır-öncelikli veri */
  data: Float32Array;
  cols: number;
  rows: number;
}

export interface ContourOptions {
  threshold: number;
  /** Grid koordinatını harita koordinatına çeviren dönüşüm */
  toMapX: (gridX: number) => number;
  toMapY: (gridY: number) => number;
}

export interface Contour {
  /** Düz dizi: [x0, y0, x1, y1, ...] harita koordinatlarında */
  points: number[];
  closed: boolean;
}

type EdgeName = 'top' | 'right' | 'bottom' | 'left';

/** idx = tl*8 + tr*4 + br*2 + bl*1 → çizilecek kenar çiftleri */
const CASE_TABLE: readonly (readonly [EdgeName, EdgeName])[][] = [
  [], // 0
  [['left', 'bottom']], // 1
  [['bottom', 'right']], // 2
  [['left', 'right']], // 3
  [['top', 'right']], // 4
  [], // 5 — saddle, ayrıca ele alınır
  [['top', 'bottom']], // 6
  [['left', 'top']], // 7
  [['left', 'top']], // 8
  [['top', 'bottom']], // 9
  [], // 10 — saddle, ayrıca ele alınır
  [['top', 'right']], // 11
  [['left', 'right']], // 12
  [['bottom', 'right']], // 13
  [['left', 'bottom']], // 14
  [], // 15
];

const SADDLE_SPLIT: readonly (readonly [EdgeName, EdgeName])[] = [
  ['left', 'top'],
  ['bottom', 'right'],
];
const SADDLE_JOIN: readonly (readonly [EdgeName, EdgeName])[] = [
  ['left', 'bottom'],
  ['top', 'right'],
];

export function extractContours(grid: ScalarGrid, options: ContourOptions): Contour[] {
  const { data, cols, rows } = grid;
  const { threshold, toMapX, toMapY } = options;
  const at = (r: number, c: number) => data[r * cols + c];

  /** Kenar kimliği -> harita koordinatındaki kesişim noktası */
  const edgePoints = new Map<string, [number, number]>();
  const segments: [string, string][] = [];

  const lerp = (a: number, b: number): number => {
    const delta = b - a;
    if (delta === 0) return 0.5;
    return Math.min(1, Math.max(0, (threshold - a) / delta));
  };

  const horizontalEdge = (r: number, c: number): string => {
    const id = `h${r},${c}`;
    if (!edgePoints.has(id)) {
      const t = lerp(at(r, c), at(r, c + 1));
      edgePoints.set(id, [toMapX(c + t), toMapY(r)]);
    }
    return id;
  };

  const verticalEdge = (r: number, c: number): string => {
    const id = `v${r},${c}`;
    if (!edgePoints.has(id)) {
      const t = lerp(at(r, c), at(r + 1, c));
      edgePoints.set(id, [toMapX(c), toMapY(r + t)]);
    }
    return id;
  };

  const edgeId = (name: EdgeName, r: number, c: number): string => {
    switch (name) {
      case 'top':
        return horizontalEdge(r, c);
      case 'bottom':
        return horizontalEdge(r + 1, c);
      case 'left':
        return verticalEdge(r, c);
      case 'right':
        return verticalEdge(r, c + 1);
    }
  };

  for (let r = 0; r < rows - 1; r += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const tl = at(r, c);
      const tr = at(r, c + 1);
      const br = at(r + 1, c + 1);
      const bl = at(r + 1, c);

      const index =
        (tl >= threshold ? 8 : 0) |
        (tr >= threshold ? 4 : 0) |
        (br >= threshold ? 2 : 0) |
        (bl >= threshold ? 1 : 0);

      if (index === 0 || index === 15) continue;

      let pairs: readonly (readonly [EdgeName, EdgeName])[];
      if (index === 5 || index === 10) {
        const centerInside = (tl + tr + br + bl) / 4 >= threshold;
        // 5: tr+bl içeride, 10: tl+br içeride — merkez hangi tarafa aitse köşeler ona göre bağlanır.
        const joined = index === 5 ? centerInside : !centerInside;
        pairs = joined ? SADDLE_SPLIT : SADDLE_JOIN;
      } else {
        pairs = CASE_TABLE[index];
      }

      for (const [from, to] of pairs) {
        segments.push([edgeId(from, r, c), edgeId(to, r, c)]);
      }
    }
  }

  if (segments.length === 0) return [];

  // Segmentleri uç kenarları üzerinden zincirle: her kenar en fazla 2 segmentte geçer.
  const edgeToSegments = new Map<string, number[]>();
  segments.forEach(([a, b], index) => {
    const listA = edgeToSegments.get(a);
    if (listA) listA.push(index);
    else edgeToSegments.set(a, [index]);
    const listB = edgeToSegments.get(b);
    if (listB) listB.push(index);
    else edgeToSegments.set(b, [index]);
  });

  const used = new Array<boolean>(segments.length).fill(false);

  const nextSegment = (edge: string, exclude: number): number => {
    const candidates = edgeToSegments.get(edge);
    if (!candidates) return -1;
    for (const index of candidates) {
      if (index !== exclude && !used[index]) return index;
    }
    return -1;
  };

  const contours: Contour[] = [];

  for (let seed = 0; seed < segments.length; seed += 1) {
    if (used[seed]) continue;
    used[seed] = true;
    const [startEdge, endEdge] = segments[seed];
    const chain: string[] = [startEdge, endEdge];

    // İleri yön
    let current = endEdge;
    let previous = seed;
    for (;;) {
      const index = nextSegment(current, previous);
      if (index === -1) break;
      used[index] = true;
      const [a, b] = segments[index];
      current = a === current ? b : a;
      previous = index;
      if (current === startEdge) break; // kapandı
      chain.push(current);
    }
    const closed = current === startEdge;

    // Geri yön (kapanmadıysa)
    if (!closed) {
      current = startEdge;
      previous = seed;
      for (;;) {
        const index = nextSegment(current, previous);
        if (index === -1) break;
        used[index] = true;
        const [a, b] = segments[index];
        current = a === current ? b : a;
        previous = index;
        chain.unshift(current);
      }
    }

    const points: number[] = [];
    for (const edge of chain) {
      const point = edgePoints.get(edge);
      if (point) points.push(point[0], point[1]);
    }
    if (points.length >= 6) contours.push({ points, closed });
  }

  return contours;
}

/** Chaikin köşe kırpma — merdiven basamaklarını yumuşatır. */
export function smoothContour(points: number[], closed: boolean, iterations = 2): number[] {
  let current = points;
  for (let pass = 0; pass < iterations; pass += 1) {
    const count = current.length / 2;
    if (count < 3) return current;
    const next: number[] = [];
    const limit = closed ? count : count - 1;
    for (let i = 0; i < limit; i += 1) {
      const j = (i + 1) % count;
      const x0 = current[i * 2];
      const y0 = current[i * 2 + 1];
      const x1 = current[j * 2];
      const y1 = current[j * 2 + 1];
      next.push(x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25);
      next.push(x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75);
    }
    if (!closed) {
      next.unshift(current[0], current[1]);
      next.push(current[current.length - 2], current[current.length - 1]);
    }
    current = next;
  }
  return current;
}

export function contourLength(points: number[], closed: boolean): number {
  const count = points.length / 2;
  if (count < 2) return 0;
  let total = 0;
  const limit = closed ? count : count - 1;
  for (let i = 0; i < limit; i += 1) {
    const j = (i + 1) % count;
    total += Math.hypot(points[j * 2] - points[i * 2], points[j * 2 + 1] - points[i * 2 + 1]);
  }
  return total;
}
