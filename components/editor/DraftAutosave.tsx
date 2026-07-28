'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { replaceProject, useMapStore } from '@/lib/store/mapStore';
import { loadDraft, saveDraft } from '@/lib/export/localDraft';
import { requestFitToScreen } from '@/lib/viewEvents';

const AUTOSAVE_DEBOUNCE_MS = 800;

/**
 * localStorage taslağı: açılışta varsa yükler, sonra her belge değişikliğini
 * gecikmeli olarak yazar. Görsel bir çıktısı yoktur.
 */
export default function DraftAutosave() {
  const project = useMapStore((s) => s.project);
  const hasRestoredRef = useRef(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    if (hasRestoredRef.current) return;
    hasRestoredRef.current = true;
    const draft = loadDraft();
    // Boş bir taslak geri yüklemenin anlamı yok.
    const isEmpty =
      draft !== null &&
      draft.terrainStrokes.length === 0 &&
      draft.borderRegions.length === 0 &&
      draft.icons.length === 0 &&
      draft.textLabels.length === 0;
    if (draft && !isEmpty) {
      replaceProject(draft);
      requestFitToScreen();
    }
  }, []);

  useEffect(() => {
    if (!hasRestoredRef.current) return;
    const timer = window.setTimeout(() => {
      setSaveFailed(!saveDraft(project));
    }, AUTOSAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [project]);

  if (!saveFailed) return null;

  return (
    <div
      role="status"
      className="flex items-center gap-2 border-b border-[#8a4a3a] bg-[#3a241d] px-4 py-1.5 text-xs text-parchment"
    >
      <AlertTriangle size={14} className="shrink-0 text-[#d99a6c]" />
      <span>
        Otomatik kayıt çalışmıyor — tarayıcı depolaması dolu ya da kapalı. Çalışmanı kaybetmemek
        için <strong>Kaydet</strong> ile JSON olarak indir.
      </span>
    </div>
  );
}
