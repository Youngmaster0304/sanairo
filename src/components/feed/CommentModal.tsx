import React, { useMemo, useRef, useState } from 'react';
import { Send, Heart, Reply, Smile, ImagePlay, X } from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { EmojiPicker } from './EmojiPicker';
import { isGifSearchEnabled } from '../../lib/gifs';
import { usePostComments, useAddComment, useToggleCommentLike } from '../../hooks/useSupabase';
import { useAuthStore } from '../../stores/useAuthStore';
import { timeAgo } from '../../lib/time';
import { Comment } from '../../../lib/types';

interface CommentModalProps {
  isOpen: boolean;
  onClose: () => void;
  postId: string | null;
}

const GIF_PATTERN = /^https?:\/\/\S+\.(gif|webp)(\?\S*)?$/i;

/** Renders a GIF comment as an image; text comments as text. */
const CommentBody: React.FC<{ body: string }> = ({ body }) => {
  const trimmed = body.trim();
  if (GIF_PATTERN.test(trimmed)) {
    return (
      <img
        src={trimmed}
        alt="GIF"
        className="mt-1 max-h-40 rounded-lg object-contain"
        loading="lazy"
      />
    );
  }
  return <p className="text-xs text-[#F5F5F5]/90 mt-0.5 leading-relaxed font-body break-words whitespace-pre-wrap">{body}</p>;
};

