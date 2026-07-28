import type { TerrainStroke } from '@/lib/types/map.types';
import {
  DEFAULT_SYMBOL_DENSITY,
  DEFAULT_SYMBOL_SCALE,
  SYMBOL_DENSITY_MAX,
  SYMBOL_DENSITY_MIN,
  SYMBOL_SCALE_MAX,
  SYMBOL_SCALE_MIN,
  getTerrain,
} from '@/lib/constants/terrainTypes';

export type SymbolKind = 'mountain' | 'tree';

export interface ScatteredSymbol {
  kind: SymbolKind;
  /** Sembolün tabanının oturduğu harita noktası */
  x: number;
  y: number;
  scale: number;
  /** Derece cinsinden hafif rotasyon */
  rotation: number;
}

interface SymbolSpec {
  kind: SymbolKind;
  /** Harita px cinsinden taban genişliği */
  width: number;
  /** Doğal yükseklik / genişlik oranı */
  aspect: number;
  /** symbolDensity = 1 iken örnekleme aralığı (seyrek) */
  spacingSparse: number;
  /** symbolDensity = 10 iken örnekleme aralığı (sık) */
  spacingDense: number;
}

export const SYMBOL_SPECS = {
  mountain: {
    kind: 'mountain',
    width: 52,
    aspect: 80 / 120,
    spacingSparse: 86,
    spacingDense: 26,
  },
  forest: {
    kind: 'tree',
    width: 22,
    aspect: 60 / 44,
    spacingSparse: 46,
    spacingDense: 15,
  },
} as const satisfies Record<string, SymbolSpec>;

const MASK_CELL_SIZE = 4;
/** Patolojik durumlarda (çok büyük alan + max yoğunluk) tarayıcıyı boğmamak için tavan. */
const MAX_SYMBOLS = 6000;

