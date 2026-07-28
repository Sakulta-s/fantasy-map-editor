# Fantastik Harita Çizim Editörü

Tarayıcıda çalışan, elle çizim odaklı fantastik harita editörü. Eskimiş parşömen /
korsan haritası estetiğinde; otomatik veya prosedürel harita üretimi yok — her şeyi
sen çiziyorsun, editör de onu antika bir harita gibi göstermek için gereken efektleri
kendisi hesaplıyor.

## Özellikler

**Çizim araçları** — Arazi fırçası (6 arazi tipi), silgi, sınır/bölge poligonu, nehir
fırçası, ikon yerleştirme, kavisli metin etiketleri.

**Otomatik türetilen efektler** — Bunlar çizilmez, arazi değiştikçe kendiliğinden
yeniden hesaplanır:

- **Kıyı şeridi:** marching squares ile kontur çıkarma, kıyıdan karaya açılan gölge
  bandı, kıyıdan uzaklaştıkça kısalıp seyrelen tarama çizgileri
- **Su derinliği:** karaya uzaklığa göre suyu kademesizce koyulaştırma; dar nehirler
  doğal olarak sığ, geniş körfezler derin kalır
- **Dağ/orman sembolleri:** fırça alanına deterministik olarak dağıtılan line-art
  semboller

**Diğer** — 7 katmanlı sistem (görünürlük + kilit), 100 adımlık geri alma, zoom/pan,
PNG ve JSON dışa aktarım, localStorage otomatik taslak.

## Kurulum

```bash
npm install
npm run dev
```

http://localhost:3000

## Komutlar

```bash
npm run dev     # geliştirme sunucusu
npm run build   # üretim derlemesi (tip kontrolü + eslint dahil)
npm run lint    # eslint
npm test        # vitest
```

## Teknoloji

Next.js 15 (App Router) · TypeScript (strict) · Konva.js + react-konva · Zustand +
zundo · Tailwind CSS v4

Uygulama tamamen istemci tarafında çalışır: sunucu, veritabanı, kimlik doğrulama ve
ortam değişkeni yoktur. Statik olarak dağıtılabilir.

## Veri

Haritalar iki yerde durur:

- **localStorage** — otomatik taslak, tarayıcıya ve alan adına özeldir
- **JSON dosyası** — `Kaydet` ile indirilen kalıcı yedek

localStorage tarayıcı verisi temizlenince, farklı bir cihaza geçince veya farklı bir
alan adında açınca erişilemez. Kalıcı yedek JSON dosyasıdır.

## Testler

Saf geometri ve veri modülleri için 43 test:

| Modül | Kapsam |
|---|---|
| `marchingSquares` | kontur topolojisi, çevrenin 2πR'ye yakınsaması |
| `waterDepth` | kademesiz geçiş, monotonluk, ada simetrisi |
| `curvedText` | bükerken metnin merkezinin sabit kalması |
| `riverGeometry` | genişliğin yay uzunluğuna göre enterpolasyonu |
| `polygon` | alan ağırlıklı ağırlık merkezi |
| `importFromJSON` | bozuk girdi toleransı, tam tur veri korunumu |

## Lisans

Belirtilmedi.
