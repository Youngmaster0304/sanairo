import React, { useRef, useState } from 'react';
import { X, ImagePlus, Users } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useCreateCommunity } from '../../hooks/useSupabase';
import { uploadPostMedia } from '../../lib/storage';

const CATEGORIES = ['Study & Focus','Tech & Code','Fitness','Design','Music','Books','Gaming','Cooking','Business','Other'];

export const CreateCommunityModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { isDarkMode, showToast } = useUIStore();
  const user = useAuthStore((s) => s.user);
  const createCommunity = useCreateCommunity();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Study & Focus');
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const field = isDarkMode ? 'bg-white/5 text-[#F5F5F5] placeholder-[#6E6E6E]' : 'bg-[#F5F5F5] text-black placeholder-[#999999]';
  const hairline = isDarkMode ? 'border-white/10' : 'border-gray-200';

  const onPickCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = e.target; const file = target.files?.[0]; target.value = '';
    if (!file || !user) return;
    setUploading(true);
    try { setCoverUrl(await uploadPostMedia(file, user.id)); }
    catch { showToast('Could not upload that image'); }
    finally { setUploading(false); }
  };

  const submit = async () => {
    if (!name.trim()) { showToast('Give the group a name'); return; }
    try {
      await createCommunity.mutateAsync({ name: name.trim(), description: description.trim(), category, coverUrl });
      showToast('Community created');
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create the community');
    }
  };

  return (
    <div className="fixed inset-0 z-[78] flex items-end justify-center bg-black/70 md:items-center md:p-6">
      <div className={`flex max-h-[92vh] w-full max-w-[520px] flex-col overflow-hidden rounded-t-3xl md:rounded-3xl ${isDarkMode ? 'bg-[#0D0D0D]' : 'bg-white'}`}>
        <div className={`flex shrink-0 items-center justify-between border-b px-4 py-3 ${hairline}`}>
          <p className={`flex items-center gap-2 text-sm font-bold ${ink}`}><Users className="h-4 w-4 text-[#0095F6]" /> New community</p>
          <button type="button" onClick={onClose} aria-label="Close" className={`rounded-full p-1 ${soft}`}><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">
          <button type="button" onClick={() => fileRef.current?.click()} className={`relative flex h-32 w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed ${hairline} ${isDarkMode ? 'bg-white/5' : 'bg-gray-50'}`}>
            {coverUrl ? <img src={coverUrl} alt="" className="h-full w-full object-cover" /> : (
              <span className={`flex flex-col items-center gap-1 text-xs ${soft}`}><ImagePlus className="h-5 w-5" />{uploading ? 'Uploading…' : 'Add a cover image'}</span>
            )}
          </button>
          <input ref={fileRef} type="file" accept="image/*" onChange={onPickCover} className="hidden" aria-label="Community cover" />
          <label className="mt-4 flex flex-col gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Early Birds Study Circle" className={`w-full rounded-xl border-none px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#0095F6] ${field}`} />
          </label>
          <label className="mt-3 flex flex-col gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">What is this group for?</span>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={300} placeholder="Who it is for and what happens inside." className={`w-full resize-none rounded-xl border-none px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#0095F6] ${field}`} />
          </label>
          <label className="mt-3 flex flex-col gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ colorScheme: isDarkMode ? 'dark' : 'light' }} className={`w-full rounded-xl border-none px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#0095F6] ${field}`}>
              {CATEGORIES.map((c) => <option key={c} value={c} className={isDarkMode ? 'bg-[#1A1A1A] text-white' : 'bg-white text-black'}>{c}</option>)}
            </select>
          </label>
          <p className={`mt-3 text-[11px] leading-relaxed ${soft}`}>You become the owner and first member. Members can post in the group discussion and host events inside it.</p>
        </div>
        <div className={`flex shrink-0 gap-2 border-t px-4 py-3 ${hairline}`}>
          <button type="button" onClick={onClose} className={`flex-1 rounded-xl py-3 text-sm font-semibold ${isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-gray-100 text-black'}`}>Cancel</button>
          <button type="button" onClick={submit} disabled={createCommunity.isPending || uploading} className="flex-1 rounded-xl bg-[#0095F6] py-3 text-sm font-bold text-[#0D0D0D] disabled:opacity-50">{createCommunity.isPending ? 'Creating…' : 'Create community'}</button>
        </div>
      </div>
    </div>
  );
};
