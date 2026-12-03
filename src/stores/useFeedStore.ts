import { create } from 'zustand';

// ============================================================================
// Feed Store — UI state only.
// Domain data (posts, comments, likes) lives in react-query hooks
// (src/hooks/useSupabase.ts) so the server stays the single source of truth.
// ============================================================================

interface FeedStore {
  activeTagFilter: string | null;
  scrollMinutes: number;
  showSoftBreakCard: boolean;

  setTagFilter: (tag: string | null) => void;
  incrementScrollTime: () => void;
  dismissSoftBreakCard: () => void;
}

export const useFeedStore = create<FeedStore>((set, get) => ({
  activeTagFilter: null,
  scrollMinutes: 12,
  showSoftBreakCard: true,

  setTagFilter: (tag) => set({ activeTagFilter: tag }),

  incrementScrollTime: () => {
    const { scrollMinutes } = get();
    const newMinutes = scrollMinutes + 1;
    set({
      scrollMinutes: newMinutes,
      showSoftBreakCard: newMinutes >= 15,
    });
  },

  dismissSoftBreakCard: () => set({ showSoftBreakCard: false }),
}));
