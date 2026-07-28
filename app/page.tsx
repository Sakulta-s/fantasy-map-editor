'use client';

import dynamic from 'next/dynamic';
import DraftAutosave from '@/components/editor/DraftAutosave';
import Toolbar from '@/components/editor/Toolbar';
import ToolPanel from '@/components/editor/ToolPanel';

// Konva tarayıcı API'lerine bağlı olduğu için canvas sunucuda render edilmez.
const MapCanvas = dynamic(() => import('@/components/editor/MapCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#2b2620] text-sm text-parchment/50">
      Harita hazırlanıyor…
    </div>
  ),
});

export default function EditorPage() {
  return (
    <main className="flex h-screen w-screen flex-col overflow-hidden">
      <DraftAutosave />
      <Toolbar />
      <div className="flex min-h-0 flex-1">
        <div className="min-w-0 flex-1">
          <MapCanvas />
        </div>
        <ToolPanel />
      </div>
    </main>
  );
}
