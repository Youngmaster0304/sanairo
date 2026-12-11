import React, { useState } from 'react';
import {
  Bookmark,
  Repeat2,
  Link2,
  EyeOff,
  Flag,
  Ban,
  Info,
  ChevronLeft,
  Check,
  Pencil,
  Trash2,
} from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { useUIStore } from '../../stores/useUIStore';
import { useBlockUser, useDeletePost, useHidePost, useReportPost, useToggleRepost, useToggleSave } from '../../hooks/useSupabase';
import { EditPostModal } from './EditPostModal';
import { useAuthStore } from '../../stores/useAuthStore';
import { copyPostLink, sharePost } from '../../lib/share';
import { PostWithAuthor } from '../../types';

/**
 * The sheet behind the "…" on a post.
 *
 * Everything here had a visible icon but no handler before, so the app looked
 * broken: tapping Save, ⋯ or Share did nothing at all. Each row now performs a
 * real action and reports the outcome, including the quiet ones (hiding a post,
 * filing a report), which would otherwise look like the tap was missed.
 */
interface PostActionsSheetProps {
  post: PostWithAuthor;
  open: boolean;
  onClose: () => void;
}

type View = 'menu' | 'report' | 'why' | 'delete';

const REPORT_REASONS = ['Nudity or sexual content', 'Harassment or hate', 'Spam or misleading'];

