import { describe, expect, it } from 'vitest';
import { MapImportError, importFromJSON, normalizeProject } from '@/lib/export/importFromJSON';
import { projectToJSON } from '@/lib/export/exportToJSON';

describe('normalizeProject — bozuk girdiler', () => {
  it('geçersiz JSON, null ve dizi için anlamlı hata verir', () => {
    expect(() => importFromJSON('{bu json degil')).toThrow(MapImportError);
    expect(() => normalizeProject(null)).toThrow(MapImportError);
    expect(() => normalizeProject([1, 2, 3])).toThrow(MapImportError);
  });

  it('boş nesneyi tam varsayılan bir projeye tamamlar', () => {
    const project = normalizeProject({});

    expect(project.canvasWidth).toBe(1600);
    expect(project.canvasHeight).toBe(1000);
    expect(project.baseTerrain).toBe('ocean');
    expect(project.terrainStrokes).toHaveLength(0);
    expect(project.icons).toHaveLength(0);
    expect(project.rivers).toHaveLength(0);
    // Katman anahtarlarının tamamı dolmalı, yoksa arayüz undefined okur
    expect(Object.keys(project.layerVisibility).sort()).toEqual([
      'borders',
      'coastlineEffects',
      'icons',
      'labels',
      'rivers',
      'terrain',
      'terrainSymbols',
      'waterDepth',
    ]);
    expect(Object.keys(project.layerLocks).sort()).toEqual([
      'borders',
      'icons',
      'labels',
      'rivers',
      'terrain',
    ]);
  });

  it('bozuk kayıtları atar, sağlamları korur', () => {
    const project = normalizeProject({
      terrainStrokes: [
        { id: 'a', type: 'plains', points: [1, 2, 3, 4], brushSize: 10, color: '#fff' },
        { id: 'b', type: 'UYDURMA', points: [5, 6, 7, 8], brushSize: 10, color: '#fff' },
        { id: 'c', type: 'ocean', points: [9] }, // tek sayıda koordinat
        { id: 'd', type: 'ocean', points: 'dizi degil' },
        null,
      ],
      icons: [
        { id: 'i1', type: 'castle', x: 5, y: 6, scale: 2, rotation: 45 },
        { id: 'i2', type: 'ejderha', x: 1, y: 1 },
      ],
      borderRegions: [
        { id: 'r1', name: 'X', points: [0, 0, 10, 0, 10, 10], strokeWidth: 2 },
        { id: 'r2', points: [0, 0, 1, 1] }, // 3 köşeden az
      ],
      textLabels: [{ id: 'l1', text: 'Ova', x: 1, y: 2, fontStyle: 'kalin' }],
    });

    expect(project.terrainStrokes).toHaveLength(2);
    expect(project.terrainStrokes[1].type).toBe('plains');
    expect(project.icons).toHaveLength(1);
    expect(project.icons[0].scale).toBe(2);
    expect(project.icons[0].rotation).toBe(45);
    expect(project.borderRegions).toHaveLength(1);
    expect(project.textLabels[0].fontStyle).toBe('normal');
  });
});

