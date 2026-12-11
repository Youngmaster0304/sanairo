import React, { useMemo, useState } from 'react';
import { Sparkles, Target, Check, ArrowRight, ChevronDown, Plus, Search } from 'lucide-react';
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
        className={`ripple-host inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
          active
            ? 'bg-[#0095F6] text-white shadow-sm'
            : 'bg-[#0095F6]/10 text-[#0095F6] border border-[#0095F6]/30 hover:bg-[#0095F6]/20'
        }`}
      >
        {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        <span>{field}</span>
      </button>
    );
  };

  return (
    <BottomSheetModal
      isOpen={isOnboardingOpen}
      onClose={() => setOnboardingOpen(false)}
      title="Welcome to Sanairo 👋"
    >
      <form onSubmit={handleFinish} className="space-y-4">
        <div className="text-center space-y-1">
          <h3 className="text-xl font-extrabold text-[#0095F6] font-display">
            Personalize Your Feed
          </h3>
          <p className="text-xs text-[#9A9A9A]">
            Pick the fields you care about — Sanairo tailors your feed to your growth, not infinite distraction.
          </p>
        </div>

        <div className="p-4 rounded-card bg-[#1A1A1A] border border-white/5 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-[#F5F5F5] flex items-center gap-1 font-display">
              <Sparkles className="w-4 h-4 text-[#0095F6]" />
              <span>Select Your Fields</span>
            </label>
            <span className="text-[11px] font-semibold text-[#9A9A9A]">{selected.length} selected</span>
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
            className="ripple-host flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-bold text-[#F5F5F5]"
          >
            {expanded ? 'Show fewer fields' : 'More interests'}
            <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>

          {expanded && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A9A9A]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search fields… e.g. finance"
                  aria-label="Search fields"
                  className="w-full rounded-xl border border-white/10 bg-[#161616] py-2.5 pl-9 pr-3 text-xs text-[#F5F5F5] placeholder-[#6E6E6E] outline-none focus:border-[#0095F6]"
                />
              </div>

              {visibleGroups.length === 0 && (
                <p className="py-2 text-center text-xs text-[#9A9A9A]">No built-in field matches “{search}” — add it below.</p>
              )}

              {visibleGroups.map((group) => (
                <div key={group.label}>
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#9A9A9A]">{group.label}</p>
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
              className="min-w-0 flex-1 rounded-full border border-white/10 bg-[#161616] px-4 py-2 text-xs text-[#F5F5F5] placeholder-[#6E6E6E] outline-none focus:border-[#0095F6]"
            />
            <button
              type="button"
              onClick={addCustom}
              disabled={!customField.trim()}
              aria-label="Add custom field"
              className="ripple-host flex shrink-0 items-center gap-1 rounded-full bg-[#0095F6] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
        </div>

        <div className="p-4 rounded-card bg-[#1A1A1A] border border-white/5 space-y-3">
          <label className="text-xs font-bold text-[#F5F5F5] flex items-center gap-1 font-display">
            <Target className="w-4 h-4 text-[#3DDC84]" />
            <span>Your Daily Productivity Goal</span>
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
                  className={`ripple-host rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#0095F6] text-white'
                      : 'bg-white/5 text-[#B9B9B9] border border-white/10 hover:bg-white/10'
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
            className="w-full bg-[#161616] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-[#F5F5F5] focus:outline-none focus:border-[#0095F6]"
            required
          />
        </div>

        <Button type="submit" variant="gold" size="lg" fullWidth className="mt-4">
          <span>Start Productive Browsing</span>
          <ArrowRight className="w-4 h-4" />
        </Button>
      </form>
    </BottomSheetModal>
  );
};
