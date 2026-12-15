import { useEffect, useMemo, useRef, useState } from 'react';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { Ellipse, Image as KonvaImage, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva';
import type { DesignElement } from './elements';
import { useImages } from './imageCache';
import { sortByLayer } from './layers';
import { PAGE_SIZE } from './page';
import { starPoints, trianglePoints } from './shapePoints';
import { NO_GUIDES, boundsOf, sameGuides, snapToGuides, type Guides } from './snapping';
import { registerStage } from './stageRegistry';
import { MAX_ZOOM, MIN_ZOOM, useEditorUi } from './useEditorUi';
import { useElementSize } from './useElementSize';
import { useElements } from './useElements';

const PADDING = 48;
const MIN_SIZE = 20;
const SNAP_PX = 6; // how close (in screen pixels) before a shape snaps
const GUIDE_COLOR = '#d6336c';
const MARQUEE_COLOR = '#2f54eb';

// With several shapes selected only the corners are offered, and they scale
// every shape evenly. Stretching rotated shapes unevenly would distort them.
const ALL_ANCHORS = [
  'top-left', 'top-center', 'top-right', 'middle-right',
  'middle-left', 'bottom-left', 'bottom-center', 'bottom-right',
];
const CORNER_ANCHORS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

interface Rectangle {
  x: number;
  y: number;
  w: number;
  h: number;
}

const boxFrom = (a: { x: number; y: number }, b: { x: number; y: number }): Rectangle => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  w: Math.abs(b.x - a.x),
  h: Math.abs(b.y - a.y),
});

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && !!target.closest('input, textarea, [contenteditable="true"]');

