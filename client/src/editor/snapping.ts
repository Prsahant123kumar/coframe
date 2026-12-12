import type { DesignElement } from './elements';
import { PAGE_SIZE } from './page';

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

// Positions (in page units) of the guide lines to draw.
export interface Guides {
  x: number[]; // vertical lines
  y: number[]; // horizontal lines
}

export const NO_GUIDES: Guides = { x: [], y: [] };

// The axis-aligned box around an element, centred at (cx, cy).
// Rotation is included, so a tilted shape snaps by its visible outer edges.
export function boundsOf(el: DesignElement, cx: number, cy: number): Box {
  const angle = (el.rotation * Math.PI) / 180;
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const w = el.width / 2;
  const h = el.height / 2;
  // A rotated rectangle and a rotated ellipse have different outlines.
  const halfW = el.type === 'ellipse' ? Math.hypot(w * cos, h * sin) : w * cos + h * sin;
  const halfH = el.type === 'ellipse' ? Math.hypot(w * sin, h * cos) : w * sin + h * cos;
  return { left: cx - halfW, right: cx + halfW, top: cy - halfH, bottom: cy + halfH };
}

// Finds the smallest move that puts one of `points` on one of `targets`.
function bestSnap(points: number[], targets: number[], threshold: number) {
  let best: { delta: number } | null = null;
  for (const p of points) {
    for (const t of targets) {
      const delta = t - p;
      if (Math.abs(delta) <= threshold && (!best || Math.abs(delta) < Math.abs(best.delta))) {
        best = { delta };
      }
    }
  }
  return best;
}

// After the move, which targets line up exactly? Those get a guide line.
function aligned(points: number[], targets: number[], delta: number): number[] {
  const found = new Set<number>();
  for (const t of targets) {
    if (points.some((p) => Math.abs(p + delta - t) < 0.5)) found.add(Math.round(t * 100) / 100);
  }
  return Array.from(found);
}

export function snapToGuides(moving: Box, others: Box[], threshold: number) {
  // Lines we can snap to: the page's edges and centre, plus the left, centre
  // and right (or top, middle, bottom) of every other element.
  const xTargets = [0, PAGE_SIZE.width / 2, PAGE_SIZE.width];
  const yTargets = [0, PAGE_SIZE.height / 2, PAGE_SIZE.height];
  for (const o of others) {
    xTargets.push(o.left, (o.left + o.right) / 2, o.right);
    yTargets.push(o.top, (o.top + o.bottom) / 2, o.bottom);
  }

  // The three lines of the moving element that can snap.
  const xPoints = [moving.left, (moving.left + moving.right) / 2, moving.right];
  const yPoints = [moving.top, (moving.top + moving.bottom) / 2, moving.bottom];

  const sx = bestSnap(xPoints, xTargets, threshold);
  const sy = bestSnap(yPoints, yTargets, threshold);
  const dx = sx?.delta ?? 0;
  const dy = sy?.delta ?? 0;

  const guides: Guides = {
    x: sx ? aligned(xPoints, xTargets, dx) : [],
    y: sy ? aligned(yPoints, yTargets, dy) : [],
  };
  return { dx, dy, guides };
}

export const sameGuides = (a: Guides, b: Guides) =>
  a.x.length === b.x.length &&
  a.y.length === b.y.length &&
  a.x.every((v, i) => v === b.x[i]) &&
  a.y.every((v, i) => v === b.y[i]);