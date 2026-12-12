import { create } from 'zustand';

export type SidebarTab = 'templates' | 'elements' | 'text' | 'uploads' | 'images' | 'shapes' | 'backgrounds';

// UI-only state: which panel is open and which element is selected.
// The design content itself (the elements) does NOT live here.
interface EditorUiState {
  activeTab: SidebarTab;
  setActiveTab: (tab: SidebarTab) => void;
  selectedId: string | null;
  select: (id: string | null) => void;
}

export const useEditorUi = create<EditorUiState>((set) => ({
  activeTab: 'shapes',
  setActiveTab: (activeTab) => set({ activeTab }),
  selectedId: null,
  select: (selectedId) => set({ selectedId }),
}));