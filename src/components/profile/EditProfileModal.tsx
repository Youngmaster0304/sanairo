import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, ChevronDown, CircleAlert, Loader2 } from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';
import { uploadAvatar } from '../../lib/storage';
import { POPULAR_FIELDS, FIELD_GROUPS, MAX_INTERESTS } from '../../lib/interests';
import { isUsernameAvailable } from '../../hooks/useSupabase';
import { Profile } from '../../../lib/types';
import {
  normalizeUsername,
  validateUsername,
  USERNAME_MAX,
} from '../../lib/username';

/**
 * Edit profile: photo, @username (with live availability), display name, bio,
 * daily goal, fields and account privacy. Everything writes to the profile row.
 */
interface EditProfileModalProps {
  open: boolean;
  onClose: () => void;
}

type UsernameStatus = 'idle' | 'checking' | 'available' | 'taken' | 'error';

export const EditProfileModal: React.FC<EditProfileModalProps> = ({ open, onClose }) => {
  const { user, updateProfile } = useAuthStore();
  const { isDarkMode, showToast } = useUIStore();
  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>('idle');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [bio, setBio] = useState(user?.bio || '');
  const [goal, setGoal] = useState(user?.productivity_goal || '');
  const [isPrivate, setIsPrivate] = useState(!!user?.is_private);
  const [fields, setFields] = useState<string[]>(user?.interests || []);
  const [showAllFields, setShowAllFields] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar_url || null);
  const fileRef = useRef<HTMLInputElement>(null);
  const checkSeq = useRef(0);

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-[#111111]';
  const soft = isDarkMode ? 'text-[#A8A8A8]' : 'text-slate-500';
  const labelCls = `text-[12px] font-semibold ${ink}`;
  const field = isDarkMode
    ? 'bg-[#1C1C1F] text-[#F5F5F5] placeholder-[#6E6E6E] focus:border-white/25'
    : 'bg-[#F5F5F5] text-[#111111] placeholder-slate-400 focus:border-black/20';
  const inputCls = `w-full rounded-xl border border-transparent px-3.5 py-2.5 text-sm outline-none transition-colors ${field}`;
  const chipIdle = isDarkMode
    ? 'border-white/10 bg-white/[0.04] text-[#D4D4D4] hover:bg-white/[0.08]'
    : 'border-black/10 bg-white text-slate-700 hover:bg-slate-50';

  // Re-sync the editable fields whenever the sheet is (re)opened, so changes
  // made in the welcome flow or on another device are reflected here.
  useEffect(() => {
    if (!open) return;
    const current = useAuthStore.getState().user;
    setUsername(current?.username || '');
    setUsernameStatus('idle');
    setUsernameError(null);
    setDisplayName(current?.display_name || '');
    setBio(current?.bio || '');
    setGoal(current?.productivity_goal || '');
    setIsPrivate(!!current?.is_private);
    setAvatarPreview(current?.avatar_url || null);
    setFields(current?.interests || []);
    setShowAllFields(false);
  }, [open]);

  // Live availability check (debounced). Only network calls once the handle
  // passes local validation and actually differs from the saved one.
  useEffect(() => {
    if (!open || !user) return;
    const normalized = normalizeUsername(username);
    if (normalized === user.username) {
      setUsernameStatus('idle');
      setUsernameError(null);
      return;
    }
    const issue = validateUsername(normalized);
    if (issue) {
      setUsernameStatus('idle');
      setUsernameError(null);
      return;
    }
    setUsernameError(null);
    setUsernameStatus('checking');
    const seq = ++checkSeq.current;
    const timer = window.setTimeout(async () => {
      try {
        const free = await isUsernameAvailable(normalized, user.id);
        if (seq !== checkSeq.current) return;
        setUsernameStatus(free ? 'available' : 'taken');
        setUsernameError(free ? null : 'That username is already taken. Try another.');
      } catch {
        if (seq !== checkSeq.current) return;
        setUsernameStatus('error');
      }
    }, 420);
    return () => window.clearTimeout(timer);
  }, [username, open, user]);

  const normalizedUsername = normalizeUsername(username);
  const usernameChanged = !!user && normalizedUsername !== user.username;
  const localUsernameIssue = usernameChanged ? validateUsername(normalizedUsername) : null;
  const shownUsernameError = usernameError || localUsernameIssue;
  const canSaveUsername = !usernameChanged || (!localUsernameIssue && usernameStatus === 'available');

  const toggleField = (fieldName: string) => {
    setFields((prev) => {
      if (prev.includes(fieldName)) return prev.filter((f) => f !== fieldName);
      if (prev.length >= MAX_INTERESTS) {
        showToast(`You can pick up to ${MAX_INTERESTS} fields`);
        return prev;
      }
      return [...prev, fieldName];
    });
  };

  const customFields = fields.filter(
    (f) => !POPULAR_FIELDS.includes(f) && !FIELD_GROUPS.some((g) => g.fields.includes(f))
  );

  const onPickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = e.target;
    const file = target.files?.[0];
    target.value = '';
    if (!file || !user) return;
    setUploading(true);
    try {
      const url = await uploadAvatar(file, user.id);
      const failure = await updateProfile({ avatar_url: url });
      if (failure) throw new Error(failure);
      setAvatarPreview(url);
      showToast('Photo updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update the photo');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!user) return;
    if (localUsernameIssue) {
      setUsernameError(localUsernameIssue);
      return;
    }
    if (usernameChanged && usernameStatus !== 'available') {
      if (usernameStatus === 'taken') setUsernameError('That username is already taken. Try another.');
      else if (usernameStatus === 'checking') setUsernameError('Still checking that username — one moment.');
      else setUsernameError('Couldn’t check that username right now. Try again.');
      return;
    }
    setSaving(true);
    setUsernameError(null);
    try {
      const payload: Partial<Profile> = {
        display_name: displayName.trim() || normalizedUsername || user.username,
        bio: bio.trim(),
        productivity_goal: goal.trim(),
        interests: fields,
        is_private: isPrivate,
      };
      if (usernameChanged) payload.username = normalizedUsername;
      const failure = await updateProfile(payload);
      if (failure) {
        if (/username/i.test(failure)) {
          setUsernameStatus('taken');
          setUsernameError(failure);
        }
        showToast(failure);
        return;
      }
      showToast('Profile updated');
      onClose();
    } catch {
      showToast('Could not save your profile');
    } finally {
      setSaving(false);
    }
  };

  const usernameStatusText = (() => {
    if (!usernameChanged) return `Your profile lives at sanairo.app/@${user?.username || ''}`;
    if (shownUsernameError) return shownUsernameError;
    if (usernameStatus === 'checking') return 'Checking availability…';
    if (usernameStatus === 'available') return `@${normalizedUsername} is available`;
    if (usernameStatus === 'error') return 'Couldn’t check availability. Try again.';
    return `3–${USERNAME_MAX} characters: lowercase letters, numbers, dots and underscores`;
  })();

  return (
    <BottomSheetModal isOpen={open} onClose={onClose} title="Edit profile">
      <div className="flex flex-col gap-4">
        {/* Photo */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Change profile photo"
            className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full"
          >
            {avatarPreview ? (
              <img src={avatarPreview} alt="" className="h-full w-full object-cover" />
            ) : (
              <span
                className={`flex h-full w-full items-center justify-center text-xl font-semibold ${
                  isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {(user?.username || 'S').slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white">
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
            </span>
          </button>
          <div className="min-w-0">
            <p className={`text-sm font-semibold ${ink}`}>{user?.username ? `@${user.username}` : 'Profile photo'}</p>
            <p className={`text-[12px] ${soft}`}>Tap the photo to change it</p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={onPickAvatar}
            className="hidden"
            aria-label="Upload profile photo"
          />
        </div>

        {/* Username */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-username" className={labelCls}>Username</label>
          <div className="relative">
            <span className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm ${soft}`}>@</span>
            <input
              id="edit-username"
              value={username}
              onChange={(e) => {
                setUsername(normalizeUsername(e.target.value).slice(0, USERNAME_MAX));
                setUsernameStatus('idle');
                setUsernameError(null);
              }}
              maxLength={USERNAME_MAX}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="yourname"
              aria-invalid={!!shownUsernameError}
              aria-describedby="edit-username-status"
              className={`${inputCls} pl-8 pr-10`}
            />
            <span className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center">
              {usernameStatus === 'checking' && <Loader2 className={`h-4 w-4 animate-spin ${soft}`} />}
              {usernameStatus === 'available' && !shownUsernameError && (
                <Check className="h-4 w-4 text-[#1FA45B]" strokeWidth={2.6} />
              )}
              {(shownUsernameError || usernameStatus === 'taken') && (
                <CircleAlert className="h-4 w-4 text-[#ED4956]" />
              )}
            </span>
          </div>
          <p
            id="edit-username-status"
            role={shownUsernameError ? 'alert' : undefined}
            className={`text-[12px] leading-snug ${
              shownUsernameError || usernameStatus === 'taken'
                ? 'text-[#ED4956]'
                : usernameStatus === 'available'
                  ? 'text-[#1FA45B]'
                  : soft
            }`}
          >
            {usernameStatusText}
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-display-name" className={labelCls}>Display name</label>
          <input
            id="edit-display-name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={40}
            placeholder="Your name"
            className={inputCls}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-bio" className={labelCls}>Bio</label>
          <textarea
            id="edit-bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={160}
            rows={3}
            placeholder="A line about what you're working on"
            className={`${inputCls} resize-none`}
          />
          <span className={`self-end text-[11px] tabular-nums ${soft}`}>{bio.length}/160</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-goal" className={labelCls}>Daily goal</label>
          <input
            id="edit-goal"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            maxLength={60}
            placeholder="e.g. 2 hours of deep work"
            className={inputCls}
          />
        </div>

        {/* Fields */}
        <div className={`flex flex-col gap-2.5 rounded-xl px-3.5 py-3 ${isDarkMode ? 'bg-white/[0.04]' : 'bg-[#F5F5F5]'}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className={`text-sm font-semibold ${ink}`}>Your fields</p>
              <p className={`text-[12px] ${soft}`}>Topics you want to learn and follow. Pick up to {MAX_INTERESTS}.</p>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums ${isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-white text-slate-700'}`}>
              {fields.length}/{MAX_INTERESTS}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[...POPULAR_FIELDS, ...customFields].map((f) => {
              const active = fields.includes(f);
              return (
                <button
                  key={f}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleField(f)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[12px] font-medium transition-colors active:scale-95 ${
                    active ? 'border-transparent bg-[#0095F6] text-white' : chipIdle
                  }`}
                >
                  {active && <Check className="h-3 w-3" strokeWidth={3} />}
                  {f}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setShowAllFields((v) => !v)}
            aria-expanded={showAllFields}
            className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-[12px] font-semibold transition-colors ${
              isDarkMode ? 'bg-white/[0.06] text-[#F5F5F5] hover:bg-white/10' : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {showAllFields ? 'Show fewer fields' : 'Browse all fields'}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showAllFields ? 'rotate-180' : ''}`} />
          </button>
          {showAllFields && (
            <div className="flex flex-col gap-2.5">
              {FIELD_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className={`mb-1 text-[11px] font-semibold ${soft}`}>{group.label}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {group.fields.map((f) => {
                      const active = fields.includes(f);
                      return (
                        <button
                          key={f}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleField(f)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[12px] font-medium transition-colors active:scale-95 ${
                            active ? 'border-transparent bg-[#0095F6] text-white' : chipIdle
                          }`}
                        >
                          {active && <Check className="h-3 w-3" strokeWidth={3} />}
                          {f}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Private account */}
        <div className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-3 ${isDarkMode ? 'bg-white/[0.04]' : 'bg-[#F5F5F5]'}`}>
          <div className="min-w-0">
            <p className={`text-sm font-semibold ${ink}`}>Private account</p>
            <p className={`text-[12px] ${soft}`}>Only accepted followers can see your posts and stories.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isPrivate}
            aria-label="Private account"
            onClick={() => setIsPrivate((v) => !v)}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${isPrivate ? 'bg-[#0095F6]' : isDarkMode ? 'bg-white/15' : 'bg-gray-300'}`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${isPrivate ? 'translate-x-[22px]' : 'translate-x-0.5'}`}
            />
          </button>
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 rounded-xl py-3 text-sm font-semibold transition-colors ${
              isDarkMode ? 'bg-white/10 text-[#F5F5F5] hover:bg-white/15' : 'bg-[#EFEFEF] text-[#111111] hover:bg-slate-200'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || uploading || !canSaveUsername}
            className="flex-1 rounded-xl bg-[#0095F6] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0084DA] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </BottomSheetModal>
  );
};
