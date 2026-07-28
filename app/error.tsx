'use client';

import { useEffect } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

/**
 * Beklenmedik bir hatada gösterilir.
 *
 * Bu dosya olmasaydı Next.js kendi İngilizce ve açıklayıcılıktan uzak hata ekranını
 * gösterirdi; kullanıcı da haritasının silindiğini sanırdı. Oysa taslak localStorage'da
 * duruyor — asıl söylenmesi gereken bu.
 */
export default function ErrorScreen({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#1c1815] p-6">
      <div className="max-w-md rounded border border-ink bg-[#231e19] p-6 text-parchment">
        <div className="mb-3 flex items-center gap-2 text-[#d99a6c]">
          <AlertTriangle size={20} />
          <h1 className="text-sm font-semibold tracking-wide">Bir şeyler ters gitti</h1>
        </div>

        <p className="text-xs leading-relaxed text-parchment/80">
          Editör beklenmedik bir hatayla karşılaştı. <strong>Haritan kaybolmadı</strong> —
          son çalışman tarayıcına otomatik kaydedildi ve sayfayı yeniden yüklediğinde geri gelecek.
        </p>

        <button
          type="button"
          onClick={reset}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded border border-plains bg-ink px-3 py-2 text-xs text-parchment transition-colors hover:bg-[#3d2b1f]"
        >
          <RotateCcw size={14} />
          Editörü yeniden yükle
        </button>

        {error.digest && (
          <p className="mt-4 text-center text-[10px] text-parchment/30">Hata kodu: {error.digest}</p>
        )}
      </div>
    </div>
  );
}
