import type { TerrainType } from '@/lib/types/map.types';

/** Eskimiş harita / korsan haritası paleti — parlak veya pastel renk yok. */
export const PALETTE = {
  parchment: '#e8d9b0',
  ink: '#3d2b1f',
} as const;

export interface TerrainDefinition {
  type: TerrainType;
  /** Kullanıcıya gösterilen ad (Türkçe) */
  label: string;
  color: string;
  /** Bu arazi tipi kara mı sayılır? (kıyı şeridi efekti için) */
  isLand: boolean;
  /** Üzerine otomatik line-art sembol dağıtılır mı? */
  hasSymbols: boolean;
}

export const TERRAIN_TYPES: readonly TerrainDefinition[] = [
  { type: 'ocean', label: 'Okyanus', color: '#8fa39c', isLand: false, hasSymbols: false },
  { type: 'plains', label: 'Ova', color: '#c2a878', isLand: true, hasSymbols: false },
  { type: 'forest', label: 'Orman', color: '#cdd0a8', isLand: true, hasSymbols: true },
  { type: 'mountain', label: 'Dağ', color: '#d8cdb8', isLand: true, hasSymbols: true },
  { type: 'desert', label: 'Çöl', color: '#d9c396', isLand: true, hasSymbols: false },
  { type: 'snow', label: 'Kar', color: '#f0e6cc', isLand: true, hasSymbols: false },
] as const;

const TERRAIN_BY_TYPE = new Map<TerrainType, TerrainDefinition>(
  TERRAIN_TYPES.map((t) => [t.type, t]),
);

export function getTerrain(type: TerrainType): TerrainDefinition {
  const found = TERRAIN_BY_TYPE.get(type);
  if (!found) throw new Error(`Bilinmeyen arazi tipi: ${type}`);
  return found;
}

export const BRUSH_SIZE_MIN = 4;
export const BRUSH_SIZE_MAX = 200;
export const DEFAULT_BRUSH_SIZE = 48;

export const SYMBOL_DENSITY_MIN = 1;
export const SYMBOL_DENSITY_MAX = 10;
export const DEFAULT_SYMBOL_DENSITY = 5;

/** Arazi tipleri arasındaki geçiş yumuşaklığı (harita px). */
export const TERRAIN_SOFTNESS_MIN = 0;
export const TERRAIN_SOFTNESS_MAX = 30;
export const DEFAULT_TERRAIN_SOFTNESS = 8;

export const SYMBOL_SCALE_MIN = 0.4;
export const SYMBOL_SCALE_MAX = 2.5;
export const SYMBOL_SCALE_STEP = 0.1;
export const DEFAULT_SYMBOL_SCALE = 1;
