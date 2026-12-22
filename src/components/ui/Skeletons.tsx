import React from 'react';
import { useUIStore } from '../../stores/useUIStore';

/**
 * Loading placeholders.
 *
 * Every remote surface used to collapse to a blank area (or a single line of
 * "Loading…") while the request was in flight, which on a slow connection looks
 * like the app is broken. These skeletons hold the layout's shape so content
 * appears in place instead of shifting the page when it arrives.
 */

interface SkeletonProps {
  className?: string;
  /** Rounded circle instead of the default rounded rectangle. */
  circle?: boolean;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = '', circle = false }) => {
  const isDarkMode = useUIStore((s) => s.isDarkMode);
  return (
    <div
      aria-hidden="true"
      className={`skeleton ${isDarkMode ? 'skeleton-dark bg-white/[0.06]' : 'skeleton-light bg-black/[0.07]'} ${
        circle ? 'rounded-full' : 'rounded-md'
      } ${className}`}
    />
  );
};

/** Single feed card: avatar, handle, square media, action row. */
export const PostCardSkeleton: React.FC = () => {
  const isDarkMode = useUIStore((s) => s.isDarkMode);
  return (
    <div
      className={`pb-4 mb-2 lg:mb-5 lg:overflow-hidden lg:rounded-[24px] lg:border ${
        isDarkMode ? 'lg:border-white/[0.06] lg:bg-[#10131B]' : 'lg:border-black/[0.05] lg:bg-white'
      }`}
      aria-hidden="true"
    >
      <div className="flex items-center gap-2.5 px-4 py-3">
        <Skeleton circle className="w-[38px] h-[38px]" />
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-2.5 w-20" />
        </div>
        <Skeleton circle className="ml-auto h-8 w-8" />
      </div>
      <Skeleton className="w-full aspect-[4/5] rounded-none" />
      <div className="flex items-center gap-4 px-4 pt-3.5">
        <Skeleton circle className="h-7 w-7" />
        <Skeleton circle className="h-7 w-7" />
        <Skeleton circle className="h-7 w-7" />
        <Skeleton circle className="ml-auto h-7 w-7" />
      </div>
      <div className="px-4 pt-3 space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-56" />
        <Skeleton className="h-2.5 w-16" />
      </div>
    </div>
  );
};

export const FeedSkeleton: React.FC<{ count?: number }> = ({ count = 2 }) => (
  // The story ring above the feed has its own instant placeholder, so this
  // covers only the post cards.
  <div className="space-y-4" aria-busy="true" aria-label="Loading feed">
    {Array.from({ length: count }).map((_, i) => (
      <PostCardSkeleton key={i} />
    ))}
  </div>
);

/** Grid of square tiles (explore / profile). */
export const GridSkeleton: React.FC<{ cols?: string; count?: number }> = ({
  cols = 'grid-cols-2',
  count = 6,
}) => (
  <div className={`grid ${cols} gap-3`} aria-busy="true" aria-label="Loading">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="rounded-xl overflow-hidden">
        <Skeleton className="w-full aspect-[4/3] rounded-xl" />
        <div className="pt-2 space-y-1.5">
          <Skeleton className="h-3 w-3/4" />
          <Skeleton className="h-2.5 w-1/2" />
        </div>
      </div>
    ))}
  </div>
);

/** Stacked list rows (events, courses, notifications, messages). */
export const ListSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-3 py-2" aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center gap-3">
        <Skeleton className="w-12 h-12 rounded-xl" />
        <div className="flex-1 space-y-1.5">
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-2.5 w-1/3" />
        </div>
      </div>
    ))}
  </div>
);

/** Comment rows inside the comments sheet. */
export const CommentSkeleton: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="space-y-4 py-2" aria-busy="true" aria-label="Loading comments">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-start gap-2.5">
        <Skeleton circle className="w-8 h-8 shrink-0" />
        <div className="flex-1 space-y-1.5">
          <Skeleton className="h-2.5 w-24" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      </div>
    ))}
  </div>
);
