import { create } from 'zustand';

export type SidebarTab = 'templates' | 'elements' | 'text' | 'uploads' | 'images' | 'shapes' | 'backgrounds';

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 8;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

// UI-only state: which panel is open, what is selected, and how the page is viewed.
// The design content itself (the elements) does NOT live here.
interface EditorUiState {
  activeTab: SidebarTab;
  setActiveTab: (tab: SidebarTab) => void;

  selectedId: string | null;
  select: (id: string | null) => void;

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

  selectedId: null,
  select: (selectedId) => set({ selectedId }),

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