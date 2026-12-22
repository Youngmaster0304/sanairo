import React, { useMemo, useState } from 'react';
import { Search, Users, Check, Plus, X, Compass, Sparkles, MessagesSquare } from 'lucide-react';
import {
  useCommunities,
  useToggleJoinCommunity,
} from '../../hooks/useSupabase';
import { useUIStore } from '../../stores/useUIStore';
import { CommunityWithMemberCount } from '../../types';
import { CreateCommunityModal } from '../communities/CreateCommunityModal';
import { CommunityDetailModal } from '../communities/CommunityDetailModal';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { GridSkeleton } from '../ui/Skeletons';

const JOINED_KEY = '__joined__';
const MEMBER_KEY = '__member__';

/**
 * Explore is the discovery surface for communities.
 *
 * It is deliberately communities-only: no courses or events tabs. The zero
 * state is a designed invitation to start the first group rather than a dead
 * line of grey text.
 */
export const ExploreView: React.FC = () => {
  const { isDarkMode } = useUIStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCommunity, setSelectedCommunity] = useState<CommunityWithMemberCount | null>(null);
  const [createCommunityOpen, setCreateCommunityOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const { data: communities = [], isLoading: loadingCommunities } = useCommunities();
  const toggleJoin = useToggleJoinCommunity();

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-slate-900';
  const soft = isDarkMode ? 'text-[#8D97AA]' : 'text-slate-500';
  const faint = isDarkMode ? 'text-[#667085]' : 'text-slate-400';
  const cardBg = isDarkMode ? 'bg-[#0B0E15]/85' : 'bg-white';
  const border = isDarkMode ? 'border-white/[0.07]' : 'border-black/[0.06]';

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(communities.map((c) => c.category).filter(Boolean) as string[]))],
    [communities]
  );

  const query = searchQuery.trim().toLowerCase();
  const filteredCommunities = communities
    .filter((c) =>
      c.name.toLowerCase().includes(query) &&
      (categoryFilter === 'All' || c.category === categoryFilter)
    )
    // Joined groups surface first so the list feels like "yours" at a glance.
    .sort((a, b) => Number(!!b.is_joined) - Number(!!a.is_joined));

  const joinedCount = communities.filter((c) => c.is_joined).length;
  const hasActiveFilter = query.length > 0 || categoryFilter !== 'All';

  const clearFilters = () => {
    setSearchQuery('');
    setCategoryFilter('All');
  };

  return (
    <div className="pb-20 pt-2 lg:pt-0">
      {/* Hero */}
      <section className="px-4">
        <div className="relative isolate overflow-hidden rounded-[28px] border border-white/[0.07] bg-[linear-gradient(135deg,#101B31_0%,#0B1220_52%,#0A0D14_100%)] p-5 shadow-[0_34px_90px_-56px_rgba(0,0,0,0.95)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 -z-10 h-56 w-56 rounded-full bg-[#0095F6]/30 blur-[70px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-10 -z-10 h-48 w-48 rounded-full bg-[#7C5CFF]/25 blur-[70px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-6 top-5 hidden h-16 w-16 rotate-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] text-[#6FBEFF] backdrop-blur-sm sm:flex"
          >
            <MessagesSquare className="h-7 w-7" />
          </div>

          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.24em] text-[#6FBEFF]">
            <Compass className="h-3.5 w-3.5" />
            Discover
          </p>
          <h2 className="mt-2 font-display text-[30px] font-extrabold leading-[1.05] tracking-[-0.03em] text-white">
            Explore
          </h2>
          <p className="mt-2 max-w-[340px] text-[13px] leading-relaxed text-[#A9B4C6]">
            Find your people. Join small communities built around what you want to learn and become.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[#DCE6F5] backdrop-blur-sm">
              <Users className="h-3.5 w-3.5 text-[#6FBEFF]" />
              {communities.length} {communities.length === 1 ? 'group' : 'groups'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[#DCE6F5] backdrop-blur-sm">
              <Check className="h-3.5 w-3.5 text-[#3DDC84]" />
              {joinedCount} joined
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[#DCE6F5] backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#C4B5FD]" />
              Shared interests
            </span>
          </div>

          {/* Search */}
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#7F8BA0]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search communities..."
              aria-label="Search communities"
              className="w-full rounded-2xl border border-white/[0.08] bg-[#070A10]/70 py-3 pl-11 pr-11 text-sm text-white placeholder-[#6F7A8D] outline-none backdrop-blur-md transition-colors focus:border-[#0095F6]/70 focus:ring-2 focus:ring-[#0095F6]/25"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="ripple-host absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#8D97AA] transition-colors hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Toolbar */}
      <div className="mt-5 flex items-center justify-between gap-2 px-4">
        <div className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${
          isDarkMode
            ? 'border-[#0095F6]/35 bg-[#0095F6]/10 text-[#6FBEFF]'
            : 'border-[#0095F6]/25 bg-[#0095F6]/8 text-[#0077D4]'
        }`}>
          <Users className="h-3.5 w-3.5" />
          Communities
        </div>
        <button
          type="button"
          onClick={() => setCreateCommunityOpen(true)}
          className="ripple-host inline-flex shrink-0 items-center gap-1.5 rounded-full brand-gradient px-3.5 py-2 text-xs font-bold text-white shadow-[0_12px_28px_-12px_rgba(0,149,246,0.95)] ring-1 ring-white/15 transition-transform active:scale-[0.97]"
        >
          <Plus className="h-3.5 w-3.5 stroke-[2.6]" />
          New group
        </button>
      </div>

      {/* Category chips */}
      {categories.length > 1 && (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          {categories.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                aria-pressed={active}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition-all active:scale-95 ${
                  active
                    ? 'border-transparent brand-gradient text-white shadow-[0_8px_20px_-10px_rgba(0,149,246,0.9)]'
                    : isDarkMode
                      ? 'border-white/[0.08] bg-white/[0.04] text-[#B7C1D0] hover:bg-white/[0.08]'
                      : 'border-black/[0.06] bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      {/* Content */}
      <div className="mt-4 px-4">
        {loadingCommunities ? (
          <GridSkeleton cols="grid-cols-2 lg:grid-cols-3" count={4} />
        ) : filteredCommunities.length === 0 ? (
          communities.length === 0 ? (
            <EmptyState
              icon={<Users className="h-7 w-7" />}
              eyebrow="Communities"
              title="Start the first community"
              description="Bring together a few people around one shared interest. Give your group a name, pick a topic, and invite others to join."
              hints={[
                { icon: <Sparkles className="h-3.5 w-3.5" />, label: 'Study circles' },
                { icon: <Users className="h-3.5 w-3.5" />, label: 'Project teams' },
                { icon: <Compass className="h-3.5 w-3.5" />, label: 'Shared interests' },
              ]}
              primaryAction={{
                label: 'Create a community',
                icon: <Plus className="h-4 w-4" />,
                onClick: () => setCreateCommunityOpen(true),
              }}
            />
          ) : (
            <EmptyState
              compact
              icon={<Search className="h-6 w-6" />}
              eyebrow="No matches"
              title="No groups fit that search"
              description="Try a different keyword or clear the filters to see every community on Sanairo."
              primaryAction={{ label: 'Clear filters', onClick: clearFilters }}
            />
          )
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {filteredCommunities.map((c) => (
              <div
                key={c.id}
                onClick={() => setSelectedCommunity(c)}
                className={`${cardBg} group relative flex cursor-pointer flex-col overflow-hidden rounded-[22px] border ${border} shadow-[0_24px_60px_-46px_rgba(0,0,0,0.9)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0095F6]/40 hover:shadow-[0_28px_60px_-38px_rgba(0,149,246,0.55)]`}
              >
                <div className="relative h-28 w-full overflow-hidden">
                  {c.cover_url ? (
                    <img
                      src={c.cover_url}
                      alt={c.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[linear-gradient(135deg,rgba(0,149,246,0.85),rgba(124,92,255,0.75)_55%,rgba(255,46,136,0.55))]">
                      <Users className="h-8 w-8 text-white/85" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                  {c.category && (
                    <span className="absolute right-2 top-2 rounded-full border border-white/15 bg-black/55 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#8FD0FF] backdrop-blur-md">
                      {c.category}
                    </span>
                  )}
                  {c.is_joined && (
                    <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-[#0095F6] px-2 py-0.5 text-[10px] font-bold text-white shadow-[0_6px_16px_-6px_rgba(0,149,246,0.9)]">
                      <Check className="h-3 w-3 stroke-[3]" />
                      Member
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    <h4 className={`line-clamp-1 font-display text-[14px] font-bold tracking-[-0.01em] transition-colors group-hover:text-[#4DAFFF] ${ink}`}>
                      {c.name}
                    </h4>
                    <p className={`mt-1 line-clamp-2 text-[11.5px] leading-relaxed ${soft}`}>
                      {c.description || 'A Sanairo community group.'}
                    </p>
                  </div>
                  <div className={`mt-3 flex items-center justify-between gap-2 border-t pt-2.5 ${border}`}>
                    <div className={`flex min-w-0 items-center gap-1 text-[11px] font-medium ${soft}`}>
                      <Users className="h-3.5 w-3.5 shrink-0 text-[#4DAFFF]" />
                      <span className="truncate">{c.member_count} {c.member_count === 1 ? 'member' : 'members'}</span>
                    </div>
                    <Button
                      variant={c.is_joined ? 'surface' : 'gold'}
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleJoin.mutate({ communityId: c.id, isJoined: !!c.is_joined });
                      }}
                      className="shrink-0 px-2.5 py-1 text-[11px]"
                    >
                      {c.is_joined ? (
                        <>
                          <Check className="h-3 w-3 text-[#3DDC84]" />
                          <span>Joined</span>
                        </>
                      ) : (
                        <span>Join</span>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedCommunity && (
        <CommunityDetailModal
          community={communities.find((c) => c.id === selectedCommunity.id) || selectedCommunity}
          onClose={() => setSelectedCommunity(null)}
        />
      )}
      {createCommunityOpen && <CreateCommunityModal onClose={() => setCreateCommunityOpen(false)} />}
    </div>
  );
};
