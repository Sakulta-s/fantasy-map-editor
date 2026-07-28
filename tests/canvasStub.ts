/**
 * Testler için asgari canvas taklidi.
 *
 * `waterDepth` ve `curvedText` yalnızca birkaç 2D bağlam çağrısı kullanıyor
 * (createImageData / putImageData / measureText). Native `canvas` paketini kurmak
 * yerine sadece bu kadarını taklit ediyoruz — o paket daha önce Konva üzerinden
 * derleme sorunu çıkarttığı için bilinçli olarak uzak duruluyor.
 */

export interface StubImageData {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** createElement('canvas') sonucu: üretim kodunun gördüğü nesnenin ta kendisi. */
export interface StubCanvas {
  width: number;
  height: number;
  /** putImageData ile yazılan son veri; testler buradan okur. */
  image: StubImageData | null;
  getContext(): unknown;
}

/** Ölçüm için: her karakter sabit genişlikte sayılır, böylece beklentiler kesin olur. */
export const STUB_CHAR_WIDTH = 10;

function createStubCanvas(): StubCanvas {
  const canvas: StubCanvas = {
    width: 0,
    height: 0,
    image: null,
    getContext: () => ({
      font: '',
      measureText: (text: string) => ({ width: text.length * STUB_CHAR_WIDTH }),
      createImageData: (width: number, height: number): StubImageData => ({
        width,
        height,
        data: new Uint8ClampedArray(width * height * 4),
      }),
      putImageData: (image: StubImageData) => {
        canvas.image = image;
      },
    }),
  };
  return canvas;
}

/** `globalThis.document`'a createElement('canvas') taklidi kurar. */
export function installCanvasStub(): void {
  (globalThis as { document?: unknown }).document = {
    createElement: () => createStubCanvas(),
  };
}

/** Üretim kodunun döndürdüğü kanvastan çizilmiş maskeyi alır. */
export function imageOf(canvas: unknown): StubImageData {
  const image = (canvas as StubCanvas | null)?.image;
  if (!image) throw new Error('Maske üretilmedi');
  return image;
}

/** Grid'de (col,row) hücresinin alfa değeri. */
export function alphaAt(image: StubImageData, cols: number, col: number, row: number): number {
  return image.data[(row * cols + col) * 4 + 3];
}
