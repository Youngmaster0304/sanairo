import React, { useState } from 'react';
import {
  X,
  MapPin,
  Video,
  CalendarDays,
  Users,
  Ticket as TicketIcon,
  ScanLine,
  Trash2,
  CheckCircle2,
  Share2,
} from 'lucide-react';
import { EventWithRSVP } from '../../types';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useEventTickets, useCancelTicket, useRemoveAttendee, useRsvpEvent } from '../../hooks/useSupabase';
import { eventTimeRange } from './EventCard';
import { TicketModal } from './TicketModal';
import { CheckInModal } from './CheckInModal';
import { Avatar } from '../ui/Avatar';
import { Spinner } from '../ui/Spinner';

interface EventDetailModalProps {
  event: EventWithRSVP;
  onClose: () => void;
}

export const EventDetailModal: React.FC<EventDetailModalProps> = ({ event, onClose }) => {
  const { isDarkMode, showToast } = useUIStore();
  const me = useAuthStore((s) => s.user);
  const rsvp = useRsvpEvent();
  const cancel = useCancelTicket();
  const removeAttendee = useRemoveAttendee();

  const isHost = !!me && event.created_by === me.id;
  const { data: attendees = [], isLoading: loadingAttendees } = useEventTickets(isHost ? event.id : null);

  const [ticketOpen, setTicketOpen] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const hairline = isDarkMode ? 'border-white/10' : 'border-gray-200';
  const panel = isDarkMode ? 'bg-[#0D0D0D]' : 'bg-white';
  const surface = isDarkMode ? 'bg-[#161616]' : 'bg-gray-50';

  const full = !!event.capacity && event.rsvp_count >= event.capacity;
  const checkedIn = attendees.filter((a) => a.status === 'checked_in').length;

  const handleRsvp = async () => {
    try {
      const ticket = await rsvp.mutateAsync({
        eventId: event.id,
        capacity: event.capacity,
        sold: event.rsvp_count,
      });
      showToast(`You're going — ticket ${ticket.code}`);
      setTicketOpen(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save your RSVP');
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center bg-black/70 md:items-center md:p-6">
      <div className={`flex max-h-[92vh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-3xl md:rounded-3xl ${panel}`}>
        <div className="relative shrink-0">
          {event.cover_url ? (
            <img src={event.cover_url} alt="" className="h-44 w-full object-cover" />
          ) : (
            <div className="h-24 w-full bg-gradient-to-br from-[#F5B700]/70 via-[#FF2E88]/50 to-[#7A5CFF]/60" />
          )}
          <div className="absolute right-3 top-3 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close event"
              className="rounded-full bg-black/55 p-2 text-white backdrop-blur"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-6">
          <h2 className={`mt-3 text-xl font-bold leading-snug ${ink}`}>{event.title}</h2>

          <div className={`mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${soft}`}>
            <span className="flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {eventTimeRange(event.starts_at, event.ends_at)}
            </span>
            <span className="flex items-center gap-1">
              {event.is_online ? <Video className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
              {event.is_online ? 'Online' : event.location || 'Location to be announced'}
            </span>
          </div>

          {event.host && (
            <div className="mt-3 flex items-center gap-2">
              <Avatar src={event.host.avatar_url} alt={event.host.username} size="sm" />
              <p className={`text-xs ${soft}`}>
                Hosted by <span className={`font-semibold ${ink}`}>{event.host.display_name || event.host.username}</span>
              </p>
            </div>
          )}
          {event.community && (
            <p className="mt-1 text-[11px] font-semibold text-[#F5B700]">In {event.community.name}</p>
          )}

          {event.description && (
            <p className={`mt-3 whitespace-pre-line text-sm leading-relaxed ${ink}`}>{event.description}</p>
          )}

          {event.address && !event.is_online && (
            <p className={`mt-2 text-xs ${soft}`}>{event.address}</p>
          )}

          <div className={`mt-4 flex items-center gap-3 rounded-2xl p-3 ${surface}`}>
            <Users className={`h-5 w-5 text-[#F5B700]`} />
            <div className="flex-1">
              <p className={`text-sm font-semibold ${ink}`}>
                {event.rsvp_count} going
                {event.capacity ? ` · ${Math.max(event.capacity - event.rsvp_count, 0)} spots left` : ''}
              </p>
              <p className={`text-[11px] ${soft}`}>
                {event.capacity ? `Capacity ${event.capacity}` : 'No capacity limit'}
              </p>
            </div>
          </div>

          {/* Attendee actions */}
          {event.my_ticket ? (
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setTicketOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5B700] py-3 text-sm font-bold text-[#0D0D0D]"
              >
                <TicketIcon className="h-4 w-4" /> View ticket
              </button>
              {confirmCancel ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(false)}
                    className={`flex-1 rounded-xl py-2.5 text-sm font-semibold ${isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-gray-100 text-black'}`}
                  >
                    Keep ticket
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await cancel.mutateAsync({ eventId: event.id });
                        showToast('Your ticket was cancelled');
                        onClose();
                      } catch {
                        showToast('Could not cancel the ticket');
                      }
                    }}
                    className="flex-1 rounded-xl bg-[#FF3040]/15 py-2.5 text-sm font-bold text-[#FF3040]"
                  >
                    {cancel.isPending ? 'Cancelling…' : 'Cancel ticket'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmCancel(true)}
                  className={`text-center text-[11px] font-semibold ${soft} hover:underline`}
                >
                  Cancel my RSVP
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={handleRsvp}
              disabled={rsvp.isPending || full}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5B700] py-3 text-sm font-bold text-[#0D0D0D] disabled:opacity-50"
            >
              <TicketIcon className="h-4 w-4" />
              {full ? 'Event is full' : rsvp.isPending ? 'Saving your spot…' : 'Get a free ticket'}
            </button>
          )}

          {/* Host tools */}
          {isHost && (
            <div className={`mt-5 border-t pt-4 ${hairline}`}>
              <div className="flex items-center justify-between">
                <p className={`text-sm font-bold ${ink}`}>Manage attendees</p>
                <button
                  type="button"
                  onClick={() => setCheckInOpen(true)}
                  className="flex items-center gap-1.5 rounded-full bg-[#F5B700] px-3 py-1.5 text-xs font-bold text-[#0D0D0D]"
                >
                  <ScanLine className="h-3.5 w-3.5" /> Check in
                </button>
              </div>
              <p className={`mt-0.5 text-[11px] ${soft}`}>
                {attendees.length} tickets · {checkedIn} checked in
              </p>

              {loadingAttendees ? (
                <div className="flex justify-center py-6">
                  <Spinner size={22} className={ink} label="Loading attendees" />
                </div>
              ) : attendees.length === 0 ? (
                <p className={`py-6 text-center text-xs ${soft}`}>No one has a ticket yet.</p>
              ) : (
                <ul className="mt-3 flex flex-col gap-1">
                  {attendees.map((a) => (
                    <li key={a.id} className={`flex items-center gap-2 rounded-xl px-2 py-2 ${isDarkMode ? 'hover:bg-white/5' : 'hover:bg-gray-50'}`}>
                      <Avatar src={a.profile?.avatar_url || null} alt={a.profile?.username || 'Guest'} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-xs font-semibold ${ink}`}>
                          {a.profile?.display_name || a.profile?.username || 'Guest'}
                        </p>
                        <p className={`font-mono text-[10px] tracking-wider ${soft}`}>{a.code}</p>
                      </div>
                      {a.status === 'checked_in' ? (
                        <span className="flex items-center gap-1 text-[10px] font-semibold text-[#0F8A4B]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> In
                        </span>
                      ) : (
                        <span className={`text-[10px] font-semibold ${soft}`}>Not yet</span>
                      )}
                      <button
                        type="button"
                        aria-label={`Remove ${a.profile?.username || 'guest'}`}
                        onClick={async () => {
                          try {
                            await removeAttendee.mutateAsync({ ticketId: a.id });
                            showToast('Ticket removed');
                          } catch {
                            showToast('Could not remove the ticket');
                          }
                        }}
                        className={`rounded-full p-1.5 ${soft} hover:text-[#FF3040]`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <p className={`mt-4 flex items-center justify-center gap-1 text-[10px] ${soft}`}>
            <Share2 className="h-3 w-3" /> Tickets are personal. The QR is checked once at the door.
          </p>
        </div>
      </div>

      {ticketOpen && event.my_ticket && (
        <TicketModal event={event} ticketCode={event.my_ticket.code} onClose={() => setTicketOpen(false)} />
      )}
      {checkInOpen && (
        <CheckInModal eventId={event.id} eventTitle={event.title} onClose={() => setCheckInOpen(false)} />
      )}
    </div>
  );
};
