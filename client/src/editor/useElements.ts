import { create } from 'zustand';
import { IMAGE_MAX_SIDE, createElement, type DesignElement, type ElementType } from './elements';

type Elements = Record<string, DesignElement>;
type ReorderMode = 'forward' | 'backward' | 'front' | 'back';

const inOrder = (elements: Elements) => Object.values(elements).sort((a, b) => a.z - b.z);

function reorder(elements: Elements, id: string, mode: ReorderMode): Elements {
  const list = inOrder(elements);
  const from = list.findIndex((e) => e.id === id);
  if (from < 0) return elements;
  const [item] = list.splice(from, 1);
  const last = list.length;
  const to =
    mode === 'forward' ? Math.min(from + 1, last) :
    mode === 'backward' ? Math.max(from - 1, 0) :
    mode === 'front' ? last : 0;
  list.splice(to, 0, item);
  const next = { ...elements };
  list.forEach((e, index) => {
    if (e.z !== index) next[e.id] = { ...next[e.id], z: index };
  });
  return next;
}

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

export const useElements = create<ElementsState>((set, get) => ({
  elements: {},

  add: (type) => {
    const list = Object.values(get().elements);
    const z = list.length ? Math.max(...list.map((e) => e.z)) + 1 : 0;
    const element = createElement(type, z, list.length);
    set((s) => ({ elements: { ...s.elements, [element.id]: element } }));
    return element.id;
  },

  addImage: (src, naturalWidth, naturalHeight) => {
    const list = Object.values(get().elements);
    const z = list.length ? Math.max(...list.map((e) => e.z)) + 1 : 0;
    const fit = Math.min(1, IMAGE_MAX_SIDE / Math.max(naturalWidth, naturalHeight));
    const element = createElement('image', z, list.length, {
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
    const source = get().elements[id];
    if (!source) return null;
    const top = Math.max(...Object.values(get().elements).map((e) => e.z));
    const copy: DesignElement = { ...source, id: crypto.randomUUID(), x: source.x + 32, y: source.y + 32, z: top + 1 };
    set((s) => ({ elements: { ...s.elements, [copy.id]: copy } }));
    return copy.id;
  },

  // Copies keep their stacking order relative to each other, all above everything.
  duplicateMany: (ids) => {
    const all = get().elements;
    const sources = ids
      .map((id) => all[id])
      .filter((e): e is DesignElement => Boolean(e))
      .sort((a, b) => a.z - b.z);
    if (sources.length === 0) return [];
    let top = Math.max(...Object.values(all).map((e) => e.z));
    const copies = sources.map((e) => ({ ...e, id: crypto.randomUUID(), x: e.x + 32, y: e.y + 32, z: ++top }));
    set((s) => ({ elements: { ...s.elements, ...Object.fromEntries(copies.map((c) => [c.id, c])) } }));
    return copies.map((c) => c.id);
  },

  bringForward: (id) => set((s) => ({ elements: reorder(s.elements, id, 'forward') })),
  sendBackward: (id) => set((s) => ({ elements: reorder(s.elements, id, 'backward') })),
  bringToFront: (id) => set((s) => ({ elements: reorder(s.elements, id, 'front') })),
  sendToBack: (id) => set((s) => ({ elements: reorder(s.elements, id, 'back') })),

  reset: () => set({ elements: {} }),
}));