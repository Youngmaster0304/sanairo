import { create } from 'zustand';

// ============================================================================
// Feed Store — UI state only.
// Domain data (posts, comments, likes) lives in react-query hooks
// (src/hooks/useSupabase.ts) so the server stays the single source of truth.
// ============================================================================

interface FeedStore {
  activeTagFilter: string | null;
  setTagFilter: (tag: string | null) => void;
}

export const useFeedStore = create<FeedStore>((set) => ({
  activeTagFilter: null,
  setTagFilter: (tag) => set({ activeTagFilter: tag }),
}));
