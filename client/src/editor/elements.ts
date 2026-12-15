import { PAGE_SIZE } from './page';

export type ElementType = 'rect' | 'roundRect' | 'ellipse' | 'triangle' | 'star' | 'text' | 'image';

// One flat object per element. Every property is a simple value, which maps
// cleanly onto a Yjs Y.Map in Milestone 4 (one key per property).
export interface DesignElement {
  id: string;
  type: ElementType;
  x: number; // top-left corner, in page units
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  opacity: number; // 0 to 1
  fill: string; // colour (shapes and text)
  text: string; // only used by text elements
  fontSize: number; // only used by text elements
  src: string; // only used by image elements (a data URL for now)
  zKey: string; // layer order: a sortable text key, higher draws on top
}

// A new image is shown at most this big (in page units) on its longest side.
export const IMAGE_MAX_SIDE = 600;

const DEFAULTS: Record<ElementType, { width: number; height: number; fill: string }> = {
  rect: { width: 360, height: 240, fill: '#2f54eb' },
  roundRect: { width: 360, height: 240, fill: '#7048e8' },
  ellipse: { width: 280, height: 280, fill: '#d6336c' },
  triangle: { width: 320, height: 280, fill: '#0ca678' },
  star: { width: 320, height: 304, fill: '#f08c00' },
  text: { width: 800, height: 96, fill: '#15181e' },
  image: { width: 400, height: 400, fill: '#ffffff' },
};

// Builds a new element, centred on the page. `nudge` shifts each new element a
// little so several in a row don't hide each other. Images pass their own
// size and source through `overrides`.
export function createElement(
  type: ElementType,
  zKey: string,
  nudge: number,
  overrides: Partial<Pick<DesignElement, 'width' | 'height' | 'src'>> = {},
): DesignElement {
  const d = DEFAULTS[type];
  const width = overrides.width ?? d.width;
  const height = overrides.height ?? d.height;
  const offset = (nudge % 8) * 28;
  return {
    id: crypto.randomUUID(),
    type,
    x: (PAGE_SIZE.width - width) / 2 + offset,
    y: (PAGE_SIZE.height - height) / 2 + offset,
    width,
    height,
    rotation: 0,
    opacity: 1,
    fill: d.fill,
    text: type === 'text' ? 'Add your text' : '',
    fontSize: type === 'text' ? 80 : 0,
    src: overrides.src ?? '',
    zKey,
  };
}
// Names shown in the properties panel.
export const ELEMENT_LABELS: Record<ElementType, string> = {
  rect: 'Rectangle',
  roundRect: 'Rounded rectangle',
  ellipse: 'Circle',
  triangle: 'Triangle',
  star: 'Star',
  text: 'Text',
  image: 'Image',
};