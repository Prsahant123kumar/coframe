import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing';
import type { DesignElement } from './elements';

// Layer order without numbers. Each element has a short text key (zKey) and the
// page is drawn in key order, bottom to top. To put an element between two
// others we create a new key that sorts between theirs, so only that one
// element changes. Two people moving different elements never conflict.

type Layered = Pick<DesignElement, 'id' | 'zKey'>;
export type LayerMove = 'forward' | 'backward' | 'front' | 'back';

// Keys must be compared as plain text, never with localeCompare. If two keys are
// equal (two people added a shape at the same moment) the id breaks the tie, so
// everyone sees the same order.
export function compareLayers(a: Layered, b: Layered): number {
  if (a.zKey !== b.zKey) return a.zKey < b.zKey ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function sortByLayer<T extends Layered>(items: Iterable<T>): T[] {
  return [...items].sort(compareLayers);
}

// generateKeyBetween throws when the two keys are equal, which can happen after
// the same-moment case above. Fall back to "just above the lower one".
function between(a: string | null, b: string | null): string {
  if (a !== null && b !== null && a >= b) return generateKeyBetween(a, null);
  return generateKeyBetween(a, b);
}

function topKey(elements: Record<string, Layered>): string | null {
  const list = sortByLayer(Object.values(elements));
  return list.length ? list[list.length - 1].zKey : null;
}

// A key that puts a new element above everything.
export function keyOnTop(elements: Record<string, Layered>): string {
  return generateKeyBetween(topKey(elements), null);
}

// Several increasing keys, all above everything (for duplicating a group).
export function keysOnTop(elements: Record<string, Layered>, count: number): string[] {
  return generateNKeysBetween(topKey(elements), null, count);
}

// The new key for moving one element, or null if it is already at that end.
export function keyForMove(elements: Record<string, Layered>, id: string, move: LayerMove): string | null {
  const list = sortByLayer(Object.values(elements));
  const from = list.findIndex((e) => e.id === id);
  if (from < 0) return null;
  const rest = list.filter((e) => e.id !== id); // everyone else, bottom to top

  switch (move) {
    case 'forward': {
      const above = rest[from]; // the element that is currently just above
      if (!above) return null;
      return between(above.zKey, rest[from + 1]?.zKey ?? null);
    }
    case 'backward': {
      const below = rest[from - 1];
      if (!below) return null;
      return between(rest[from - 2]?.zKey ?? null, below.zKey);
    }
    case 'front':
      if (from === rest.length) return null;
      return between(rest[rest.length - 1].zKey, null);
    case 'back':
      if (from === 0) return null;
      return between(null, rest[0].zKey);
  }
}