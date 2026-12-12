import { useEffect, useMemo, useRef } from 'react';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { Ellipse, Layer, Rect, Stage, Text, Transformer } from 'react-konva';
import type { DesignElement } from './elements';
import { PAGE_SIZE } from './page';
import { useEditorUi } from './useEditorUi';
import { useElementSize } from './useElementSize';
import { useElements } from './useElements';

const PADDING = 48;
const MIN_SIZE = 20;

export function CanvasStage() {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const elements = useElements((s) => s.elements);
  const update = useElements((s) => s.update);
  const remove = useElements((s) => s.remove);
  const selectedId = useEditorUi((s) => s.selectedId);
  const select = useEditorUi((s) => s.select);

  const layerRef = useRef<Konva.Layer>(null);
  const trRef = useRef<Konva.Transformer>(null);

  // Draw from the bottom layer to the top.
  const sorted = useMemo(() => Object.values(elements).sort((a, b) => a.z - b.z), [elements]);

  // Start with the whole page visible and centred in the workspace.
  const scale = Math.min(
    (size.width - PADDING * 2) / PAGE_SIZE.width,
    (size.height - PADDING * 2) / PAGE_SIZE.height,
  );
  const x = (size.width - PAGE_SIZE.width * scale) / 2;
  const y = (size.height - PAGE_SIZE.height * scale) / 2;

  // Attach the resize/rotate handles to the selected shape.
  useEffect(() => {
    const layer = layerRef.current;
    const tr = trRef.current;
    if (!layer || !tr) return;
    const node = selectedId ? layer.findOne((n: Konva.Node) => n.id() === selectedId) : undefined;
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
  }, [selectedId, sorted, size.width]);

  // Keyboard: Escape deselects, Delete or Backspace removes the selected element.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [contenteditable="true"]')) return;
      if (e.key === 'Escape') select(null);
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        remove(selectedId);
        select(null);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, remove, select]);

  // Clicking empty space (outside or on the blank page) deselects.
  function onStagePointerDown(e: KonvaEventObject<Event>) {
    if (e.target === e.target.getStage() || e.target.name() === 'page') select(null);
  }

  // After a drag, copy the new position into the store.
  // Every shape is positioned by its centre (see below), so subtract half the size.
  function onDragEnd(e: KonvaEventObject<Event>, el: DesignElement) {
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
    draggable: true,
    onMouseDown: () => select(el.id),
    onTouchStart: () => select(el.id),
    onDragEnd: (e: KonvaEventObject<Event>) => onDragEnd(e, el),
    onTransformEnd: (e: KonvaEventObject<Event>) => onTransformEnd(e, el),
  });

  return (
    <div ref={ref} className="relative min-w-0 flex-1 overflow-hidden bg-bg">
      {size.width > 0 && scale > 0 && (
        <Stage
          width={size.width}
          height={size.height}
          x={x}
          y={y}
          scaleX={scale}
          scaleY={scale}
          onMouseDown={onStagePointerDown}
          onTouchStart={onStagePointerDown}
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
              keepRatio={false}
              boundBoxFunc={(oldBox, newBox) =>
                newBox.width < MIN_SIZE || newBox.height < MIN_SIZE ? oldBox : newBox
              }
            />
          </Layer>
        </Stage>
      )}
    </div>
  );
}