import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Check,
  ArrowRight,
  ChevronDown,
  Plus,
  Search,
  Compass,
  X,
  Loader2,
} from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { Button } from '../ui/Button';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';
import {
  POPULAR_FIELDS,
  FIELD_GROUPS,
  MAX_INTERESTS,
  countAllFields,
  markOnboardingDismissed,
} from '../../lib/interests';

/**
 * First-run personalization: one short, friendly step.
 * Pick a few topics (three popular ones are pre-picked so "Start exploring" is
 * one tap), or skip. Everything is changeable later in Edit profile, and
 * skipping or closing remembers the choice so the sheet never nags again.
 */

const chipBase =
  'ripple-host inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12.5px] font-semibold transition-all active:scale-95';
const chipOn = 'border-transparent bg-[#0095F6] text-white';
const chipOff =
  'border-white/10 bg-white/[0.04] text-[#D4D4D4] hover:border-[#0095F6]/40 hover:bg-white/[0.08] hover:text-white';

const inputClass =
  'w-full rounded-xl border border-white/10 bg-[#1C1C1F] px-3.5 py-2.5 text-[12.5px] text-[#F5F5F5] placeholder-[#6E6E6E] outline-none transition-colors focus:border-[#0095F6]/70 focus:ring-2 focus:ring-[#0095F6]/20';

const ErrorNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p
    role="alert"
    className="flex items-start gap-2 rounded-xl border border-[#FF6B6B]/25 bg-[#FF6B6B]/10 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[#FFB3B3]"
  >
    {children}
  </p>
);

