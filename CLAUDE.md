# CLAUDE.md

Bu dosya, bu repo üzerinde çalışırken Claude Code'a proje bağlamı sağlar. Her oturumda bu dosyayı oku ve kurallarına uy.

## Proje Özeti

"Fantastik Harita Çizim Editörü" — kullanıcının fareyle serbest arazi boyaması, sınır/bölge çizmesi, kale/şehir ikonu yerleştirmesi ve metin etiketi eklemesi yapabildiği, sonunda PNG/JSON olarak dışa aktarabildiği tarayıcı tabanlı bir harita editörü. Otomatik/prosedürel harita üretimi YOK — tamamen elle çizim odaklı.

Bu editör ileride "Kıta 36" (Avrupa temalı, ~20-25 ülkelik strateji oyunu) projesine entegre edilebilir; JSON export formatı buna göre esnek tutulmalı.

## Teknoloji Yığını

- Next.js 15 (App Router), TypeScript
- Canvas: Konva.js + react-konva
- State: Zustand + zundo (undo/redo middleware)
- Stil: Tailwind CSS v4
- UI ikonları: lucide-react
- Harita ikonları: `public/icons/` altında özel SVG dosyaları
- Kıyı çizgisi tespiti: `marching-squares` (raster arazi verisinden kontur/coastline çıkarmak için)
- Depolama: localStorage (taslak) + JSON export/import (kalıcı proje dosyası)

## Klasör Yapısı

```
app/page.tsx                        # Ana editör sayfası
components/editor/                  # MapCanvas, Toolbar, ToolPanel, LayerPanel, ColorPicker, BrushSizeSlider
components/tools/                   # TerrainBrush, BorderTool, IconPlacer, TextLabelTool
lib/store/mapStore.ts               # Zustand store
lib/store/historyMiddleware.ts      # zundo konfigürasyonu
lib/export/                         # exportToPNG, exportToJSON, importFromJSON
lib/constants/                      # terrainTypes.ts, iconLibrary.ts
lib/effects/coastlineEffect.ts      # Raster arazi -> kontur çıkarma, hachure + gradient gölge üretimi
lib/effects/terrainSymbolScatter.ts # Dağ/orman fırça alanına otomatik line-art sembol dağıtımı
lib/types/map.types.ts              # TerrainStroke, BorderRegion, MapIcon, TextLabel, MapProject
public/icons/                       # castle.svg, city.svg, village.svg, port.svg, mountain-peak.svg, forest.svg, ruins.svg
public/symbols/                     # mountain-symbol.svg, tree-symbol.svg (line-art, ink rengi #3d2b1f, transparan zemin)
```

## Veri Modeli

```typescript
type TerrainType = 'ocean' | 'plains' | 'forest' | 'mountain' | 'desert' | 'snow';

interface TerrainStroke {
  id: string; type: TerrainType; points: number[]; brushSize: number; color: string;
  symbolDensity?: number;   // sadece type='mountain'|'forest' için geçerli, 1-10 arası, varsayılan 5
}
interface BorderRegion {
  id: string; name: string; points: number[]; fillColor: string; strokeColor: string; strokeWidth: number;
}
interface MapIcon {
  id: string; type: 'castle'|'city'|'village'|'port'|'mountain-peak'|'forest'|'ruins';
  x: number; y: number; scale: number; rotation: number;
}
interface TextLabel {
  id: string; text: string; x: number; y: number; fontSize: number; color: string;
  fontStyle: 'normal'|'bold'|'italic';
}
interface MapProject {
  id: string; name: string; canvasWidth: number; canvasHeight: number;
  terrainStrokes: TerrainStroke[]; borderRegions: BorderRegion[]; icons: MapIcon[]; textLabels: TextLabel[];
  layerVisibility: { terrain: boolean; borders: boolean; icons: boolean; labels: boolean };
  coastlineEffectEnabled: boolean;   // varsayılan: true, otomatik uygulanır
  createdAt: string; updatedAt: string;
}
```

## Kıyı Şeridi Efekti (Antika Harita Görünümü)

Arazi (kara) çizildiğinde, kara-deniz sınırında eski deniz haritalarındaki gibi otomatik gölgelendirme oluşur. İki teknik birleşir:

