import { create } from 'zustand';
import { IMAGE_MAX_SIDE, createElement, type DesignElement, type ElementType } from './elements';

type Elements = Record<string, DesignElement>;
type ReorderMode = 'forward' | 'backward' | 'front' | 'back';

const inOrder = (elements: Elements) => Object.values(elements).sort((a, b) => a.z - b.z);

// Moves one element within the stack, then renumbers z as 0, 1, 2, ...
// Only elements whose number actually changed are replaced.
function reorder(elements: Elements, id: string, mode: ReorderMode): Elements {
  const list = inOrder(elements);
  const from = list.findIndex((e) => e.id === id);
  if (from < 0) return elements;

  const [item] = list.splice(from, 1);
  const last = list.length; // length after removing the item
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

// The design content. The rest of the editor only talks to these functions.
// In Milestone 4 the same functions write to a Yjs document instead.
interface ElementsState {
  elements: Elements;
  add: (type: ElementType) => string;
  addImage: (src: string, naturalWidth: number, naturalHeight: number) => string;
  update: (id: string, patch: Partial<Omit<DesignElement, 'id'>>) => void;
  remove: (id: string) => void;
  duplicate: (id: string) => string | null;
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
  // Adds an image, shrunk to fit IMAGE_MAX_SIDE but never enlarged, with its shape kept.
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

  // A copy of the element, nudged down and right, on top of everything.
  duplicate: (id) => {
    const source = get().elements[id];
    if (!source) return null;
    const top = Math.max(...Object.values(get().elements).map((e) => e.z));
    const copy: DesignElement = { ...source, id: crypto.randomUUID(), x: source.x + 32, y: source.y + 32, z: top + 1 };
    set((s) => ({ elements: { ...s.elements, [copy.id]: copy } }));
    return copy.id;
  },

  bringForward: (id) => set((s) => ({ elements: reorder(s.elements, id, 'forward') })),
  sendBackward: (id) => set((s) => ({ elements: reorder(s.elements, id, 'backward') })),
  bringToFront: (id) => set((s) => ({ elements: reorder(s.elements, id, 'front') })),
  sendToBack: (id) => set((s) => ({ elements: reorder(s.elements, id, 'back') })),

  reset: () => set({ elements: {} }),
}));