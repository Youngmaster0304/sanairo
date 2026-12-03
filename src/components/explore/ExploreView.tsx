import React, { useState } from 'react';
import { Search, Users, Calendar, BookOpen, Check, MapPin, Clock, Play, CheckCircle2 } from 'lucide-react';
import {
  useCommunities,
  useEvents,
  useCourses,
  useToggleJoinCommunity,
  useToggleRSVP,
  useLessons,
  useCompleteLesson,
} from '../../hooks/useSupabase';
import { useUIStore } from '../../stores/useUIStore';
import { CourseWithLessons } from '../../types';
import { formatEventTime } from '../../lib/time';
import { Button } from '../ui/Button';
import { BottomSheetModal } from '../ui/BottomSheetModal';

type SubTab = 'communities' | 'events' | 'courses';

export const ExploreView: React.FC = () => {
  const { isDarkMode } = useUIStore();
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('communities');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<CourseWithLessons | null>(null);

  const { data: communities = [], isLoading: loadingCommunities } = useCommunities();
  const { data: events = [], isLoading: loadingEvents } = useEvents();
  const { data: courses = [], isLoading: loadingCourses } = useCourses();
  const toggleJoin = useToggleJoinCommunity();
  const toggleRSVP = useToggleRSVP();
  const { data: lessons = [] } = useLessons(selectedCourse?.id ?? null);
  const completeLesson = useCompleteLesson();

  const tabs: { id: SubTab; label: string; icon: React.ReactNode }[] = [
    { id: 'communities', label: 'Communities', icon: <Users className="w-4 h-4" /> },
    { id: 'events', label: 'Events', icon: <Calendar className="w-4 h-4" /> },
    { id: 'courses', label: 'Courses', icon: <BookOpen className="w-4 h-4" /> },
  ];

  const bg = isDarkMode ? 'bg-[#0D0D0D]' : 'bg-white';
  const text = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const textSec = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const cardBg = isDarkMode ? 'bg-[#1A1A1A]' : 'bg-gray-50';
  const border = isDarkMode ? 'border-white/10' : 'border-gray-200';

  const filteredCommunities = communities.filter(c =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredEvents = events.filter(e =>
    e.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredCourses = courses.filter(c =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className={`${bg} min-h-screen pt-2 pb-16`}>
      {/* Header */}
      <div className="px-4 mb-4">
        <h2 className={`text-2xl font-bold mb-3 font-display ${text}`}>Explore</h2>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className={`w-5 h-5 ${textSec}`} />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search communities, events, courses..."
            className={`w-full border-none rounded-lg py-2 pl-10 pr-4 placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-[#F5B700] ${
              isDarkMode ? 'bg-[#1A1A1A] text-[#F5F5F5]' : 'bg-gray-100 text-black'
            }`}
          />
        </div>
      </div>

      {/* Sub-tabs */}
      <div className={`flex border-b ${border} mb-4`}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-semibold transition-all ${
              activeSubTab === tab.id
                ? 'text-[#F5B700] border-b-2 border-[#F5B700]'
                : `${textSec} hover:${text}`
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="px-4">
        {/* Communities */}
        {activeSubTab === 'communities' && (
          <div className="grid grid-cols-2 gap-3">
            {loadingCommunities ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className={`${cardBg} rounded-card h-48 animate-pulse`} />
              ))
            ) : filteredCommunities.length === 0 ? (
              <div className="col-span-2 py-12 text-center">
                <p className={textSec}>No communities found</p>
              </div>
            ) : (
              filteredCommunities.map((c) => (
                <div
                  key={c.id}
                  className={`${cardBg} border ${border} rounded-card overflow-hidden flex flex-col justify-between group hover:border-[#F5B700]/30 transition-all shadow-md`}
                >
                  <div className="relative h-28 w-full overflow-hidden">
                    <img
                      src={c.cover_url || 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=600&q=80'}
                      alt={c.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    <span className="absolute top-2 right-2 text-[10px] uppercase font-bold tracking-wider bg-black/60 backdrop-blur-sm text-[#F5B700] px-2 py-0.5 rounded-full border border-white/10">
                      {c.category}
                    </span>
                  </div>

                  <div className="p-3 flex-1 flex flex-col justify-between">
                    <div>
                      <h4 className={`text-sm font-bold font-display line-clamp-1 group-hover:text-[#F5B700] transition-colors ${text}`}>
                        {c.name}
                      </h4>
                      <p className={`text-[11px] mt-1 line-clamp-2 leading-relaxed ${textSec}`}>
                        {c.description}
                      </p>
                    </div>

                    <div className={`mt-3 pt-2 border-t ${border} flex items-center justify-between`}>
                      <div className={`flex items-center gap-1 text-[11px] ${textSec}`}>
                        <Users className="w-3.5 h-3.5 text-[#F5B700]" />
                        <span>{c.member_count} members</span>
                      </div>

                      <Button
                        variant={c.is_joined ? 'surface' : 'gold'}
                        size="sm"
                        onClick={() => toggleJoin.mutate({ communityId: c.id, isJoined: !!c.is_joined })}
                        className="py-1 px-2.5 text-xs"
                      >
                        {c.is_joined ? (
                          <>
                            <Check className="w-3 h-3 text-[#3DDC84]" />
                            <span>Joined</span>
                          </>
                        ) : (
                          <span>Join</span>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Events */}
        {activeSubTab === 'events' && (
          <div className="space-y-3">
            {loadingEvents ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className={`${cardBg} rounded-card h-32 animate-pulse`} />
              ))
            ) : filteredEvents.length === 0 ? (
              <div className="py-12 text-center">
                <p className={textSec}>No events found</p>
              </div>
            ) : (
              filteredEvents.map((e) => (
                <div
                  key={e.id}
                  className={`${cardBg} border ${border} rounded-card p-4 hover:border-[#F5B700]/30 transition-all`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className={`text-sm font-bold font-display ${text}`}>{e.title}</h4>
                      <p className={`text-[11px] mt-1 line-clamp-2 ${textSec}`}>{e.description}</p>

                      <div className="flex items-center gap-3 mt-2">
                        <div className={`flex items-center gap-1 text-[11px] ${textSec}`}>
                          <Clock className="w-3 h-3 text-[#F5B700]" />
                          <span>{formatEventTime(e.starts_at)}</span>
                        </div>
                        <div className={`flex items-center gap-1 text-[11px] ${textSec}`}>
                          <MapPin className="w-3 h-3 text-[#FF2E88]" />
                          <span>{e.is_online ? 'Online' : e.location}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2 ml-3">
                      <span className={`text-[10px] font-bold ${textSec}`}>
                        {e.rsvp_count} going
                      </span>
                      <Button
                        variant={e.user_rsvp === 'going' ? 'gold' : 'outline'}
                        size="sm"
                        className="py-1 px-2.5 text-xs"
                        onClick={() =>
                          toggleRSVP.mutate({ eventId: e.id, isGoing: e.user_rsvp === 'going' })
                        }
                      >
                        {e.user_rsvp === 'going' ? 'Going' : 'RSVP'}
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Courses */}
        {activeSubTab === 'courses' && (
          <div className="space-y-3">
            {loadingCourses ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className={`${cardBg} rounded-card h-28 animate-pulse`} />
              ))
            ) : filteredCourses.length === 0 ? (
              <div className="py-12 text-center">
                <p className={textSec}>No courses found</p>
              </div>
            ) : (
              filteredCourses.map((c) => {
                const progress = c.total_lessons > 0
                  ? Math.round((c.completed_lessons / c.total_lessons) * 100)
                  : 0;

                return (
                  <div
                    key={c.id}
                    onClick={() => setSelectedCourse(c)}
                    className={`${cardBg} border ${border} rounded-card p-4 hover:border-[#F5B700]/30 transition-all cursor-pointer`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className={`text-sm font-bold font-display ${text}`}>{c.title}</h4>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                            c.difficulty === 'beginner' ? 'bg-[#3DDC84]/20 text-[#3DDC84]' :
                            c.difficulty === 'intermediate' ? 'bg-[#F5B700]/20 text-[#F5B700]' :
                            'bg-[#FF2E88]/20 text-[#FF2E88]'
                          }`}>
                            {c.difficulty}
                          </span>
                        </div>
                        <p className={`text-[11px] mt-1 line-clamp-1 ${textSec}`}>{c.description}</p>

                        {/* Progress bar */}
                        <div className="mt-2">
                          <div className="flex items-center justify-between mb-1">
                            <span className={`text-[10px] ${textSec}`}>
                              {c.completed_lessons}/{c.total_lessons} lessons
                            </span>
                            <span className="text-[10px] font-bold text-[#F5B700]">{progress}%</span>
                          </div>
                          <div className={`h-1.5 rounded-full ${isDarkMode ? 'bg-[#262626]' : 'bg-gray-200'}`}>
                            <div
                              className="h-full rounded-full bg-[#F5B700] transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="ml-3">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                          progress === 100 ? 'bg-[#3DDC84]/20' : 'bg-[#F5B700]/20'
                        }`}>
                          <span className={`text-sm font-bold ${
                            progress === 100 ? 'text-[#3DDC84]' : 'text-[#F5B700]'
                          }`}>
                            {progress === 100 ? '✓' : `${progress}%`}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Course detail + lesson completion */}
      <BottomSheetModal
        isOpen={selectedCourse !== null}
        onClose={() => setSelectedCourse(null)}
        title={selectedCourse?.title}
      >
        {selectedCourse && (
          <div className="space-y-4">
            <p className={`text-xs leading-relaxed ${isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500'}`}>
              {selectedCourse.description}
            </p>

            <div className="space-y-2 pt-1">
              <h5 className="text-xs font-bold uppercase tracking-wider font-mono text-[#F5B700]">
                Course Lessons
              </h5>

              {lessons.length === 0 && (
                <p className="text-xs text-[#9A9A9A] py-2">
                  No lessons published yet — check back soon.
                </p>
              )}

              {lessons.map((lesson, idx) => (
                <div
                  key={lesson.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#1A1A1A] border border-white/5"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                        lesson.completed
                          ? 'bg-[#3DDC84]/20 text-[#3DDC84]'
                          : 'bg-white/5 text-[#9A9A9A]'
                      }`}
                    >
                      {lesson.completed ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                    </div>
                    <span className="text-xs font-semibold text-[#F5F5F5]">
                      Lesson {idx + 1}: {lesson.title}
                    </span>
                  </div>

                  {!lesson.completed && (
                    <Button
                      variant="gold"
                      size="sm"
                      disabled={completeLesson.isPending}
                      onClick={() => completeLesson.mutate({ lessonId: lesson.id })}
                    >
                      Complete
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </BottomSheetModal>
    </div>
  );
};
