import type { MapProject } from '@/lib/types/map.types';

/** Geçmişte tutulacak en fazla adım sayısı. */
export const HISTORY_LIMIT = 100;
/**
 * Ard arda gelen küçük değişiklikleri (slider sürüklemesi, isim yazma) tek bir
 * geçmiş adımına indirir. Fırça darbeleri zaten tek seferde işlendiği için etkilenmez.
 */
export const HISTORY_DEBOUNCE_MS = 250;

/** Geçmişe yalnızca belge yazılır — türetilmiş katmanlar ve araç ayarları hariç. */
export interface HistorySlice {
  project: MapProject;
}

/**
 * Bir dizi hızlı çağrıyı tek çağrıya indirir ama **ilk** çağrının argümanlarını korur.
 * zundo `handleSet`'e değişiklikten *önceki* durumu verdiği için doğru olan budur:
 * bir sürükleme serisinin başındaki durum geri alınacak noktadır, sonundaki değil.
 */
export function debounceKeepingFirstArgs<Args extends unknown[]>(
  fn: (...args: Args) => void,
  wait: number,
): (...args: Args) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: Args | null = null;

  return (...args: Args) => {
    if (pending === null) pending = args;
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => {
      const captured = pending;
      pending = null;
      timer = undefined;
      if (captured) fn(...captured);
    }, wait);
  };
}

/** Belge referansı değişmediyse yeni bir geçmiş adımı açma. */
export function projectsAreEqual(past: HistorySlice, current: HistorySlice): boolean {
  return past.project === current.project;
}
