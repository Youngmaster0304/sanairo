import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { usePostComments, useAddComment } from '../../hooks/useSupabase';
import { useAuthStore } from '../../stores/useAuthStore';
import { timeAgo } from '../../lib/time';

interface CommentModalProps {
  isOpen: boolean;
  onClose: () => void;
  postId: string | null;
}

export const CommentModal: React.FC<CommentModalProps> = ({ isOpen, onClose, postId }) => {
  const { data: comments = [], isLoading } = usePostComments(postId);
  const addComment = useAddComment();
  const currentUser = useAuthStore((s) => s.user);
  const [newComment, setNewComment] = useState('');

  if (!postId) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    addComment.mutate(
      { postId, body: newComment.trim() },
      { onSuccess: () => setNewComment('') }
    );
  };

  return (
    <BottomSheetModal isOpen={isOpen} onClose={onClose} title="Comments">
      <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-1 no-scrollbar">
        {isLoading ? (
          <div className="py-8 text-center text-[#9A9A9A] text-sm animate-pulse">Loading comments…</div>
        ) : comments.length === 0 ? (
          <div className="py-8 text-center text-[#9A9A9A] text-sm">
            No comments yet. Start the conversation! 💬
          </div>
        ) : (
          comments.map((comment) => {
            const isMine = comment.author_id === currentUser?.id;
            return (
              <div key={comment.id} className="flex items-start gap-3 p-2 rounded-xl hover:bg-white/5 transition-colors">
                <Avatar size="sm" />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F5F5F5]">
                      {isMine ? 'You' : 'Community Member'}
                    </span>
                    <span className="text-[10px] text-[#9A9A9A]">{timeAgo(comment.created_at)}</span>
                  </div>
                  <p className="text-xs text-[#F5F5F5]/90 mt-0.5 leading-relaxed font-body">
                    {comment.body}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Input box */}
      <form onSubmit={handleSubmit} className="mt-4 pt-3 border-t border-white/10 flex items-center gap-2">
        <input
          type="text"
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Add a thoughtful comment..."
          className="flex-1 bg-[#1A1A1A] border border-white/10 rounded-full px-4 py-2 text-xs text-[#F5F5F5] placeholder-[#9A9A9A] focus:outline-none focus:border-[#F5B700]"
        />
        <Button
          type="submit"
          variant="gold"
          size="sm"
          className="shrink-0 rounded-full"
          disabled={addComment.isPending}
        >
          <Send className="w-3.5 h-3.5" />
        </Button>
      </form>
    </BottomSheetModal>
  );
};
