import React from 'react';
import { Calendar, MapPin, Users, Video } from 'lucide-react';
import { EventWithRSVP } from '../../types';
import { useUIStore } from '../../stores/useUIStore';

/** "SAT", "14", "FEB" — the three-line date block Luma and Meetup both use. */
export function dateParts(iso: string | null | undefined) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return { weekday: '—', day: '--', month: '---' };
  return {
    weekday: d.toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase(),
    day: d.toLocaleDateString(undefined, { day: '2-digit' }),
    month: d.toLocaleDateString(undefined, { month: 'short' }).toUpperCase(),
  };
}

export function eventTimeRange(startsAt: string | null, endsAt: string | null): string {
  if (!startsAt) return 'Date to be announced';
  const start = new Date(startsAt);
  const opts: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  };
  let text = start.toLocaleString(undefined, opts);
  if (endsAt) {
    const end = new Date(endsAt);
    if (end.toDateString() === start.toDateString()) {
      text += ' – ' + end.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    }
  }
  return text;
}

interface EventCardProps {
  event: EventWithRSVP;
  onOpen: () => void;
}

export const EventCard: React.FC<EventCardProps> = ({ event, onOpen }) => {
  const { isDarkMode } = useUIStore();
  const d = dateParts(event.starts_at);
  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const panel = isDarkMode ? 'bg-[#161616] hover:bg-[#1C1C1C]' : 'bg-white hover:bg-gray-50';
  const hairline = isDarkMode ? 'border-white/10' : 'border-gray-200';
  const hovering = event.my_ticket ? 'You are going' : null;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`flex w-full gap-3 rounded-2xl border p-3 text-left transition-colors ${panel} ${hairline}`}
    >
      <div className="flex w-[64px] shrink-0 flex-col items-center justify-center rounded-xl bg-[#F5B700]/12 py-2">
        <span className="text-[10px] font-bold tracking-wider text-[#F5B700]">{d.month}</span>
        <span className={`text-2xl font-bold leading-tight ${ink}`}>{d.day}</span>
        <span className={`text-[10px] font-semibold ${soft}`}>{d.weekday}</span>
      </div>

      <div className="min-w-0 flex-1">
        <p className={`line-clamp-2 text-sm font-bold ${ink}`}>{event.title}</p>
        <p className={`mt-1 flex items-center gap-1 text-xs ${soft}`}>
          <Calendar className="h-3 w-3 shrink-0" />
          <span className="truncate">{eventTimeRange(event.starts_at, event.ends_at)}</span>
        </p>
        <p className={`mt-0.5 flex items-center gap-1 text-xs ${soft}`}>
          {event.is_online ? <Video className="h-3 w-3 shrink-0" /> : <MapPin className="h-3 w-3 shrink-0" />}
          <span className="truncate">{event.is_online ? 'Online event' : event.location || 'Location to be announced'}</span>
        </p>
        <div className={`mt-1.5 flex items-center gap-2 text-[11px] font-semibold ${soft}`}>
          <span className="flex items-center gap-1">
            <Users className="h-3 w-3" />
            {event.rsvp_count}
            {event.capacity ? `/${event.capacity}` : ''} going
          </span>
          {hovering && <span className="rounded-full bg-[#F5B700]/15 px-2 py-0.5 text-[#F5B700]">{hovering}</span>}
        </div>
      </div>

      {event.cover_url && (
        <img
          src={event.cover_url}
          alt=""
          loading="lazy"
          className="h-[76px] w-[76px] shrink-0 rounded-xl object-cover"
        />
      )}
    </button>
  );
};
