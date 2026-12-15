import { create } from 'zustand';
import { IMAGE_MAX_SIDE, createElement, type DesignElement, type ElementType } from './elements';
import { keyForMove, keyOnTop, keysOnTop, sortByLayer, type LayerMove } from './layers';

type Elements = Record<string, DesignElement>;

interface ElementsState {
  elements: Elements;
  add: (type: ElementType) => string;
  addImage: (src: string, naturalWidth: number, naturalHeight: number) => string;
  update: (id: string, patch: Partial<Omit<DesignElement, 'id'>>) => void;
  remove: (id: string) => void;
  removeMany: (ids: string[]) => void;
  duplicate: (id: string) => string | null;
  duplicateMany: (ids: string[]) => string[];
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;
  reset: () => void;
}

// Changes only the moved element's key. Nothing else is touched.
function moveLayer(elements: Elements, id: string, move: LayerMove): Elements {
  const zKey = keyForMove(elements, id, move);
  if (zKey === null) return elements;
  return { ...elements, [id]: { ...elements[id], zKey } };
}

export const useElements = create<ElementsState>((set, get) => ({
  elements: {},

  add: (type) => {
    const all = get().elements;
    const element = createElement(type, keyOnTop(all), Object.keys(all).length);
    set((s) => ({ elements: { ...s.elements, [element.id]: element } }));
    return element.id;
  },

  addImage: (src, naturalWidth, naturalHeight) => {
    const all = get().elements;
    const fit = Math.min(1, IMAGE_MAX_SIDE / Math.max(naturalWidth, naturalHeight));
    const element = createElement('image', keyOnTop(all), Object.keys(all).length, {
      src,
      width: Math.max(20, Math.round(naturalWidth * fit)),
      height: Math.max(20, Math.round(naturalHeight * fit)),
    });
    set((s) => ({ elements: { ...s.elements, [element.id]: element } }));
    return element.id;
  },

  update: (id, patch) =>
    set((s) => {
      const current = s.elements[id];
      if (!current) return s;
      return { elements: { ...s.elements, [id]: { ...current, ...patch } } };
    }),

  remove: (id) =>
    set((s) => {
      const next = { ...s.elements };
      delete next[id];
      return { elements: next };
    }),

  // One change for the whole group. In Milestone 4 this becomes one Yjs
  // transaction, so collaborators and undo see a single step.
  removeMany: (ids) =>
    set((s) => {
      const next = { ...s.elements };
      ids.forEach((id) => delete next[id]);
      return { elements: next };
    }),

  duplicate: (id) => {
    const all = get().elements;
    const source = all[id];
    if (!source) return null;
    const copy: DesignElement = {
      ...source,
      id: crypto.randomUUID(),
      x: source.x + 32,
      y: source.y + 32,
      zKey: keyOnTop(all),
    };
    set((s) => ({ elements: { ...s.elements, [copy.id]: copy } }));
    return copy.id;
  },

  // Copies keep their stacking order relative to each other, all above everything.
  duplicateMany: (ids) => {
    const all = get().elements;
    const sources = sortByLayer(ids.map((id) => all[id]).filter((e): e is DesignElement => Boolean(e)));
    if (sources.length === 0) return [];
    const keys = keysOnTop(all, sources.length);
    const copies = sources.map((e, i) => ({ ...e, id: crypto.randomUUID(), x: e.x + 32, y: e.y + 32, zKey: keys[i] }));
    set((s) => ({ elements: { ...s.elements, ...Object.fromEntries(copies.map((c) => [c.id, c])) } }));
    return copies.map((c) => c.id);
  },

  bringForward: (id) => set((s) => ({ elements: moveLayer(s.elements, id, 'forward') })),
  sendBackward: (id) => set((s) => ({ elements: moveLayer(s.elements, id, 'backward') })),
  bringToFront: (id) => set((s) => ({ elements: moveLayer(s.elements, id, 'front') })),
  sendToBack: (id) => set((s) => ({ elements: moveLayer(s.elements, id, 'back') })),

  reset: () => set({ elements: {} }),
}));