'use client';

import { create } from 'zustand';
import { temporal } from 'zundo';
import type {
  BorderRegion,
  IconType,
  LayerLocks,
  LayerVisibility,
  MapIcon,
  MapProject,
  River,
  TerrainStroke,
  TerrainType,
  TextLabel,
} from '@/lib/types/map.types';
import {
  DEFAULT_BORDER_FILL,
  DEFAULT_BORDER_STROKE,
  DEFAULT_BORDER_STROKE_WIDTH,
  DEFAULT_BORDER_TENSION,
} from '@/lib/constants/borderPalette';
import {
  DEFAULT_RIVER_COLOR,
  DEFAULT_RIVER_END_WIDTH,
  DEFAULT_RIVER_START_WIDTH,
} from '@/lib/effects/riverGeometry';
import {
  DEFAULT_BRUSH_SIZE,
  DEFAULT_SYMBOL_DENSITY,
  DEFAULT_SYMBOL_SCALE,
  DEFAULT_TERRAIN_SOFTNESS,
  getTerrain,
} from '@/lib/constants/terrainTypes';
import {
  computeCoastline,
  EMPTY_COASTLINE,
  type CoastlineGeometry,
  type HachureSide,
} from '@/lib/effects/coastlineEffect';
import { RASTER_CELL_SIZE, rasterizeLand } from '@/lib/effects/terrainRaster';
import { computeWaterDepth } from '@/lib/effects/waterDepth';
import {
  computeTerrainSymbols,
  EMPTY_SYMBOLS,
  type ScatteredSymbol,
} from '@/lib/effects/terrainSymbolScatter';
import {
  HISTORY_DEBOUNCE_MS,
  HISTORY_LIMIT,
  debounceKeepingFirstArgs,
  projectsAreEqual,
} from '@/lib/store/historyMiddleware';
import { clearDraft } from '@/lib/export/localDraft';
import { clampCanvasSize } from '@/lib/constants/canvasSizes';

export type ToolId =
  | 'select'
  | 'terrain-brush'
  | 'eraser'
  | 'border'
  | 'river'
  | 'icon'
  | 'label';

/** Poligon/polyline taslağını paylaşan araçlar. */
const POLYLINE_TOOLS: readonly ToolId[] = ['border', 'river'];

/** Bir nehir için gereken en az nokta sayısı. */
export const MIN_RIVER_VERTICES = 2;
/** Serbest çizimde iki nokta arasındaki en küçük mesafe (harita px). */
const FREEHAND_MIN_STEP = 6;

/** Bir poligonu kapatmak için gereken en az köşe sayısı. */
export const MIN_REGION_VERTICES = 3;

export type SelectionKind = 'region' | 'river' | 'icon' | 'label';
export interface Selection {
  kind: SelectionKind;
  id: string;
}

export const DEFAULT_LABEL_TEXT = 'Yeni Etiket';
export const DEFAULT_LABEL_FONT_SIZE = 22;
export const LABEL_FONT_SIZE_MIN = 8;
export const LABEL_FONT_SIZE_MAX = 96;

export const DEFAULT_CANVAS_WIDTH = 1600;
export const DEFAULT_CANVAS_HEIGHT = 1000;
const DEFAULT_PAPER_SEED = 20260727;

