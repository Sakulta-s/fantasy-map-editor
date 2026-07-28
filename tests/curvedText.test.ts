import { beforeAll, describe, expect, it } from 'vitest';
import { STUB_CHAR_WIDTH, installCanvasStub } from './canvasStub';

beforeAll(() => {
  installCanvasStub();
});

async function loadCurvedText() {
  return import('@/lib/text/curvedText');
}

const FONT_SIZE = 24;

describe('layoutLabel', () => {
  it('kavis 0 iken harfleri düz ve eşit aralıklı dizer', async () => {
    const { layoutLabel } = await loadCurvedText();
    const layout = layoutLabel('ABCDE', FONT_SIZE, 'normal', 0);

    expect(layout.glyphs).toHaveLength(5);
    expect(layout.width).toBe(5 * STUB_CHAR_WIDTH);
    expect(layout.glyphs.every((glyph) => glyph.rotation === 0)).toBe(true);
    expect(layout.glyphs.every((glyph) => glyph.y === FONT_SIZE / 2)).toBe(true);
    expect(layout.glyphs.map((glyph) => glyph.x)).toEqual([5, 15, 25, 35, 45]);
  });

  it('bükerken metnin tam ortası yerinden kıpırdamaz', async () => {
    const { layoutLabel } = await loadCurvedText();
    // Tek sayıda harf: ortadaki harf yayın tepesine (t=0) denk gelir.
    const straightCenter = layoutLabel('ABCDE', FONT_SIZE, 'normal', 0).glyphs[2];

    for (const curve of [30, 90, -45, -120, 180]) {
      const bentCenter = layoutLabel('ABCDE', FONT_SIZE, 'normal', curve).glyphs[2];
      expect(bentCenter.x).toBeCloseTo(straightCenter.x, 10);
      expect(bentCenter.y).toBeCloseTo(straightCenter.y, 10);
    }
  });

  it('pozitif kavis yukarı, negatif kavis aşağı büker', async () => {
    const { layoutLabel } = await loadCurvedText();
    const middleY = FONT_SIZE / 2;
    const up = layoutLabel('ABCDEF', FONT_SIZE, 'normal', 90);
    const down = layoutLabel('ABCDEF', FONT_SIZE, 'normal', -90);

    // Yukarı kavis: tepe ortada kalır, uçlar aşağı iner
    expect(up.glyphs[0].y).toBeGreaterThan(middleY);
    expect(up.glyphs[5].y).toBeGreaterThan(middleY);
    // Aşağı kavis: dip ortada, uçlar yukarı çıkar
    expect(down.glyphs[0].y).toBeLessThan(middleY);
    expect(down.glyphs[5].y).toBeLessThan(middleY);
    // İkisi birbirinin aynası
    expect(up.glyphs[0].y - middleY).toBeCloseTo(middleY - down.glyphs[0].y, 10);
  });

  it('harfleri yay boyunca teğet döndürür ve aralığı korur', async () => {
    const { layoutLabel } = await loadCurvedText();
    const layout = layoutLabel('ABCDEF', FONT_SIZE, 'normal', 90);
    const rotations = layout.glyphs.map((glyph) => glyph.rotation);

    for (let i = 1; i < rotations.length; i += 1) {
      expect(rotations[i]).toBeGreaterThan(rotations[i - 1]);
    }

    // Yay uzunluğu = yarıçap × açı; harfler sıkışıp açılmamalı.
    const radius = layout.width / (Math.PI / 2);
    for (let i = 1; i < layout.glyphs.length; i += 1) {
      const arc = Math.abs(layout.glyphs[i].rotation - layout.glyphs[i - 1].rotation) * radius;
      expect(arc).toBeCloseTo(STUB_CHAR_WIDTH, 6);
    }
  });

  it('boş metin ve tek harfte çökmeden makul sonuç verir', async () => {
    const { layoutLabel } = await loadCurvedText();

    expect(layoutLabel('', FONT_SIZE, 'normal', 60).glyphs).toHaveLength(0);

    const single = layoutLabel('A', FONT_SIZE, 'normal', 90);
    expect(single.glyphs).toHaveLength(1);
    expect(single.glyphs[0].rotation).toBeCloseTo(0, 10);
  });

  it('Türkçe karakterleri doğru sayar', async () => {
    const { layoutLabel } = await loadCurvedText();
    const layout = layoutLabel('Çöl Ovası', FONT_SIZE, 'bold', 45);

    expect(layout.glyphs).toHaveLength(9);
    expect(Number.isFinite(layout.bounds.minX)).toBe(true);
    expect(layout.bounds.maxY).toBeGreaterThan(layout.bounds.minY);
  });
});

describe('kavis tutamağı dönüşümü', () => {
  it('kavis -> offset -> kavis turunda değeri korur', async () => {
    const { curveToHandleOffset, handleOffsetToCurve } = await loadCurvedText();

    for (const curve of [-180, -90, -35, 0, 15, 60, 180]) {
      for (const width of [20, 60, 240]) {
        expect(handleOffsetToCurve(curveToHandleOffset(curve, width), width)).toBeCloseTo(curve, 6);
      }
    }
  });

  it('tutamağı yarım genişlik kadar çekmek 90 dereceye denk gelir', async () => {
    const { handleOffsetToCurve } = await loadCurvedText();

    expect(handleOffsetToCurve(-60, 120)).toBe(90);
    expect(handleOffsetToCurve(-30, 120)).toBe(45);
    expect(handleOffsetToCurve(30, 120)).toBe(-45);
  });

  it('sınırları kırpar ve boş metinde çökmez', async () => {
    const { handleOffsetToCurve, LABEL_CURVE_MAX, LABEL_CURVE_MIN } = await loadCurvedText();

    expect(handleOffsetToCurve(-9999, 60)).toBe(LABEL_CURVE_MAX);
    expect(handleOffsetToCurve(9999, 60)).toBe(LABEL_CURVE_MIN);
    expect(handleOffsetToCurve(-50, 0)).toBe(0);
  });
});