export const CommentModal: React.FC<CommentModalProps> = ({ isOpen, onClose, postId }) => {
  const { data: comments = [], isLoading } = usePostComments(postId);
  const addComment = useAddComment();
  const toggleCommentLike = useToggleCommentLike();
  const currentUser = useAuthStore((s) => s.user);
  const [newComment, setNewComment] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Top-level comments oldest-first, each with its replies attached.
  const threaded = useMemo(() => {
    const byParent = new Map<string, Comment[]>();
    const roots: Comment[] = [];
    for (const c of comments) {
      if (c.parent_id) {
        const list = byParent.get(c.parent_id) || [];
        list.push(c);
        byParent.set(c.parent_id, list);
      } else {
        roots.push(c);
      }
    }
    return roots.map((root) => ({ root, replies: byParent.get(root.id) || [] }));
  }, [comments]);

  if (!postId) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const body = newComment.trim();
    if (!body || addComment.isPending) return;
    addComment.mutate(
      { postId, body, parentId: replyTo?.id ?? null },
      {
        onSuccess: () => {
          setNewComment('');
          setReplyTo(null);
          setIsPickerOpen(false);
        },
      }
    );
  };

  const insertAtCursor = (text: string) => {
    const el = inputRef.current;
    if (!el) {
      setNewComment((prev) => prev + text);
      return;
    }
    const start = el.selectionStart ?? newComment.length;
    const end = el.selectionEnd ?? newComment.length;
    const next = newComment.slice(0, start) + text + newComment.slice(end);
    setNewComment(next);
    requestAnimationFrame(() => {
      el.focus();
      const caret = start + text.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const displayName = (comment: Comment) => {
    if (comment.author_id === currentUser?.id) return 'You';
    return comment.author?.username || 'Community Member';
  };

  const avatarFor = (comment: Comment) => {
    if (comment.author_id === currentUser?.id) return currentUser?.avatar_url || comment.author?.avatar_url || undefined;
    return comment.author?.avatar_url || undefined;
  };

  const renderComment = (comment: Comment, isReply: boolean) => {
    const isMine = comment.author_id === currentUser?.id;
    return (
      <div
        key={comment.id}
        className={`flex items-start gap-2.5 p-2 rounded-xl transition-colors ${isReply ? 'ml-9 bg-white/[0.03]' : 'hover:bg-white/5'}`}
      >
        <Avatar src={avatarFor(comment)} alt={displayName(comment)} size="sm" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F5F5F5] truncate">{displayName(comment)}</span>
            <span className="text-[10px] text-[#9A9A9A] shrink-0">{timeAgo(comment.created_at)}</span>
          </div>
          <CommentBody body={comment.body} />

          <div className="flex items-center gap-3 mt-1">
            <button
              type="button"
              onClick={() =>
                toggleCommentLike.mutate({
                  commentId: comment.id,
                  postId,
                  isLiked: !!comment.is_liked_by_user,
                })
              }
              aria-label={comment.is_liked_by_user ? 'Unlike comment' : 'Like comment'}
              className={`flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                comment.is_liked_by_user ? 'text-[#FF3040]' : 'text-[#9A9A9A] hover:text-[#F5F5F5]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${comment.is_liked_by_user ? 'fill-[#FF3040]' : ''}`} />
              {(comment.like_count || 0) > 0 ? comment.like_count : 'Like'}
            </button>

            {!isReply && (
              <button
                type="button"
                onClick={() => {
                  setReplyTo(comment);
                  inputRef.current?.focus();
                }}
                className="flex items-center gap-1 text-[11px] font-semibold text-[#9A9A9A] hover:text-[#F5F5F5] transition-colors"
              >
                <Reply className="w-3.5 h-3.5" />
                Reply
              </button>
            )}

            {isMine && <span className="text-[10px] text-[#6E6E6E]">• you</span>}
          </div>
        </div>
      </div>
    );
  };

  return (
    <BottomSheetModal isOpen={isOpen} onClose={onClose} title="Comments">
      <div className="space-y-1 max-h-[50vh] overflow-y-auto pr-1 no-scrollbar">
        {isLoading ? (
          <div className="py-8 text-center text-[#9A9A9A] text-sm animate-pulse">Loading comments…</div>
        ) : threaded.length === 0 ? (
          <div className="py-8 text-center text-[#9A9A9A] text-sm">
            No comments yet. Start the conversation! 💬
          </div>
        ) : (
          threaded.map(({ root, replies }) => (
            <div key={root.id}>
              {renderComment(root, false)}
              {replies.map((reply) => renderComment(reply, true))}
            </div>
          ))
        )}
      </div>

      {/* Reply banner */}
      {replyTo && (
        <div className="mt-3 flex items-center justify-between px-3 py-1.5 rounded-lg bg-white/5 text-[11px] text-[#9A9A9A]">
          <span className="truncate">
            Replying to <span className="text-[#F5F5F5] font-semibold">{displayName(replyTo)}</span>
          </span>
          <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply" className="p-0.5">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {isPickerOpen && (
        <EmojiPicker
          onPickEmoji={(emoji) => insertAtCursor(emoji)}
          onPickGif={(url) => {
            setNewComment((prev) => (prev.trim() ? `${prev.trim()} ${url}` : url));
            setIsPickerOpen(false);
            inputRef.current?.focus();
          }}
          onClose={() => setIsPickerOpen(false)}
        />
      )}

      {/* Input box */}
      <form onSubmit={handleSubmit} className="mt-3 pt-3 border-t border-white/10 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIsPickerOpen((v) => !v)}
          aria-label="Add emoji or GIF"
          className={`shrink-0 p-1 transition-colors ${isPickerOpen ? 'text-[#F5B700]' : 'text-[#9A9A9A] hover:text-[#F5F5F5]'}`}
        >
          <Smile className="w-5 h-5" />
        </button>
        {isGifSearchEnabled && (
          <button
            type="button"
            onClick={() => {
              setIsPickerOpen(true);
              // The picker opens on the emoji tab; the GIF tab is one tap away.
            }}
            aria-label="Add GIF"
            className="shrink-0 p-1 text-[#9A9A9A] hover:text-[#F5F5F5] transition-colors"
          >
            <ImagePlay className="w-5 h-5" />
          </button>
        )}
        <input
          ref={inputRef}
          type="text"
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder={replyTo ? `Reply to ${displayName(replyTo)}…` : 'Add a thoughtful comment...'}
          maxLength={500}
          className="flex-1 bg-[#1A1A1A] border border-white/10 rounded-full px-4 py-2 text-xs text-[#F5F5F5] placeholder-[#9A9A9A] focus:outline-none focus:border-[#F5B700]"
        />
        <Button
          type="submit"
          variant="gold"
          size="sm"
          className="shrink-0 rounded-full"
          disabled={addComment.isPending || !newComment.trim()}
        >
          <Send className="w-3.5 h-3.5" />
        </Button>
      </form>
    </BottomSheetModal>
  );
};