function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `id-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

/**
 * Boş bir belge üretir.
 *
 * `paperSeed` verilmezse sabit varsayılan kullanılır: store'un ilk state'i sunucuda da
 * üretildiği için rastgele bir değer hydration uyuşmazlığı yaratırdı. "Yeni Harita"
 * eylemi ise yalnızca tarayıcıda çalıştığından oraya taze bir seed geçilir.
 */
export function createEmptyProject(paperSeed: number = DEFAULT_PAPER_SEED): MapProject {
  // SSR/CSR hydration'ın tutarlı kalması için sabit değerlerle başlıyoruz.
  const timestamp = '1970-01-01T00:00:00.000Z';
  return {
    id: 'draft',
    name: 'İsimsiz Harita',
    canvasWidth: DEFAULT_CANVAS_WIDTH,
    canvasHeight: DEFAULT_CANVAS_HEIGHT,
    baseTerrain: 'ocean',
    terrainStrokes: [],
    rivers: [],
    borderRegions: [],
    icons: [],
    textLabels: [],
    layerVisibility: {
      terrain: true,
      rivers: true,
      waterDepth: true,
      coastlineEffects: true,
      terrainSymbols: true,
      borders: true,
      icons: true,
      labels: true,
    },
    layerLocks: { terrain: false, rivers: false, borders: false, icons: false, labels: false },
    paperSeed,
    terrainSoftness: DEFAULT_TERRAIN_SOFTNESS,
    coastlineEffectEnabled: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

interface MapStore {
  /** Kalıcı belge — ileride undo/redo geçmişi sadece bunu izleyecek. */
  project: MapProject;
  /** Çizim sürerken oluşan geçici darbe. Geçmişe dahil edilmez. */
  draftStroke: TerrainStroke | null;
  /** Türetilmiş kıyı geometrisi — geçmişe dahil edilmez, araziden yeniden üretilir. */
  coastline: CoastlineGeometry;
  /** Türetilmiş su derinliği maskesi (grid çözünürlüğünde kanvas) — geçmişe dahil edilmez. */
  waterDepth: HTMLCanvasElement | null;
  /** Türetilmiş dağ/orman sembolleri — geçmişe dahil edilmez. */
  terrainSymbols: ScatteredSymbol[];
  /** Çizilmekte olan poligonun köşeleri. Kapatılana kadar belgeye yazılmaz. */
  draftPolylinePoints: number[] | null;
  /** Haritada seçili olan tek nesne (bölge / ikon / etiket). */
  selection: Selection | null;

  // Araç ayarları (belgenin parçası değil)
  activeTool: ToolId;
  activeTerrain: TerrainType;
  brushSize: number;
  symbolDensity: number;
  symbolScale: number;
  hachureSide: HachureSide;
  borderFillColor: string;
  borderStrokeColor: string;
  borderStrokeWidth: number;
  borderTension: number;
  riverStartWidth: number;
  riverEndWidth: number;
  riverColor: string;
  activeIconType: IconType;
  labelFontSize: number;
  labelColor: string;
  labelFontStyle: TextLabel['fontStyle'];

  setActiveTool: (tool: ToolId) => void;
  setActiveTerrain: (type: TerrainType) => void;
  setBrushSize: (size: number) => void;
  setSymbolDensity: (density: number) => void;
  setSymbolScale: (scale: number) => void;
  setHachureSide: (side: HachureSide) => void;
  setCoastlineEffectEnabled: (enabled: boolean) => void;
  recomputeCoastline: () => void;
  recomputeTerrainSymbols: () => void;

  setBorderFillColor: (color: string) => void;
  setBorderStrokeColor: (color: string) => void;
  setBorderStrokeWidth: (width: number) => void;

  addPolylineVertex: (x: number, y: number) => void;
  /** Serbest çizim için: yalnızca son noktadan yeterince uzaksa nokta ekler. */
  extendPolyline: (x: number, y: number) => void;
  removeLastPolylineVertex: () => void;
  /** Poligonu kapatır ve belgeye yazar. Yeterli köşe yoksa false döner. */
  finishRegion: () => boolean;
  cancelPolyline: () => void;
  /** Taslak polyline'ı nehir olarak kaydeder. Yeterli nokta yoksa false döner. */
  finishRiver: () => boolean;
  updateRegion: (id: string, patch: Partial<Omit<BorderRegion, 'id'>>) => void;
  updateRiver: (id: string, patch: Partial<Omit<River, 'id'>>) => void;
  /** Renk her nehirde ayrı saklandığı için, hepsini tek seferde eşitlemek gerekebilir. */
  applyRiverColorToAll: (color: string) => void;
  setRiverStartWidth: (width: number) => void;
  setRiverEndWidth: (width: number) => void;
  setRiverColor: (color: string) => void;
  setBorderTension: (tension: number) => void;
  /** Seçili bölgenin bir köşesini taşır. */
  moveRegionVertex: (id: string, index: number, x: number, y: number) => void;
  /** Verilen konuma yeni bir köşe sokar (kenar ortasına tıklamak için). */
  insertRegionVertex: (id: string, index: number, x: number, y: number) => void;
  /** Köşeyi siler; 3'ten az köşe kalacaksa hiçbir şey yapmaz. */
  removeRegionVertex: (id: string, index: number) => void;

  setActiveIconType: (type: IconType) => void;
  addIcon: (x: number, y: number) => string;
  updateIcon: (id: string, patch: Partial<Omit<MapIcon, 'id'>>) => void;

  setLabelFontSize: (size: number) => void;
  setLabelColor: (color: string) => void;
  setLabelFontStyle: (style: TextLabel['fontStyle']) => void;
  addLabel: (x: number, y: number) => string;
  updateLabel: (id: string, patch: Partial<Omit<TextLabel, 'id'>>) => void;

  select: (selection: Selection | null) => void;
  deleteSelection: () => void;

  beginStroke: (x: number, y: number) => void;
  extendStroke: (x: number, y: number) => void;
  commitStroke: () => void;

  setBaseTerrain: (type: TerrainType) => void;
  setTerrainSoftness: (softness: number) => void;
  setCanvasSize: (width: number, height: number) => void;
  setLayerVisibility: (layer: keyof LayerVisibility, visible: boolean) => void;
  setLayerLock: (layer: keyof LayerLocks, locked: boolean) => void;

  /** Görünüm (zoom/pan). Belgenin parçası değil, geçmişe girmez. */
  view: { scale: number; x: number; y: number };
  setView: (view: { scale: number; x: number; y: number }) => void;
  /** PNG dışa aktarımı sırasında arayüz katmanlarını gizlemek için bayrak. */
  isExporting: boolean;
  setExporting: (exporting: boolean) => void;

  loadProject: (project: MapProject) => void;
  regeneratePaper: () => void;
  clearTerrain: () => void;
  renameProject: (name: string) => void;
}

function touch(project: MapProject): MapProject {
  return { ...project, updatedAt: new Date().toISOString() };
}

export const useMapStore = create<MapStore>()(
  temporal(
    (set, get) => ({
  project: createEmptyProject(),
  draftStroke: null,
  coastline: EMPTY_COASTLINE,
  waterDepth: null,
  terrainSymbols: EMPTY_SYMBOLS,
  draftPolylinePoints: null,
  selection: null,

  activeTool: 'terrain-brush',
  activeTerrain: 'plains',
  brushSize: DEFAULT_BRUSH_SIZE,
  symbolDensity: DEFAULT_SYMBOL_DENSITY,
  symbolScale: DEFAULT_SYMBOL_SCALE,
  hachureSide: 'sea',
  borderFillColor: DEFAULT_BORDER_FILL,
  borderStrokeColor: DEFAULT_BORDER_STROKE,
  borderStrokeWidth: DEFAULT_BORDER_STROKE_WIDTH,
  borderTension: DEFAULT_BORDER_TENSION,
  riverStartWidth: DEFAULT_RIVER_START_WIDTH,
  riverEndWidth: DEFAULT_RIVER_END_WIDTH,
  riverColor: DEFAULT_RIVER_COLOR,
  activeIconType: 'castle',
  labelFontSize: DEFAULT_LABEL_FONT_SIZE,
  labelColor: '#3d2b1f',
  labelFontStyle: 'normal',

  // Araç değişince yarım kalan poligon iptal edilir, seçim de temizlenir.
  setActiveTool: (tool) =>
    set((state) => ({
      activeTool: tool,
      draftPolylinePoints: POLYLINE_TOOLS.includes(tool) ? state.draftPolylinePoints : null,
      selection: tool === 'select' ? state.selection : null,
    })),
  setActiveTerrain: (type) => set({ activeTerrain: type, activeTool: 'terrain-brush' }),
  setBrushSize: (size) => set({ brushSize: size }),
  setSymbolDensity: (density) => set({ symbolDensity: density }),
  setSymbolScale: (scale) => set({ symbolScale: scale }),
  setHachureSide: (side) => set({ hachureSide: side }),
  setBorderFillColor: (color) => set({ borderFillColor: color }),
  setBorderStrokeColor: (color) => set({ borderStrokeColor: color }),
  setBorderStrokeWidth: (width) => set({ borderStrokeWidth: width }),

  addPolylineVertex: (x, y) =>
    set((state) => ({
      draftPolylinePoints: state.draftPolylinePoints ? [...state.draftPolylinePoints, x, y] : [x, y],
    })),

  extendPolyline: (x, y) =>
    set((state) => {
      const points = state.draftPolylinePoints;
      if (!points || points.length < 2) return { draftPolylinePoints: [x, y] };
      const lastX = points[points.length - 2];
      const lastY = points[points.length - 1];
      // Serbest çizimde her fare olayını kaydetmek gereksiz nokta yığar;
      // yumuşatma zaten uygulandığı için bu adım görünürde bir şey kaybettirmiyor.
      if ((x - lastX) ** 2 + (y - lastY) ** 2 < FREEHAND_MIN_STEP ** 2) return {};
      return { draftPolylinePoints: [...points, x, y] };
    }),

  removeLastPolylineVertex: () =>
    set((state) => {
      if (!state.draftPolylinePoints || state.draftPolylinePoints.length <= 2) {
        return { draftPolylinePoints: null };
      }
      return { draftPolylinePoints: state.draftPolylinePoints.slice(0, -2) };
    }),

  finishRegion: () => {
    const {
      draftPolylinePoints,
      project,
      borderFillColor,
      borderStrokeColor,
      borderStrokeWidth,
      borderTension,
    } = get();
    if (!draftPolylinePoints) return false;

    // Çift tıklama ikinci bir köşe de eklemiş olur; üst üste binen son noktaları at.
    const points = [...draftPolylinePoints];
    while (points.length >= 4) {
      const dx = points[points.length - 2] - points[points.length - 4];
      const dy = points[points.length - 1] - points[points.length - 3];
      if (dx * dx + dy * dy > 16) break;
      points.length -= 2;
    }

    if (points.length < MIN_REGION_VERTICES * 2) return false;

    const region: BorderRegion = {
      id: createId(),
      name: `Bölge ${project.borderRegions.length + 1}`,
      points,
      fillColor: borderFillColor,
      strokeColor: borderStrokeColor,
      strokeWidth: borderStrokeWidth,
      tension: borderTension,
    };
    set({
      draftPolylinePoints: null,
      selection: { kind: 'region', id: region.id },
      project: touch({ ...project, borderRegions: [...project.borderRegions, region] }),
    });
    return true;
  },

  cancelPolyline: () => set({ draftPolylinePoints: null }),

  finishRiver: () => {
    const { draftPolylinePoints, project, riverStartWidth, riverEndWidth, riverColor } = get();
    if (!draftPolylinePoints) return false;

    // Bölgelerdeki gibi: çift tıklama fazladan bir nokta bırakır, üst üste binenleri at.
    const points = [...draftPolylinePoints];
    while (points.length >= 4) {
      const dx = points[points.length - 2] - points[points.length - 4];
      const dy = points[points.length - 1] - points[points.length - 3];
      if (dx * dx + dy * dy > 16) break;
      points.length -= 2;
    }
    if (points.length < MIN_RIVER_VERTICES * 2) return false;

    const river: River = {
      id: createId(),
      points,
      startWidth: riverStartWidth,
      endWidth: riverEndWidth,
      color: riverColor,
    };
    set({
      draftPolylinePoints: null,
      selection: { kind: 'river', id: river.id },
      project: touch({ ...project, rivers: [...project.rivers, river] }),
    });
    return true;
  },

  updateRiver: (id, patch) =>
    set((state) => ({
      project: touch({
        ...state.project,
        rivers: state.project.rivers.map((river) =>
          river.id === id ? { ...river, ...patch } : river,
        ),
      }),
    })),

  applyRiverColorToAll: (color) =>
    set((state) => ({
      riverColor: color,
      project: touch({
        ...state.project,
        rivers: state.project.rivers.map((river) => ({ ...river, color })),
      }),
    })),

  setRiverStartWidth: (width) => set({ riverStartWidth: width }),
  setRiverEndWidth: (width) => set({ riverEndWidth: width }),
  setRiverColor: (color) => set({ riverColor: color }),

  updateRegion: (id, patch) =>
    set((state) => ({
      project: touch({
        ...state.project,
        borderRegions: state.project.borderRegions.map((region) =>
          region.id === id ? { ...region, ...patch } : region,
        ),
      }),
    })),

  setBorderTension: (tension) => set({ borderTension: tension }),

  moveRegionVertex: (id, index, x, y) =>
    set((state) => ({
      project: touch({
        ...state.project,
        borderRegions: state.project.borderRegions.map((region) => {
          if (region.id !== id) return region;
          if (index < 0 || index * 2 + 1 >= region.points.length) return region;
          const points = [...region.points];
          points[index * 2] = x;
          points[index * 2 + 1] = y;
          return { ...region, points };
        }),
      }),
    })),

  insertRegionVertex: (id, index, x, y) =>
    set((state) => ({
      project: touch({
        ...state.project,
        borderRegions: state.project.borderRegions.map((region) => {
          if (region.id !== id) return region;
          const points = [...region.points];
          points.splice(index * 2, 0, x, y);
          return { ...region, points };
        }),
      }),
    })),

  removeRegionVertex: (id, index) =>
    set((state) => ({
      project: touch({
        ...state.project,
        borderRegions: state.project.borderRegions.map((region) => {
          if (region.id !== id) return region;
          if (region.points.length / 2 <= MIN_REGION_VERTICES) return region;
          const points = [...region.points];
          points.splice(index * 2, 2);
          return { ...region, points };
        }),
      }),
    })),

  setActiveIconType: (type) => set({ activeIconType: type }),

  addIcon: (x, y) => {
    const { project, activeIconType } = get();
    const icon: MapIcon = {
      id: createId(),
      type: activeIconType,
      x,
      y,
      scale: 1,
      rotation: 0,
    };
    set({
      selection: { kind: 'icon', id: icon.id },
      project: touch({ ...project, icons: [...project.icons, icon] }),
    });
    return icon.id;
  },

  updateIcon: (id, patch) =>
    set((state) => ({
      project: touch({
        ...state.project,
        icons: state.project.icons.map((icon) => (icon.id === id ? { ...icon, ...patch } : icon)),
      }),
    })),

  setLabelFontSize: (size) => set({ labelFontSize: size }),
  setLabelColor: (color) => set({ labelColor: color }),
  setLabelFontStyle: (style) => set({ labelFontStyle: style }),

  addLabel: (x, y) => {
    const { project, labelFontSize, labelColor, labelFontStyle } = get();
    const label: TextLabel = {
      id: createId(),
      text: DEFAULT_LABEL_TEXT,
      x,
      y,
      fontSize: labelFontSize,
      color: labelColor,
      fontStyle: labelFontStyle,
    };
    set({
      selection: { kind: 'label', id: label.id },
      project: touch({ ...project, textLabels: [...project.textLabels, label] }),
    });
    return label.id;
  },

  updateLabel: (id, patch) =>
    set((state) => ({
      project: touch({
        ...state.project,
        textLabels: state.project.textLabels.map((label) =>
          label.id === id ? { ...label, ...patch } : label,
        ),
      }),
    })),

  select: (selection) => set({ selection }),

  deleteSelection: () =>
    set((state) => {
      const { selection, project } = state;
      if (!selection) return {};
      switch (selection.kind) {
        case 'region':
          return {
            selection: null,
            project: touch({
              ...project,
              borderRegions: project.borderRegions.filter((item) => item.id !== selection.id),
            }),
          };
        case 'river':
          return {
            selection: null,
            project: touch({
              ...project,
              rivers: project.rivers.filter((item) => item.id !== selection.id),
            }),
          };
        case 'icon':
          return {
            selection: null,
            project: touch({
              ...project,
              icons: project.icons.filter((item) => item.id !== selection.id),
            }),
          };
        case 'label':
          return {
            selection: null,
            project: touch({
              ...project,
              textLabels: project.textLabels.filter((item) => item.id !== selection.id),
            }),
          };
      }
    }),

  setCoastlineEffectEnabled: (enabled) =>
    set((state) => ({
      project: touch({ ...state.project, coastlineEffectEnabled: enabled }),
      coastline: enabled ? state.coastline : EMPTY_COASTLINE,
    })),

  recomputeCoastline: () => {
    const { project, hachureSide } = get();
    const needsCoastline = project.coastlineEffectEnabled;
    const needsDepth = project.layerVisibility.waterDepth && project.layerVisibility.terrain;
    if (!needsCoastline && !needsDepth) {
      set({ coastline: EMPTY_COASTLINE, waterDepth: null });
      return;
    }

    // Kıyı konturu ve su derinliği aynı kara/su raster'ından türer; bir kez üretilir.
    const raster = rasterizeLand(
      project.terrainStrokes,
      project.canvasWidth,
      project.canvasHeight,
      RASTER_CELL_SIZE,
      project.baseTerrain,
      project.layerVisibility.rivers ? project.rivers : [],
    );

    set({
      coastline: needsCoastline ? computeCoastline(raster, { hachureSide }) : EMPTY_COASTLINE,
      waterDepth: needsDepth ? computeWaterDepth(raster) : null,
    });
  },

  beginStroke: (x, y) => {
    const { activeTool, activeTerrain, brushSize, symbolDensity, symbolScale } = get();
    const isEraser = activeTool === 'eraser';
    const terrain = getTerrain(activeTerrain);
    set({
      draftStroke: {
        id: createId(),
        type: activeTerrain,
        points: [x, y],
        brushSize,
        color: isEraser ? '#000000' : terrain.color,
        symbolDensity: !isEraser && terrain.hasSymbols ? symbolDensity : undefined,
        symbolScale: !isEraser && terrain.hasSymbols ? symbolScale : undefined,
        erase: isEraser || undefined,
      },
    });
  },

  extendStroke: (x, y) => {
    const draft = get().draftStroke;
    if (!draft) return;
    const points = draft.points;
    const lastX = points[points.length - 2];
    const lastY = points[points.length - 1];
    // Gereksiz nokta birikmesini engelle: fırça boyutuna göre minimum adım.
    const minStep = Math.max(1.5, draft.brushSize * 0.12);
    if ((x - lastX) ** 2 + (y - lastY) ** 2 < minStep ** 2) return;
    set({ draftStroke: { ...draft, points: [...points, x, y] } });
  },

  commitStroke: () => {
    const { draftStroke, project } = get();
    if (!draftStroke) return;
    // Tek tıklama (nokta koyma) da geçerli bir darbedir: aynı noktayı iki kez yaz.
    const points =
      draftStroke.points.length >= 4
        ? draftStroke.points
        : [...draftStroke.points, draftStroke.points[0], draftStroke.points[1]];
    set({
      draftStroke: null,
      project: touch({ ...project, terrainStrokes: [...project.terrainStrokes, { ...draftStroke, points }] }),
    });
  },

  recomputeTerrainSymbols: () => {
    set({ terrainSymbols: computeTerrainSymbols(get().project.terrainStrokes) });
  },

  setBaseTerrain: (type) => set((state) => ({ project: touch({ ...state.project, baseTerrain: type }) })),

  setTerrainSoftness: (softness) =>
    set((state) => ({ project: touch({ ...state.project, terrainSoftness: softness }) })),

  // Tuval küçülünce dışarıda kalan içerik silinmez, yalnızca kırpılır: büyütünce geri gelir.
  setCanvasSize: (width, height) =>
    set((state) => ({
      project: touch({
        ...state.project,
        canvasWidth: clampCanvasSize(width),
        canvasHeight: clampCanvasSize(height),
      }),
    })),

  setLayerVisibility: (layer, visible) =>
    set((state) => ({
      project: touch({
        ...state.project,
        layerVisibility: { ...state.project.layerVisibility, [layer]: visible },
      }),
    })),

  setLayerLock: (layer, locked) =>
    set((state) => ({
      selection: locked ? null : state.selection,
      project: touch({
        ...state.project,
        layerLocks: { ...state.project.layerLocks, [layer]: locked },
      }),
    })),

  view: { scale: 1, x: 0, y: 0 },
  setView: (view) => set({ view }),
  isExporting: false,
  setExporting: (exporting) => set({ isExporting: exporting }),

  loadProject: (project) =>
    set({
      project,
      draftStroke: null,
      draftPolylinePoints: null,
      selection: null,
      coastline: EMPTY_COASTLINE,
      waterDepth: null,
      terrainSymbols: EMPTY_SYMBOLS,
    }),

  regeneratePaper: () =>
    set((state) => ({
      project: touch({ ...state.project, paperSeed: Math.floor(Math.random() * 1_000_000) }),
    })),

  clearTerrain: () =>
    set((state) => ({
      draftStroke: null,
      coastline: EMPTY_COASTLINE,
      waterDepth: null,
      terrainSymbols: EMPTY_SYMBOLS,
      project: touch({ ...state.project, terrainStrokes: [] }),
    })),

      renameProject: (name) => set((state) => ({ project: touch({ ...state.project, name }) })),
    }),
    {
      // Geçmiş yalnızca belgeyi izler: türetilmiş katmanlar, seçim, araç ayarları
      // ve görünüm geri alma adımı oluşturmaz.
      partialize: (state) => ({ project: state.project }),
      equality: projectsAreEqual,
      limit: HISTORY_LIMIT,
      handleSet: (handleSet) => debounceKeepingFirstArgs(handleSet, HISTORY_DEBOUNCE_MS),
    },
  ),
);

/** Geçmiş API'si: undo/redo/clear ve past/future yığınları. */
export const useHistoryStore = useMapStore.temporal;

/**
 * Belgeyi tamamen değiştirir (içe aktarma / taslak geri yükleme) ve geçmişi sıfırlar.
 * Takip önce duraklatılır, sonra debounce penceresi geçince temizlenip yeniden açılır —
 * aksi halde bekleyen bir geçmiş kaydı temizlikten sonra düşer ve "geri al" içe
 * aktarmadan önceki belgeye dönerdi.
 */
export function replaceProject(project: MapProject): void {
  useMapStore.temporal.getState().pause();
  useMapStore.getState().loadProject(project);
  setTimeout(() => {
    const history = useMapStore.temporal.getState();
    history.clear();
    history.resume();
  }, HISTORY_DEBOUNCE_MS + 50);
}

/**
 * Sıfırdan boş bir haritaya geçer: her şey varsayılana döner, kâğıt yeni bir doku alır.
 *
 * localStorage taslağı da hemen silinir — aksi halde otomatik kayıt yeni boş belgeyi
 * yazana kadarki kısa aralıkta sayfa yenilenirse eski harita geri yüklenirdi.
 */
export function startNewProject(): void {
  replaceProject(createEmptyProject(Math.floor(Math.random() * 1_000_000)));
  clearDraft();
}
