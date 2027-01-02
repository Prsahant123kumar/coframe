import { create } from 'zustand';
import type { CollabStatus } from '../collab/connection';
import type { Person } from '../collab/presence';

export type SidebarTab = 'templates' | 'elements' | 'text' | 'uploads' | 'images' | 'shapes' | 'backgrounds';

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 8;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

// UI-only state: which panel is open, what is selected, and how the page is viewed.
// The design content itself (the elements) does NOT live here.
interface EditorUiState {
  activeTab: SidebarTab;
  setActiveTab: (tab: SidebarTab) => void;

  people: Person[]; // others who have this design open (one per tab)
  setPeople: (people: Person[]) => void;

  selectedIds: string[]; // every selected element, in no particular order
  select: (id: string | null) => void; // select only this one (null clears)
  toggleSelect: (id: string) => void; // Shift-click: add or remove one
  setSelection: (ids: string[]) => void; // replace the whole selection

  canEdit: boolean; // false for viewers: the canvas and panels become read-only
  setCanEdit: (canEdit: boolean) => void;

  // The live connection to the collaboration server.
  collabStatus: CollabStatus;
  collabMessage: string; // why it ended, when it ended
  setCollab: (status: CollabStatus, message?: string) => void;

  // View: zoom 1 means "page fits the screen". pan is an offset in screen pixels
  // from the centred position.
  zoom: number;
  pan: { x: number; y: number };
  baseScale: number; // the scale that fits the page, published by the canvas
  setBaseScale: (scale: number) => void;
  setView: (zoom: number, pan: { x: number; y: number }) => void;
  zoomBy: (factor: number) => void;
  resetView: () => void;
}

export const useEditorUi = create<EditorUiState>((set) => ({
  activeTab: 'shapes',
  setActiveTab: (activeTab) => set({ activeTab }),

  people: [],
  setPeople: (people) => set({ people }),

  selectedIds: [],
  // Returning the same state means "nothing changed", so no re-render happens.
  select: (id) =>
    set((s) => {
      if (id === null) return s.selectedIds.length ? { selectedIds: [] } : s;
      return s.selectedIds.length === 1 && s.selectedIds[0] === id ? s : { selectedIds: [id] };
    }),
  toggleSelect: (id) =>
    set((s) => ({
      selectedIds: s.selectedIds.includes(id) ? s.selectedIds.filter((x) => x !== id) : [...s.selectedIds, id],
    })),
  setSelection: (selectedIds) => set({ selectedIds }),

  // Read-only until the design has loaded and we know the person's role.
  canEdit: false,
  setCanEdit: (canEdit) => set({ canEdit }),

  collabStatus: 'connecting',
  collabMessage: '',
  setCollab: (collabStatus, collabMessage = '') => set({ collabStatus, collabMessage }),

  zoom: 1,
  pan: { x: 0, y: 0 },
  baseScale: 1,
  setBaseScale: (baseScale) => set({ baseScale }),
  setView: (zoom, pan) => set({ zoom: clamp(zoom, MIN_ZOOM, MAX_ZOOM), pan }),

  // Zooming around the centre of the screen: the pan scales with the zoom.
  zoomBy: (factor) =>
    set((s) => {
      const zoom = clamp(s.zoom * factor, MIN_ZOOM, MAX_ZOOM);
      const ratio = zoom / s.zoom;
      return { zoom, pan: { x: s.pan.x * ratio, y: s.pan.y * ratio } };
    }),

  resetView: () => set({ zoom: 1, pan: { x: 0, y: 0 } }),
}));