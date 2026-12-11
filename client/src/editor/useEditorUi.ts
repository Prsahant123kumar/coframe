import { create } from 'zustand';

export type SidebarTab = 'templates' | 'elements' | 'text' | 'uploads' | 'images' | 'shapes' | 'backgrounds';

// UI-only state: which panel is open, later also zoom, tool and selection.
// The design content itself (the elements) will NOT live here.
interface EditorUiState {
  activeTab: SidebarTab;
  setActiveTab: (tab: SidebarTab) => void;
}

export const useEditorUi = create<EditorUiState>((set) => ({
  activeTab: 'shapes',
  setActiveTab: (activeTab) => set({ activeTab }),
}));