import React, { useMemo, useState } from 'react';
import { Sparkles, Target, Check, ArrowRight, ChevronDown, Plus, Search, Compass } from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { Button } from '../ui/Button';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';

/**
 * First-run personalization: pick your fields (AI, Finance, Technology, …),
 * set a daily goal. Popular fields show first; “More interests” expands a
 * searchable grouped list, and you can add fields of your own.
 */

const POPULAR_FIELDS = [
  'AI',
  'Technology',
  'Finance & Investing',
  'Learning',
  'Machine Learning',
  'Productivity',
  'Health & Fitness',
  'Career Growth',
];

const FIELD_GROUPS: { label: string; fields: string[] }[] = [
  { label: 'Technology', fields: ['AI', 'Machine Learning', 'Technology', 'Coding & Software', 'Gadgets & Apps', 'Cybersecurity', 'Data Science'] },
  { label: 'Finance & Career', fields: ['Finance & Investing', 'Startups', 'Business', 'Marketing', 'Career Growth', 'Freelancing'] },
  { label: 'Learning & Mind', fields: ['Learning', 'Books', 'Productivity', 'Mindfulness', 'Psychology', 'Languages', 'Study Techniques'] },
  { label: 'Creative', fields: ['Design', 'Music', 'Film & Video', 'Photography', 'Writing', 'Art', 'Content Creation'] },
  { label: 'Lifestyle', fields: ['Health & Fitness', 'Nutrition', 'Travel', 'Food & Cooking', 'Sports', 'Fashion'] },
  { label: 'Community', fields: ['Community', 'Events & Meetups', 'Social Impact', 'Gaming', 'Memes & Fun'] },
];

const GOAL_SUGGESTIONS = [
  '30 min study daily',
  '1 hour deep work daily',
  '2 hours deep work daily',
  'Read 20 pages daily',
  'No phone first hour',
];

const MAX_INTERESTS = 12;

