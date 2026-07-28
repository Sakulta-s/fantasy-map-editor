import type {
  BorderRegion,
  IconType,
  MapIcon,
  MapProject,
  River,
  TerrainStroke,
  TerrainType,
  TextLabel,
} from '@/lib/types/map.types';
import { TERRAIN_TYPES } from '@/lib/constants/terrainTypes';
import { ICON_LIBRARY } from '@/lib/constants/iconLibrary';
import { clampCanvasSize } from '@/lib/constants/canvasSizes';
import { DEFAULT_RIVER_COLOR } from '@/lib/effects/riverGeometry';

const TERRAIN_SET = new Set<string>(TERRAIN_TYPES.map((terrain) => terrain.type));
const ICON_SET = new Set<string>(ICON_LIBRARY.map((icon) => icon.type));
const FONT_STYLES = new Set<string>(['normal', 'bold', 'italic']);
const STROKE_STYLES = new Set<string>(['solid', 'dashed', 'dotted']);

export class MapImportError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is number => typeof entry === 'number' && Number.isFinite(entry));
}

function asTerrainType(value: unknown, fallback: TerrainType): TerrainType {
  return typeof value === 'string' && TERRAIN_SET.has(value) ? (value as TerrainType) : fallback;
}

function makeId(prefix: string, index: number): string {
  return `${prefix}-${index}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeStrokes(value: unknown): TerrainStroke[] {
  if (!Array.isArray(value)) return [];
  const strokes: TerrainStroke[] = [];
  value.forEach((raw, index) => {
    if (!isRecord(raw)) return;
    const points = asNumberArray(raw.points);
    if (points.length < 2 || points.length % 2 !== 0) return;
    const type = asTerrainType(raw.type, 'plains');
    strokes.push({
      id: asString(raw.id, makeId('stroke', index)),
      type,
      points,
      brushSize: Math.max(1, asNumber(raw.brushSize, 32)),
      color: asString(raw.color, '#c2a878'),
      symbolDensity: typeof raw.symbolDensity === 'number' ? raw.symbolDensity : undefined,
      symbolScale: typeof raw.symbolScale === 'number' ? raw.symbolScale : undefined,
      erase: raw.erase === true ? true : undefined,
    });
  });
  return strokes;
}

function normalizeRegions(value: unknown): BorderRegion[] {
  if (!Array.isArray(value)) return [];
  const regions: BorderRegion[] = [];
  value.forEach((raw, index) => {
    if (!isRecord(raw)) return;
    const points = asNumberArray(raw.points);
    if (points.length < 6 || points.length % 2 !== 0) return;
    regions.push({
      id: asString(raw.id, makeId('region', index)),
      name: asString(raw.name, `Bölge ${index + 1}`),
      points,
      fillColor: asString(raw.fillColor, '#a8543f'),
      strokeColor: asString(raw.strokeColor, '#3d2b1f'),
      strokeWidth: Math.max(0.1, asNumber(raw.strokeWidth, 2.5)),
      tension: typeof raw.tension === 'number' && Number.isFinite(raw.tension) ? raw.tension : undefined,
      strokeStyle:
        typeof raw.strokeStyle === 'string' && STROKE_STYLES.has(raw.strokeStyle)
          ? (raw.strokeStyle as BorderRegion['strokeStyle'])
          : undefined,
      showName: typeof raw.showName === 'boolean' ? raw.showName : undefined,
      nameFontSize:
        typeof raw.nameFontSize === 'number' && Number.isFinite(raw.nameFontSize)
          ? Math.max(1, raw.nameFontSize)
          : undefined,
    });
  });
  return regions;
}

function normalizeRivers(value: unknown): River[] {
  if (!Array.isArray(value)) return [];
  const rivers: River[] = [];
  value.forEach((raw, index) => {
    if (!isRecord(raw)) return;
    const points = asNumberArray(raw.points);
    if (points.length < 4 || points.length % 2 !== 0) return;
    rivers.push({
      id: asString(raw.id, makeId('river', index)),
      points,
      startWidth: Math.max(0.5, asNumber(raw.startWidth, 5)),
      endWidth: Math.max(0.5, asNumber(raw.endWidth, 20)),
      color: asString(raw.color, DEFAULT_RIVER_COLOR),
    });
  });
  return rivers;
}

function normalizeIcons(value: unknown): MapIcon[] {
  if (!Array.isArray(value)) return [];
  const icons: MapIcon[] = [];
  value.forEach((raw, index) => {
    if (!isRecord(raw)) return;
    if (typeof raw.type !== 'string' || !ICON_SET.has(raw.type)) return;
    icons.push({
      id: asString(raw.id, makeId('icon', index)),
      type: raw.type as IconType,
      x: asNumber(raw.x, 0),
      y: asNumber(raw.y, 0),
      scale: Math.max(0.05, asNumber(raw.scale, 1)),
      rotation: asNumber(raw.rotation, 0),
    });
  });
  return icons;
}

function normalizeLabels(value: unknown): TextLabel[] {
  if (!Array.isArray(value)) return [];
  const labels: TextLabel[] = [];
  value.forEach((raw, index) => {
    if (!isRecord(raw)) return;
    const style = asString(raw.fontStyle, 'normal');
    labels.push({
      id: asString(raw.id, makeId('label', index)),
      text: asString(raw.text, ''),
      x: asNumber(raw.x, 0),
      y: asNumber(raw.y, 0),
      fontSize: Math.max(1, asNumber(raw.fontSize, 22)),
      color: asString(raw.color, '#3d2b1f'),
      fontStyle: (FONT_STYLES.has(style) ? style : 'normal') as TextLabel['fontStyle'],
      curve: typeof raw.curve === 'number' && Number.isFinite(raw.curve) ? raw.curve : undefined,
    });
  });
  return labels;
}

/**
 * Dışarıdan gelen JSON'u güvenli bir MapProject'e çevirir.
 * Eksik alanlar varsayılanla doldurulur, tanınmayan/bozuk kayıtlar atılır —
 * eski sürüm dosyaları da böylece açılabilir.
 */
export function normalizeProject(raw: unknown): MapProject {
  const source = isRecord(raw) && isRecord(raw.project) ? raw.project : raw;
  if (!isRecord(source)) throw new MapImportError('Dosya bir harita projesi içermiyor.');

  const visibility = isRecord(source.layerVisibility) ? source.layerVisibility : {};
  const locks = isRecord(source.layerLocks) ? source.layerLocks : {};
  const now = new Date().toISOString();

  return {
    id: asString(source.id, 'imported'),
    name: asString(source.name, 'İçe Aktarılan Harita'),
    canvasWidth: clampCanvasSize(asNumber(source.canvasWidth, 1600)),
    canvasHeight: clampCanvasSize(asNumber(source.canvasHeight, 1000)),
    baseTerrain: asTerrainType(source.baseTerrain, 'ocean'),
    terrainStrokes: normalizeStrokes(source.terrainStrokes),
    rivers: normalizeRivers(source.rivers),
    borderRegions: normalizeRegions(source.borderRegions),
    icons: normalizeIcons(source.icons),
    textLabels: normalizeLabels(source.textLabels),
    layerVisibility: {
      terrain: asBoolean(visibility.terrain, true),
      rivers: asBoolean(visibility.rivers, true),
      waterDepth: asBoolean(visibility.waterDepth, true),
      coastlineEffects: asBoolean(visibility.coastlineEffects, true),
      terrainSymbols: asBoolean(visibility.terrainSymbols, true),
      borders: asBoolean(visibility.borders, true),
      icons: asBoolean(visibility.icons, true),
      labels: asBoolean(visibility.labels, true),
    },
    layerLocks: {
      terrain: asBoolean(locks.terrain, false),
      rivers: asBoolean(locks.rivers, false),
      borders: asBoolean(locks.borders, false),
      icons: asBoolean(locks.icons, false),
      labels: asBoolean(locks.labels, false),
    },
    paperSeed: asNumber(source.paperSeed, 20260727),
    terrainSoftness: Math.max(0, asNumber(source.terrainSoftness, 8)),
    coastlineEffectEnabled: asBoolean(source.coastlineEffectEnabled, true),
    createdAt: asString(source.createdAt, now),
    updatedAt: now,
  };
}

export function importFromJSON(text: string): MapProject {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new MapImportError('Dosya geçerli bir JSON değil.');
  }
  return normalizeProject(parsed);
}

export function readProjectFile(file: File): Promise<MapProject> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        resolve(importFromJSON(String(reader.result)));
      } catch (error) {
        reject(error instanceof Error ? error : new MapImportError('Dosya okunamadı.'));
      }
    };
    reader.onerror = () => reject(new MapImportError('Dosya okunamadı.'));
    reader.readAsText(file);
  });
}
