import { create } from 'zustand';
import { TabType } from '../types';

interface UIStore {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  isComposerOpen: boolean;
  setComposerOpen: (open: boolean) => void;
  isNotificationsOpen: boolean;
  setNotificationsOpen: (open: boolean) => void;
  isOnboardingOpen: boolean;
  setOnboardingOpen: (open: boolean) => void;
  selectedPostId: string | null;
  setSelectedPostId: (id: string | null) => void;
  selectedCourseId: string | null;
  setSelectedCourseId: (id: string | null) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
}

export const useUIStore = create<UIStore>((set) => ({
  activeTab: 'feed',
  setActiveTab: (tab) => set({ activeTab: tab }),
  isComposerOpen: false,
  setComposerOpen: (open) => set({ isComposerOpen: open }),
  isNotificationsOpen: false,
  setNotificationsOpen: (open) => set({ isNotificationsOpen: open }),
  isOnboardingOpen: false,
  setOnboardingOpen: (open) => set({ isOnboardingOpen: open }),
  selectedPostId: null,
  setSelectedPostId: (id) => set({ selectedPostId: id }),
  selectedCourseId: null,
  setSelectedCourseId: (id) => set({ selectedCourseId: id }),
  isDarkMode: true,
  toggleDarkMode: () => set((state) => ({ isDarkMode: !state.isDarkMode })),
}));