export const PostActionsSheet: React.FC<PostActionsSheetProps> = ({ post, open, onClose }) => {
  const { isDarkMode, showToast } = useUIStore();
  const toggleSave = useToggleSave();
  const toggleRepost = useToggleRepost();
  const hidePost = useHidePost();
  const reportPost = useReportPost();
  const blockUser = useBlockUser();
  const deletePost = useDeletePost();
  const [editOpen, setEditOpen] = useState(false);
  const me = useAuthStore((s) => s.user);
  const [view, setView] = useState<View>('menu');

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const hairline = isDarkMode ? 'border-white/10' : 'border-gray-200';

  const close = () => {
    setView('menu');
    onClose();
  };

  const row = (Icon: typeof Bookmark, label: string, onClick: () => void, options?: { danger?: boolean; active?: boolean }) => (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition-colors ${
        options?.danger
          ? 'text-[#FF3040] hover:bg-[#FF3040]/10'
          : options?.active
            ? 'text-[#F5B700] hover:bg-white/5'
            : `${ink} ${isDarkMode ? 'hover:bg-white/5' : 'hover:bg-gray-100'}`
      }`}
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span className="flex-1">{label}</span>
      {options?.active && <Check className="h-4 w-4" />}
    </button>
  );

  const whyText = (() => {
    if (post.reposted_by) return `@${post.reposted_by.username}, someone you follow, reposted this.`;
    if (post.author?.username) return `You follow @${post.author.username}, which is why this is in your feed.`;
    return 'This is one of the most recent public posts on Sanairo.';
  })();

  return (
    <>
    <BottomSheetModal isOpen={open} onClose={close} title={view === 'menu' ? 'Post' : undefined}>
      {view === 'menu' && (
        <div className="flex flex-col">
          {row(
            Bookmark,
            post.is_saved_by_user ? 'Remove from saved' : 'Save',
            () => {
              toggleSave.mutate({ postId: post.id, isSaved: !!post.is_saved_by_user });
              showToast(post.is_saved_by_user ? 'Removed from saved' : 'Saved');
              close();
            },
            { active: !!post.is_saved_by_user }
          )}

          {row(
            Repeat2,
            post.is_reposted_by_user ? 'Undo repost' : 'Repost',
            () => {
              toggleRepost.mutate({ postId: post.id, isReposted: !!post.is_reposted_by_user });
              showToast(post.is_reposted_by_user ? 'Repost removed' : 'Reposted to your followers');
              close();
            },
            { active: !!post.is_reposted_by_user }
          )}

          {row(Link2, 'Copy link', async () => {
            const ok = await copyPostLink(post.id);
            showToast(ok ? 'Link copied to clipboard' : 'Could not copy the link');
            close();
          })}

          {row(Link2, 'Share to…', async () => {
            close();
            const outcome = await sharePost(post);
            if (outcome === 'copied') showToast('Link copied to clipboard');
            else if (outcome === 'failed') showToast('Could not share this post');
          })}

          {row(
            EyeOff,
            'Not interested',
            () => {
              hidePost.mutate(post.id);
              showToast('Hidden from your feed');
              close();
            }
          )}

          {me && post.author?.id !== me.id && post.author?.username &&
            row(Ban, `Block @${post.author.username}`, () => {
              blockUser.mutate({ authorId: post.author.id });
              hidePost.mutate(post.id);
              showToast(`Blocked @${post.author.username}. You won't see their posts.`);
              close();
            }, { danger: true })}

          {me && post.author?.id === me.id && (
            <>
              {row(Pencil, 'Edit post', () => { setEditOpen(true); })}
              {row(Trash2, 'Delete post', () => setView('delete'), { danger: true })}
            </>
          )}

          {row(Info, "Why you're seeing this", () => setView('why'))}
          <div className={`my-1 border-t ${hairline}`} />
          {row(Flag, 'Report', () => setView('report'), { danger: true })}
        </div>
      )}

      {view === 'report' && (
        <div className="flex flex-col">
          <div className="mb-3 flex items-center gap-2">
            <button type="button" onClick={() => setView('menu')} aria-label="Back" className={`rounded-full p-1 ${soft}`}>
              <ChevronLeft className="h-5 w-5" />
            </button>
            <p className={`text-sm font-semibold ${ink}`}>Why are you reporting this?</p>
          </div>
          <p className={`mb-3 text-xs ${soft}`}>
            Reports are private. The post stays up until a reviewer looks at it.
          </p>
          {REPORT_REASONS.map((reason) =>
            row(Flag, reason, () => {
              reportPost.mutate(
                { postId: post.id, reason },
                {
                  onSuccess: () => showToast('Thanks — we will review this post'),
                  onError: () => showToast('Could not send the report. Try again.'),
                }
              );
              close();
            }, { danger: true })
          )}
        </div>
      )}

      {view === 'why' && (
        <div className="flex flex-col">
          <div className="mb-3 flex items-center gap-2">
            <button type="button" onClick={() => setView('menu')} aria-label="Back" className={`rounded-full p-1 ${soft}`}>
              <ChevronLeft className="h-5 w-5" />
            </button>
            <p className={`text-sm font-semibold ${ink}`}>Why you're seeing this</p>
          </div>
          <p className={`text-sm leading-relaxed ${ink}`}>{whyText}</p>
          <p className={`mt-3 text-xs leading-relaxed ${soft}`}>
            Sanairo shows posts from people you follow, newest first. Nothing here is paid placement.
          </p>
          <button
            type="button"
            onClick={() => {
              hidePost.mutate(post.id);
              showToast('Hidden from your feed');
              close();
            }}
            className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold ${
              isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-gray-100 text-black'
            }`}
          >
            <EyeOff className="h-4 w-4" /> Show fewer like this
          </button>
        </div>
      )}
      {view === 'delete' && (
        <div className="flex flex-col">
          <div className="mb-3 flex items-center gap-2">
            <button type="button" onClick={() => setView('menu')} aria-label="Back" className={`rounded-full p-1 ${soft}`}>
              <ChevronLeft className="h-5 w-5" />
            </button>
            <p className={`text-sm font-semibold ${ink}`}>Delete this post?</p>
          </div>
          <p className={`text-sm leading-relaxed ${ink}`}>
            This permanently deletes the post, its likes and comments. This cannot be undone.
          </p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => setView('menu')}
              className={`flex-1 rounded-xl py-3 text-sm font-semibold ${isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-gray-100 text-black'}`}
            >
              Keep post
            </button>
            <button
              type="button"
              disabled={deletePost.isPending}
              onClick={async () => {
                try {
                  await deletePost.mutateAsync({ postId: post.id });
                  showToast('Post deleted');
                  close();
                } catch {
                  showToast('Could not delete the post');
                }
              }}
              className="flex-1 rounded-xl bg-[#FF3040] py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              {deletePost.isPending ? 'Deleting…' : 'Delete permanently'}
            </button>
          </div>
        </div>
      )}
    </BottomSheetModal>
    <>
      <EditPostModal post={post} open={editOpen} onClose={() => setEditOpen(false)} />
    </>
    </>
  );
};
