import type { IconType } from '@/lib/types/map.types';

export interface IconDefinition {
  type: IconType;
  /** Kullanıcıya gösterilen ad (Türkçe) */
  label: string;
  src: string;
  /** scale = 1 iken harita px cinsinden çizim genişliği */
  baseSize: number;
}

export const ICON_LIBRARY: readonly IconDefinition[] = [
  { type: 'castle', label: 'Kale', src: '/icons/castle.svg', baseSize: 46 },
  { type: 'city', label: 'Şehir', src: '/icons/city.svg', baseSize: 44 },
  { type: 'village', label: 'Köy', src: '/icons/village.svg', baseSize: 36 },
  { type: 'port', label: 'Liman', src: '/icons/port.svg', baseSize: 36 },
  { type: 'mountain-peak', label: 'Zirve', src: '/icons/mountain-peak.svg', baseSize: 44 },
  { type: 'forest', label: 'Koru', src: '/icons/forest.svg', baseSize: 42 },
  { type: 'ruins', label: 'Harabe', src: '/icons/ruins.svg', baseSize: 40 },
];

const ICON_BY_TYPE = new Map<IconType, IconDefinition>(ICON_LIBRARY.map((icon) => [icon.type, icon]));

export function getIconDefinition(type: IconType): IconDefinition {
  const found = ICON_BY_TYPE.get(type);
  if (!found) throw new Error(`Bilinmeyen ikon tipi: ${type}`);
  return found;
}

export const ICON_SCALE_MIN = 0.3;
export const ICON_SCALE_MAX = 4;