1. **Hachure çizgileri**: Kıyı çizgisine dik, kısa çizgiler (kıyıdan uzaklaştıkça kısalan/seyrekleşen), klasik 18-19. yüzyıl deniz haritası görünümü.
2. **Gradient gölge**: Kıyı çizgisi boyunca, kara tarafına doğru yumuşakça koyulaşan blur/shadow efekti.

**Nasıl çalışır:**
- Arazi katmanı (terrain strokes) düşük çözünürlüklü bir raster grid'e (örn. 4px hücre) render edilir — her hücre "kara" veya "deniz" olarak işaretlenir.
- `marching-squares` ile bu grid'den kıyı konturu (polyline) çıkarılır.
- Kontur üzerinde belirli aralıklarla (örn. her 8-10px) örnek nokta alınır, her noktada lokal normal (kıyıya dik yön) hesaplanır.
- Normal yönünde kısa Konva.Line'lar (hachure) + konturu takip eden blurlu, yarı saydam bir Konva.Line (gradient gölge) çizilir; bunlar ayrı bir `coastlineEffects` katmanında tutulur.
- Bu katman **türetilmiş veridir** (undo/redo geçmişine dahil edilmez), her arazi fırça darbesi bittiğinde (mouseup, debounce ~150ms) otomatik olarak yeniden hesaplanır.
- Varsayılan olarak açık (`coastlineEffectEnabled: true`); LayerPanel'den kapatılabilir olsun.

## Renk Paleti (Eskimiş Harita / Korsan Haritası Tarzı)

Parlak/pastel renk YOK. Tüm palet sepya-kahve tonlarında, desatüre edilmiş, eski parşömen üzerine çizilmiş hissi verecek.

| Tip | Renk | Not |
|---|---|---|
| parşömen (kanvas arka planı) | #e8d9b0 | Ana kâğıt rengi |
| ocean | #8fa39c | Desatüre mavi-gri-yeşil, çığlık atan mavi değil |
| plains | #c2a878 | Buğday/kum tonu |
| forest | #cdd0a8 | Hafif zemin tonu (üzerine ağaç sembolleri gelecek, koyu dolgu değil) |
| mountain | #d8cdb8 | Hafif zemin tonu (üzerine dağ sembolleri gelecek, koyu dolgu değil) |
| desert | #d9c396 | Soluk kumlu ten |
| snow | #f0e6cc | Kremsi, parşömenden biraz daha açık/soğuk |
| çizgi/sınır mürekkebi | #3d2b1f | Siyah yerine koyu kahve mürekkep rengi |

## Kâğıt/Parşömen Arka Plan Dokusu

Canvas'ın en alt katmanı düz renk değil, eskimiş kâğıt hissi veren bir doku olacak:

- **Kâğıt grenliği**: SVG `feTurbulence` filtresiyle üretilen ince noise dokusu, parşömen rengi üzerine düşük opaklıkla bindirilir.
- **Vinyet**: Kenarlara doğru hafif koyulaşan radial gradient (kâğıdın kenarlarının solmuş/kararmış görünmesi için).
- **Leke ve kırışıklık**: Rastgele konumlanmış, düşük opaklıklı (%5-10), yumuşak kenarlı kahverengi "leke" blob'ları (birkaç tane, elips/organik şekil) + birkaç ince kırışıklık çizgisi.
- Bu doku bir kere üretilir (sayfa yüklendiğinde veya proje oluşturulduğunda, sabit bir seed ile), SVG data URL olarak base64'e çevrilip Konva.Image şeklinde en alttaki `paper` katmanına yerleştirilir. Elle yeniden çizilmez, statiktir.
- İsteğe bağlı: kullanıcı "Kâğıdı Yenile" butonuyla yeni bir rastgele doku üretebilsin (yeni seed).

## Dağ ve Orman Sembolleri (Line Art — Referans: eski Orta Dünya tarzı haritalar)

Dağ ve orman alanları düz koyu renk dolgusuyla GÖSTERİLMEZ. Bunun yerine:

- Fırçayla boyanan alan hafif zemin tonuyla (yukarıdaki palet) doldurulur — bu sadece "burada dağ/orman var" bilgisini taşıyan zayıf bir taban.
- Bu tabanın üzerine, klasik eski harita sembolleri otomatik olarak dağıtılır:
  - **Dağ**: küçük "köstebek yuvası" tarzı tümsek/koni siluetleri (referans görseldeki gibi), ince ink çizgileriyle hatch'lenmiş, üst üste binen kümeler halinde — bir dağ sırası görünümü versin.
  - **Orman**: küçük ağaç/çalı ideogramları, kümeler halinde dağıtılır.
  - Semboller `public/symbols/mountain-symbol.svg` ve `public/symbols/tree-symbol.svg` dosyalarından, `#3d2b1f` ink rengiyle, hafif rastgele rotasyon ve ölçek varyasyonuyla çizilir (tekdüze görünmesin diye).