export function CanvasStage() {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const elements = useElements((s) => s.elements);
  const update = useElements((s) => s.update);
  const removeMany = useElements((s) => s.removeMany);
  const duplicateMany = useElements((s) => s.duplicateMany);
  const bringForward = useElements((s) => s.bringForward);
  const sendBackward = useElements((s) => s.sendBackward);

  const selectedIds = useEditorUi((s) => s.selectedIds);
  const select = useEditorUi((s) => s.select);
  const toggleSelect = useEditorUi((s) => s.toggleSelect);
  const setSelection = useEditorUi((s) => s.setSelection);
  const zoom = useEditorUi((s) => s.zoom);
  const pan = useEditorUi((s) => s.pan);
  const setView = useEditorUi((s) => s.setView);
  const setBaseScale = useEditorUi((s) => s.setBaseScale);
  const canEdit = useEditorUi((s) => s.canEdit);
  const [spaceDown, setSpaceDown] = useState(false);
  const [guides, setGuides] = useState<Guides>(NO_GUIDES);
  const [marquee, setMarquee] = useState<Rectangle | null>(null);
  const marqueeStart = useRef<{ x: number; y: number; base: string[] } | null>(null);
  const marqueeLast = useRef<Rectangle | null>(null);
  const layerRef = useRef<Konva.Layer>(null);
  const trRef = useRef<Konva.Transformer>(null);

  // Draw from the bottom layer to the top.
  const sorted = useMemo(() => sortByLayer(Object.values(elements)), [elements]);

  // Make sure every image on the page is loaded; the canvas redraws as they arrive.
  const imageSrcs = useMemo(() => sorted.filter((e) => e.type === 'image').map((e) => e.src), [sorted]);
  const images = useImages(imageSrcs);

  const multi = selectedIds.length > 1;
  const selectedType = selectedIds.length === 1 ? elements[selectedIds[0]]?.type : undefined;

  // The scale that fits the whole page, then the user's zoom on top of it.
  const baseScale = Math.min(
    (size.width - PADDING * 2) / PAGE_SIZE.width,
    (size.height - PADDING * 2) / PAGE_SIZE.height,
  );
  const scale = baseScale * zoom;
  const centerX = (size.width - PAGE_SIZE.width * scale) / 2;
  const centerY = (size.height - PAGE_SIZE.height * scale) / 2;
  const x = centerX + pan.x;
  const y = centerY + pan.y;

  // Tell the toolbar the fit scale, so it can show a real percentage.
  useEffect(() => {
    if (baseScale > 0 && Number.isFinite(baseScale)) setBaseScale(baseScale);
  }, [baseScale, setBaseScale]);

  // Redraw the text once the Figtree font has finished loading.
  useEffect(() => {
    document.fonts.load('700 80px Figtree').then(() => layerRef.current?.batchDraw());
  }, []);

  // Attach the resize/rotate handles to every selected shape.
  useEffect(() => {
    const layer = layerRef.current;
    const tr = trRef.current;
    if (!layer || !tr) return;
    // Viewers can look at a selection but get no resize or rotate handles.
    const nodes = canEdit ? layer.find((n: Konva.Node) => selectedIds.includes(n.id())) : [];
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [selectedIds, sorted, size.width, canEdit]);

  // Keyboard shortcuts.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (isTyping(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === 'Escape') select(null);
      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault(); // otherwise the browser selects all the page text
        setSelection(Object.keys(useElements.getState().elements));
        return;
      }
      if (selectedIds.length === 0 || !canEdit) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        removeMany(selectedIds);
        select(null);
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault(); // the browser would bookmark the page
        const ids = duplicateMany(selectedIds);
        if (ids.length) setSelection(ids);
      } else if (selectedIds.length === 1 && e.key === ']') {
        bringForward(selectedIds[0]);
      } else if (selectedIds.length === 1 && e.key === '[') {
        sendBackward(selectedIds[0]);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedIds, canEdit, removeMany, select, setSelection, duplicateMany, bringForward, sendBackward]);

  // Hold Space to pan by dragging.
  useEffect(() => {
    function down(e: KeyboardEvent) {
      if (e.code !== 'Space' || isTyping(e.target)) return;
      e.preventDefault();
      setSpaceDown(true);
    }
    function up(e: KeyboardEvent) {
      if (e.code === 'Space') setSpaceDown(false);
    }
    const release = () => setSpaceDown(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', release);
    };
  }, []);

  // Wheel: Ctrl/Cmd + wheel (or a trackpad pinch) zooms at the pointer,
  // a plain wheel or two-finger scroll pans.
  function onWheel(e: KonvaEventObject<WheelEvent>) {
    e.evt.preventDefault();
    if (e.evt.ctrlKey || e.evt.metaKey) {
      const pointer = e.target.getStage()?.getPointerPosition();
      if (!pointer) return;
      const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * Math.exp(-e.evt.deltaY * 0.003)));
      const nextScale = baseScale * nextZoom;
      // The page point under the cursor must stay under the cursor.
      const pageX = (pointer.x - x) / scale;
      const pageY = (pointer.y - y) / scale;
      const nextX = pointer.x - pageX * nextScale;
      const nextY = pointer.y - pageY * nextScale;
      setView(nextZoom, {
        x: nextX - (size.width - PAGE_SIZE.width * nextScale) / 2,
        y: nextY - (size.height - PAGE_SIZE.height * nextScale) / 2,
      });
    } else {
      setView(zoom, { x: pan.x - e.evt.deltaX, y: pan.y - e.evt.deltaY });
    }
  }

  // After the whole stage is dragged (Space + drag), remember the new pan.
  function onStageDragEnd(e: KonvaEventObject<Event>) {
    if (e.target !== e.target.getStage()) return; // ignore drags of shapes bubbling up
    setView(zoom, { x: e.target.x() - centerX, y: e.target.y() - centerY });
  }

  // Pressing on empty space (outside the page or on the blank page) clears the
  // selection and starts a selection box. Hold Shift to add to the selection.
  function onStagePointerDown(e: KonvaEventObject<MouseEvent | TouchEvent>) {
    (document.activeElement as HTMLElement | null)?.blur();
    const onEmpty = e.target === e.target.getStage() || e.target.name() === 'page';
    if (!onEmpty || spaceDown) return;
    const additive = e.evt.shiftKey;
    if (!additive) select(null);
    const p = e.target.getStage()?.getRelativePointerPosition();
    if (p) {
      marqueeStart.current = { x: p.x, y: p.y, base: additive ? selectedIds : [] };
      marqueeLast.current = null;
    }
  }

  function onStagePointerMove(e: KonvaEventObject<MouseEvent | TouchEvent>) {
    const start = marqueeStart.current;
    const p = e.target.getStage()?.getRelativePointerPosition();
    if (!start || !p) return;
    const box = boxFrom(start, p);
    marqueeLast.current = box;
    setMarquee(box);
  }

  // Letting go selects every element the box touches.
  function onStagePointerUp() {
    const start = marqueeStart.current;
    const box = marqueeLast.current;
    cancelMarquee();
    if (!start || !box) return;
    if (box.w * scale < 4 && box.h * scale < 4) return; // that was a click, not a drag
    const hits = Object.values(useElements.getState().elements)
      .filter((el) => {
        const b = boundsOf(el, el.x + el.width / 2, el.y + el.height / 2);
        return b.left < box.x + box.w && b.right > box.x && b.top < box.y + box.h && b.bottom > box.y;
      })
      .map((el) => el.id);
    setSelection([...new Set([...start.base, ...hits])]);
  }

  function cancelMarquee() {
    marqueeStart.current = null;
    marqueeLast.current = null;
    setMarquee(null);
  }

  // Clicking a shape: Shift adds or removes it, otherwise it becomes the only
  // selection, unless it is already part of the selection (so you can drag the group).
  function onShapePointerDown(e: KonvaEventObject<MouseEvent | TouchEvent>, id: string) {
    if (e.evt.shiftKey) toggleSelect(id);
    else if (!selectedIds.includes(id)) select(id);
  }

  function clearGuides() {
    setGuides((prev) => (prev.x.length || prev.y.length ? NO_GUIDES : prev));
  }

  // While dragging: snap to the page and to the other elements.
  // Hold Ctrl (Cmd on Mac) to move freely without snapping.
  function onDragMove(e: KonvaEventObject<Event>, el: DesignElement) {
    const mouse = e.evt as MouseEvent;
    // Several shapes move together, so they do not snap one by one.
    if (mouse.ctrlKey || mouse.metaKey || useEditorUi.getState().selectedIds.length > 1) {
      clearGuides();
      return;
    }
    const node = e.target;
    const moving = boundsOf(el, node.x(), node.y());
    const others = Object.values(useElements.getState().elements)
      .filter((o) => o.id !== el.id)
      .map((o) => boundsOf(o, o.x + o.width / 2, o.y + o.height / 2));

    const { dx, dy, guides: next } = snapToGuides(moving, others, SNAP_PX / scale);
    if (dx !== 0 || dy !== 0) node.position({ x: node.x() + dx, y: node.y() + dy });
    setGuides((prev) => (sameGuides(prev, next) ? prev : next));
  }

  // After a drag, copy the new position into the store. With several shapes
  // selected, Konva fires this once for each of them.
  // Every shape is positioned by its centre (see below), so subtract half the size.
  function onDragEnd(e: KonvaEventObject<Event>, el: DesignElement) {
    clearGuides();
    update(el.id, { x: e.target.x() - el.width / 2, y: e.target.y() - el.height / 2 });
  }

  // After resizing or rotating, turn Konva's scale back into a real width and height.
  function onTransformEnd(e: KonvaEventObject<Event>, el: DesignElement) {
    const node = e.target;
    const sx = node.scaleX();
    const sy = node.scaleY();
    node.scaleX(1);
    node.scaleY(1);
    const width = Math.max(MIN_SIZE, el.width * sx);
    const height = Math.max(MIN_SIZE, el.height * sy);
    update(el.id, {
      x: node.x() - width / 2,
      y: node.y() - height / 2,
      width,
      height,
      rotation: node.rotation(),
      ...(el.type === 'text' ? { fontSize: Math.max(8, Math.round(el.fontSize * sy)) } : {}),
    });
  }

  // Props shared by every kind of shape.
  const common = (el: DesignElement) => ({
    id: el.id,
    x: el.x + el.width / 2,
    y: el.y + el.height / 2,
    rotation: el.rotation,
    opacity: el.opacity,
    draggable: !spaceDown && canEdit,
    onMouseDown: (e: KonvaEventObject<MouseEvent>) => onShapePointerDown(e, el.id),
    onTouchStart: (e: KonvaEventObject<TouchEvent>) => onShapePointerDown(e, el.id),
    onDragMove: (e: KonvaEventObject<Event>) => onDragMove(e, el),
    onDragEnd: (e: KonvaEventObject<Event>) => onDragEnd(e, el),
    onTransformEnd: (e: KonvaEventObject<Event>) => onTransformEnd(e, el),
  });

  return (
    <div
      ref={ref}
      className="relative min-w-0 flex-1 overflow-hidden bg-bg"
      style={{ cursor: spaceDown ? 'grab' : 'default' }}
    >
      {size.width > 0 && baseScale > 0 && (
        <Stage
          ref={registerStage}
          width={size.width}
          height={size.height}
          x={x}
          y={y}
          scaleX={scale}
          scaleY={scale}
          draggable={spaceDown}
          onWheel={onWheel}
          onDragEnd={onStageDragEnd}
          onMouseDown={onStagePointerDown}
          onTouchStart={onStagePointerDown}
          onMouseMove={onStagePointerMove}
          onTouchMove={onStagePointerMove}
          onMouseUp={onStagePointerUp}
          onTouchEnd={onStagePointerUp}
          onMouseLeave={cancelMarquee}
        >
          <Layer ref={layerRef}>
            <Rect
              name="page"
              width={PAGE_SIZE.width}
              height={PAGE_SIZE.height}
              fill="#ffffff"
              shadowColor="#000000"
              shadowOpacity={0.18}
              shadowBlur={24}
              shadowOffsetY={6}
            />
            {sorted.map((el) => {
              if (el.type === 'rect') {
                return (
                  <Rect
                    key={el.id}
                    {...common(el)}
                    width={el.width}
                    height={el.height}
                    offsetX={el.width / 2}
                    offsetY={el.height / 2}
                    fill={el.fill}
                  />
                );
              }
              if (el.type === 'ellipse') {
                return (
                  <Ellipse
                    key={el.id}
                    {...common(el)}
                    radiusX={el.width / 2}
                    radiusY={el.height / 2}
                    fill={el.fill}
                  />
                );
              }
              if (el.type === 'roundRect') {
                return (
                  <Rect
                    key={el.id}
                    {...common(el)}
                    width={el.width}
                    height={el.height}
                    offsetX={el.width / 2}
                    offsetY={el.height / 2}
                    cornerRadius={Math.min(el.width, el.height) * 0.2}
                    fill={el.fill}
                  />
                );
              }
              if (el.type === 'triangle' || el.type === 'star') {
                return (
                  <Line
                    key={el.id}
                    {...common(el)}
                    points={el.type === 'triangle' ? trianglePoints(el.width, el.height) : starPoints(el.width, el.height)}
                    closed
                    offsetX={el.width / 2}
                    offsetY={el.height / 2}
                    fill={el.fill}
                  />
                );
              }
              if (el.type === 'image') {
                const img = images.get(el.src);
                // Until the picture has loaded (or if it failed), show a grey box
                // so the element can still be selected and moved.
                return img ? (
                  <KonvaImage
                    key={el.id}
                    {...common(el)}
                    image={img}
                    width={el.width}
                    height={el.height}
                    offsetX={el.width / 2}
                    offsetY={el.height / 2}
                  />
                ) : (
                  <Rect
                    key={el.id}
                    {...common(el)}
                    width={el.width}
                    height={el.height}
                    offsetX={el.width / 2}
                    offsetY={el.height / 2}
                    fill="#e9edf3"
                  />
                );
              }
              return (
                <Text
                  key={el.id}
                  {...common(el)}
                  width={el.width}
                  height={el.height}
                  offsetX={el.width / 2}
                  offsetY={el.height / 2}
                  text={el.text}
                  fontSize={el.fontSize}
                  fontFamily="Figtree, sans-serif"
                  fontStyle="bold"
                  wrap="none"
                  fill={el.fill}
                />
              );
            })}
            <Transformer
              ref={trRef}
              rotateEnabled
              keepRatio={multi || selectedType === 'image'}
              enabledAnchors={multi ? CORNER_ANCHORS : ALL_ANCHORS}
              boundBoxFunc={(oldBox, newBox) =>
                newBox.width < MIN_SIZE * scale || newBox.height < MIN_SIZE * scale ? oldBox : newBox
              }
            />
          </Layer>

          {/* Alignment guides and the selection box: their own layer, so they never catch clicks. */}
          <Layer name="guides" listening={false}>
            {guides.x.map((gx) => (
              <Line
                key={`x${gx}`}
                points={[gx, 0, gx, PAGE_SIZE.height]}
                stroke={GUIDE_COLOR}
                strokeWidth={1 / scale}
                dash={[6 / scale, 4 / scale]}
              />
            ))}
            {guides.y.map((gy) => (
              <Line
                key={`y${gy}`}
                points={[0, gy, PAGE_SIZE.width, gy]}
                stroke={GUIDE_COLOR}
                strokeWidth={1 / scale}
                dash={[6 / scale, 4 / scale]}
              />
            ))}
            {marquee && (
              <Rect
                x={marquee.x}
                y={marquee.y}
                width={marquee.w}
                height={marquee.h}
                fill="rgba(47, 84, 235, 0.12)"
                stroke={MARQUEE_COLOR}
                strokeWidth={1 / scale}
              />
            )}
          </Layer>
        </Stage>
      )}
    </div>
  );
}