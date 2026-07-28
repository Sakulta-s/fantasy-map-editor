import { PALETTE } from '@/lib/constants/terrainTypes';

/** Deterministik, hızlı PRNG (mulberry32). Aynı seed -> aynı kâğıt. */
function createRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

interface PaperTextureOptions {
  width: number;
  height: number;
  seed: number;
}

/**
 * Eskimiş parşömen dokusunu SVG olarak üretir:
 * feTurbulence grenliği + vinyet + yumuşak kahverengi lekeler + ince kırışıklıklar.
 * Statiktir: bir kere üretilir, Konva.Image olarak en alttaki `paper` katmanına konur.
 */
export function buildPaperTextureSvg({ width, height, seed }: PaperTextureOptions): string {
  const random = createRandom(seed);
  const between = (min: number, max: number) => min + random() * (max - min);

  const stains: string[] = [];
  const stainCount = Math.round(between(6, 10));
  for (let i = 0; i < stainCount; i += 1) {
    const cx = round(between(-0.05, 1.05) * width);
    const cy = round(between(-0.05, 1.05) * height);
    const rx = round(between(0.06, 0.2) * Math.min(width, height));
    const ry = round(rx * between(0.45, 1.05));
    const rotation = round(between(0, 180), 1);
    const opacity = round(between(0.05, 0.1), 3);
    const tone = random() > 0.5 ? '#8a6a3a' : '#6f5228';
    stains.push(
      `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${tone}" opacity="${opacity}" ` +
        `transform="rotate(${rotation} ${cx} ${cy})" filter="url(#soft)"/>`,
    );
  }

  const creases: string[] = [];
  const creaseCount = Math.round(between(4, 7));
  for (let i = 0; i < creaseCount; i += 1) {
    const vertical = random() > 0.45;
    const opacity = round(between(0.05, 0.12), 3);
    let d: string;
    if (vertical) {
      const x = round(between(0.08, 0.92) * width);
      const bend = round(between(-0.035, 0.035) * width);
      d = `M ${x} 0 Q ${round(x + bend)} ${round(height / 2)} ${round(x + bend / 2)} ${height}`;
    } else {
      const y = round(between(0.08, 0.92) * height);
      const bend = round(between(-0.035, 0.035) * height);
      d = `M 0 ${y} Q ${round(width / 2)} ${round(y + bend)} ${width} ${round(y + bend / 2)}`;
    }
    creases.push(
      `<path d="${d}" fill="none" stroke="#5b4426" stroke-width="${round(between(0.8, 2.2))}" opacity="${opacity}"/>`,
    );
    creases.push(
      `<path d="${d}" fill="none" stroke="#fff7e0" stroke-width="1" opacity="${round(opacity * 0.7, 3)}" transform="translate(1.5 1.5)"/>`,
    );
  }

  const grainSeed = Math.round(between(1, 9999));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="4" seed="${grainSeed}" stitchTiles="stitch" result="noise"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer>
        <feFuncA type="linear" slope="0.55" intercept="0"/>
      </feComponentTransfer>
    </filter>
    <filter id="fiber" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.012 0.09" numOctaves="3" seed="${grainSeed + 17}" result="fibers"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="${round(Math.min(width, height) * 0.022)}"/>
    </filter>
    <radialGradient id="vignette" cx="50%" cy="48%" r="72%">
      <stop offset="45%" stop-color="#3d2b1f" stop-opacity="0"/>
      <stop offset="78%" stop-color="#3d2b1f" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#3d2b1f" stop-opacity="0.4"/>
    </radialGradient>
  </defs>

  <rect width="${width}" height="${height}" fill="${PALETTE.parchment}"/>
  <rect width="${width}" height="${height}" filter="url(#fiber)" opacity="0.06" style="mix-blend-mode:multiply"/>
  ${stains.join('\n  ')}
  ${creases.join('\n  ')}
  <rect width="${width}" height="${height}" filter="url(#grain)" opacity="0.2" style="mix-blend-mode:multiply"/>
  <rect width="${width}" height="${height}" fill="url(#vignette)"/>
</svg>`;
}

/** SVG'yi base64 data URL'e çevirir (Konva.Image kaynağı olarak kullanılır). */
export function svgToDataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:image/svg+xml;base64,${window.btoa(binary)}`;
}

/** Dokuyu üretip yüklenmiş bir HTMLImageElement olarak döndürür. */
export function loadPaperTexture(options: PaperTextureOptions): Promise<HTMLImageElement> {
  const url = svgToDataUrl(buildPaperTextureSvg(options));
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Kâğıt dokusu yüklenemedi'));
    image.src = url;
  });
}
