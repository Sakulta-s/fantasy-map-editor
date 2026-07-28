import type { MapProject } from '@/lib/types/map.types';

/** Dışa aktarılan dosyanın şema sürümü — ileride göç gerekirse buradan bakılır. */
export const MAP_FILE_VERSION = 1;

export interface MapFile {
  version: number;
  project: MapProject;
}

/**
 * Koordinatların saklanacağı ondalık basamak sayısı.
 * 0.1 harita px, en yüksek yakınlaştırmada bile gözle ayırt edilemez; buna karşılık
 * ham float (723.4567890123456 -> 17 karakter) yerine 723.5 (5 karakter) yazmak
 * dosya boyutunu üçte birine indiriyor.
 */
const COORDINATE_DECIMALS = 1;

function roundCoordinate(value: number): number {
  const factor = 10 ** COORDINATE_DECIMALS;
  return Math.round(value * factor) / factor;
}

function roundPoints(points: number[]): number[] {
  return points.map(roundCoordinate);
}

/**
 * Belgeyi saklamaya hazırlar: koordinatları yuvarlar.
 * Yalnızca konum verisi yuvarlanır — ölçek, kavis, gerilim gibi değerlere dokunulmaz,
 * onlarda küsurat anlamlı.
 */
function compactProject(project: MapProject): MapProject {
  return {
    ...project,
    terrainStrokes: project.terrainStrokes.map((stroke) => ({
      ...stroke,
      points: roundPoints(stroke.points),
    })),
    rivers: project.rivers.map((river) => ({ ...river, points: roundPoints(river.points) })),
    borderRegions: project.borderRegions.map((region) => ({
      ...region,
      points: roundPoints(region.points),
    })),
    icons: project.icons.map((icon) => ({
      ...icon,
      x: roundCoordinate(icon.x),
      y: roundCoordinate(icon.y),
    })),
    textLabels: project.textLabels.map((label) => ({
      ...label,
      x: roundCoordinate(label.x),
      y: roundCoordinate(label.y),
    })),
  };
}

/**
 * Girintisiz (kompakt) JSON üretir.
 *
 * `JSON.stringify(..., null, 2)` nokta dizilerindeki her sayıyı ayrı satıra yazdığı için
 * büyük haritalarda çıktıyı ~1.6 katına şişiriyordu; yuvarlama ile birlikte toplam
 * kazanç ~5 kat. Bu, ağır bir haritanın localStorage kotasına sığıp sığmamasını belirliyor.
 */
export function projectToJSON(project: MapProject): string {
  const file: MapFile = { version: MAP_FILE_VERSION, project: compactProject(project) };
  return JSON.stringify(file);
}

function slugify(name: string): string {
  const normalized = name
    .trim()
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'harita';
}

export function downloadBlob(content: BlobPart, fileName: string, mimeType: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function exportToJSON(project: MapProject): void {
  downloadBlob(projectToJSON(project), `${slugify(project.name)}.json`, 'application/json');
}

export function mapFileName(project: MapProject, extension: string): string {
  return `${slugify(project.name)}.${extension}`;
}
