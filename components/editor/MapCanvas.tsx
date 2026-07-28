'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Circle, Image as KonvaImage, Layer, Rect, Stage } from 'react-konva';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { MIN_REGION_VERTICES, useMapStore } from '@/lib/store/mapStore';
import { loadPaperTexture } from '@/lib/texture/paperTexture';
import { getTerrain, PALETTE } from '@/lib/constants/terrainTypes';
import CoastlineEffect from '@/components/editor/CoastlineEffect';
import TerrainLayer from '@/components/editor/TerrainLayer';
import TerrainSymbols from '@/components/editor/TerrainSymbols';
import BorderTool, { REGION_SNAP_RADIUS } from '@/components/tools/BorderTool';
import RiverTool from '@/components/tools/RiverTool';
import IconPlacer, { useIconImages } from '@/components/tools/IconPlacer';
import TextLabelTool from '@/components/tools/TextLabelTool';
import { LABEL_FONT_FAMILY } from '@/lib/text/curvedText';
import { exportStageToPNG } from '@/lib/export/exportToPNG';
import { RASTER_CELL_SIZE } from '@/lib/effects/terrainRaster';
import { FIT_TO_SCREEN_EVENT } from '@/lib/viewEvents';

const VIEW_PADDING = 48;
/** Fırça darbesi bittikten sonra türetilmiş katmanların yeniden hesaplanma gecikmesi. */
const DERIVED_DEBOUNCE_MS = 150;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 8;
const ZOOM_STEP = 1.08;

interface Viewport {
  width: number;
  height: number;
}

function useContainerSize(): [React.RefObject<HTMLDivElement | null>, Viewport] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<Viewport>({ width: 0, height: 0 });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box) setSize({ width: box.width, height: box.height });
    });
    observer.observe(element);
    setSize({ width: element.clientWidth, height: element.clientHeight });
    return () => observer.disconnect();
  }, []);

  return [ref, size];
}

