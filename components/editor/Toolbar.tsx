'use client';

import { useEffect, useRef } from 'react';
import { useStore } from 'zustand';
import {
  Brush,
  Compass,
  Eraser,
  FileDown,
  FilePlus2,
  FileUp,
  Image as ImageIcon,
  MapPin,
  Maximize,
  MousePointer2,
  PenTool,
  Redo2,
  Type,
  Undo2,
  Waves,
} from 'lucide-react';
import {
  replaceProject,
  startNewProject,
  useHistoryStore,
  useMapStore,
  type ToolId,
} from '@/lib/store/mapStore';
import { exportToJSON } from '@/lib/export/exportToJSON';
import { MapImportError, readProjectFile } from '@/lib/export/importFromJSON';
import { requestFitToScreen } from '@/lib/viewEvents';

const TOOLS: { id: ToolId; label: string; icon: typeof Brush }[] = [
  { id: 'select', label: 'Seçim', icon: MousePointer2 },
  { id: 'terrain-brush', label: 'Arazi', icon: Brush },
  { id: 'eraser', label: 'Silgi', icon: Eraser },
  { id: 'border', label: 'Sınır', icon: PenTool },
  { id: 'river', label: 'Nehir', icon: Waves },
  { id: 'icon', label: 'İkon', icon: MapPin },
  { id: 'label', label: 'Etiket', icon: Type },
];

export default function Toolbar() {
  const activeTool = useMapStore((s) => s.activeTool);
  const setActiveTool = useMapStore((s) => s.setActiveTool);
  const name = useMapStore((s) => s.project.name);
  const renameProject = useMapStore((s) => s.renameProject);
  const project = useMapStore((s) => s.project);
  const setExporting = useMapStore((s) => s.setExporting);
  const isExporting = useMapStore((s) => s.isExporting);

  const canUndo = useStore(useHistoryStore, (s) => s.pastStates.length > 0);
  const canRedo = useStore(useHistoryStore, (s) => s.futureStates.length > 0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (!event.ctrlKey && !event.metaKey) return;

      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        useHistoryStore.getState().undo();
      } else if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault();
        useHistoryStore.getState().redo();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const isProjectEmpty =
    project.terrainStrokes.length === 0 &&
    project.rivers.length === 0 &&
    project.borderRegions.length === 0 &&
    project.icons.length === 0 &&
    project.textLabels.length === 0;

  const handleNewProject = () => {
    // Sıfırlama geçmişi de temizlediği için geri alınamaz; boş haritada sormaya gerek yok.
    if (
      !isProjectEmpty &&
      !window.confirm('Mevcut haritadaki her şey silinecek ve bu işlem geri alınamaz. Emin misin?')
    ) {
      return;
    }
    startNewProject();
    requestFitToScreen();
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      replaceProject(await readProjectFile(file));
      requestFitToScreen();
    } catch (error) {
      const message =
        error instanceof MapImportError ? error.message : 'Dosya içe aktarılamadı.';
      window.alert(message);
    }
  };

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-ink bg-[#231e19] px-4">
      <div className="flex items-center gap-2 text-parchment">
        <Compass size={20} className="text-plains" />
        <span className="text-sm font-semibold tracking-wide">Harita Editörü</span>
      </div>

      <input
        value={name}
        onChange={(event) => renameProject(event.target.value)}
        aria-label="Harita adı"
        className="w-44 rounded border border-transparent bg-transparent px-2 py-1 text-sm text-parchment/80 outline-none hover:border-ink focus:border-plains focus:text-parchment"
      />

      <div className="flex items-center gap-1">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              title={tool.label}
              onClick={() => setActiveTool(tool.id)}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs transition-colors ${
                isActive
                  ? 'bg-plains text-[#231e19]'
                  : 'text-parchment/70 hover:bg-ink hover:text-parchment'
              }`}
            >
              <Icon size={15} />
              {tool.label}
            </button>
          );
        })}
      </div>

      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          title="Geri Al (Ctrl+Z)"
          disabled={!canUndo}
          onClick={() => useHistoryStore.getState().undo()}
          className="rounded p-1.5 text-parchment/70 transition-colors hover:bg-ink hover:text-parchment disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          title="Yinele (Ctrl+Shift+Z)"
          disabled={!canRedo}
          onClick={() => useHistoryStore.getState().redo()}
          className="rounded p-1.5 text-parchment/70 transition-colors hover:bg-ink hover:text-parchment disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <Redo2 size={16} />
        </button>

        <span className="mx-1 h-5 w-px bg-ink" />

        <button
          type="button"
          title="Ekrana Sığdır"
          onClick={requestFitToScreen}
          className="rounded p-1.5 text-parchment/70 transition-colors hover:bg-ink hover:text-parchment"
        >
          <Maximize size={16} />
        </button>

        <span className="mx-1 h-5 w-px bg-ink" />

        <button
          type="button"
          title="Yeni harita (her şeyi sıfırlar)"
          onClick={handleNewProject}
          className="flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs text-parchment/70 transition-colors hover:bg-ink hover:text-parchment"
        >
          <FilePlus2 size={15} />
          Yeni
        </button>
        <button
          type="button"
          title="PNG olarak dışa aktar"
          disabled={isExporting}
          onClick={() => setExporting(true)}
          className="flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs text-parchment/70 transition-colors hover:bg-ink hover:text-parchment disabled:opacity-40"
        >
          <ImageIcon size={15} />
          PNG
        </button>
        <button
          type="button"
          title="JSON olarak dışa aktar"
          onClick={() => exportToJSON(project)}
          className="flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs text-parchment/70 transition-colors hover:bg-ink hover:text-parchment"
        >
          <FileDown size={15} />
          Kaydet
        </button>
        <button
          type="button"
          title="JSON içe aktar"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs text-parchment/70 transition-colors hover:bg-ink hover:text-parchment"
        >
          <FileUp size={15} />
          Aç
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => {
            void handleImport(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>
    </header>
  );
}
