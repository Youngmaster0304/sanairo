import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Target,
  Check,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  Plus,
  Search,
  Compass,
  X,
  BookOpen,
  Timer,
  Flame,
  BookMarked,
  PhoneOff,
  PencilLine,
  Loader2,
} from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { Button } from '../ui/Button';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';
import {
  POPULAR_FIELDS,
  FIELD_GROUPS,
  GOAL_SUGGESTIONS,
  MAX_INTERESTS,
  countAllFields,
  markOnboardingDismissed,
} from '../../lib/interests';

/**
 * First-run personalization, as a friendly two-step welcome:
 *   1. Pick a few fields (three popular ones are pre-picked so "Continue" is one tap).
 *   2. Set a daily focus goal.
 * Everything is changeable later in Edit profile, and "Skip for now" is always one tap away.
 */

const GOAL_ICONS = [BookOpen, Timer, Flame, BookMarked, PhoneOff];
const GOAL_HINTS = ['A small, easy start', 'One focused block', 'For bigger goals', 'Learn something new', 'Start the day clear'];

const chipBase =
  'ripple-host inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12.5px] font-semibold transition-all active:scale-95';
const chipOn = 'border-transparent brand-gradient text-white shadow-[0_8px_20px_-10px_rgba(0,149,246,0.95)]';
const chipOff =
  'border-white/[0.09] bg-white/[0.04] text-[#C7D2E3] hover:border-[#0095F6]/40 hover:bg-white/[0.08] hover:text-white';

