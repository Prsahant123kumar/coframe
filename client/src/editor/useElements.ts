import { create } from 'zustand';
import type * as Y from 'yjs';
import {
  createDesignDoc,
  deleteElements,
  insertElements,
  parseElement,
  patchElement,
  readAll,
  type DesignDoc,
} from './designDoc';
import { IMAGE_MAX_SIDE, createElement, type DesignElement, type ElementType } from './elements';
import { keyForMove, keyOnTop, keysOnTop, sortByLayer, type LayerMove } from './layers';
import { useEditorUi } from './useEditorUi';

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

// The live shared document for the open design. The network connection
// (Step 22) attaches to this same object.
let design: DesignDoc = createDesignDoc();
export const getDesignDoc = () => design;

export const useElements = create<ElementsState>((set, get) => {
  // The store below is a read-only mirror of the Yjs document, so every screen
  // keeps working with plain objects. All changes go to the document first,
  // and the document tells this mirror what changed.
  function attach(d: DesignDoc) {
    const onChange = (events: Y.YEvent<any>[]) => {
      const changed = new Set<string>();
      for (const event of events) {
        if (event.target === d.elements) {
          event.changes.keys.forEach((_change, key) => changed.add(key)); // added or removed
        } else {
          const id = event.path[0]; // a property inside one element changed
          if (typeof id === 'string') changed.add(id);
        }
      }
      set((s) => {
        const next = { ...s.elements };
        for (const id of changed) {
          const map = d.elements.get(id);
          const element = map ? parseElement(map.toJSON()) : null;
          if (element) next[id] = element;
          else delete next[id];
        }
        return { elements: next };
      });
      // If someone deleted an element you had selected, drop it from the selection.
      const ui = useEditorUi.getState();
      const still = ui.selectedIds.filter((id) => Object.hasOwn(get().elements, id));
      if (still.length !== ui.selectedIds.length) ui.setSelection(still);
    };
    d.elements.observeDeep(onChange);
    return () => d.elements.unobserveDeep(onChange);
  }

  let detach = attach(design);

  return {
    elements: readAll(design),

    add: (type) => {
      const all = get().elements;
      const element = createElement(type, keyOnTop(all), Object.keys(all).length);
      insertElements(design, [element]);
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
      insertElements(design, [element]);
      return element.id;
    },

    update: (id, patch) => patchElement(design, id, patch),

    remove: (id) => deleteElements(design, [id]),
    removeMany: (ids) => deleteElements(design, ids),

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
      insertElements(design, [copy]);
      return copy.id;
    },

    // Copies keep their stacking order relative to each other, all above everything.
    duplicateMany: (ids) => {
      const all = get().elements;
      const sources = sortByLayer(ids.map((id) => all[id]).filter((e): e is DesignElement => Boolean(e)));
      if (sources.length === 0) return [];
      const keys = keysOnTop(all, sources.length);
      const copies = sources.map((e, i) => ({ ...e, id: crypto.randomUUID(), x: e.x + 32, y: e.y + 32, zKey: keys[i] }));
      insertElements(design, copies);
      return copies.map((c) => c.id);
    },

    bringForward: (id) => moveLayer(id, 'forward'),
    sendBackward: (id) => moveLayer(id, 'backward'),
    bringToFront: (id) => moveLayer(id, 'front'),
    sendToBack: (id) => moveLayer(id, 'back'),

    // Start from a brand new, empty document (used when a different design is
    // opened). This must NEVER delete elements from the old document, because
    // once the document is shared, deleting would delete them for everybody.
    reset: () => {
      detach();
      design.doc.destroy();
      design = createDesignDoc();
      detach = attach(design);
      set({ elements: {} });
    },
  };

  function moveLayer(id: string, move: LayerMove) {
    const zKey = keyForMove(get().elements, id, move);
    if (zKey !== null) patchElement(design, id, { zKey });
  }
});