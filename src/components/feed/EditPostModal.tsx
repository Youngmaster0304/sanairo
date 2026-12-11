import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { useUIStore } from '../../stores/useUIStore';
import { useUpdatePost } from '../../hooks/useSupabase';
import { contentTags } from '../../constants/theme';
import { PostWithAuthor } from '../../types';

/**
 * Edit your own post: caption and tags. Media itself can't be swapped — that
 * keeps the moderation verdict attached to the exact media that was reviewed.
 */
interface EditPostModalProps {
  post: PostWithAuthor | null;
  open: boolean;
  onClose: () => void;
}

export const EditPostModal: React.FC<EditPostModalProps> = ({ post, open, onClose }) => {
  const { isDarkMode, showToast } = useUIStore();
  const updatePost = useUpdatePost();
  const [caption, setCaption] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState('');

  useEffect(() => {
    if (open && post) {
      setCaption(post.caption || '');
      setTags(post.content_tags || []);
      setCustomInput('');
    }
  }, [open, post]);

  if (!post) return null;

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const field = isDarkMode
    ? 'bg-white/5 text-[#F5F5F5] placeholder-[#6E6E6E]'
    : 'bg-[#F5F5F5] text-black placeholder-[#999999]';
  const chipIdle = isDarkMode ? 'bg-white/10 text-[#B9B9B9] hover:bg-white/15' : 'bg-gray-100 text-gray-600 hover:bg-gray-200';

  const toggle = (tag: string) =>
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));

  const addCustom = () => {
    const cleaned = customInput.trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 24);
    if (!cleaned) return;
    if (tags.length >= 10) { showToast('You can add up to 10 tags.'); return; }
    if (!tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setTags((prev) => [...prev, cleaned]);
    }
    setCustomInput('');
  };

  const customTags = tags.filter((t) => !(contentTags as readonly string[]).includes(t));

  const save = async () => {
    try {
      await updatePost.mutateAsync({ postId: post.id, caption: caption.trim(), contentTags: tags });
      showToast('Post updated');
      onClose();
    } catch {
      showToast('Could not save your changes');
    }
  };

  return (
    <BottomSheetModal isOpen={open} onClose={onClose} title="Edit post">
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Caption</span>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={4}
            maxLength={2200}
            placeholder="Write a caption… (optional)"
            className={`w-full resize-none rounded-xl border-none px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#F5B700] ${field}`}
          />
          <span className={`self-end text-[10px] ${soft}`}>{caption.length}/2200</span>
        </label>

        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#9A9A9A]">Tags</p>
          <div className="flex flex-wrap gap-2">
            {contentTags.map((tag) => {
              const active = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggle(tag)}
                  aria-pressed={active}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${active ? 'bg-[#F5B700] text-[#0D0D0D] shadow-md' : chipIdle}`}
                >
                  {active ? '✓ ' : ''}{tag}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <input
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }}
              placeholder="Add your own tag…"
              maxLength={24}
              aria-label="Custom tag"
              className={`min-w-0 flex-1 rounded-full border-none px-4 py-2 text-xs outline-none focus:ring-2 focus:ring-[#F5B700] ${field}`}
            />
            <button
              type="button"
              onClick={addCustom}
              disabled={!customInput.trim()}
              aria-label="Add custom tag"
              className="flex shrink-0 items-center gap-1 rounded-full bg-[#F5B700] px-3 py-2 text-xs font-bold text-[#0D0D0D] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>

          {customTags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {customTags.map((tag) => (
                <span key={tag} className="flex items-center gap-1 rounded-full bg-[#F5B700]/20 px-3 py-1.5 text-xs font-semibold text-[#F5B700]">
                  {tag}
                  <button type="button" onClick={() => toggle(tag)} aria-label={`Remove tag ${tag}`} className="rounded-full p-0.5">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 rounded-xl py-3 text-sm font-semibold ${isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-gray-100 text-black'}`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={updatePost.isPending}
            className="ripple-host flex-1 rounded-xl bg-[#0095F6] py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {updatePost.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </BottomSheetModal>
  );
};
