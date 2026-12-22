import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, ChevronDown } from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';
import { uploadAvatar } from '../../lib/storage';
import { POPULAR_FIELDS, FIELD_GROUPS, MAX_INTERESTS } from '../../lib/interests';

/**
 * Edit profile.
 *
 * The button existed and did nothing. This is a small, honest editor: the three
 * things a profile actually shows (photo, display name, bio) plus the daily
 * goal line, saved straight to the profile row.
 */
interface EditProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({ open, onClose }) => {
  const { user, updateProfile } = useAuthStore();
  const { isDarkMode, showToast } = useUIStore();
  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [goal, setGoal] = useState(user?.productivity_goal || '');
  const [isPrivate, setIsPrivate] = useState(!!user?.is_private);
  const [fields, setFields] = useState<string[]>(user?.interests || []);
  const [showAllFields, setShowAllFields] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar_url || null);
  const fileRef = useRef<HTMLInputElement>(null);

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const field = isDarkMode
    ? 'bg-white/5 text-[#F5F5F5] placeholder-[#6E6E6E]'
    : 'bg-[#F5F5F5] text-black placeholder-[#999999]';

  // Re-sync the editable fields whenever the sheet is (re)opened, so changes
  // made in the welcome flow or on another device are reflected here.
  useEffect(() => {
    if (!open) return;
    const current = useAuthStore.getState().user;
    setFields(current?.interests || []);
    setGoal(current?.productivity_goal || '');
    setShowAllFields(false);
  }, [open]);

  const toggleField = (field: string) => {
    setFields((prev) => {
      if (prev.includes(field)) return prev.filter((f) => f !== field);
      if (prev.length >= MAX_INTERESTS) {
        showToast(`You can pick up to ${MAX_INTERESTS} fields`);
        return prev;
      }
      return [...prev, field];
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
      await updateProfile({ avatar_url: url });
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
    setSaving(true);
    try {
      await updateProfile({
        display_name: displayName.trim() || user.username,
        bio: bio.trim(),
        productivity_goal: goal.trim(),
        interests: fields,
        is_private: isPrivate,
      });
      showToast('Profile updated');
      onClose();
    } catch {
      showToast('Could not save your profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheetModal isOpen={open} onClose={onClose} title="Edit profile">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Change profile photo"
            className="relative h-16 w-16 overflow-hidden rounded-full"
          >
            {avatarPreview ? (
              <img src={avatarPreview} alt="" className="h-full w-full object-cover" />
            ) : (
              <span
                className={`flex h-full w-full items-center justify-center text-xl font-bold ${
                  isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-gray-200 text-black'
                }`}
              >
                {(user?.username || 'S').slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white">
              {uploading ? <span className="text-[10px] font-bold">…</span> : <Camera className="h-5 w-5" />}
            </span>
          </button>
          <div>
            <p className={`text-sm font-semibold ${ink}`}>Profile photo</p>
            <p className="text-[11px] text-[#9A9A9A]">Tap the circle to change it</p>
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

        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Display name</span>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={40}
            placeholder="Your name"
            className={`w-full rounded-xl border-none px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-gray-400 ${field}`}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Bio</span>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={160}
            rows={3}
            placeholder="A line about what you're working on"
            className={`w-full resize-none rounded-xl border-none px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-gray-400 ${field}`}
          />
          <span className="self-end text-[10px] text-[#9A9A9A]">{bio.length}/160</span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Daily focus goal</span>
          <input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            maxLength={60}
            placeholder="2 hours deep work daily"
            className={`w-full rounded-xl border-none px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-gray-400 ${field}`}
          />
        </label>

        <div className={`flex flex-col gap-2.5 rounded-xl px-4 py-3 ${isDarkMode ? 'bg-white/5' : 'bg-[#F5F5F5]'}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className={`text-sm font-semibold ${ink}`}>Your fields</p>
              <p className="text-[11px] text-[#9A9A9A]">Topics you want to learn and follow. Pick up to {MAX_INTERESTS}.</p>
            </div>
            <span className="shrink-0 rounded-full bg-[#0095F6]/15 px-2.5 py-1 text-[11px] font-bold text-[#4DAFFF]">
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
                  className={`ripple-host inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11.5px] font-semibold transition-all active:scale-95 ${
                    active
                      ? 'border-transparent brand-gradient text-white'
                      : isDarkMode
                        ? 'border-white/10 bg-white/[0.05] text-[#C7D2E3] hover:bg-white/[0.1]'
                        : 'border-black/10 bg-white text-slate-700 hover:bg-white'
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
            className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-bold transition-colors ${
              isDarkMode ? 'bg-white/[0.05] text-[#DCE6F5] hover:bg-white/[0.1]' : 'bg-white text-slate-700 hover:bg-white'
            }`}
          >
            {showAllFields ? 'Show fewer fields' : 'Browse all fields'}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showAllFields ? 'rotate-180' : ''}`} />
          </button>
          {showAllFields && (
            <div className="flex flex-col gap-2.5">
              {FIELD_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#9A9A9A]">{group.label}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {group.fields.map((f) => {
                      const active = fields.includes(f);
                      return (
                        <button
                          key={f}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleField(f)}
                          className={`ripple-host inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11.5px] font-semibold transition-all active:scale-95 ${
                            active
                              ? 'border-transparent brand-gradient text-white'
                              : isDarkMode
                                ? 'border-white/10 bg-white/[0.05] text-[#C7D2E3] hover:bg-white/[0.1]'
                                : 'border-black/10 bg-white text-slate-700 hover:bg-white'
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

        <div className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 ${isDarkMode ? 'bg-white/5' : 'bg-[#F5F5F5]'}`}>
          <div className="min-w-0">
            <p className={`text-sm font-semibold ${ink}`}>Private account</p>
            <p className="text-[11px] text-[#9A9A9A]">Only accepted followers can see your posts and stories.</p>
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
            className={`flex-1 rounded-xl py-3 text-sm font-semibold ${
              isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-gray-100 text-black'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || uploading}
            className={`ripple-host flex-1 rounded-xl py-3 text-sm font-bold disabled:opacity-50 ${isDarkMode ? 'bg-white text-black' : 'bg-black text-white'}`}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </BottomSheetModal>
  );
};