**Nasıl çalışır:**
- Bir "mountain" veya "forest" tipi fırça darbesi bittiğinde (mouseup), o darbenin kapladığı alan raster'a çevrilir (coastlineEffect'teki grid mantığına benzer).
- Bu alan içine jittered-grid örnekleme (basit bir kendi fonksiyonumuz, ek kütüphane gerekmez) ile noktalar dağıtılır. Nokta sıklığı `symbolDensity` (1-10) parametresine bağlıdır — kullanıcı fırça panelinde bir "Sembol Yoğunluğu" slider'ıyla ayarlayabilir, varsayılan 5.
- Her noktaya ilgili sembol (mountain/tree) hafif rastgele rotasyon (-15°/+15°) ve ölçek (%85-115) ile yerleştirilir.
- Bu semboller ayrı bir `terrainSymbols` katmanında tutulur, **türetilmiş veridir** (coastlineEffects gibi undo/redo geçmişine dahil edilmez), fırça darbesi bitince otomatik yeniden hesaplanır (debounced).
- İleri seviye (stretch goal, şimdilik zorunlu değil): dağ sembollerinin fırça yönünü takip ederek sıra/silsile gibi dizilmesi (ridge-following). İlk versiyonda düz rastgele dağıtım yeterli.

## Geliştirme Aşamaları (SIRAYLA İLERLE, ATLAMA)

1. **Temel Canvas + Kâğıt Dokusu + Arazi Fırçası** — Stage/Layer kurulumu, en altta parşömen dokusu katmanı (SVG feTurbulence + vinyet + leke), freehand çizim, eskimiş harita renk paleti, fırça boyutu slider, silgi
2. **Kıyı Şeridi Efekti** — raster grid + marching-squares ile kontur çıkarma, hachure çizgileri + gradient gölge, her fırça darbesinden sonra otomatik yeniden hesaplama (debounced)
3. **Dağ/Orman Sembol Dağıtımı** — mountain-symbol.svg / tree-symbol.svg, jittered-grid scatter, symbolDensity slider, ayrı `terrainSymbols` katmanı (türetilmiş veri)
4. **Sınır/Bölge Aracı** — poligon çizim (tıkla-tıkla-çift tıkla kapat), fillColor/strokeColor atama, seçilebilir bölgeler
5. **İkon Yerleştirme** — palet, tıkla-yerleştir, Konva.Transformer ile taşı/boyutlandır/döndür/sil
6. **Metin Etiketi** — tıkla-ekle, HTML input overlay ile düzenleme, font/renk/stil kontrolleri
7. **Katman Sistemi** — 7 Konva.Layer (paper/terrain/coastlineEffects/terrainSymbols/borders/icons/labels), LayerPanel'de görünürlük/kilit toggle (paper katmanı gizlenemez, sabit)
8. **Undo/Redo** — zundo middleware, Ctrl+Z / Ctrl+Shift+Z (coastlineEffects ve terrainSymbols katmanları hariç, onlar türetilmiş veridir)
9. **Zoom/Pan** — wheel ile zoom, space+sürükle ile pan
10. **Export/Import** — PNG (`stage.toDataURL({pixelRatio:2})`), JSON export/import, opsiyonel otomatik taslak kaydetme

## Kurallar

- Bir aşama tamamlanıp test edilmeden bir sonrakine geçme.
- Her aşama sonunda kısa bir özet ver ve test etmem için dur.
- Yeni bir kütüphane eklemeden önce sor — özellikle Konva.js/Zustand/zundo dışında bir şey gerekiyorsa.
- Tüm state mutasyonları Zustand store üzerinden yapılsın, component içinde local state'e state kaçırma (undo/redo'yu bozar).
- Kod TypeScript strict modda yazılsın, `any` kullanma.
- Değişken/fonksiyon isimleri İngilizce, kullanıcıya gösterilen UI metinleri Türkçe.

## Komutlar

```bash
npm run dev       # geliştirme sunucusu
npm run build     # prod build
npm run lint      # eslint
```