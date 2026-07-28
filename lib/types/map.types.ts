export type TerrainType =
  | 'ocean'
  | 'plains'
  | 'forest'
  | 'mountain'
  | 'desert'
  | 'snow';

export type IconType =
  | 'castle'
  | 'city'
  | 'village'
  | 'port'
  | 'mountain-peak'
  | 'forest'
  | 'ruins';

export type LayerId =
  | 'paper'
  | 'terrain'
  | 'rivers'
  | 'coastlineEffects'
  | 'terrainSymbols'
  | 'borders'
  | 'icons'
  | 'labels';

export interface TerrainStroke {
  id: string;
  type: TerrainType;
  /** Düz dizi: [x0, y0, x1, y1, ...] (Konva.Line formatı) */
  points: number[];
  brushSize: number;
  color: string;
  /** Sadece type='mountain'|'forest' için geçerli, 1-10 arası, varsayılan 5 */
  symbolDensity?: number;
  /** Sembol boyut çarpanı, sadece type='mountain'|'forest' için, varsayılan 1 */
  symbolScale?: number;
  /** true ise bu darbe silgidir; terrain katmanında destination-out ile çizilir */
  erase?: boolean;
}

export interface BorderRegion {
  id: string;
  name: string;
  points: number[];
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  /**
   * Kenar kavisi (0-1). 0 = düz kenarlı poligon, yükseldikçe köşelerden geçen
   * yumuşak bir eğriye dönüşür. Konva'nın spline gerilimi olarak uygulanır.
   */
  tension?: number;
  /** Sınır çizgisinin türü. Varsayılan 'solid'. */
  strokeStyle?: 'solid' | 'dashed' | 'dotted';
  /** Bölge adı haritada gösterilsin mi? Varsayılan true. */
  showName?: boolean;
  /** Haritadaki bölge adının yazı boyutu (harita px). */
  nameFontSize?: number;
}

export interface River {
  id: string;
  /** Düz dizi: [x0, y0, ...] — kaynaktan ağza doğru sıralı */
  points: number[];
  /** Kaynaktaki genişlik (harita px) */
  startWidth: number;
  /** Denize döküldüğü yerdeki genişlik (harita px) */
  endWidth: number;
  color: string;
}

export interface MapIcon {
  id: string;
  type: IconType;
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface TextLabel {
  id: string;
  text: string;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  fontStyle: 'normal' | 'bold' | 'italic';
  /**
   * Yazının bükülme miktarı: toplam yay açısı, derece cinsinden (-180..180).
   * 0 = düz. Pozitif = yukarı kavisli, negatif = aşağı kavisli.
   */
  curve?: number;
}

/** Gizlenebilir katmanlar. `paper` listede yok: sabittir, kapatılamaz. */
export interface LayerVisibility {
  terrain: boolean;
  rivers: boolean;
  /** Karaya uzaklığa göre suyu koyulaştıran derinlik maskesi */
  waterDepth: boolean;
  coastlineEffects: boolean;
  terrainSymbols: boolean;
  borders: boolean;
  icons: boolean;
  labels: boolean;
}

/** Kilitli katmandaki nesneler seçilemez/taşınamaz; arazi kilitliyse fırça işlemez. */
export interface LayerLocks {
  terrain: boolean;
  rivers: boolean;
  borders: boolean;
  icons: boolean;
  labels: boolean;
}

export interface MapProject {
  id: string;
  name: string;
  canvasWidth: number;
  canvasHeight: number;
  /** Haritanın boyanmamış zemini. Varsayılan 'ocean' — boş harita açık denizdir. */
  baseTerrain: TerrainType;
  terrainStrokes: TerrainStroke[];
  rivers: River[];
  borderRegions: BorderRegion[];
  icons: MapIcon[];
  textLabels: TextLabel[];
  layerVisibility: LayerVisibility;
  layerLocks: LayerLocks;
  /** Kâğıt dokusunun deterministik üretimi için seed */
  paperSeed: number;
  /**
   * Arazi tipleri arasındaki geçişin yumuşaklığı (harita px). 0 = keskin sınır.
   * Yalnızca görünümü etkiler; kıyı konturu ve sembol maskeleri darbe geometrisinden
   * hesaplandığı için bundan etkilenmez.
   */
  terrainSoftness: number;
  coastlineEffectEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}