export const OnboardingModal: React.FC = () => {
  const { isOnboardingOpen, setOnboardingOpen, showToast } = useUIStore();
  const { completeOnboarding, user } = useAuthStore();

  const [selected, setSelected] = useState<string[]>(['AI', 'Learning', 'Technology']);
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState('');
  const [customField, setCustomField] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Always start from the top of the welcome flow whenever the sheet opens.
  useEffect(() => {
    if (isOnboardingOpen) {
      setError(null);
      setSearch('');
      setCustomField('');
      setExpanded(false);
      setSaving(false);
    }
  }, [isOnboardingOpen]);

  const totalFields = useMemo(() => countAllFields(), []);

  const toggle = (field: string) => {
    setError(null);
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

  const addField = (raw: string): boolean => {
    const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 30);
    if (!cleaned) return false;
    if (selected.some((f) => f.toLowerCase() === cleaned.toLowerCase())) {
      showToast(`“${cleaned}” is already in your picks`);
      return false;
    }
    if (selected.length >= MAX_INTERESTS) {
      showToast(`You can pick up to ${MAX_INTERESTS} fields`);
      return false;
    }
    setSelected([...selected, cleaned]);
    setError(null);
    return true;
  };

  const addCustom = () => {
    if (addField(customField)) setCustomField('');
  };

  const addFromSearch = () => {
    if (addField(search)) setSearch('');
  };

  const customFields = useMemo(
    () =>
      selected.filter(
        (f) => !POPULAR_FIELDS.includes(f) && !FIELD_GROUPS.some((g) => g.fields.includes(f))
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

  const chip = (field: string) => {
    const active = selected.includes(field);
    return (
      <button
        key={field}
        type="button"
        aria-pressed={active}
        onClick={() => toggle(field)}
        className={`${chipBase} ${active ? chipOn : chipOff}`}
      >
        {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        <span>{field}</span>
      </button>
    );
  };

  const groupList = visibleGroups.map((group) => (
    <div key={group.label}>
      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E8E8E]">{group.label}</p>
      <div className="flex flex-wrap gap-2">{group.fields.map(chip)}</div>
    </div>
  ));

  const closeSheet = () => {
    markOnboardingDismissed(user?.id);
    setOnboardingOpen(false);
  };

  const handleSkip = () => {
    markOnboardingDismissed(user?.id);
    setOnboardingOpen(false);
    showToast('No problem — personalize anytime in Edit profile');
  };

  const finish = async () => {
    if (saving) return;
    if (selected.length === 0) {
      setError('Pick at least one field, or tap “Skip for now”.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await completeOnboarding(selected);
      const savedInterests = useAuthStore.getState().user?.interests || [];
      const wasSaved = selected.every((f) =>
        savedInterests.some((i) => i.toLowerCase() === f.toLowerCase())
      );
      if (!wasSaved) {
        setError('We couldn’t save your choices. Check your connection and try again.');
        return;
      }
      markOnboardingDismissed(user?.id);
      showToast('You’re all set — welcome to Sanairo');
      setOnboardingOpen(false);
    } catch {
      setError('We couldn’t save your choices. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void finish();
  };

  const searchText = search.trim();

  return (
    <BottomSheetModal isOpen={isOnboardingOpen} onClose={closeSheet} title="Welcome to Sanairo 👋">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Intro */}
        <div className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0095F6] text-white">
            <Compass className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#A8A8A8]">
              Make it yours
            </p>
            <h3 className="mt-0.5 font-display text-[19px] font-bold leading-tight tracking-[-0.02em] text-white">
              What do you want to see?
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#A8A8A8]">
              Pick a few topics. We start you with three popular ones — takes about 10 seconds.
            </p>
          </div>
        </div>

        {/* Fields */}
        <div className="space-y-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 font-display text-[13px] font-bold text-[#F5F5F5]">
              <Sparkles className="h-4 w-4 text-[#0095F6]" />
              {searchText ? 'Matching fields' : 'Popular fields'}
            </p>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-bold tabular-nums text-[#B3B3B3]">
              {selected.length}/{MAX_INTERESTS} selected
            </span>
          </div>

          {/* Search is always visible, so finding a niche field never means hunting for a toggle */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8E8E]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault();
              }}
              placeholder="Search fields — e.g. finance, design"
              aria-label="Search fields"
              className={`${inputClass} pl-9 pr-9`}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-white/[0.08] text-[#A8A8A8] transition-colors hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {searchText ? (
            visibleGroups.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-4 text-center">
                <p className="text-xs leading-relaxed text-[#A8A8A8]">
                  No built-in field matches “{searchText}”.
                </p>
                <button
                  type="button"
                  onClick={addFromSearch}
                  className="ripple-host mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#0095F6] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0084DA] active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" /> Add “{searchText}” as my own field
                </button>
              </div>
            ) : (
              <div className="space-y-3">{groupList}</div>
            )
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {POPULAR_FIELDS.map(chip)}
                {customFields.map(chip)}
              </div>

              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                className="ripple-host flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-xs font-bold text-[#D4D4D4] transition-colors hover:bg-white/[0.08]"
              >
                {expanded ? 'Show fewer fields' : `Browse all ${totalFields} fields`}
                <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
              </button>

              {expanded && (
                <div className="space-y-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  {groupList}
                </div>
              )}
            </>
          )}

          {/* Your own field */}
          <div className="border-t border-white/[0.06] pt-3">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8E8E8E]">
              Can’t find yours? Add it
            </p>
            <div className="flex items-center gap-2">
              <input
                value={customField}
                onChange={(e) => setCustomField(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustom();
                  }
                }}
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
                className="ripple-host flex shrink-0 items-center gap-1 rounded-full bg-[#0095F6] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0084DA] active:scale-95 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 z-10 -mx-5 -mb-5 mt-1 space-y-1.5 border-t border-white/[0.08] bg-[#121214] px-5 pb-4 pt-3">
          {error && <ErrorNote>{error}</ErrorNote>}
          <Button type="submit" variant="gold" size="lg" fullWidth disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving…</span>
              </>
            ) : (
              <>
                <span>Start exploring</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
          <button
            type="button"
            onClick={handleSkip}
            disabled={saving}
            className="mx-auto block rounded-full px-4 py-2 text-xs font-semibold text-[#A8A8A8] transition-colors hover:text-white disabled:opacity-50"
          >
            Skip for now
          </button>
        </div>
      </form>
    </BottomSheetModal>
  );
};
