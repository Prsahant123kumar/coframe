import { PAGE_SIZE } from './page';

export type ElementType = 'rect' | 'ellipse' | 'text';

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
  fill: string; // colour
  text: string; // only used by text elements
  fontSize: number; // only used by text elements
  z: number; // layer order: higher draws on top
}

const DEFAULTS: Record<ElementType, { width: number; height: number; fill: string }> = {
  rect: { width: 360, height: 240, fill: '#2f54eb' },
  ellipse: { width: 280, height: 280, fill: '#d6336c' },
  text: { width: 640, height: 120, fill: '#15181e' },
};

// Builds a new element, centred on the page. `nudge` shifts each new element a
// little so several in a row don't hide each other.
export function createElement(type: ElementType, z: number, nudge: number): DesignElement {
  const d = DEFAULTS[type];
  const offset = (nudge % 8) * 28;
  return {
    id: crypto.randomUUID(),
    type,
    x: (PAGE_SIZE.width - d.width) / 2 + offset,
    y: (PAGE_SIZE.height - d.height) / 2 + offset,
    width: d.width,
    height: d.height,
    rotation: 0,
    opacity: 1,
    fill: d.fill,
    text: type === 'text' ? 'Add your text' : '',
    fontSize: type === 'text' ? 96 : 0,
    z,
  };
}