export default function MapCanvas() {
  const project = useMapStore((s) => s.project);
  const draftStroke = useMapStore((s) => s.draftStroke);
  const brushSize = useMapStore((s) => s.brushSize);
  const activeTool = useMapStore((s) => s.activeTool);
  const beginStroke = useMapStore((s) => s.beginStroke);
  const extendStroke = useMapStore((s) => s.extendStroke);
  const commitStroke = useMapStore((s) => s.commitStroke);
  const coastline = useMapStore((s) => s.coastline);
  const waterDepth = useMapStore((s) => s.waterDepth);
  const hachureSide = useMapStore((s) => s.hachureSide);
  const recomputeCoastline = useMapStore((s) => s.recomputeCoastline);
  const terrainSymbols = useMapStore((s) => s.terrainSymbols);
  const recomputeTerrainSymbols = useMapStore((s) => s.recomputeTerrainSymbols);
  const draftPolylinePoints = useMapStore((s) => s.draftPolylinePoints);
  const addPolylineVertex = useMapStore((s) => s.addPolylineVertex);
  const extendPolyline = useMapStore((s) => s.extendPolyline);
  const removeLastPolylineVertex = useMapStore((s) => s.removeLastPolylineVertex);
  const finishRegion = useMapStore((s) => s.finishRegion);
  const finishRiver = useMapStore((s) => s.finishRiver);
  const cancelPolyline = useMapStore((s) => s.cancelPolyline);
  const riverStartWidth = useMapStore((s) => s.riverStartWidth);
  const riverEndWidth = useMapStore((s) => s.riverEndWidth);
  const riverColor = useMapStore((s) => s.riverColor);
  const borderTension = useMapStore((s) => s.borderTension);
  const moveRegionVertex = useMapStore((s) => s.moveRegionVertex);
  const insertRegionVertex = useMapStore((s) => s.insertRegionVertex);
  const removeRegionVertex = useMapStore((s) => s.removeRegionVertex);
  const selection = useMapStore((s) => s.selection);
  const select = useMapStore((s) => s.select);
  const deleteSelection = useMapStore((s) => s.deleteSelection);
  const addIcon = useMapStore((s) => s.addIcon);
  const updateIcon = useMapStore((s) => s.updateIcon);
  const addLabel = useMapStore((s) => s.addLabel);
  const updateLabel = useMapStore((s) => s.updateLabel);
  const view = useMapStore((s) => s.view);
  const setView = useMapStore((s) => s.setView);
  const isExporting = useMapStore((s) => s.isExporting);
  const setExporting = useMapStore((s) => s.setExporting);

  const {
    canvasWidth,
    canvasHeight,
    paperSeed,
    layerVisibility,
    layerLocks,
    coastlineEffectEnabled,
    baseTerrain,
    terrainSoftness,
  } = project;

  const [containerRef, viewport] = useContainerSize();
  const stageRef = useRef<Konva.Stage | null>(null);
  const isDrawingRef = useRef(false);
  const isDrawingRiverRef = useRef(false);
  const isPanningRef = useRef(false);
  const panOriginRef = useRef({ pointerX: 0, pointerY: 0, viewX: 0, viewY: 0 });
  const spaceHeldRef = useRef(false);
  const didFitRef = useRef(false);
  const [paper, setPaper] = useState<HTMLImageElement | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const iconImages = useIconImages();

  const isPaintTool = activeTool === 'terrain-brush' || activeTool === 'eraser';
  const canPaint = isPaintTool && !layerLocks.terrain;

  /** İkon ve etiketler tuvalin dışına taşamaz — hem yerleştirmede hem sürüklemede. */
  const clampToCanvas = useCallback(
    (position: { x: number; y: number }) => ({
      x: Math.min(canvasWidth, Math.max(0, position.x)),
      y: Math.min(canvasHeight, Math.max(0, position.y)),
    }),
    [canvasWidth, canvasHeight],
  );

  /** Konva sürükleme sınırı ekran koordinatlarında çalışır; harita uzayına çevirip kısıtlıyoruz. */
  const dragBoundToCanvas = useCallback(
    (position: { x: number; y: number }) => {
      const mapPoint = clampToCanvas({
        x: (position.x - view.x) / view.scale,
        y: (position.y - view.y) / view.scale,
      });
      return {
        x: mapPoint.x * view.scale + view.x,
        y: mapPoint.y * view.scale + view.y,
      };
    },
    [clampToCanvas, view],
  );

  const isInsideCanvas = useCallback(
    (position: { x: number; y: number }) =>
      position.x >= 0 && position.y >= 0 && position.x <= canvasWidth && position.y <= canvasHeight,
    [canvasWidth, canvasHeight],
  );

  const selectedRegionId = selection?.kind === 'region' ? selection.id : null;
  const selectedRiverId = selection?.kind === 'river' ? selection.id : null;
  const selectedIconId = selection?.kind === 'icon' ? selection.id : null;
  const selectedLabelId = selection?.kind === 'label' ? selection.id : null;
  const editingLabel = project.textLabels.find((label) => label.id === editingLabelId) ?? null;

  useEffect(() => {
    let cancelled = false;
    loadPaperTexture({ width: canvasWidth, height: canvasHeight, seed: paperSeed })
      .then((image) => {
        if (!cancelled) setPaper(image);
      })
      .catch((error: unknown) => {
        console.error(error);
      });
    return () => {
      cancelled = true;
    };
  }, [canvasWidth, canvasHeight, paperSeed]);

  // Kıyı efekti ve arazi sembolleri türetilmiş veridir: darbe tamamlandığında
  // (terrainStrokes değiştiğinde) debounce ile yeniden hesaplanır, çizim sırasında değil.
  const terrainStrokes = project.terrainStrokes;
  const rivers = project.rivers;
  useEffect(() => {
    const timer = window.setTimeout(recomputeCoastline, DERIVED_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [
    terrainStrokes,
    rivers,
    coastlineEffectEnabled,
    hachureSide,
    baseTerrain,
    canvasWidth,
    canvasHeight,
    recomputeCoastline,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(recomputeTerrainSymbols, DERIVED_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [terrainStrokes, recomputeTerrainSymbols]);

  const fitToScreen = useCallback(() => {
    if (viewport.width === 0 || viewport.height === 0) return;
    const scale = Math.min(
      (viewport.width - VIEW_PADDING * 2) / canvasWidth,
      (viewport.height - VIEW_PADDING * 2) / canvasHeight,
      1,
    );
    setView({
      scale,
      x: (viewport.width - canvasWidth * scale) / 2,
      y: (viewport.height - canvasHeight * scale) / 2,
    });
  }, [viewport, canvasWidth, canvasHeight, setView]);

  // İlk ölçümde haritayı ekrana sığdır; sonrasında görünümü kullanıcı yönetir.
  useEffect(() => {
    if (didFitRef.current || viewport.width === 0) return;
    didFitRef.current = true;
    fitToScreen();
  }, [viewport.width, fitToScreen]);

  useEffect(() => {
    const handler = () => fitToScreen();
    window.addEventListener(FIT_TO_SCREEN_EVENT, handler);
    return () => window.removeEventListener(FIT_TO_SCREEN_EVENT, handler);
  }, [fitToScreen]);

  const pointerPosition = useCallback((): { x: number; y: number } | null => {
    const stage = stageRef.current;
    if (!stage) return null;
    return stage.getRelativePointerPosition();
  }, []);

  const handleWheel = useCallback(
    (event: KonvaEventObject<WheelEvent>) => {
      event.evt.preventDefault();
      const stage = stageRef.current;
      if (!stage) return;
      const pointer = stage.getPointerPosition();
      if (!pointer) return;

      const direction = event.evt.deltaY > 0 ? 1 / ZOOM_STEP : ZOOM_STEP;
      const nextScale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.scale * direction));
      if (nextScale === view.scale) return;

      // İmlecin altındaki harita noktası sabit kalsın.
      const mapX = (pointer.x - view.x) / view.scale;
      const mapY = (pointer.y - view.y) / view.scale;
      setView({
        scale: nextScale,
        x: pointer.x - mapX * nextScale,
        y: pointer.y - mapY * nextScale,
      });
    },
    [view, setView],
  );

  const handlePointerDown = useCallback(
    (event: KonvaEventObject<PointerEvent>) => {
      const stage = stageRef.current;
      const screen = stage?.getPointerPosition();

      // Orta tuş veya space basılıyken kaydırma — araçtan bağımsız.
      if (screen && (event.evt.button === 1 || spaceHeldRef.current)) {
        event.evt.preventDefault();
        isPanningRef.current = true;
        setIsPanning(true);
        panOriginRef.current = {
          pointerX: screen.x,
          pointerY: screen.y,
          viewX: view.x,
          viewY: view.y,
        };
        return;
      }
      if (event.evt.button !== 0) return;

      const position = pointerPosition();
      if (!position) return;

      if (activeTool === 'border') {
        if (layerLocks.borders) return;
        const draft = draftPolylinePoints;
        if (draft && draft.length >= MIN_REGION_VERTICES * 2) {
          const distance = Math.hypot(position.x - draft[0], position.y - draft[1]);
          if (distance < REGION_SNAP_RADIUS / view.scale) {
            finishRegion();
            return;
          }
        }
        addPolylineVertex(position.x, position.y);
        return;
      }

      // Nehir okyanus fırçası gibi serbest çizilir: bas-sürükle-bırak.
      if (activeTool === 'river') {
        if (layerLocks.rivers) return;
        isDrawingRiverRef.current = true;
        addPolylineVertex(position.x, position.y);
        return;
      }

      // Yerleştirme yalnızca boşluğa tıklandığında olur. Var olan bir nesneye ya da
      // Transformer tutamağına basmak yeni nesne üretmemeli — tutamaklar olay
      // yayılımını durdurmadığı için bu kontrol şart.
      const clickedEmptySpace = event.target === event.target.getStage();

      // Kâğıdın dışına ikon/etiket bırakılmaz.
      if (activeTool === 'icon') {
        if (layerLocks.icons || !clickedEmptySpace || !isInsideCanvas(position)) return;
        addIcon(position.x, position.y);
        return;
      }

      if (activeTool === 'label') {
        if (layerLocks.labels || !clickedEmptySpace || !isInsideCanvas(position)) return;
        setEditingLabelId(addLabel(position.x, position.y));
        return;
      }

      if (activeTool === 'select') {
        // Nesnelerin kendi işleyicisi cancelBubble yapar; buraya düşen tıklama boşluğa denk gelmiştir.
        if (event.target === event.target.getStage()) select(null);
        return;
      }

      if (!canPaint) return;
      isDrawingRef.current = true;
      beginStroke(position.x, position.y);
    },
    [
      activeTool,
      addIcon,
      addLabel,
      addPolylineVertex,
      beginStroke,
      canPaint,
      draftPolylinePoints,
      finishRegion,
      isInsideCanvas,
      layerLocks,
      pointerPosition,
      select,
      view,
    ],
  );

  const handlePointerMove = useCallback(() => {
    const stage = stageRef.current;
    if (isPanningRef.current && stage) {
      const screen = stage.getPointerPosition();
      if (!screen) return;
      const origin = panOriginRef.current;
      setView({
        scale: view.scale,
        x: origin.viewX + (screen.x - origin.pointerX),
        y: origin.viewY + (screen.y - origin.pointerY),
      });
      return;
    }
    const position = pointerPosition();
    if (!position) return;
    setCursor(position);
    if (isDrawingRef.current) extendStroke(position.x, position.y);
    else if (isDrawingRiverRef.current) extendPolyline(position.x, position.y);
  }, [extendPolyline, extendStroke, pointerPosition, setView, view.scale]);

  const handleDoubleClick = useCallback(() => {
    if (activeTool === 'border') finishRegion();
  }, [activeTool, finishRegion]);

  // Fare stage dışında bırakılsa bile darbeyi/kaydırmayı kapat.
  useEffect(() => {
    const stop = () => {
      if (isPanningRef.current) {
        isPanningRef.current = false;
        setIsPanning(false);
      }
      if (isDrawingRiverRef.current) {
        isDrawingRiverRef.current = false;
        // Tek tıklama nehir sayılmaz; finishRiver yetersiz noktada false döner
        // ve taslağı bırakır, o yüzden burada temizliyoruz.
        if (!finishRiver()) cancelPolyline();
        return;
      }
      if (!isDrawingRef.current) return;
      isDrawingRef.current = false;
      commitStroke();
    };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, [cancelPolyline, commitStroke, finishRiver]);

  // Klavye: space kaydırma, Enter/Esc/Backspace poligon, Delete seçili nesne.
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null): boolean => {
      const element = target as HTMLElement | null;
      return !!element && ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName);
    };

    const handleDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;

      if (event.code === 'Space') {
        spaceHeldRef.current = true;
        event.preventDefault();
        return;
      }

      if (activeTool === 'border' && draftPolylinePoints) {
        if (event.key === 'Enter') {
          event.preventDefault();
          finishRegion();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          cancelPolyline();
        } else if (event.key === 'Backspace') {
          event.preventDefault();
          removeLastPolylineVertex();
        }
        return;
      }

      if (selection && (event.key === 'Delete' || event.key === 'Backspace')) {
        event.preventDefault();
        deleteSelection();
      } else if (selection && event.key === 'Escape') {
        select(null);
      }
    };

    const handleUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') spaceHeldRef.current = false;
    };

    window.addEventListener('keydown', handleDown);
    window.addEventListener('keyup', handleUp);
    return () => {
      window.removeEventListener('keydown', handleDown);
      window.removeEventListener('keyup', handleUp);
    };
  }, [
    activeTool,
    cancelPolyline,
    deleteSelection,
    draftPolylinePoints,
    finishRegion,
    removeLastPolylineVertex,
    select,
    selection,
  ]);

  // Dışa aktarım: arayüz katmanları gizlendikten sonraki karede PNG alınır.
  useEffect(() => {
    if (!isExporting) return;
    const stage = stageRef.current;
    if (!stage) {
      setExporting(false);
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      try {
        exportStageToPNG(stage, project);
      } catch (error) {
        // Sessiz kalmak en kötüsü: kullanıcı PNG'ye basar, hiçbir şey inmez ve
        // uygulamanın bozuk olduğunu sanar. Hatayı görünür kılıyoruz.
        console.error(error);
        window.alert(
          'PNG oluşturulamadı. Harita çok büyükse tarayıcı bellek sınırına takılmış olabilir — ' +
            'harita boyutunu küçültüp tekrar dene. Çalışman etkilenmedi.',
        );
      } finally {
        setExporting(false);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isExporting, project, setExporting]);

  const showUi = !isExporting;
  const cursorStyle = isPanning
    ? 'grabbing'
    : isPaintTool
      ? 'none'
      : activeTool === 'river'
        ? 'none'
        : activeTool === 'border' || activeTool === 'icon' || activeTool === 'label'
          ? 'crosshair'
          : 'default';

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[#2b2620]"
      style={{ touchAction: 'none', cursor: cursorStyle }}
      onPointerLeave={() => setCursor(null)}
    >
      {viewport.width > 0 && (
        <Stage
          ref={stageRef}
          width={viewport.width}
          height={viewport.height}
          scaleX={view.scale}
          scaleY={view.scale}
          x={view.x}
          y={view.y}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onWheel={handleWheel}
          onDblClick={handleDoubleClick}
          onDblTap={handleDoubleClick}
        >
          {/* paper — en alt katman, gizlenemez */}
          <Layer listening={false}>
            <Rect
              x={0}
              y={0}
              width={canvasWidth}
              height={canvasHeight}
              fill={PALETTE.parchment}
              shadowColor="#000000"
              shadowBlur={32}
              shadowOpacity={showUi ? 0.55 : 0}
              shadowOffsetY={8}
            />
            {paper && <KonvaImage image={paper} x={0} y={0} width={canvasWidth} height={canvasHeight} />}
            {/* Zemin: boyanmamış alan. Kâğıt katmanında durur, böylece silgi bunu delemez —
                silgi araziyi kaldırınca altından çıplak kâğıt değil, açık deniz görünür. */}
            <Rect
              x={0}
              y={0}
              width={canvasWidth}
              height={canvasHeight}
              fill={getTerrain(baseTerrain).color}
              opacity={0.8}
            />
          </Layer>

          {/* terrain */}
          <Layer
            listening={false}
            visible={layerVisibility.terrain}
            clipX={0}
            clipY={0}
            clipWidth={canvasWidth}
            clipHeight={canvasHeight}
          >
            <TerrainLayer
              strokes={project.terrainStrokes}
              draft={draftStroke}
              rivers={layerVisibility.rivers ? project.rivers : []}
              width={canvasWidth}
              height={canvasHeight}
              softness={terrainSoftness}
            />
          </Layer>

          {/* rivers — seçim/önizleme katmanı; nehirlerin dolgusu arazi katmanında çizilir
              ki arazi yumuşatma bulanıklığına dahil olsunlar. */}
          <Layer
            visible={layerVisibility.rivers}
            clipX={0}
            clipY={0}
            clipWidth={canvasWidth}
            clipHeight={canvasHeight}
          >
            <RiverTool
              rivers={showUi && activeTool === 'select' ? project.rivers : []}
              draftPoints={activeTool === 'river' && showUi ? draftPolylinePoints : null}
              draftStartWidth={riverStartWidth}
              draftEndWidth={riverEndWidth}
              draftColor={riverColor}
              selectedId={showUi ? selectedRiverId : null}
              interactive={activeTool === 'select' && !layerLocks.rivers}
              scale={view.scale}
              onSelect={(id) => select({ kind: 'river', id })}
            />
          </Layer>

          {/* coastlineEffects — türetilmiş katman (su derinliği + kıyı gölgesi/tarama) */}
          <Layer
            listening={false}
            visible={layerVisibility.terrain}
            clipX={0}
            clipY={0}
            clipWidth={canvasWidth}
            clipHeight={canvasHeight}
          >
            {/* Derinlik maskesi grid çözünürlüğünde üretilir ve bilineer büyütmeyle
                çizilir; kademesiz geçişi bu sağlıyor. Konum, raster'ın 1 hücrelik
                dolgu payı hesaba katılarak birebir hizalanır. */}
            {waterDepth && layerVisibility.waterDepth && (
              <KonvaImage
                image={waterDepth}
                x={-RASTER_CELL_SIZE}
                y={-RASTER_CELL_SIZE}
                width={waterDepth.width * RASTER_CELL_SIZE}
                height={waterDepth.height * RASTER_CELL_SIZE}
                listening={false}
              />
            )}
            {layerVisibility.coastlineEffects && coastlineEffectEnabled && (
              <CoastlineEffect geometry={coastline} />
            )}
          </Layer>

          {/* terrainSymbols — türetilmiş katman */}
          <Layer
            listening={false}
            visible={layerVisibility.terrain && layerVisibility.terrainSymbols}
            clipX={0}
            clipY={0}
            clipWidth={canvasWidth}
            clipHeight={canvasHeight}
          >
            <TerrainSymbols symbols={terrainSymbols} />
          </Layer>

          {/* borders */}
          <Layer
            visible={layerVisibility.borders}
            clipX={0}
            clipY={0}
            clipWidth={canvasWidth}
            clipHeight={canvasHeight}
          >
            <BorderTool
              regions={project.borderRegions}
              draftPoints={activeTool === 'border' && showUi ? draftPolylinePoints : null}
              draftTension={borderTension}
              cursor={cursor}
              selectedId={showUi ? selectedRegionId : null}
              interactive={activeTool === 'select' && !layerLocks.borders}
              scale={view.scale}
              onSelect={(id) => select({ kind: 'region', id })}
              onMoveVertex={moveRegionVertex}
              onInsertVertex={insertRegionVertex}
              onRemoveVertex={removeRegionVertex}
              dragBound={dragBoundToCanvas}
              toMapPoint={clampToCanvas}
            />
          </Layer>

          {/* icons */}
          <Layer visible={layerVisibility.icons}>
            <IconPlacer
              icons={project.icons}
              images={iconImages}
              selectedId={showUi ? selectedIconId : null}
              // İkon aracındayken de tıklanabilir kalsın: var olan bir ikona basınca
              // üstüne yenisi eklenmesin, o ikon seçilsin.
              interactive={(activeTool === 'select' || activeTool === 'icon') && !layerLocks.icons}
              scale={view.scale}
              onSelect={(id) => select({ kind: 'icon', id })}
              onChange={updateIcon}
              dragBound={dragBoundToCanvas}
            />
          </Layer>

          {/* labels */}
          <Layer visible={layerVisibility.labels}>
            <TextLabelTool
              labels={project.textLabels}
              selectedId={showUi ? selectedLabelId : null}
              editingId={showUi ? editingLabelId : null}
              // Etiket aracındayken de tıklanabilir kalsın: var olan bir etikete basınca
              // üstüne yenisi eklenmesin, o etiket seçilsin.
              interactive={
                (activeTool === 'select' || activeTool === 'label') && !layerLocks.labels
              }
              scale={view.scale}
              onSelect={(id) => select({ kind: 'label', id })}
              onEdit={setEditingLabelId}
              onChange={updateLabel}
              dragBound={dragBoundToCanvas}
            />
          </Layer>

          {/* fırça imleci (arayüz, dışa aktarılmaz) */}
          <Layer listening={false}>
            {cursor && (isPaintTool || activeTool === 'river') && showUi && (
              <Circle
                x={cursor.x}
                y={cursor.y}
                // Nehirde kaynak genişliği gösterilir: kalemin nereden başlayacağı belli olsun.
                radius={(activeTool === 'river' ? riverStartWidth : brushSize) / 2}
                stroke={activeTool === 'eraser' ? '#b34b3a' : PALETTE.ink}
                strokeWidth={1 / view.scale}
                dash={activeTool === 'eraser' ? [6 / view.scale, 4 / view.scale] : undefined}
                opacity={0.75}
              />
            )}
          </Layer>
        </Stage>
      )}

      {/* Etiket düzenleme: Konva metninin üstüne oturan HTML input */}
      {editingLabel && (
        <input
          autoFocus
          value={editingLabel.text}
          onChange={(event) => updateLabel(editingLabel.id, { text: event.target.value })}
          onBlur={() => setEditingLabelId(null)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === 'Escape') {
              event.preventDefault();
              setEditingLabelId(null);
            }
          }}
          className="absolute z-10 rounded-sm border border-plains bg-parchment px-1 outline-none"
          style={{
            left: editingLabel.x * view.scale + view.x,
            top: editingLabel.y * view.scale + view.y,
            fontSize: editingLabel.fontSize * view.scale,
            fontFamily: LABEL_FONT_FAMILY,
            fontWeight: editingLabel.fontStyle === 'bold' ? 700 : 400,
            fontStyle: editingLabel.fontStyle === 'italic' ? 'italic' : 'normal',
            color: editingLabel.color,
            minWidth: 80,
          }}
        />
      )}

      {/* Yardımcı ipuçları */}
      {showUi && (
        <div className="pointer-events-none absolute bottom-3 left-3 rounded bg-[#1c1815]/80 px-2 py-1 text-[10px] text-parchment/50">
          Tekerlek: yakınlaştır · Space + sürükle veya orta tuş: kaydır · %
          {Math.round(view.scale * 100)}
        </div>
      )}
    </div>
  );
}
