import React from 'react';
import { Check, X } from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { Avatar } from '../ui/Avatar';
import { Spinner } from '../ui/Spinner';
import { useUIStore } from '../../stores/useUIStore';
import { useFollowRequests, useRespondFollowRequest } from '../../hooks/useSupabase';
import { timeAgo } from '../../lib/time';

/** Pending follow requests for a private account: accept or decline each one. */
interface FollowRequestsModalProps {
  open: boolean;
  onClose: () => void;
}

export const FollowRequestsModal: React.FC<FollowRequestsModalProps> = ({ open, onClose }) => {
  const { isDarkMode, showToast } = useUIStore();
  const { data: requests = [], isLoading } = useFollowRequests();
  const respond = useRespondFollowRequest();

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';

  return (
    <BottomSheetModal isOpen={open} onClose={onClose} title="Follow requests">
      <div className="flex flex-col">
        {isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner size={24} className={ink} label="Loading follow requests" />
          </div>
        ) : requests.length === 0 ? (
          <p className={`py-10 text-center text-sm ${soft}`}>No pending follow requests.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {requests.map(({ requester, created_at }) => (
              <li key={requester.id} className="flex items-center gap-3 rounded-xl px-2 py-2">
                <Avatar src={requester.avatar_url} alt={requester.username} size="md" />
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm font-semibold ${ink}`}>{requester.username}</p>
                  <p className={`truncate text-xs ${soft}`}>
                    {requester.display_name || 'Sanairo Member'} · {timeAgo(created_at)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={respond.isPending}
                  aria-label={`Accept ${requester.username}`}
                  onClick={() =>
                    respond.mutate(
                      { requesterId: requester.id, action: 'accept' },
                      {
                        onSuccess: () => showToast(`Accepted @${requester.username}`),
                        onError: () => showToast('Could not accept that request'),
                      }
                    )
                  }
                  className="ripple-host flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0095F6] text-white disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={respond.isPending}
                  aria-label={`Decline ${requester.username}`}
                  onClick={() =>
                    respond.mutate(
                      { requesterId: requester.id, action: 'decline' },
                      {
                        onSuccess: () => showToast('Follow request declined'),
                        onError: () => showToast('Could not decline that request'),
                      }
                    )
                  }
                  className={`ripple-host flex h-9 w-9 shrink-0 items-center justify-center rounded-lg disabled:opacity-50 ${
                    isDarkMode ? 'bg-white/10 text-white' : 'bg-gray-100 text-black'
                  }`}
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </BottomSheetModal>
  );
};
