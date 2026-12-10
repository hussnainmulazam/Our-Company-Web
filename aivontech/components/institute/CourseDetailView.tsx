"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BadgeCheck,
  BookOpen,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  GraduationCap,
  Layers,
  Loader2,
  Users,
  X,
} from "lucide-react";
import {
  api,
  ApiError,
  type CourseRecord,
  type EnrollmentRecord,
  type StudentProfileRecord,
} from "@/lib/api";

export function CourseDetailView({
  slug,
  initialCourse,
}: {
  slug: string;
  initialCourse: CourseRecord | null;
}) {
  const [course, setCourse] = useState<CourseRecord | null>(initialCourse);
  const [loading, setLoading] = useState(!initialCourse);
  const [notFoundError, setNotFoundError] = useState(false);
  const [expandedModules, setExpandedModules] = useState<number[]>([0]);

  const [studentSession, setStudentSession] = useState<StudentProfileRecord | null>(null);
  const [existingEnrollment, setExistingEnrollment] = useState<EnrollmentRecord | null>(null);

  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [applicationNotes, setApplicationNotes] = useState("");
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applySuccessMsg, setApplySuccessMsg] = useState<string | null>(null);

  const loadCourse = useCallback(async () => {
    setLoading(true);
    setNotFoundError(false);
    try {
      const res = await api.institute.getCourseBySlug(slug);
      setCourse(res.data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setNotFoundError(true);
      }
      setCourse(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    if (!initialCourse) {
      loadCourse();
    }
  }, [initialCourse, loadCourse]);

  useEffect(() => {
    let active = true;
    async function checkStudentEnrollmentState() {
      if (!course) return;
      try {
        const sess = await api.institute.auth.session();
        if (!active || !sess.data.authenticated || !sess.data.student) {
          if (active) {
            setStudentSession(null);
            setExistingEnrollment(null);
          }
          return;
        }
        setStudentSession(sess.data.student);
        const enrsRes = await api.institute.student.listEnrollments();
        if (!active) return;
        const match = enrsRes.data.find(
          (e) => e.course_id === course.id && e.status !== "dropped",
        );
        setExistingEnrollment(match || null);
      } catch {
        // Ignore unauthenticated check
      }
    }
    checkStudentEnrollmentState();
    return () => {
      active = false;
    };
  }, [course]);

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course) return;
    setApplying(true);
    setApplyError(null);
    try {
      const res = await api.institute.student.applyCourse({
        course_id: course.id,
        application_notes: applicationNotes.trim() || null,
      });
      setExistingEnrollment(res.data);
      setApplySuccessMsg(res.message);
      setCourse((prev) =>
        prev
          ? {
              ...prev,
              enrolled_count: prev.enrolled_count + 1,
              seats_left: Math.max(0, prev.seats_left - 1),
            }
          : prev,
      );
      setEnrollModalOpen(false);
    } catch (err) {
      setApplyError(err instanceof ApiError ? err.message : "Failed to submit enrollment.");
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-6 animate-pulse" aria-busy="true">
          <div className="h-6 w-40 bg-slate-200 rounded" />
          <div className="h-72 bg-slate-200 rounded-[2rem]" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 h-80 bg-white rounded-[2rem] border border-slate-200" />
            <div className="h-80 bg-white rounded-[2rem] border border-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  if (notFoundError || !course) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-[2rem] p-10 text-center space-y-4 shadow-sm">
          <BookOpen className="w-12 h-12 text-[#00B4D8] mx-auto" />
          <h1 className="text-2xl font-extrabold text-[#1A365D]">Course Not Found</h1>
          <p className="text-sm text-slate-500">
            This course may be in draft, currently inactive, or no longer offered.
          </p>
          <Link
            href="/institute/courses"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1A365D] text-white text-sm font-bold hover:bg-[#0c1f3a]"
          >
            <ArrowLeft className="w-4 h-4" /> Browse Active Courses
          </Link>
        </div>
      </div>
    );
  }

  const returnToCourseUrl = `/institute/courses/${course.slug}`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <Link
          href="/institute/courses"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#1A365D] hover:text-[#00B4D8] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Institute Courses
        </Link>

        {applySuccessMsg && (
          <div
            role="status"
            className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-sm text-emerald-900"
          >
            <span className="font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              {applySuccessMsg}
            </span>
            <Link
              href="/institute/student"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800"
            >
              View in My Learning <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Course Hero Banner */}
        <section className="bg-gradient-to-br from-[#0F2544] via-[#1A365D] to-[#0B4F6C] text-white rounded-[2.25rem] overflow-hidden shadow-xl grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-8 sm:p-10 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-white/15 text-cyan-200 text-xs font-bold">
                {course.category}
              </span>
              <span className="px-3 py-1 rounded-full bg-white/15 text-white text-xs font-bold capitalize">
                {course.level} Level
              </span>
              <span className="px-3 py-1 rounded-full bg-emerald-400/20 text-emerald-200 text-xs font-bold">
                {course.seats_left} of {course.total_seats} seats left
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {course.title}
            </h1>

            {course.short_description && (
              <p className="text-slate-200 text-base leading-relaxed font-light">
                {course.short_description}
              </p>
            )}

            <div className="flex flex-wrap gap-5 pt-2 text-sm text-cyan-100">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#00B4D8]" /> {course.duration}
              </span>
              {course.start_date && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#00B4D8]" /> Starts{" "}
                  {new Date(course.start_date).toLocaleDateString()}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#00B4D8]" /> {course.enrolled_count} enrolled
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[240px] bg-slate-900/30 flex items-center justify-center">
            {course.thumbnail_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={course.thumbnail_url}
                alt={course.title}
                className="w-full h-full object-cover max-h-[380px]"
              />
            ) : (
              <div className="flex flex-col items-center gap-3 text-cyan-200/80 p-8">
                <GraduationCap className="w-16 h-16" />
                <span className="text-xs font-bold uppercase tracking-widest">AivonTech Institute</span>
              </div>
            )}
          </div>
        </section>

        {/* Body Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-8">
            <section className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm space-y-4">
              <h2 className="text-xl font-extrabold text-[#1A365D]">Course Overview</h2>
              <p className="text-slate-600 leading-relaxed whitespace-pre-line">{course.description}</p>
            </section>

            <section className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-extrabold text-[#1A365D] flex items-center gap-2">
                  <Layers className="w-5 h-5 text-[#00B4D8]" /> Curriculum &amp; Syllabus (
                  {course.syllabus?.length ?? 0} Modules)
                </h2>
                {course.syllabus && course.syllabus.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const allIndices = course.syllabus.map((_, i) => i);
                      setExpandedModules((prev) =>
                        prev.length === allIndices.length ? [] : allIndices,
                      );
                    }}
                    className="text-xs font-bold text-[#00B4D8] hover:underline"
                  >
                    {expandedModules.length === course.syllabus.length
                      ? "Collapse All"
                      : "Expand All Modules"}
                  </button>
                )}
              </div>

              {course.syllabus && course.syllabus.length > 0 ? (
                <div className="space-y-3">
                  {course.syllabus.map((mod, idx) => {
                    const isOpen = expandedModules.includes(idx);
                    return (
                      <div key={mod.module} className="border border-slate-200 rounded-2xl overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedModules((prev) =>
                              isOpen ? prev.filter((item) => item !== idx) : [...prev, idx],
                            )
                          }
                          className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left bg-slate-50/70 hover:bg-slate-100/70 transition-colors"
                        >
                          <div>
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#00B4D8]">
                              Module {mod.module}
                              {mod.duration ? ` · ${mod.duration}` : ""}
                            </span>
                            <p className="font-bold text-[#1A365D]">{mod.title}</p>
                          </div>
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                          )}
                        </button>
                        {isOpen && mod.topics && mod.topics.length > 0 && (
                          <ul className="p-5 bg-white space-y-2 border-t border-slate-100">
                            {mod.topics.map((topic, tIdx) => (
                              <li key={tIdx} className="flex items-start gap-2.5 text-sm text-slate-600">
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                                <span>{topic}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  Detailed week-by-week syllabus modules will be shared upon batch orientation.
                </p>
              )}
            </section>

            {/* Deliverables & Academic Standards */}
            <section className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm space-y-5">
              <h2 className="text-xl font-extrabold text-[#1A365D] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#00B4D8]" /> Program Standards &amp; Student Benefits
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-1">
                  <p className="font-bold text-[#1A365D] flex items-center gap-2">
                    <CalendarCheck className="w-4 h-4 text-[#00B4D8]" /> Structured Cohort Schedule
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Assigned to a fixed batch with instructor-led sessions and live attendance logs inside My Learning.
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-1">
                  <p className="font-bold text-[#1A365D] flex items-center gap-2">
                    <BadgeCheck className="w-4 h-4 text-[#00B4D8]" /> Verified Graduation Certificate
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Downloadable PDF credential upon completion, backed by a public employer verification URL.
                  </p>
                </div>
              </div>
            </section>
          </div>

          {/* Right Sidebar: Enrollment & Instructor */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-slate-200 rounded-[2rem] p-6 shadow-sm space-y-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Tuition Fee</p>
                <p className="text-3xl font-extrabold text-[#1A365D] mt-1">
                  {course.fee === 0 ? "Free" : `${course.currency} ${course.fee.toLocaleString()}`}
                </p>
              </div>

              <div className="space-y-2.5 text-sm text-slate-600 pt-3 border-t border-slate-100">
                <div className="flex justify-between">
                  <span className="text-slate-400">Seats Remaining</span>
                  <span className="font-bold text-[#1A365D]">{course.seats_left}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Duration</span>
                  <span className="font-semibold">{course.duration}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Level</span>
                  <span className="font-semibold capitalize">{course.level}</span>
                </div>
              </div>

              {existingEnrollment ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 font-semibold flex items-center justify-between">
                    <span>Status:</span>
                    <span className="uppercase font-extrabold">{existingEnrollment.status}</span>
                  </div>
                  <Link
                    href="/institute/student"
                    className="w-full py-3.5 rounded-xl bg-[#00B4D8] hover:bg-cyan-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    Go to My Learning <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={course.seats_left === 0}
                  onClick={() => {
                    setApplyError(null);
                    setEnrollModalOpen(true);
                  }}
                  className="w-full py-3.5 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white font-bold text-sm shadow-md transition-colors disabled:opacity-50"
                >
                  {course.seats_left === 0 ? "Batch Currently Full" : "Enroll / Apply Now"}
                </button>
              )}

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  How Enrollment Works
                </p>
                <ol className="text-xs text-slate-600 space-y-1.5 list-decimal list-inside">
                  <li>Apply with your Student account (or Google/AivonTech login).</li>
                  <li>Admissions reviews and assigns your batch schedule.</li>
                  <li>Track attendance, fee status, marks &amp; certificates in My Learning.</li>
                </ol>
              </div>
            </div>

            {course.instructor && (
              <div className="bg-white border border-slate-200 rounded-[2rem] p-6 shadow-sm space-y-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#00B4D8]">
                  Lead Instructor
                </p>
                <div className="flex items-center gap-3.5">
                  {course.instructor.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={course.instructor.avatar_url}
                      alt={course.instructor.full_name}
                      className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#1A365D]/10 text-[#1A365D] flex items-center justify-center font-extrabold text-sm shrink-0">
                      {course.instructor.full_name
                        .split(" ")
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()}
                    </div>
                  )}
                  <div>
                    <h3 className="font-extrabold text-[#1A365D]">{course.instructor.full_name}</h3>
                    {course.instructor.title && (
                      <p className="text-xs text-slate-500">{course.instructor.title}</p>
                    )}
                  </div>
                </div>
                {course.instructor.specialization && (
                  <p className="text-xs font-semibold text-[#1A365D] bg-slate-50 px-3 py-1.5 rounded-lg">
                    Specialization: {course.instructor.specialization}
                  </p>
                )}
                {course.instructor.bio && (
                  <p className="text-sm text-slate-600 leading-relaxed">{course.instructor.bio}</p>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* Enroll Modal (Auth-aware) */}
      {enrollModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[110] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#1A365D]">
                {studentSession ? `Apply for ${course.title}` : "Student Account Required"}
              </h3>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setEnrollModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {studentSession ? (
              <form onSubmit={handleApplySubmit} className="space-y-4">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
                  Applying as <span className="font-bold text-[#1A365D]">{studentSession.name}</span> (
                  {studentSession.enrollment_code})
                </div>

                {applyError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                  >
                    {applyError}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">
                    Learning Goals / Application Note (optional)
                  </label>
                  <textarea
                    rows={3}
                    value={applicationNotes}
                    onChange={(e) => setApplicationNotes(e.target.value)}
                    placeholder="Preferred batch timing or relevant background..."
                    className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-1">
                  <button
                    type="button"
                    disabled={applying}
                    onClick={() => setEnrollModalOpen(false)}
                    className="px-4 h-10 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={applying}
                    className="px-5 h-10 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
                  >
                    {applying && <Loader2 className="w-4 h-4 animate-spin" />}
                    {applying ? "Submitting..." : "Submit Application"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 leading-relaxed">
                  Please sign in or register an AivonTech Institute student account to reserve your seat (
                  {course.seats_left} remaining) and track cohort approval in My Learning.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <Link
                    href={`/institute/login?next=${encodeURIComponent(returnToCourseUrl)}`}
                    className="flex-1 h-11 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#1A365D] text-sm font-bold flex items-center justify-center"
                  >
                    Student Login
                  </Link>
                  <Link
                    href={`/institute/signup?next=${encodeURIComponent(returnToCourseUrl)}`}
                    className="flex-1 h-11 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-sm font-bold flex items-center justify-center"
                  >
                    Register Student
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
