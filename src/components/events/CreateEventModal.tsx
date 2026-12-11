import React, { useRef, useState } from 'react';
import { X, ImagePlus, MapPin, Video, Users } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useCommunities, useCreateEvent } from '../../hooks/useSupabase';
import { uploadPostMedia } from '../../lib/storage';

/**
 * Create an event. Kept to the fields a guest actually reads: what, when,
 * where, how many people. The cover is optional; without one the card uses a
 * soft gold-to-pink band instead of a broken image.
 */
interface CreateEventModalProps {
  onClose: () => void;
  defaultCommunityId?: string | null;
  lockCommunity?: boolean;
}

function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const CreateEventModal: React.FC<CreateEventModalProps> = ({
  onClose,
  defaultCommunityId = null,
  lockCommunity = false,
}) => {
  const { isDarkMode, showToast } = useUIStore();
  const user = useAuthStore((s) => s.user);
  const { data: communities = [] } = useCommunities();
  const createEvent = useCreateEvent();

  const inOneHour = new Date(Date.now() + 60 * 60 * 1000);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState(toLocalInput(inOneHour));
  const [endsAt, setEndsAt] = useState(toLocalInput(new Date(inOneHour.getTime() + 2 * 60 * 60 * 1000)));
  const [isOnline, setIsOnline] = useState(false);
  const [location, setLocation] = useState('');
  const [address, setAddress] = useState('');
  const [capacity, setCapacity] = useState('');
  const [communityId, setCommunityId] = useState<string>(defaultCommunityId || '');
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const field = isDarkMode
    ? 'bg-white/5 text-[#F5F5F5] placeholder-[#6E6E6E]'
    : 'bg-[#F5F5F5] text-black placeholder-[#999999]';
  const hairline = isDarkMode ? 'border-white/10' : 'border-gray-200';

  const myCommunities = communities.filter((c) => c.is_joined);

  const onPickCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = e.target;
    const file = target.files?.[0];
    target.value = '';
    if (!file || !user) return;
    setUploading(true);
    try {
      const url = await uploadPostMedia(file, user.id);
      setCoverUrl(url);
    } catch {
      showToast('Could not upload that image');
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!title.trim()) {
      showToast('Give the event a title');
      return;
    }
    if (!startsAt) {
      showToast('Pick a start time');
      return;
    }
    try {
      await createEvent.mutateAsync({
        title: title.trim(),
        description: description.trim(),
        startsAt: new Date(startsAt).toISOString(),
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        location: location.trim(),
        address: address.trim(),
        isOnline,
        coverUrl,
        capacity: capacity ? Math.max(parseInt(capacity, 10) || 0, 1) : null,
        communityId: communityId || null,
      });
      showToast('Event created');
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create the event');
    }
  };

  return (
    <div className="fixed inset-0 z-[78] flex items-end justify-center bg-black/70 md:items-center md:p-6">
      <div className={`flex max-h-[92vh] w-full max-w-[520px] flex-col overflow-hidden rounded-t-3xl md:rounded-3xl ${isDarkMode ? 'bg-[#0D0D0D]' : 'bg-white'}`}>
        <div className={`flex shrink-0 items-center justify-between border-b px-4 py-3 ${hairline}`}>
          <p className={`text-sm font-bold ${ink}`}>New event</p>
          <button type="button" onClick={onClose} aria-label="Close" className={`rounded-full p-1 ${soft}`}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={`relative flex h-32 w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed ${hairline} ${isDarkMode ? 'bg-white/5' : 'bg-gray-50'}`}
          >
            {coverUrl ? (
              <img src={coverUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className={`flex flex-col items-center gap-1 text-xs ${soft}`}>
                <ImagePlus className="h-5 w-5" />
                {uploading ? 'Uploading…' : 'Add a cover image'}
              </span>
            )}
          </button>
          <input ref={fileRef} type="file" accept="image/*" onChange={onPickCover} className="hidden" aria-label="Event cover" />

          <label className="mt-4 flex flex-col gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              placeholder="Sunday co-working at the studio"
              className={`w-full rounded-xl border-none px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#F5B700] ${field}`}
            />
          </label>

          <label className="mt-3 flex flex-col gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={800}
              placeholder="What happens, who it is for, what to bring."
              className={`w-full resize-none rounded-xl border-none px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#F5B700] ${field}`}
            />
          </label>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Starts</span>
              <input
                type="datetime-local"
                value={startsAt}
                style={{ colorScheme: isDarkMode ? 'dark' : 'light' }}
                onChange={(e) => setStartsAt(e.target.value)}
                className={`w-full rounded-xl border-none px-3 py-3 text-xs outline-none focus:ring-2 focus:ring-[#F5B700] ${field}`}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Ends</span>
              <input
                type="datetime-local"
                value={endsAt}
                style={{ colorScheme: isDarkMode ? 'dark' : 'light' }}
                onChange={(e) => setEndsAt(e.target.value)}
                className={`w-full rounded-xl border-none px-3 py-3 text-xs outline-none focus:ring-2 focus:ring-[#F5B700] ${field}`}
              />
            </label>
          </div>

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setIsOnline(false)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold ${
                !isOnline ? 'bg-[#F5B700] text-[#0D0D0D]' : isDarkMode ? 'bg-white/5 text-[#B9B9B9]' : 'bg-gray-100 text-gray-600'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" /> In person
            </button>
            <button
              type="button"
              onClick={() => setIsOnline(true)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold ${
                isOnline ? 'bg-[#F5B700] text-[#0D0D0D]' : isDarkMode ? 'bg-white/5 text-[#B9B9B9]' : 'bg-gray-100 text-gray-600'
              }`}
            >
              <Video className="h-3.5 w-3.5" /> Online
            </button>
          </div>

          {!isOnline && (
            <div className="mt-3 grid grid-cols-1 gap-2">
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Venue name"
                className={`w-full rounded-xl border-none px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#F5B700] ${field}`}
              />
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Address (shown to ticket holders)"
                className={`w-full rounded-xl border-none px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#F5B700] ${field}`}
              />
            </div>
          )}

          <label className="mt-3 flex flex-col gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Capacity (optional)</span>
            <div className={`flex items-center gap-2 rounded-xl px-3 ${field}`}>
              <Users className={`h-4 w-4 ${soft}`} />
              <input
                value={capacity}
                onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ''))}
                inputMode="numeric"
                placeholder="No limit"
                className="w-full bg-transparent py-3 text-sm outline-none"
              />
            </div>
          </label>

          {myCommunities.length > 0 && !lockCommunity && (
            <label className="mt-3 flex flex-col gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Host in a community</span>
              <select
                value={communityId}
                onChange={(e) => setCommunityId(e.target.value)}
                style={{ colorScheme: isDarkMode ? 'dark' : 'light' }}
                className={`w-full rounded-xl border-none px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#F5B700] ${field}`}
              >
                <option value="" className={isDarkMode ? 'bg-[#1A1A1A] text-white' : 'bg-white text-black'}>Public event</option>
                {myCommunities.map((c) => (
                  <option key={c.id} value={c.id} className={isDarkMode ? 'bg-[#1A1A1A] text-white' : 'bg-white text-black'}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className={`flex shrink-0 gap-2 border-t px-4 py-3 ${hairline}`}>
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 rounded-xl py-3 text-sm font-semibold ${isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-gray-100 text-black'}`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={createEvent.isPending || uploading}
            className="flex-1 rounded-xl bg-[#F5B700] py-3 text-sm font-bold text-[#0D0D0D] disabled:opacity-50"
          >
            {createEvent.isPending ? 'Creating…' : 'Create event'}
          </button>
        </div>
      </div>
    </div>
  );
};
