import { create } from 'zustand';
import { createElement, type DesignElement, type ElementType } from './elements';

// The design content. The rest of the editor only talks to these functions.
// In Milestone 4 the same functions write to a Yjs document instead.
interface ElementsState {
  elements: Record<string, DesignElement>;
  add: (type: ElementType) => string;
  update: (id: string, patch: Partial<Omit<DesignElement, 'id'>>) => void;
  remove: (id: string) => void;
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

  reset: () => set({ elements: {} }),
}));