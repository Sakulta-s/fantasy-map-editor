import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Fantastik Harita Çizim Editörü',
  description: 'Elle çizim odaklı, eskimiş harita tarzı fantastik harita editörü',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body className="h-full antialiased">{children}</body>
    </html>
  );
}