const inputClass =
  'w-full rounded-xl border border-white/[0.09] bg-[#070A10]/80 px-3.5 py-2.5 text-[12.5px] text-[#F5F5F5] placeholder-[#6F7A8D] outline-none transition-colors focus:border-[#0095F6]/70 focus:ring-2 focus:ring-[#0095F6]/20';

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

  const [step, setStep] = useState<1 | 2>(1);
  const [selected, setSelected] = useState<string[]>(['AI', 'Learning', 'Technology']);
  const [goal, setGoal] = useState('2 hours deep work daily');
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState('');
  const [customField, setCustomField] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Always start from the top of the welcome flow whenever the sheet opens.
  useEffect(() => {
    if (isOnboardingOpen) {
      setStep(1);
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
      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#7F8BA0]">{group.label}</p>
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

  const goToGoal = () => {
    if (selected.length === 0) {
      setError('Pick at least one field to continue, or tap “Skip for now”.');
      return;
    }
    setError(null);
    setStep(2);
  };

  const backToFields = () => {
    setError(null);
    setStep(1);
  };

  const finish = async () => {
    const trimmedGoal = goal.trim().replace(/\s+/g, ' ');
    if (selected.length === 0) {
      setStep(1);
      setError('Pick at least one field to continue.');
      return;
    }
    if (!trimmedGoal) {
      setError('Add a daily goal, or tap one of the suggestions above.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await completeOnboarding(selected, trimmedGoal);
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
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (step === 1) {
      goToGoal();
      return;
    }
    void finish();
  };

  const searchText = search.trim();

  return (
    <BottomSheetModal isOpen={isOnboardingOpen} onClose={closeSheet} title="Welcome to Sanairo 👋">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Hero + step progress */}
        <div className="relative overflow-hidden rounded-[22px] border border-white/[0.07] bg-[linear-gradient(135deg,rgba(0,149,246,0.20),rgba(124,92,255,0.12)_55%,rgba(255,255,255,0.02))] px-4 py-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[#0095F6]/25 blur-3xl"
          />
          <div className="relative flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] brand-gradient text-white shadow-[0_14px_30px_-12px_rgba(0,149,246,0.95)] ring-1 ring-white/20">
              {step === 1 ? <Compass className="h-6 w-6" /> : <Target className="h-6 w-6" />}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8FD0FF]">
                Step {step} of 2 · {step === 1 ? 'Your interests' : 'Your daily goal'}
              </p>
              <h3 className="mt-0.5 font-display text-[19px] font-bold leading-tight tracking-[-0.02em] text-white">
                {step === 1 ? 'What do you want to learn & follow?' : 'What should you aim for each day?'}
              </h3>
            </div>
          </div>
          <p className="relative mt-2.5 text-xs leading-relaxed text-[#9FB0C8]">
            {step === 1
              ? 'Pick a few fields — we start you with three popular ones. Takes about 10 seconds.'
              : 'One small daily goal keeps browsing intentional. It appears on your posts to inspire others.'}
          </p>
          <div className="relative mt-3 flex items-center gap-1.5" aria-hidden="true">
            <span className={`h-1.5 rounded-full transition-all duration-300 ${step === 1 ? 'w-7 brand-gradient' : 'w-3 bg-white/15'}`} />
            <span className={`h-1.5 rounded-full transition-all duration-300 ${step === 2 ? 'w-7 brand-gradient' : 'w-3 bg-white/15'}`} />
          </div>
        </div>

        {step === 1 ? (
          <>
            {/* Fields */}
            <div className="space-y-3 rounded-[22px] border border-white/[0.07] bg-white/[0.03] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 font-display text-[13px] font-bold text-[#F5F5F5]">
                  <Sparkles className="h-4 w-4 text-[#6FBEFF]" />
                  {searchText ? 'Matching fields' : 'Popular fields'}
                </p>
                <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-bold text-[#8FD0FF]">
                  {selected.length}/{MAX_INTERESTS} selected
                </span>
              </div>

              {/* Search is always visible, so finding a niche field never means hunting for a toggle */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F7A8D]" />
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
                    className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-white/[0.06] text-[#9FB0C8] transition-colors hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {searchText ? (
                visibleGroups.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/[0.10] bg-[#070A10]/60 px-4 py-4 text-center">
                    <p className="text-xs leading-relaxed text-[#9FB0C8]">
                      No built-in field matches “{searchText}”.
                    </p>
                    <button
                      type="button"
                      onClick={addFromSearch}
                      className="ripple-host mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#0095F6] px-3.5 py-2 text-xs font-bold text-white transition-all hover:brightness-110 active:scale-95"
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
                    className="ripple-host flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] py-2.5 text-xs font-bold text-[#DCE6F5] transition-colors hover:bg-white/[0.08]"
                  >
                    {expanded ? 'Show fewer fields' : `Browse all ${totalFields} fields`}
                    <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
                  </button>

                  {expanded && (
                    <div className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#070A10]/60 p-3">
                      {groupList}
                    </div>
                  )}
                </>
              )}

              {/* Your own field */}
              <div className="border-t border-white/[0.06] pt-3">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#7F8BA0]">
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
                    className="ripple-host flex shrink-0 items-center gap-1 rounded-full bg-[#0095F6] px-3.5 py-2 text-xs font-bold text-white transition-all hover:brightness-110 active:scale-95 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 z-10 -mx-5 -mb-5 mt-1 space-y-1.5 border-t border-white/[0.08] bg-[#0B0E15] px-5 pb-4 pt-3">
              {error && <ErrorNote>{error}</ErrorNote>}
              <Button type="submit" variant="gold" size="lg" fullWidth>
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
              <button
                type="button"
                onClick={handleSkip}
                className="mx-auto block rounded-full px-4 py-2 text-xs font-semibold text-[#9FB0C8] transition-colors hover:text-white"
              >
                Skip for now
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Goal */}
            <div className="space-y-3 rounded-[22px] border border-white/[0.07] bg-white/[0.03] p-4">
              <p className="flex items-center gap-2 font-display text-[13px] font-bold text-[#F5F5F5]">
                <Target className="h-4 w-4 text-[#5BE39A]" />
                Pick a starting goal
              </p>

              <div className="grid grid-cols-2 gap-2">
                {GOAL_SUGGESTIONS.map((suggestion, i) => {
                  const Icon = GOAL_ICONS[i] || Target;
                  const active = goal.trim() === suggestion;
                  return (
                    <button
                      key={suggestion}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setGoal(suggestion);
                        setError(null);
                      }}
                      className={`ripple-host flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all active:scale-[0.97] ${
                        active
                          ? 'border-transparent brand-gradient text-white shadow-[0_10px_24px_-12px_rgba(0,149,246,0.95)]'
                          : 'border-white/[0.08] bg-white/[0.04] text-[#DCE6F5] hover:border-[#0095F6]/35 hover:bg-white/[0.07]'
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          active ? 'bg-white/20 text-white' : 'bg-white/[0.06] text-[#6FBEFF]'
                        }`}
                      >
                        {active ? <Check className="h-4 w-4" strokeWidth={3} /> : <Icon className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[12px] font-bold leading-snug">{suggestion}</span>
                        <span className={`mt-0.5 block text-[10px] font-medium leading-snug ${active ? 'text-white/80' : 'text-[#8D97AA]'}`}>
                          {GOAL_HINTS[i]}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="onboarding-goal" className="ml-1 block text-[10px] font-bold uppercase tracking-[0.16em] text-[#7F8BA0]">
                  Or write your own
                </label>
                <div className="relative">
                  <PencilLine className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7F8BA0]" />
                  <input
                    id="onboarding-goal"
                    type="text"
                    value={goal}
                    onChange={(e) => {
                      setGoal(e.target.value);
                      setError(null);
                    }}
                    placeholder="e.g. 45 min of coding daily"
                    maxLength={60}
                    className={`${inputClass} pl-10 text-[13px]`}
                  />
                </div>
              </div>
            </div>

            {/* Your picks recap */}
            <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.03] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#7F8BA0]">Your picks</p>
                <button
                  type="button"
                  onClick={backToFields}
                  className="rounded-full px-2 py-1 text-[11px] font-bold text-[#6FBEFF] transition-colors hover:text-white"
                >
                  Edit fields
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selected.slice(0, 6).map((f) => (
                  <span
                    key={f}
                    className="rounded-full border border-white/[0.08] bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-[#DCE6F5]"
                  >
                    {f}
                  </span>
                ))}
                {selected.length > 6 && (
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-[#9FB0C8]">
                    +{selected.length - 6} more
                  </span>
                )}
                {selected.length === 0 && (
                  <button
                    type="button"
                    onClick={backToFields}
                    className="text-xs font-semibold text-[#FFB3B3] underline-offset-2 hover:underline"
                  >
                    Pick at least one field
                  </button>
                )}
              </div>
              <p className="mt-2.5 text-[11px] leading-relaxed text-[#8D97AA]">
                You can update both your fields and daily goal anytime in{' '}
                <span className="font-semibold text-[#C7D2E3]">Edit profile</span>.
              </p>
            </div>

            <div className="sticky bottom-0 z-10 -mx-5 -mb-5 mt-1 space-y-1.5 border-t border-white/[0.08] bg-[#0B0E15] px-5 pb-4 pt-3">
              {error && <ErrorNote>{error}</ErrorNote>}
              <Button type="submit" variant="gold" size="lg" fullWidth disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <>
                    <span>Start Productive Browsing</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
              <button
                type="button"
                onClick={backToFields}
                disabled={saving}
                className="mx-auto flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#9FB0C8] transition-colors hover:text-white disabled:opacity-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to fields
              </button>
            </div>
          </>
        )}
      </form>
    </BottomSheetModal>
  );
};
