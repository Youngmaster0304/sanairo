import { create } from 'zustand';

// ============================================================================
// Discover Store — UI state only (sub-tab selection).
// Communities / Events / Courses data comes from react-query hooks
// in src/hooks/useSupabase.ts.
// ============================================================================

interface DiscoverStore {
  activeSubTab: 'communities' | 'events' | 'courses';
  setActiveSubTab: (tab: 'communities' | 'events' | 'courses') => void;
}

export const useDiscoverStore = create<DiscoverStore>((set) => ({
  activeSubTab: 'communities',
  setActiveSubTab: (tab) => set({ activeSubTab: tab }),
}));
