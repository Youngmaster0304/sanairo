import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CalendarPlus, X, MapPin, Video, Check } from 'lucide-react';
import { EventWithRSVP } from '../../types';
import { useUIStore } from '../../stores/useUIStore';
import { eventTimeRange } from './EventCard';
import { Spinner } from '../ui/Spinner';

/**
 * The ticket itself: a QR code the host scans at the door, the short code for
 * when a camera is not available, and the event facts so the attendee does not
 * have to remember which event the ticket belongs to.
 */
interface TicketModalProps {
  event: EventWithRSVP;
  ticketCode: string;
  onClose: () => void;
}

function downloadIcs(event: EventWithRSVP) {
  const toIcs = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const start = event.starts_at ? toIcs(event.starts_at) : '';
  const end = event.ends_at ? toIcs(event.ends_at) : start;
  const body = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sanairo//Events//EN',
    'BEGIN:VEVENT',
    `UID:${event.id}@sanairo`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${event.title.replace(/\n/g, ' ')}`,
    `LOCATION:${(event.is_online ? 'Online' : event.location || '').replace(/\n/g, ' ')}`,
    `DESCRIPTION:${(event.description || '').replace(/\n/g, '\\n')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([body], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${event.title.replace(/[^\w\d-]+/g, '-').slice(0, 40) || 'sanairo-event'}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const TicketModal: React.FC<TicketModalProps> = ({ event, ticketCode, onClose }) => {
  const { isDarkMode, showToast } = useUIStore();
  const [qr, setQr] = useState<string | null>(null);
  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const panel = isDarkMode ? 'bg-[#0D0D0D] ring-white/10' : 'bg-white ring-black/10';

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(ticketCode, { width: 320, margin: 1, errorCorrectionLevel: 'M' }).then((url) => {
      if (!cancelled) setQr(url);
    });
    return () => {
      cancelled = true;
    };
  }, [ticketCode]);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-0 md:items-center md:p-6">
      <div className={`w-full max-w-[420px] overflow-hidden rounded-t-3xl ring-1 md:rounded-3xl ${panel}`}>
        <div className="flex items-center justify-between px-4 pt-4">
          <p className={`text-sm font-bold ${ink}`}>Your ticket</p>
          <button type="button" onClick={onClose} aria-label="Close" className={`rounded-full p-1 ${soft}`}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 pb-5 pt-3">
          <div className={`rounded-2xl border p-4 ${isDarkMode ? 'border-white/10' : 'border-gray-200'}`}>
            <p className={`text-base font-bold ${ink}`}>{event.title}</p>
            <p className={`mt-1 text-xs ${soft}`}>{eventTimeRange(event.starts_at, event.ends_at)}</p>
            <p className={`mt-0.5 flex items-center gap-1 text-xs ${soft}`}>
              {event.is_online ? <Video className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
              {event.is_online ? 'Online event' : event.location || 'Location to be announced'}
            </p>
          </div>

          <div className="mt-4 flex flex-col items-center rounded-2xl bg-white p-4">
            {qr ? (
              <img src={qr} alt={`Ticket QR code ${ticketCode}`} className="h-[220px] w-[220px]" />
            ) : (
              <div className="flex h-[220px] w-[220px] items-center justify-center">
                <Spinner size={26} className="text-[#0D0D0D]" label="Rendering ticket" />
              </div>
            )}
            <p className="mt-2 text-[11px] font-semibold uppercase tracking-widest text-gray-500">Entry code</p>
            <p className="font-mono text-xl font-bold tracking-[0.3em] text-[#0D0D0D]">{ticketCode}</p>
          </div>

          <p className={`mt-3 text-center text-[11px] leading-relaxed ${soft}`}>
            Show this at the door. The host scans it or types the code. One entry per ticket.
          </p>

          <button
            type="button"
            onClick={() => {
              downloadIcs(event);
              showToast('Calendar file downloaded');
            }}
            className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold ${
              isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-gray-100 text-black'
            }`}
          >
            <CalendarPlus className="h-4 w-4" /> Add to calendar
          </button>

          <p className={`mt-3 flex items-center justify-center gap-1 text-[11px] font-semibold text-[#0F8A4B]`}>
            <Check className="h-3.5 w-3.5" /> You are on the guest list
          </p>
        </div>
      </div>
    </div>
  );
};
