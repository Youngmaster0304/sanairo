import { create } from 'zustand';
import { TabType } from '../types';

export interface ContentWarningNotice {
  /** 1-based strike number; null when the server could not count it */
  count: number | null;
  reason: string;
  categories: string[];
  /** True on the third strike — the account is now suspended */
  banned: boolean;
}

interface UIStore {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  isComposerOpen: boolean;
  setComposerOpen: (open: boolean) => void;
  isNotificationsOpen: boolean;
  setNotificationsOpen: (open: boolean) => void;
  isMessagesOpen: boolean;
  setMessagesOpen: (open: boolean) => void;
  /** Content warning shown after a post is removed by moderation */
  contentWarning: ContentWarningNotice | null;
  setContentWarning: (notice: ContentWarningNotice | null) => void;
  /** Shown when a post is held for a human safety check */
  reviewNotice: string | null;
  setReviewNotice: (notice: string | null) => void;
  isOnboardingOpen: boolean;
  setOnboardingOpen: (open: boolean) => void;
  selectedPostId: string | null;
  setSelectedPostId: (id: string | null) => void;
  selectedCourseId: string | null;
  setSelectedCourseId: (id: string | null) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  /** Transient confirmation message ("Link copied") */
  toast: string | null;
  showToast: (message: string) => void;
  clearToast: () => void;
}

export const useUIStore = create<UIStore>((set) => ({
  activeTab: 'feed',
  setActiveTab: (tab) => set({ activeTab: tab }),
  isComposerOpen: false,
  setComposerOpen: (open) => set({ isComposerOpen: open }),
  isNotificationsOpen: false,
  setNotificationsOpen: (open) => set({ isNotificationsOpen: open }),
  isMessagesOpen: false,
  setMessagesOpen: (open) => set({ isMessagesOpen: open }),
  contentWarning: null,
  setContentWarning: (notice) => set({ contentWarning: notice }),
  reviewNotice: null,
  setReviewNotice: (notice) => set({ reviewNotice: notice }),
  isOnboardingOpen: false,
  setOnboardingOpen: (open) => set({ isOnboardingOpen: open }),
  selectedPostId: null,
  setSelectedPostId: (id) => set({ selectedPostId: id }),
  selectedCourseId: null,
  setSelectedCourseId: (id) => set({ selectedCourseId: id }),
  isDarkMode: true,
  toggleDarkMode: () => set((state) => ({ isDarkMode: !state.isDarkMode })),
  toast: null,
  showToast: (message) => {
    set({ toast: message });
    window.setTimeout(() => {
      // Only clear if the same message is still showing.
      set((state) => (state.toast === message ? { toast: null } : state));
    }, 2600);
  },
  clearToast: () => set({ toast: null }),
}));
