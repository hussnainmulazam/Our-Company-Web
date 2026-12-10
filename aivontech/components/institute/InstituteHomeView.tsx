"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Code2,
  Compass,
  GraduationCap,
  Layers,
  Loader2,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import {
  api,
  ApiError,
  type CategorySummary,
  type CourseRecord,
} from "@/lib/api";

const WHY_JOIN_PILLARS = [
  {
    title: "Practicing Systems Architects",
    description:
      "Learn directly from engineers building enterprise AI agents, RAG pipelines, and distributed SaaS backends.",
    Icon: Code2,
  },
  {
    title: "Production Project Portfolio",
    description:
      "Graduate with deployed full-stack repositories, CI/CD pipelines, and peer code reviews instead of toy slides.",
    Icon: Layers,
  },
  {
    title: "Structured Live Cohorts",
    description:
      "Focused batch schedules, attendance tracking, graded milestones, and direct mentor office hours.",
    Icon: Compass,
  },
  {
    title: "Verifiable Certificates",
    description:
      "Graduates receive unique cryptographically verifiable credentials backed by AivonTech Institute.",
    Icon: Award,
  },
] as const;

export function InstituteHomeView() {
  const [featuredCourses, setFeaturedCourses] = useState<CourseRecord[]>([]);
  const [catalogCourses, setCatalogCourses] = useState<CourseRecord[]>([]);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [totalActiveCourses, setTotalActiveCourses] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inqName, setInqName] = useState("");
  const [inqEmail, setInqEmail] = useState("");
  const [inqPhone, setInqPhone] = useState("");
  const [inqCourseId, setInqCourseId] = useState("");
  const [inqMessage, setInqMessage] = useState("");
  const [inqHp, setInqHp] = useState("");
  const [inqSubmitting, setInqSubmitting] = useState(false);
  const [inqError, setInqError] = useState<string | null>(null);
  const [inqSuccess, setInqSuccess] = useState<string | null>(null);

  const loadInstituteHighlights = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [featuredRes, allCoursesRes, catsRes] = await Promise.all([
        api.institute.listCourses({ isFeatured: true, page: 1, pageSize: 6 }),
        api.institute.listCourses({ page: 1, pageSize: 20 }),
        api.institute.listCategories(),
      ]);

      const highlighted =
        featuredRes.data.items.length > 0
          ? featuredRes.data.items
          : allCoursesRes.data.items.slice(0, 6);
      setFeaturedCourses(highlighted);
      setCatalogCourses(allCoursesRes.data.items);
      setTotalActiveCourses(allCoursesRes.data.total);
      setCategories(catsRes.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load institute catalog.");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInqError(null);
    setInqSuccess(null);

    if (inqName.trim().length < 2) {
      setInqError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (inqMessage.trim().length < 10) {
      setInqError("Please write a brief message (at least 10 characters).");
      return;
    }

    setInqSubmitting(true);
    try {
      const res = await api.institute.submitInquiry({
        full_name: inqName.trim(),
        email: inqEmail.trim(),
        phone: inqPhone.trim() || null,
        course_id: inqCourseId || null,
        message: inqMessage.trim(),
        website_hp: inqHp || null,
      });
      setInqSuccess(res.message || "Your enquiry has been received by our admissions team.");
      setInqName("");
      setInqEmail("");
      setInqPhone("");
      setInqCourseId("");
      setInqMessage("");
    } catch (err) {
      setInqError(err instanceof ApiError ? err.message : "Unable to submit enquiry.");
    } finally {
      setInqSubmitting(false);
    }
  };

  useEffect(() => {
    loadInstituteHighlights();
  }, [loadInstituteHighlights]);

  return (
    <div className="bg-[#F8FAFC]">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0F2544] via-[#1A365D] to-[#0B4F6C] text-white">
        <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-[#00B4D8]/20 blur-3xl pointer-events-none" />
        <div className="absolute -left-24 -bottom-24 w-80 h-80 rounded-full bg-cyan-400/10 blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold uppercase tracking-wider text-cyan-200">
              <GraduationCap className="w-4 h-4" /> AivonTech Institute · Education Division
            </span>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.15]">
              Build Production AI & Modern Software Systems with Industry Engineers
            </h1>

            <p className="text-slate-200 text-base sm:text-lg font-light leading-relaxed max-w-2xl">
              Practical, cohort-based training in Applied AI, Full-Stack Engineering, Cloud DevOps, and
              Cybersecurity—designed inside AivonTech to bridge classroom theory with real deployment standards.
            </p>

            <div className="flex flex-wrap gap-3.5 pt-2">
              <Link
                href="/institute/courses"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#00B4D8] hover:bg-cyan-400 text-[#0F2544] text-sm font-extrabold shadow-lg transition-colors"
              >
                Explore Active Courses <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/institute/about"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-sm font-bold transition-colors"
              >
                About the Institute
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-[2rem] bg-white/10 backdrop-blur-md border border-white/15 p-6 sm:p-8 space-y-5">
              <p className="text-xs font-extrabold uppercase tracking-widest text-cyan-200">
                Live Catalog Overview
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#0F2544]/60 border border-white/10 p-4">
                  <p className="text-xs text-slate-300">Active Courses</p>
                  <p className="text-3xl font-extrabold text-white mt-1">
                    {loading ? "—" : totalActiveCourses}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#0F2544]/60 border border-white/10 p-4">
                  <p className="text-xs text-slate-300">Tracks / Categories</p>
                  <p className="text-3xl font-extrabold text-white mt-1">
                    {loading ? "—" : categories.length}
                  </p>
                </div>
              </div>
              <div className="rounded-2xl bg-[#0F2544]/40 border border-white/10 p-4 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-200 leading-relaxed">
                  Every course card displays live remaining batch seats computed directly from active
                  student enrollments.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-20">
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-sm text-rose-800"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={loadInstituteHighlights}
              className="px-4 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold hover:bg-rose-800"
            >
              Retry
            </button>
          </div>
        )}

        {/* Categories from DB */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-widest text-[#00B4D8]">
                Learning Tracks
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1A365D] mt-1">
                Explore Program Categories
              </h2>
            </div>
            <Link
              href="/institute/courses"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1A365D] hover:text-[#00B4D8]"
            >
              View Full Catalog <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-busy="true">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="h-24 rounded-2xl bg-white border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : categories.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              Active course tracks will appear here as cohorts are published.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {categories.map((cat) => (
                <Link
                  key={cat.name}
                  href={`/institute/courses?category=${encodeURIComponent(cat.name)}`}
                  className="group bg-white border border-slate-200 hover:border-[#00B4D8] rounded-2xl p-5 shadow-xs hover:shadow-lg transition-all flex items-center justify-between gap-3"
                >
                  <div>
                    <h3 className="font-extrabold text-[#1A365D] group-hover:text-[#00B4D8] transition-colors">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {cat.course_count} active {cat.course_count === 1 ? "course" : "courses"}
                    </p>
                  </div>
                  <span className="w-9 h-9 rounded-xl bg-[#00B4D8]/10 text-[#00B4D8] flex items-center justify-center shrink-0">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Featured / Active Courses from DB */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-widest text-[#00B4D8]">
                Curriculum Catalog
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1A365D] mt-1">
                Featured Programs
              </h2>
            </div>
            <Link
              href="/institute/courses"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-xs font-bold transition-colors self-start sm:self-auto"
            >
              Browse All Courses <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-[1.75rem] p-5 space-y-4 animate-pulse"
                >
                  <div className="h-44 rounded-2xl bg-slate-200" />
                  <div className="h-5 w-2/3 bg-slate-200 rounded" />
                  <div className="h-10 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          ) : featuredCourses.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-200 rounded-[2rem] p-12 text-center space-y-3">
              <BookOpen className="w-10 h-10 text-[#00B4D8] mx-auto" />
              <h3 className="text-lg font-extrabold text-[#1A365D]">
                New Cohorts Opening Shortly
              </h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                No active courses are currently published. Contact admissions or check back soon for upcoming
                cohort dates.
              </p>
              <Link
                href="/contact"
                className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#1A365D] text-white text-sm font-bold"
              >
                Contact Admissions
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredCourses.map((course) => (
                <article
                  key={course.id}
                  className="group bg-white border border-slate-200 hover:border-[#00B4D8]/60 rounded-[1.75rem] overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col"
                >
                  <div className="relative h-44 bg-gradient-to-br from-[#1A365D] to-[#0077B6] overflow-hidden">
                    {course.thumbnail_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={course.thumbnail_url}
                        alt={course.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/80">
                        <GraduationCap className="w-12 h-12" />
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-white/95 text-[#1A365D] text-[11px] font-bold">
                        {course.category}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#1A365D]/90 text-white text-[11px] font-bold capitalize">
                        {course.level}
                      </span>
                    </div>
                    {course.is_featured && (
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400 text-[#1A365D] text-[11px] font-extrabold">
                        <Sparkles className="w-3 h-3" /> Featured
                      </span>
                    )}
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                    <div className="space-y-2">
                      <h3 className="text-lg font-extrabold text-[#1A365D] group-hover:text-[#00B4D8] transition-colors line-clamp-2">
                        {course.title}
                      </h3>
                      <p className="text-sm text-slate-600 line-clamp-2">
                        {course.short_description || course.description}
                      </p>
                    </div>

                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 pt-3 border-t border-slate-100">
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#00B4D8]" /> {course.duration}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-[#00B4D8]" /> {course.seats_left} seats left
                        </span>
                        {course.start_date && (
                          <span className="flex items-center gap-1.5 col-span-2">
                            <Calendar className="w-3.5 h-3.5 text-[#00B4D8]" /> Starts{" "}
                            {new Date(course.start_date).toLocaleDateString()}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-base font-extrabold text-[#1A365D]">
                          {course.fee === 0
                            ? "Free"
                            : `${course.currency} ${course.fee.toLocaleString()}`}
                        </span>
                        <Link
                          href={`/institute/courses/${course.slug}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-xs font-bold transition-colors"
                        >
                          Details <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Why Join AivonTech Institute */}
        <section className="space-y-8">
          <div className="max-w-2xl">
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#00B4D8]">
              Why Choose Us
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1A365D] mt-1">
              Trained by the Team Shipping Enterprise AI
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {WHY_JOIN_PILLARS.map(({ title, description, Icon }) => (
              <div
                key={title}
                className="bg-white border border-slate-200 rounded-[1.75rem] p-6 shadow-xs space-y-3"
              >
                <div className="w-11 h-11 rounded-xl bg-[#00B4D8]/10 text-[#00B4D8] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-extrabold text-[#1A365D]">{title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Admissions & Course Enquiry Form */}
        <section
          id="enquiry"
          className="rounded-[2.25rem] bg-[#1A365D] text-white p-8 sm:p-12 shadow-xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
        >
          <div className="lg:col-span-5 space-y-5">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold uppercase tracking-wider text-cyan-200">
              <Mail className="w-3.5 h-3.5" /> Admissions Counseling
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              Have Questions About a Course or Cohort Schedule?
            </h2>
            <p className="text-sm text-slate-200 font-light leading-relaxed">
              Send an enquiry directly to our academic counselors. Tell us your background and
              target track, and we will guide you on prerequisites, batch timings, and scholarships.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/institute/courses"
                className="px-5 py-2.5 rounded-xl bg-[#00B4D8] hover:bg-cyan-400 text-[#0F2544] text-sm font-extrabold transition-colors"
              >
                Explore Catalog
              </Link>
              <Link
                href="/institute/signup"
                className="px-5 py-2.5 rounded-xl border border-white/25 hover:bg-white/10 text-white text-sm font-bold transition-colors"
              >
                Create Student Account
              </Link>
            </div>
          </div>

          <form
            onSubmit={handleEnquirySubmit}
            className="lg:col-span-7 bg-white text-slate-900 rounded-3xl p-6 sm:p-8 shadow-lg space-y-4"
          >
            {/* Hidden honeypot field */}
            <input
              type="text"
              name="website_hp"
              value={inqHp}
              onChange={(e) => setInqHp(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />

            {inqSuccess && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Enquiry Submitted</p>
                  <p className="text-xs mt-0.5">{inqSuccess}</p>
                </div>
              </div>
            )}

            {inqError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
                {inqError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="inq-name" className="text-xs font-bold uppercase text-slate-500">
                  Full Name *
                </label>
                <input
                  id="inq-name"
                  required
                  minLength={2}
                  value={inqName}
                  onChange={(e) => setInqName(e.target.value)}
                  placeholder="Ayesha Siddiqui"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="inq-email" className="text-xs font-bold uppercase text-slate-500">
                  Email Address *
                </label>
                <input
                  id="inq-email"
                  type="email"
                  required
                  value={inqEmail}
                  onChange={(e) => setInqEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="inq-phone" className="text-xs font-bold uppercase text-slate-500">
                  Phone / WhatsApp
                </label>
                <input
                  id="inq-phone"
                  value={inqPhone}
                  onChange={(e) => setInqPhone(e.target.value)}
                  placeholder="+92 300 0000000"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="inq-course" className="text-xs font-bold uppercase text-slate-500">
                  Course of Interest
                </label>
                <select
                  id="inq-course"
                  value={inqCourseId}
                  onChange={(e) => setInqCourseId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
                >
                  <option value="">General Admissions Guidance</option>
                  {catalogCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="inq-message" className="text-xs font-bold uppercase text-slate-500">
                Your Question or Goals *
              </label>
              <textarea
                id="inq-message"
                required
                minLength={10}
                rows={3}
                value={inqMessage}
                onChange={(e) => setInqMessage(e.target.value)}
                placeholder="Tell us about your current experience level or batch timing preference..."
                className="w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={inqSubmitting}
                className="inline-flex items-center gap-2 px-6 h-11 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-sm font-bold transition-colors disabled:opacity-60"
              >
                {inqSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {inqSubmitting ? "Sending..." : "Submit Enquiry"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
