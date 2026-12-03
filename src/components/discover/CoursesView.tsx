import React, { useState } from 'react';
import { BookOpen, Play, CheckCircle2, ChevronRight, Award } from 'lucide-react';
import { useCourses, useLessons, useCompleteLesson } from '../../hooks/useSupabase';
import { CourseWithLessons } from '../../types';
import { Button } from '../ui/Button';
import { BottomSheetModal } from '../ui/BottomSheetModal';

import { PaymentModal } from './PaymentModal';

export const CoursesView: React.FC = () => {
  const { data: courses = [] } = useCourses();
  const completeLesson = useCompleteLesson();
  const [selectedCourse, setSelectedCourse] = useState<CourseWithLessons | null>(null);
  const { data: lessons = [] } = useLessons(selectedCourse?.id ?? null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [purchasedCourses, setPurchasedCourses] = useState<Set<string>>(new Set());

  const inProgressCourses = courses.filter((c) => c.completed_lessons > 0 || purchasedCourses.has(c.id));

  const handlePurchaseSuccess = () => {
    if (selectedCourse) {
      setPurchasedCourses(new Set(purchasedCourses).add(selectedCourse.id));
    }
    setIsPaymentOpen(false);
  };

  return (
    <div className="py-3 space-y-6">
      {/* 1. Continue Learning Horizontal Carousel */}
      {inProgressCourses.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <BookOpen className="w-4 h-4 text-[#F5B700]" />
            <h3 className="text-sm font-bold text-[#F5F5F5] font-display">Continue Learning</h3>
          </div>

          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
            {inProgressCourses.map((c) => {
              const progressPct = Math.round((c.completed_lessons / c.total_lessons) * 100);
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedCourse(c)}
                  className="min-w-[220px] p-4 rounded-card bg-[#1A1A1A] border border-[#F5B700]/40 gold-glow hover:border-[#F5B700] transition-all cursor-pointer group shadow-md"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] uppercase font-bold tracking-wider bg-[#F5B700]/20 text-[#F5B700] px-2 py-0.5 rounded-full">
                      {c.category}
                    </span>
                    {/* SVG Progress Circle */}
                    <div className="relative w-8 h-8 flex items-center justify-center">
                      <svg className="w-8 h-8 transform -rotate-90" viewBox="0 0 36 36">
                        <path
                          className="text-white/10 stroke-current"
                          strokeWidth="3"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                        <path
                          className="text-[#F5B700] stroke-current"
                          strokeDasharray={`${progressPct}, 100`}
                          strokeWidth="3"
                          strokeLinecap="round"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                      </svg>
                      <span className="absolute text-[9px] font-mono font-bold text-[#F5B700]">
                        {progressPct}%
                      </span>
                    </div>
                  </div>

                  <h4 className="text-sm font-bold text-[#F5F5F5] font-display line-clamp-1 group-hover:text-[#F5B700] transition-colors">
                    {c.title}
                  </h4>
                  <p className="text-[11px] text-[#9A9A9A] mt-1 line-clamp-1">
                    Lesson {c.completed_lessons + 1} of {c.total_lessons}
                  </p>

                  <div className="mt-3 flex items-center justify-between text-xs font-semibold text-[#F5B700]">
                    <span>Resume Lesson</span>
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. All Courses Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#F5F5F5] font-display">Explore Skill Courses</h3>
          <span className="text-xs text-[#9A9A9A]">Self-Paced</span>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {courses.map((c) => (
            <div
              key={c.id}
              onClick={() => setSelectedCourse(c)}
              className="bg-[#1A1A1A] border border-white/5 rounded-card p-4 hover:border-[#F5B700]/30 transition-all cursor-pointer shadow-md flex items-center justify-between group"
            >
              <div className="space-y-1 max-w-[80%]">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase font-bold tracking-wider bg-white/5 text-[#9A9A9A] px-2 py-0.5 rounded-full">
                    {c.difficulty}
                  </span>
                  <span className="text-xs text-[#F5B700] font-mono font-medium">
                    {c.total_lessons} lessons
                  </span>
                </div>
                <h4 className="text-base font-bold text-[#F5F5F5] font-display group-hover:text-[#F5B700] transition-colors">
                  {c.title}
                </h4>
                <p className="text-xs text-[#9A9A9A] line-clamp-2 leading-relaxed">
                  {c.description}
                </p>
              </div>

              <div className="p-3 rounded-full bg-[#161616] text-[#F5B700] group-hover:bg-[#F5B700] group-hover:text-[#0D0D0D] transition-colors shrink-0">
                <Play className="w-5 h-5 fill-current ml-0.5" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Course Detail & Lesson Player Modal */}
      <BottomSheetModal
        isOpen={selectedCourse !== null && !isPaymentOpen}
        onClose={() => setSelectedCourse(null)}
        title={selectedCourse?.title}
      >
        {selectedCourse && (
          <div className="space-y-4">
            <p className="text-xs text-[#9A9A9A] leading-relaxed">
              {selectedCourse.description}
            </p>

            {/* Video Lesson Placeholder */}
            <div className="w-full aspect-video bg-[#0D0D0D] rounded-xl overflow-hidden border border-white/10 relative flex items-center justify-center">
              <img
                src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80"
                alt="Lesson Preview"
                className="w-full h-full object-cover opacity-60"
              />
              <div className="absolute p-4 rounded-full bg-[#F5B700] text-[#0D0D0D] gold-glow cursor-pointer hover:scale-110 transition-transform">
                <Play className="w-6 h-6 fill-current ml-1" />
              </div>
              <span className="absolute bottom-2 right-2 text-[10px] bg-black/80 px-2 py-0.5 rounded text-[#F5F5F5] font-mono">
                04:15
              </span>
            </div>

            {/* Purchase gate: only premium courses require enrollment.
                Free courses open their syllabus directly (matches RLS:
                difficulty <> 'premium' is world-readable). */}
            {selectedCourse.difficulty === 'premium' &&
            !purchasedCourses.has(selectedCourse.id) ? (
              <div className="pt-4 pb-2 border-t border-white/5 flex flex-col items-center justify-center space-y-3">
                <h5 className="text-sm font-bold text-white text-center">Unlock Full Course Access</h5>
                <p className="text-xs text-gray-400 text-center px-4">Master this skill with high-quality video lessons, assignments, and a certificate.</p>
                <Button variant="gold" size="lg" className="w-full" onClick={() => setIsPaymentOpen(true)}>
                  Enroll for ₹999
                </Button>
              </div>
            ) : (
              <div className="space-y-2 pt-2">
                <h5 className="text-xs font-bold text-[#F5F5F5] uppercase tracking-wider font-mono">
                  Course Lessons
                </h5>

              {lessons.length === 0 && (
                <p className="text-xs text-[#9A9A9A] py-2">No lessons published yet — check back soon.</p>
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
            )}
          </div>
        )}
      </BottomSheetModal>
      
      {selectedCourse && (
        <PaymentModal
          isOpen={isPaymentOpen}
          onClose={() => setIsPaymentOpen(false)}
          onSuccess={handlePurchaseSuccess}
          courseTitle={selectedCourse.title}
          price={999}
        />
      )}
    </div>
  );
};
