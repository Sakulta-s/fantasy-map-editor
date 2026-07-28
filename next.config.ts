import os from 'node:os';
import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * Webpack'in geliştirme önbelleği proje klasöründe (OneDrive altında) tutulamıyor:
 * önbellek paketini yazarken yaptığı `.pack.gz_` -> `.pack.gz` rename'i, OneDrive
 * dosyayı senkronize etmek için tuttuğu anda ENOENT ile düşüyor.
 * Önbelleği sistem temp klasörüne alıyoruz — hem hata kayboluyor hem de kalıcı
 * önbellek geri geliyor, böylece dev sunucusu soğuk açılışta hızlı derliyor
 * (yavaş derleme, ilk istekte stil gelmeden sayfanın boyanmasına yol açıyordu).
 */
const devCacheDirectory = path.join(os.tmpdir(), 'harita-editor-webpack-cache');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  /**
   * Geliştirme ve üretim çıktıları ayrı klasörlere yazılır.
   * Aynı klasörü paylaşırlarsa, dev sunucusu açıkken çalıştırılan bir `next build`
   * dev'in ürettiği chunk'ların üzerine yazıyor; sayfa var olmayan bir CSS dosyasını
   * istemeye devam ettiği için stil tamamen kayboluyordu.
   */
  distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next',
  webpack: (config, { dev }) => {
    // Konva'nın node build'i opsiyonel `canvas` paketini ister; tarayıcıda gereksiz.
    config.resolve = config.resolve ?? {};
    config.resolve.alias = { ...config.resolve.alias, canvas: false };

    if (dev) {
      config.cache = { type: 'filesystem', cacheDirectory: devCacheDirectory };
    }

    return config;
  },
};

export default nextConfig;
