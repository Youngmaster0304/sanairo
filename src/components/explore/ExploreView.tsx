import React, { useMemo, useState } from 'react';
import { Search, Users, Check, Plus, X, Compass, MessageSquare, UserPlus } from 'lucide-react';
import {
  useCommunities,
  useProfileSearch,
  useToggleFollow,
  useToggleJoinCommunity,
} from '../../hooks/useSupabase';
import { useUIStore } from '../../stores/useUIStore';
import { CommunityWithMemberCount } from '../../types';
import { CreateCommunityModal } from '../communities/CreateCommunityModal';
import { CommunityDetailModal } from '../communities/CommunityDetailModal';
import { Avatar } from '../ui/Avatar';
import { EmptyState } from '../ui/EmptyState';
import { GridSkeleton, ListSkeleton } from '../ui/Skeletons';

type ExploreTab = 'people' | 'communities';

/**
 * Explore is where you find people and communities.
 *
 * People is the default tab: every public profile is searchable by @username,
 * display name or bio, and each row opens that profile. Communities keeps its
 * own search, categories and create flow.
 */
export const ExploreView: React.FC = () => {
  const { isDarkMode, showToast, setPublicProfileUsername } = useUIStore();
  const [tab, setTab] = useState<ExploreTab>('people');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCommunity, setSelectedCommunity] = useState<CommunityWithMemberCount | null>(null);
  const [createCommunityOpen, setCreateCommunityOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const { data: people = [], isLoading: loadingPeople, isError: peopleError } = useProfileSearch(searchQuery);
  const { data: communities = [], isLoading: loadingCommunities } = useCommunities();
  const toggleJoin = useToggleJoinCommunity();
  const toggleFollow = useToggleFollow();

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-[#111111]';
  const soft = isDarkMode ? 'text-[#A8A8A8]' : 'text-slate-500';
  const faint = isDarkMode ? 'text-[#6E6E6E]' : 'text-slate-400';
  const hairline = isDarkMode ? 'border-white/[0.08]' : 'border-black/[0.08]';
  const surface = isDarkMode ? 'bg-[#121214]' : 'bg-white';
  const field = isDarkMode
    ? 'bg-[#1C1C1F] text-[#F5F5F5] placeholder-[#6E6E6E] focus:border-white/20'
    : 'bg-[#EFEFEF] text-[#111111] placeholder-slate-500 focus:border-black/15';

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(communities.map((c) => c.category).filter(Boolean) as string[]))],
    [communities]
  );

  const query = searchQuery.trim().toLowerCase().replace(/^@+/, '');
  const filteredCommunities = communities
    .filter(
      (c) =>
        (c.name.toLowerCase().includes(query) ||
          (c.description || '').toLowerCase().includes(query) ||
          (c.category || '').toLowerCase().includes(query)) &&
        (categoryFilter === 'All' || c.category === categoryFilter)
    )
    // Joined groups surface first so the list feels like "yours" at a glance.
    .sort((a, b) => Number(!!b.is_joined) - Number(!!a.is_joined));

  const clearSearch = () => setSearchQuery('');

  const clearCommunityFilters = () => {
    setSearchQuery('');
    setCategoryFilter('All');
  };

  const inputLabel = tab === 'people' ? 'Search people' : 'Search communities';
  const placeholder = tab === 'people' ? 'Search people by name or @username' : 'Search communities';
  const searching = searchQuery.trim().length > 0;

  const followPerson = (authorId: string, isFollowing: boolean, isRequested: boolean) => {
    toggleFollow.mutate(
      { authorId, isFollowing, isRequested },
      { onError: () => showToast('Could not update follow. Try again.') }
    );
  };

  return (
    <div className="pb-24 lg:pt-5">
      <div className="mx-auto w-full max-w-[975px] px-4">
        {/* Page title */}
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className={`font-display text-[26px] font-bold leading-none tracking-[-0.02em] ${ink}`}>Explore</h2>
            <p className={`mt-1.5 text-[13px] ${soft}`}>Find people to follow and communities to join.</p>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className={`pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 ${faint}`} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={placeholder}
            aria-label={inputLabel}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className={`w-full rounded-xl border border-transparent py-2.5 pl-10 pr-10 text-sm outline-none transition-colors ${field}`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear search"
              className={`ripple-host absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full transition-colors ${
                isDarkMode ? 'text-[#A8A8A8] hover:bg-white/10 hover:text-white' : 'text-slate-500 hover:bg-black/5 hover:text-black'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className={`mt-4 flex border-b ${hairline}`} role="tablist" aria-label="Explore categories">
          {([
            { id: 'people' as ExploreTab, label: 'People', icon: UserPlus },
            { id: 'communities' as ExploreTab, label: 'Communities', icon: Users },
          ]).map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={`relative -mb-px flex flex-1 items-center justify-center gap-1.5 py-3 text-[13px] font-semibold transition-colors sm:flex-none sm:px-8 ${
                  active ? ink : soft
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
                {active && (
                  <span aria-hidden="true" className={`absolute inset-x-4 bottom-0 h-0.5 rounded-full ${isDarkMode ? 'bg-[#F5F5F5]' : 'bg-[#111111]'}`} />
                )}
              </button>
            );
          })}
        </div>

        {/* PEOPLE */}
        {tab === 'people' && (
          <div className="mt-2">
            {loadingPeople ? (
              <ListSkeleton rows={6} />
            ) : peopleError ? (
              <div className="py-12 text-center">
                <p className={`text-sm font-semibold ${ink}`}>Couldn’t load people right now.</p>
                <p className={`mt-1 text-[13px] ${soft}`}>Check your connection and try again.</p>
              </div>
            ) : people.length === 0 ? (
              searching ? (
                <EmptyState
                  compact
                  icon={<Search className="h-6 w-6" />}
                  eyebrow="No matches"
                  title={`No people match “${searchQuery.trim()}”`}
                  description="Try a name, a @username, or a keyword from their bio."
                  primaryAction={{ label: 'Clear search', onClick: clearSearch }}
                />
              ) : (
                <EmptyState
                  compact
                  icon={<Users className="h-6 w-6" />}
                  eyebrow="People"
                  title="No one else is here yet"
                  description="When new people join Sanairo, they’ll show up here so you can follow them."
                />
              )
            ) : (
              <ul className={`divide-y ${hairline}`} aria-label="People">
                {people.map(({ profile, isFollowing, isRequested }) => {
                  const name = profile.display_name || profile.username;
                  return (
                    <li key={profile.id} className="flex items-center gap-3 py-3">
                      <button
                        type="button"
                        onClick={() => setPublicProfileUsername(profile.username)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        aria-label={`Open profile of ${name}`}
                      >
                        <Avatar src={profile.avatar_url} alt={name} size="md" />
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-sm font-semibold ${ink}`}>{name}</span>
                          <span className={`block truncate text-[13px] ${soft}`}>@{profile.username}</span>
                          {profile.bio && (
                            <span className={`mt-0.5 block truncate text-[12px] ${faint}`}>{profile.bio}</span>
                          )}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => followPerson(profile.id, isFollowing, isRequested)}
                        disabled={toggleFollow.isPending}
                        aria-pressed={isFollowing || isRequested}
                        aria-label={isFollowing ? `Unfollow ${name}` : isRequested ? `Cancel follow request to ${name}` : `Follow ${name}`}
                        className={`ripple-host shrink-0 rounded-lg px-4 py-2 text-[13px] font-semibold transition-colors disabled:opacity-60 ${
                          isFollowing || isRequested
                            ? isDarkMode
                              ? 'border border-white/20 bg-transparent text-[#F5F5F5] hover:bg-white/5'
                              : 'border border-black/15 bg-white text-[#111111] hover:bg-slate-50'
                            : 'bg-[#0095F6] text-white hover:bg-[#0084DA]'
                        }`}
                      >
                        {isFollowing ? 'Following' : isRequested ? 'Requested' : 'Follow'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* COMMUNITIES */}
        {tab === 'communities' && (
          <div className="mt-4">
            <div className="flex items-center justify-between gap-2">
              {categories.length > 1 ? (
                <div className="no-scrollbar -mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 pb-1">
                  {categories.map((cat) => {
                    const active = categoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        aria-pressed={active}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors active:scale-95 ${
                          active
                            ? isDarkMode ? 'bg-[#F5F5F5] text-[#111111]' : 'bg-[#111111] text-white'
                            : isDarkMode
                              ? 'bg-[#1C1C1F] text-[#D4D4D4] hover:bg-white/10'
                              : 'bg-[#EFEFEF] text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${soft}`}>
                  <Compass className="h-3.5 w-3.5" />
                  {communities.length} {communities.length === 1 ? 'community' : 'communities'}
                </span>
              )}
            </div>

            <div className="mt-3">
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
                      { icon: <MessageSquare className="h-3.5 w-3.5" />, label: 'Study circles' },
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
                    title="No communities fit that search"
                    description="Try a different keyword or clear the filters to see every community on Sanairo."
                    primaryAction={{ label: 'Clear filters', onClick: clearCommunityFilters }}
                  />
                )
              ) : (
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                  {filteredCommunities.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => setSelectedCommunity(c)}
                      className={`group flex cursor-pointer flex-col overflow-hidden rounded-xl border ${hairline} ${surface} transition-colors ${isDarkMode ? 'hover:border-white/20' : 'hover:border-black/20'}`}
                    >
                      <div className={`relative h-24 w-full overflow-hidden ${isDarkMode ? 'bg-[#1C1C1F]' : 'bg-slate-100'}`}>
                        {c.cover_url ? (
                          <img
                            src={c.cover_url}
                            alt={c.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className={`flex h-full w-full items-center justify-center ${isDarkMode ? 'text-white/30' : 'text-slate-400'}`}>
                            <Users className="h-8 w-8" />
                          </div>
                        )}
                        {c.category && (
                          <span className="absolute left-2 top-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-white">
                            {c.category}
                          </span>
                        )}
                        {c.is_joined && (
                          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-[#0095F6] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            <Check className="h-3 w-3 stroke-[3]" />
                            Joined
                          </span>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-3">
                        <div>
                          <h4 className={`line-clamp-1 text-[14px] font-semibold ${ink}`}>{c.name}</h4>
                          <p className={`mt-0.5 line-clamp-2 text-[12px] leading-snug ${soft}`}>
                            {c.description || 'A Sanairo community.'}
                          </p>
                        </div>
                        <div className={`mt-3 flex items-center justify-between gap-2 border-t pt-2.5 ${hairline}`}>
                          <span className={`flex min-w-0 items-center gap-1 text-[11.5px] ${soft}`}>
                            <Users className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{c.member_count} {c.member_count === 1 ? 'member' : 'members'}</span>
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleJoin.mutate({ communityId: c.id, isJoined: !!c.is_joined });
                            }}
                            aria-label={c.is_joined ? `Leave ${c.name}` : `Join ${c.name}`}
                            className={`shrink-0 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                              c.is_joined
                                ? isDarkMode
                                  ? 'border border-white/20 text-[#F5F5F5] hover:bg-white/5'
                                  : 'border border-black/15 text-[#111111] hover:bg-slate-50'
                                : 'bg-[#0095F6] text-white hover:bg-[#0084DA]'
                            }`}
                          >
                            {c.is_joined ? 'Joined' : 'Join'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Create community — floating action on mobile, header button on desktop */}
      <button
        type="button"
        onClick={() => setCreateCommunityOpen(true)}
        aria-label="New community"
        className="ripple-host fixed bottom-24 right-4 z-20 inline-flex items-center gap-1.5 rounded-full bg-[#0095F6] px-4 py-3 text-[13px] font-semibold text-white shadow-lg transition-colors hover:bg-[#0084DA] active:scale-95 lg:hidden"
      >
        <Plus className="h-4 w-4" />
        Community
      </button>
      <div className="mt-6 hidden justify-end lg:flex">
        <button
          type="button"
          onClick={() => setCreateCommunityOpen(true)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-[13px] font-semibold transition-colors ${isDarkMode ? 'border-white/20 text-[#F5F5F5] hover:bg-white/[0.06]' : 'border-black/15 text-[#111111] hover:bg-black/[0.04]'}`}
        >
          <Plus className="h-4 w-4" />
          New community
        </button>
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