describe('normalizeProject — tam tur', () => {
  it('dışa aktarılan proje aynen geri okunur', () => {
    const original = normalizeProject({
      name: 'Kıta 36',
      canvasWidth: 2000,
      canvasHeight: 1200,
      terrainStrokes: [
        {
          id: 's',
          type: 'mountain',
          points: [1, 2, 3, 4],
          brushSize: 40,
          color: '#d8cdb8',
          symbolDensity: 7,
          symbolScale: 1.5,
        },
      ],
      icons: [{ id: 'i', type: 'port', x: 10, y: 20, scale: 1.2, rotation: -30 }],
      textLabels: [
        { id: 'l', text: 'Batı Denizi', x: 3, y: 4, fontSize: 30, color: '#3d2b1f', fontStyle: 'italic', curve: -60 },
      ],
      borderRegions: [
        {
          id: 'r',
          name: 'Kuzey',
          points: [0, 0, 5, 0, 5, 5],
          fillColor: '#4f6675',
          strokeColor: '#3d2b1f',
          strokeWidth: 3,
          tension: 0.4,
        },
      ],
      layerVisibility: {
        terrain: true,
        waterDepth: false,
        coastlineEffects: false,
        terrainSymbols: true,
        borders: true,
        icons: true,
        labels: false,
      },
      layerLocks: { terrain: false, borders: true, icons: false, labels: false },
      paperSeed: 12345,
      terrainSoftness: 14,
      coastlineEffectEnabled: false,
    });

    const roundTripped = importFromJSON(projectToJSON(original));

    // updatedAt her içe aktarımda tazelenir, karşılaştırmadan çıkarılır.
    const withoutTimestamp = (project: typeof original) => ({ ...project, updatedAt: '' });
    expect(withoutTimestamp(roundTripped)).toEqual(withoutTimestamp(original));

    // Tek tek kritik alanlar
    expect(roundTripped.terrainStrokes[0].symbolScale).toBe(1.5);
    expect(roundTripped.textLabels[0].text).toBe('Batı Denizi');
    expect(roundTripped.textLabels[0].curve).toBe(-60);
    expect(roundTripped.borderRegions[0].tension).toBe(0.4);
    expect(roundTripped.layerLocks.borders).toBe(true);
    expect(roundTripped.layerVisibility.waterDepth).toBe(false);
    expect(roundTripped.coastlineEffectEnabled).toBe(false);
    expect(roundTripped.terrainSoftness).toBe(14);
  });

  it('koordinatları yuvarlar ama ölçek/kavis gibi değerlere dokunmaz', () => {
    const project = normalizeProject({
      terrainStrokes: [
        {
          id: 's',
          type: 'plains',
          points: [12.3456789, 98.7654321, 300.05, 400.04],
          brushSize: 40,
          color: '#c2a878',
          symbolScale: 1.234567,
        },
      ],
      icons: [{ id: 'i', type: 'castle', x: 10.987654, y: 20.123456, scale: 1.777, rotation: 33.333 }],
      borderRegions: [
        { id: 'r', name: 'A', points: [0.11, 0.19, 10.55, 0.04, 10.02, 10.06], tension: 0.35 },
      ],
    });

    const roundTripped = importFromJSON(projectToJSON(project));

    // Konum verisi 0.1 hassasiyetine iner
    expect(roundTripped.terrainStrokes[0].points).toEqual([12.3, 98.8, 300.1, 400]);
    expect(roundTripped.borderRegions[0].points).toEqual([0.1, 0.2, 10.6, 0, 10, 10.1]);
    expect(roundTripped.icons[0].x).toBe(11);
    expect(roundTripped.icons[0].y).toBe(20.1);

    // Konum olmayan değerler tam korunur
    expect(roundTripped.terrainStrokes[0].symbolScale).toBe(1.234567);
    expect(roundTripped.icons[0].scale).toBe(1.777);
    expect(roundTripped.icons[0].rotation).toBe(33.333);
    expect(roundTripped.borderRegions[0].tension).toBe(0.35);
  });

  it('kompakt JSON üretir — nokta dizileri satırlara bölünmez', () => {
    const project = normalizeProject({
      terrainStrokes: [
        { id: 's', type: 'plains', points: [1, 2, 3, 4], brushSize: 40, color: '#c2a878' },
      ],
    });
    const json = projectToJSON(project);

    // Girintili olsaydı her sayı ayrı satıra düşer ve boyut katlanırdı.
    expect(json).not.toContain('\n');
    expect(json).toContain('"points":[1,2,3,4]');
  });

  it('hem sarmalanmış hem düz formatı okur', () => {
    expect(importFromJSON(JSON.stringify({ version: 1, project: { name: 'A' } })).name).toBe('A');
    expect(importFromJSON(JSON.stringify({ name: 'A' })).name).toBe('A');
  });
});
