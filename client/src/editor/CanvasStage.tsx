import { useMemo } from 'react';
import { Ellipse, Layer, Rect, Stage, Text } from 'react-konva';
import { PAGE_SIZE } from './page';
import { useElementSize } from './useElementSize';
import { useElements } from './useElements';

const PADDING = 48;

export function CanvasStage() {
  const [ref, size] = useElementSize<HTMLDivElement>();
  const elements = useElements((s) => s.elements);

  // Draw from the bottom layer to the top.
  const sorted = useMemo(() => Object.values(elements).sort((a, b) => a.z - b.z), [elements]);

  // Start with the whole page visible and centred in the workspace.
  const scale = Math.min(
    (size.width - PADDING * 2) / PAGE_SIZE.width,
    (size.height - PADDING * 2) / PAGE_SIZE.height,
  );
  const x = (size.width - PAGE_SIZE.width * scale) / 2;
  const y = (size.height - PAGE_SIZE.height * scale) / 2;

  return (
    <div ref={ref} className="relative min-w-0 flex-1 overflow-hidden bg-bg">
      {size.width > 0 && scale > 0 && (
        <Stage width={size.width} height={size.height} x={x} y={y} scaleX={scale} scaleY={scale}>
          <Layer>
            <Rect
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
                    x={el.x}
                    y={el.y}
                    width={el.width}
                    height={el.height}
                    rotation={el.rotation}
                    opacity={el.opacity}
                    fill={el.fill}
                  />
                );
              }
              if (el.type === 'ellipse') {
                // Konva draws an ellipse from its centre, so we shift it to
                // keep x and y meaning "top-left" for every element type.
                return (
                  <Ellipse
                    key={el.id}
                    x={el.x + el.width / 2}
                    y={el.y + el.height / 2}
                    radiusX={el.width / 2}
                    radiusY={el.height / 2}
                    rotation={el.rotation}
                    opacity={el.opacity}
                    fill={el.fill}
                  />
                );
              }
              return (
                <Text
                  key={el.id}
                  x={el.x}
                  y={el.y}
                  width={el.width}
                  text={el.text}
                  fontSize={el.fontSize}
                  fontFamily="Figtree, sans-serif"
                  fontStyle="bold"
                  rotation={el.rotation}
                  opacity={el.opacity}
                  fill={el.fill}
                />
              );
            })}
          </Layer>
        </Stage>
      )}
    </div>
  );
}