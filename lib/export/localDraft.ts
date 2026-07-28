import type { MapProject } from '@/lib/types/map.types';
import { normalizeProject } from '@/lib/export/importFromJSON';
import { projectToJSON } from '@/lib/export/exportToJSON';

const DRAFT_KEY = 'fantasy-map-editor:draft';

/**
 * Taslağı localStorage'a yazar.
 *
 * Başarısızlık çizimi kesmez ama **sessiz kalmaz**: kota dolduğunda kullanıcı otomatik
 * kaydın öldüğünü bilmeli, yoksa yedeği olduğunu sanarak çalışmaya devam eder.
 * Çağıran taraf false dönüşünü kullanıcıya bildirmekle yükümlü.
 */
export function saveDraft(project: MapProject): boolean {
  try {
    window.localStorage.setItem(DRAFT_KEY, projectToJSON(project));
    return true;
  } catch {
    // Kota aşımı, gizli mod ya da depolama kapalı.
    return false;
  }
}

export function loadDraft(): MapProject | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    return normalizeProject(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // yok sayılır
  }
}
