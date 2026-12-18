import * as Y from 'yjs';
import { ELEMENT_LABELS, type DesignElement } from './elements';

// The shared design lives in a Yjs document:
//
//   Y.Doc
//    └─ "elements": Y.Map   elementId -> Y.Map of that element's properties
//
// Every property (x, y, fill...) is its own key. That is what lets two people
// change different properties of the same shape at the same time and keep both.

// Marks changes made on this computer. Milestone 5's undo manager uses it to
// undo only your own changes.
export const LOCAL_ORIGIN = Symbol('local');

export interface DesignDoc {
  doc: Y.Doc;
  elements: Y.Map<Y.Map<unknown>>;
}

export function createDesignDoc(): DesignDoc {
  const doc = new Y.Doc();
  return { doc, elements: doc.getMap<Y.Map<unknown>>('elements') };
}

const NUMBER_KEYS = ['x', 'y', 'width', 'height', 'rotation', 'opacity', 'fontSize'] as const;
const STRING_KEYS = ['id', 'type', 'fill', 'text', 'src', 'zKey'] as const;

// Data from other people's computers is never trusted. An element that is
// missing a field, or has the wrong kind of value, is ignored instead of
// crashing the editor.
export function parseElement(raw: unknown): DesignElement | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  for (const key of NUMBER_KEYS) {
    if (typeof r[key] !== 'number' || !Number.isFinite(r[key])) return null;
  }
  for (const key of STRING_KEYS) {
    if (typeof r[key] !== 'string') return null;
  }
  if (!Object.hasOwn(ELEMENT_LABELS, r.type as string)) return null;
  return r as unknown as DesignElement;
}

export function readElement(d: DesignDoc, id: string): DesignElement | null {
  const map = d.elements.get(id);
  return map ? parseElement(map.toJSON()) : null;
}

export function readAll(d: DesignDoc): Record<string, DesignElement> {
  const result: Record<string, DesignElement> = {};
  d.elements.forEach((_map, id) => {
    const element = readElement(d, id);
    if (element) result[id] = element;
  });
  return result;
}

// --- Writes. Each one is a single Yjs transaction: one network message,
// --- and later one undo step.

export function insertElements(d: DesignDoc, items: DesignElement[]) {
  d.doc.transact(() => {
    for (const item of items) {
      const map = new Y.Map<unknown>();
      for (const [key, value] of Object.entries(item)) map.set(key, value);
      d.elements.set(item.id, map);
    }
  }, LOCAL_ORIGIN);
}

export function patchElement(d: DesignDoc, id: string, patch: Partial<Omit<DesignElement, 'id'>>) {
  d.doc.transact(() => {
    const map = d.elements.get(id);
    if (!map) return;
    for (const [key, value] of Object.entries(patch)) {
      // Skip values that did not change, so they cost no network traffic.
      if (value !== undefined && map.get(key) !== value) map.set(key, value);
    }
  }, LOCAL_ORIGIN);
}

export function deleteElements(d: DesignDoc, ids: string[]) {
  d.doc.transact(() => {
    for (const id of ids) d.elements.delete(id);
  }, LOCAL_ORIGIN);
}