import React, { useState } from 'react';
import { Calendar, MapPin, Video, CheckCircle, Map, List } from 'lucide-react';
import { useEvents, useToggleRSVP } from '../../hooks/useSupabase';
import { formatEventTime } from '../../lib/time';
import { Button } from '../ui/Button';

export const EventsView: React.FC = () => {
  const { data: events = [] } = useEvents();
  const toggleRSVP = useToggleRSVP();
  const [isMapView, setIsMapView] = useState(false);

  return (
    <div className="py-3">
      {/* Header bar with Map view toggle */}
      <div className="flex items-center justify-between mb-3 px-1">
        <span className="text-xs text-[#9A9A9A] font-medium">Upcoming Community Meetups</span>

        <button
          onClick={() => setIsMapView(!isMapView)}
          className="flex items-center gap-1.5 text-xs font-semibold text-[#0095F6] bg-[#1A1A1A] border border-white/10 px-3 py-1 rounded-full hover:bg-white/5 transition-colors"
        >
          {isMapView ? (
            <>
              <List className="w-3.5 h-3.5" />
              <span>List View</span>
            </>
          ) : (
            <>
              <Map className="w-3.5 h-3.5" />
              <span>Map View</span>
            </>
          )}
        </button>
      </div>

      {isMapView ? (
        <div className="bg-[#1A1A1A] rounded-card p-8 border border-white/5 text-center my-4 space-y-3">
          <div className="w-12 h-12 rounded-full bg-[#0095F6]/20 text-[#0095F6] flex items-center justify-center mx-auto">
            <MapPin className="w-6 h-6" />
          </div>
          <h4 className="text-base font-bold text-[#F5F5F5] font-display">
            Interactive City Event Map
          </h4>
          <p className="text-xs text-[#9A9A9A] max-w-xs mx-auto">
            Discover local meetups and study groups across Tier 1 cities (Mumbai, Delhi, Bangalore, Pune)
          </p>
          <div className="pt-2">
            <span className="inline-block px-3 py-1 bg-[#0095F6] text-white text-xs font-bold rounded-full">
              📍 4 active meetups near Mumbai
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((e) => (
            <div
              key={e.id}
              className="bg-[#1A1A1A] border border-white/5 rounded-card p-4 hover:border-[#0095F6]/30 transition-all shadow-md"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-[10px] uppercase font-bold tracking-wider bg-[#0095F6]/20 text-[#0095F6] px-2 py-0.5 rounded-full border border-[#0095F6]/30 flex items-center gap-1">
                      {e.is_online ? <Video className="w-3 h-3" /> : <MapPin className="w-3 h-3" />}
                      <span>{e.is_online ? 'Online Event' : 'In-Person'}</span>
                    </span>
                    <span className="text-xs text-[#9A9A9A] flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#0095F6]" />
                      <span>{formatEventTime(e.starts_at)}</span>
                    </span>
                  </div>

                  <h4 className="text-base font-bold text-[#F5F5F5] font-display">
                    {e.title}
                  </h4>
                  <p className="text-xs text-[#9A9A9A] mt-1 leading-relaxed">
                    {e.description}
                  </p>
                </div>
              </div>

              {/* Location & RSVP Row */}
              <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-1 text-xs text-[#9A9A9A]">
                  <MapPin className="w-3.5 h-3.5 text-[#0095F6]" />
                  <span>{e.location}</span>
                  <span className="ml-2 text-[11px] text-[#0095F6] font-mono">
                    • {e.rsvp_count} going
                  </span>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant={e.user_rsvp === 'going' ? 'gold' : 'surface'}
                    size="sm"
                    onClick={() => toggleRSVP.mutate({ eventId: e.id, isGoing: e.user_rsvp === 'going' })}
                  >
                    {e.user_rsvp === 'going' ? (
                      <>
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>RSVP'd</span>
                      </>
                    ) : (
                      <span>RSVP</span>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