export const EMPTY_SYMBOLS: ScatteredSymbol[] = [];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function strokeBounds(stroke: TerrainStroke): Bounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < stroke.points.length; i += 2) {
    const x = stroke.points[i];
    const y = stroke.points[i + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const radius = stroke.brushSize / 2;
  return { minX: minX - radius, minY: minY - radius, maxX: maxX + radius, maxY: maxY + radius };
}

function boundsOverlap(a: Bounds, b: Bounds): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

function pathStroke(context: CanvasRenderingContext2D, stroke: TerrainStroke): void {
  context.lineWidth = stroke.brushSize;
  context.beginPath();
  context.moveTo(stroke.points[0], stroke.points[1]);
  if (stroke.points.length <= 4 && stroke.points[0] === stroke.points[2]) {
    context.arc(stroke.points[0], stroke.points[1], stroke.brushSize / 2, 0, Math.PI * 2);
    context.fill();
    return;
  }
  for (let i = 2; i < stroke.points.length; i += 2) {
    context.lineTo(stroke.points[i], stroke.points[i + 1]);
  }
  context.stroke();
}

interface Mask {
  data: Uint8Array;
  cols: number;
  rows: number;
  originX: number;
  originY: number;
}

/**
 * Tek bir darbenin *hâlâ görünen* alanını maskeler:
 * darbenin kendisi çizilir, sonra üzerine gelen tüm darbeler (her tip + silgi)
 * destination-out ile kazınır. Yani üstü boyanmış yerlere sembol düşmez.
 */
function buildVisibleMask(
  strokes: readonly TerrainStroke[],
  index: number,
  bounds: Bounds,
): Mask | null {
  const cols = Math.ceil((bounds.maxX - bounds.minX) / MASK_CELL_SIZE);
  const rows = Math.ceil((bounds.maxY - bounds.minY) / MASK_CELL_SIZE);
  if (cols <= 0 || rows <= 0) return null;

  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;

  context.scale(1 / MASK_CELL_SIZE, 1 / MASK_CELL_SIZE);
  context.translate(-bounds.minX, -bounds.minY);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = '#ffffff';
  context.fillStyle = '#ffffff';

  context.globalCompositeOperation = 'source-over';
  pathStroke(context, strokes[index]);

  context.globalCompositeOperation = 'destination-out';
  for (let j = index + 1; j < strokes.length; j += 1) {
    if (!boundsOverlap(bounds, strokeBounds(strokes[j]))) continue;
    pathStroke(context, strokes[j]);
  }

  const pixels = context.getImageData(0, 0, cols, rows).data;
  const data = new Uint8Array(cols * rows);
  for (let i = 0; i < data.length; i += 1) {
    data[i] = pixels[i * 4 + 3] > 128 ? 1 : 0;
  }

  return { data, cols, rows, originX: bounds.minX, originY: bounds.minY };
}

function maskAt(mask: Mask, x: number, y: number): boolean {
  const col = Math.floor((x - mask.originX) / MASK_CELL_SIZE);
  const row = Math.floor((y - mask.originY) / MASK_CELL_SIZE);
  if (col < 0 || col >= mask.cols || row < 0 || row >= mask.rows) return false;
  return mask.data[row * mask.cols + col] === 1;
}

/** Sembolün alandan taşmaması için merkez + çevresindeki 4 noktanın çoğunluğu içeride olmalı. */
function fitsInside(mask: Mask, x: number, y: number, radius: number): boolean {
  if (!maskAt(mask, x, y)) return false;
  let inside = 0;
  if (maskAt(mask, x - radius, y)) inside += 1;
  if (maskAt(mask, x + radius, y)) inside += 1;
  if (maskAt(mask, x, y - radius)) inside += 1;
  if (maskAt(mask, x, y + radius)) inside += 1;
  return inside >= 3;
}

/**
 * Dağ/orman darbelerinin üstüne line-art sembolleri jittered-grid ile dağıtır.
 * Türetilmiş veridir — konum/rotasyon/ölçek darbe kimliğinden deterministik türetilir,
 * böylece her yeniden hesaplamada semboller yerinde kalır, zıplamaz.
 */
export function computeTerrainSymbols(strokes: readonly TerrainStroke[]): ScatteredSymbol[] {
  const symbols: ScatteredSymbol[] = [];

  for (let index = 0; index < strokes.length; index += 1) {
    const stroke = strokes[index];
    if (stroke.erase === true) continue;
    const terrain = getTerrain(stroke.type);
    if (!terrain.hasSymbols) continue;

    const spec: SymbolSpec =
      stroke.type === 'mountain' ? SYMBOL_SPECS.mountain : SYMBOL_SPECS.forest;

    const density = Math.min(
      SYMBOL_DENSITY_MAX,
      Math.max(SYMBOL_DENSITY_MIN, stroke.symbolDensity ?? DEFAULT_SYMBOL_DENSITY),
    );
    const t = (density - SYMBOL_DENSITY_MIN) / (SYMBOL_DENSITY_MAX - SYMBOL_DENSITY_MIN);

    // Boyut çarpanı aralığı da ölçekler: semboller büyürken görsel sıklık korunur,
    // sıklığı ayrıca artırmak istersen yoğunluk slider'ı için.
    const strokeScale = Math.min(
      SYMBOL_SCALE_MAX,
      Math.max(SYMBOL_SCALE_MIN, stroke.symbolScale ?? DEFAULT_SYMBOL_SCALE),
    );
    const spacing =
      (spec.spacingSparse + (spec.spacingDense - spec.spacingSparse) * t) * strokeScale;

    const bounds = strokeBounds(stroke);
    const mask = buildVisibleMask(strokes, index, bounds);
    if (!mask) continue;

    const strokeSeed = hashString(stroke.id);
    const cols = Math.max(1, Math.ceil((bounds.maxX - bounds.minX) / spacing));
    const rows = Math.max(1, Math.ceil((bounds.maxY - bounds.minY) / spacing));
    const probeRadius = spec.width * strokeScale * 0.22;

    for (let gy = 0; gy < rows; gy += 1) {
      for (let gx = 0; gx < cols; gx += 1) {
        const random = mulberry32(
          (strokeSeed ^ Math.imul(gx + 1, 73856093) ^ Math.imul(gy + 1, 19349663)) >>> 0,
        );
        const x = bounds.minX + (gx + 0.5) * spacing + (random() - 0.5) * spacing * 0.75;
        const y = bounds.minY + (gy + 0.5) * spacing + (random() - 0.5) * spacing * 0.75;
        if (!fitsInside(mask, x, y, probeRadius)) continue;

        symbols.push({
          kind: spec.kind,
          x,
          y,
          rotation: (random() - 0.5) * 30,
          scale: strokeScale * (0.85 + random() * 0.3),
        });

        if (symbols.length >= MAX_SYMBOLS) {
          symbols.sort((a, b) => a.y - b.y);
          return symbols;
        }
      }
    }
  }

  // Ressam sırası: yukarıdakiler önce çizilir, aşağıdakiler onları örter — silsile derinliği verir.
  symbols.sort((a, b) => a.y - b.y);
  return symbols;
}

export function symbolDrawSize(kind: SymbolKind): { width: number; height: number } {
  const spec = kind === 'mountain' ? SYMBOL_SPECS.mountain : SYMBOL_SPECS.forest;
  return { width: spec.width, height: spec.width * spec.aspect };
}