export const OnboardingModal: React.FC = () => {
  const { isOnboardingOpen, setOnboardingOpen, showToast } = useUIStore();
  const { completeOnboarding } = useAuthStore();

  const [selected, setSelected] = useState<string[]>(['AI', 'Learning', 'Technology']);
  const [goal, setGoal] = useState('2 hours deep work daily');
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState('');
  const [customField, setCustomField] = useState('');

  const toggle = (field: string) => {
    if (selected.includes(field)) {
      setSelected(selected.filter((f) => f !== field));
    } else {
      if (selected.length >= MAX_INTERESTS) {
        showToast(`You can pick up to ${MAX_INTERESTS} fields`);
        return;
      }
      setSelected([...selected, field]);
    }
  };

  const addCustom = () => {
    const cleaned = customField.trim().replace(/\s+/g, ' ').slice(0, 30);
    if (!cleaned) return;
    if (selected.some((f) => f.toLowerCase() === cleaned.toLowerCase())) {
      setCustomField('');
      return;
    }
    if (selected.length >= MAX_INTERESTS) {
      showToast(`You can pick up to ${MAX_INTERESTS} fields`);
      return;
    }
    setSelected([...selected, cleaned]);
    setCustomField('');
  };

  const customFields = useMemo(
    () =>
      selected.filter(
        (f) =>
          !POPULAR_FIELDS.includes(f) &&
          !FIELD_GROUPS.some((g) => g.fields.includes(f))
      ),
    [selected]
  );

  const visibleGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return FIELD_GROUPS;
    return FIELD_GROUPS.map((g) => ({
      label: g.label,
      fields: g.fields.filter((f) => f.toLowerCase().includes(q)),
    })).filter((g) => g.fields.length > 0);
  }, [search]);

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    completeOnboarding(selected, goal);
    setOnboardingOpen(false);
  };

  const chip = (field: string) => {
    const active = selected.includes(field);
    return (
      <button
        key={field}
        type="button"
        aria-pressed={active}
        onClick={() => toggle(field)}
        className={`ripple-host inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
          active
            ? 'border-transparent brand-gradient text-white shadow-[0_8px_20px_-10px_rgba(0,149,246,0.95)]'
            : 'border-white/[0.09] bg-white/[0.04] text-[#C7D2E3] hover:border-[#0095F6]/40 hover:bg-white/[0.08] hover:text-white'
        }`}
      >
        {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        <span>{field}</span>
      </button>
    );
  };

  const inputClass =
    'w-full rounded-xl border border-white/[0.09] bg-[#070A10]/80 px-3.5 py-2.5 text-xs text-[#F5F5F5] placeholder-[#6F7A8D] outline-none transition-colors focus:border-[#0095F6]/70 focus:ring-2 focus:ring-[#0095F6]/20';

  return (
    <BottomSheetModal
      isOpen={isOnboardingOpen}
      onClose={() => setOnboardingOpen(false)}
      title="Welcome to Sanairo 👋"
    >
      <form onSubmit={handleFinish} className="space-y-4">
        {/* Hero */}
        <div className="relative overflow-hidden rounded-[22px] border border-white/[0.07] bg-[linear-gradient(135deg,rgba(0,149,246,0.18),rgba(124,92,255,0.10)_55%,rgba(255,255,255,0.02))] px-4 py-4 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[#0095F6]/25 blur-3xl"
          />
          <div className="relative mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-[16px] brand-gradient text-white shadow-[0_14px_30px_-12px_rgba(0,149,246,0.95)] ring-1 ring-white/20">
            <Sparkles className="h-6 w-6" />
          </div>
          <h3 className="relative font-display text-[20px] font-bold leading-tight tracking-[-0.02em] text-white">
            Make Sanairo yours
          </h3>
          <p className="relative mx-auto mt-1.5 max-w-[330px] text-xs leading-relaxed text-[#9FB0C8]">
            Pick the fields you care about and set one daily goal. Your feed is shaped around your growth — not endless distraction.
          </p>
        </div>

        {/* Fields */}
        <div className="space-y-3 rounded-[22px] border border-white/[0.07] bg-white/[0.03] p-4">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 font-display text-[13px] font-bold text-[#F5F5F5]">
              <span className="flex h-8 w-8 items-center justify-center rounded-[11px] bg-[#0095F6]/15 text-[#6FBEFF]">
                <Compass className="h-4 w-4" />
              </span>
              Select Your Fields
            </label>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-bold text-[#8FD0FF]">
              {selected.length}/{MAX_INTERESTS} selected
            </span>
          </div>

          {/* Popular fields first */}
          <div className="flex flex-wrap gap-2">
            {POPULAR_FIELDS.map(chip)}
            {customFields.map(chip)}
          </div>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="ripple-host flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] py-2.5 text-xs font-bold text-[#DCE6F5] transition-colors hover:bg-white/[0.08]"
          >
            {expanded ? 'Show fewer fields' : 'More interests'}
            <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
          </button>

          {expanded && (
            <div className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#070A10]/60 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F7A8D]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search fields… e.g. finance"
                  aria-label="Search fields"
                  className={`${inputClass} pl-9`}
                />
              </div>

              {visibleGroups.length === 0 && (
                <p className="py-2 text-center text-xs text-[#8D97AA]">No built-in field matches “{search}” — add it below.</p>
              )}

              {visibleGroups.map((group) => (
                <div key={group.label}>
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#7F8BA0]">{group.label}</p>
                  <div className="flex flex-wrap gap-2">{group.fields.map(chip)}</div>
                </div>
              ))}
            </div>
          )}

          {/* Your own field */}
          <div className="flex items-center gap-2 pt-1">
            <input
              value={customField}
              onChange={(e) => setCustomField(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }}
              placeholder="Add your own field…"
              maxLength={30}
              aria-label="Custom field"
              className={`${inputClass} min-w-0 flex-1 rounded-full px-4`}
            />
            <button
              type="button"
              onClick={addCustom}
              disabled={!customField.trim()}
              aria-label="Add custom field"
              className="ripple-host flex shrink-0 items-center gap-1 rounded-full bg-[#0095F6] px-3.5 py-2 text-xs font-bold text-white transition-all hover:brightness-110 active:scale-95 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
        </div>

        {/* Goal */}
        <div className="space-y-3 rounded-[22px] border border-white/[0.07] bg-white/[0.03] p-4">
          <label className="flex items-center gap-2 font-display text-[13px] font-bold text-[#F5F5F5]">
            <span className="flex h-8 w-8 items-center justify-center rounded-[11px] bg-[#3DDC84]/15 text-[#5BE39A]">
              <Target className="h-4 w-4" />
            </span>
            Your Daily Productivity Goal
          </label>
          <div className="flex flex-wrap gap-2">
            {GOAL_SUGGESTIONS.map((suggestion) => {
              const active = goal === suggestion;
              return (
                <button
                  key={suggestion}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setGoal(suggestion)}
                  className={`ripple-host rounded-full border px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                    active
                      ? 'border-transparent brand-gradient text-white shadow-[0_8px_20px_-10px_rgba(0,149,246,0.95)]'
                      : 'border-white/[0.09] bg-white/[0.04] text-[#C7D2E3] hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {suggestion}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="…or write your own goal"
            maxLength={60}
            className={inputClass}
            required
          />
        </div>

        {/* Summary */}
        {selected.length > 0 && (
          <p className="px-1 text-center text-[11px] leading-relaxed text-[#8D97AA]">
            <span className="font-semibold text-[#C7D2E3]">{selected.length} {selected.length === 1 ? 'field' : 'fields'}</span> chosen · Daily goal set · Shapes your feed from day one
          </p>
        )}

        <Button type="submit" variant="gold" size="lg" fullWidth className="mt-1">
          <span>Start Productive Browsing</span>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>
    </BottomSheetModal>
  );
};
