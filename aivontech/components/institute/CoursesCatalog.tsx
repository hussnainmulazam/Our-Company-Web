"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  GraduationCap,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import {
  api,
  ApiError,
  type CategorySummary,
  type CourseRecord,
} from "@/lib/api";

export function CoursesCatalog() {
  const searchParams = useSearchParams();
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(() => searchParams.get("category") || "");
  const [selectedLevel, setSelectedLevel] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [coursesRes, catsRes] = await Promise.all([
        api.institute.listCourses({
          page,
          pageSize: 9,
          search,
          category: selectedCategory || undefined,
          level: selectedLevel || undefined,
          sortBy,
          sortDir,
        }),
        api.institute.listCategories(),
      ]);
      setCourses(coursesRes.data.items);
      setTotal(coursesRes.data.total);
      setTotalPages(coursesRes.data.total_pages);
      setCategories(catsRes.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load institute courses.");
      setCourses([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, selectedCategory, selectedLevel, sortBy, sortDir]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const resetFilters = () => {
    setSearch("");
    setSelectedCategory("");
    setSelectedLevel("");
    setSortBy("created_at");
    setSortDir("desc");
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-10">
        {/* Search & Filter Bar */}
        <section className="bg-white border border-slate-200 rounded-[1.75rem] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search courses"
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Search courses by title, skill, or topic..."
                className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm focus:border-[#00B4D8] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by level"
              value={selectedLevel}
              onChange={(e) => {
                setPage(1);
                setSelectedLevel(e.target.value);
              }}
              className="h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-medium bg-white text-slate-700"
            >
              <option value="">All Levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>

            <select
              aria-label="Sort courses"
              value={`${sortBy}:${sortDir}`}
              onChange={(e) => {
                const [col, dir] = e.target.value.split(":");
                setSortBy(col);
                setSortDir(dir as "asc" | "desc");
              }}
              className="h-11 rounded-xl border border-slate-200 px-3.5 text-sm font-medium bg-white text-slate-700"
            >
              <option value="created_at:desc">Newest Programs</option>
              <option value="title:asc">Title (A-Z)</option>
              <option value="fee:asc">Fee: Low to High</option>
              <option value="fee:desc">Fee: High to Low</option>
            </select>
          </div>

          {/* Dynamic Categories from DB */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPage(1);
                  setSelectedCategory("");
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                  selectedCategory === ""
                    ? "bg-[#1A365D] text-white border-[#1A365D]"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:border-[#00B4D8]"
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setSelectedCategory(cat.name);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                    selectedCategory === cat.name
                      ? "bg-[#1A365D] text-white border-[#1A365D]"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:border-[#00B4D8]"
                  }`}
                >
                  {cat.name} ({cat.course_count})
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500 font-semibold">
              <span>
                Showing {courses.length} of {total} active {total === 1 ? "course" : "courses"}
              </span>
              {(search || selectedCategory || selectedLevel) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 text-[#00B4D8] hover:text-[#1A365D] font-bold"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-sm text-rose-800"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={fetchCatalog}
              className="px-4 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold hover:bg-rose-800"
            >
              Retry
            </button>
          </div>
        )}

        {/* Courses Grid / Skeletons / Empty State */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-[1.75rem] overflow-hidden p-5 space-y-4 animate-pulse"
              >
                <div className="h-44 bg-slate-200 rounded-2xl" />
                <div className="h-4 w-24 bg-slate-200 rounded" />
                <div className="h-6 w-3/4 bg-slate-200 rounded" />
                <div className="h-12 bg-slate-100 rounded" />
                <div className="h-10 bg-slate-200 rounded-xl" />
              </div>
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-200 rounded-[2rem] p-12 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#00B4D8]/10 flex items-center justify-center">
              <BookOpen className="w-7 h-7 text-[#00B4D8]" />
            </div>
            <h2 className="text-xl font-extrabold text-[#1A365D]">No active courses found</h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Try adjusting your search keywords, category, or skill level filter to explore available cohorts.
            </p>
            {(search || selectedCategory || selectedLevel) && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#1A365D] text-white text-sm font-bold hover:bg-[#0c1f3a]"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course) => (
              <article
                key={course.id}
                className="group bg-white border border-slate-200 hover:border-[#00B4D8]/50 rounded-[1.75rem] overflow-hidden shadow-sm hover:shadow-xl hover:shadow-[#00B4D8]/10 transition-all duration-300 flex flex-col"
              >
                <div className="relative h-48 bg-gradient-to-br from-[#1A365D] to-[#0077B6] overflow-hidden">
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
                  <div className="absolute top-3 left-3 flex flex-wrap gap-2">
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
                  <div className="space-y-2.5">
                    <h2 className="text-xl font-extrabold text-[#1A365D] group-hover:text-[#00B4D8] transition-colors line-clamp-2">
                      {course.title}
                    </h2>
                    <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                      {course.short_description || course.description}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#00B4D8]" />
                        <span>{course.duration}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#00B4D8]" />
                        <span
                          className={
                            course.seats_left === 0
                              ? "text-rose-600 font-bold"
                              : course.seats_left <= 5
                                ? "text-amber-700 font-bold"
                                : ""
                          }
                        >
                          {course.seats_left > 0
                            ? `${course.seats_left} seats left`
                            : "Waitlist / Full"}
                        </span>
                      </div>
                      {course.instructor && (
                        <div className="flex items-center gap-1.5 col-span-2 truncate">
                          <UserCheck className="w-3.5 h-3.5 text-[#00B4D8] shrink-0" />
                          <span className="truncate">Instructor: {course.instructor.full_name}</span>
                        </div>
                      )}
                      {course.syllabus && course.syllabus.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-[#00B4D8]" />
                          <span>{course.syllabus.length} Modules</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#00B4D8]" />
                        <span>
                          {course.start_date
                            ? `Starts ${new Date(course.start_date).toLocaleDateString()}`
                            : "Open Enrollment"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider font-bold text-slate-400">
                          Program Fee
                        </p>
                        <p className="text-lg font-extrabold text-[#1A365D]">
                          {course.fee === 0
                            ? "Free"
                            : `${course.currency} ${course.fee.toLocaleString()}`}
                        </p>
                      </div>

                      <Link
                        href={`/institute/courses/${course.slug}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-xs font-bold transition-colors"
                      >
                        Syllabus &amp; Apply <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Admissions Support Banner */}
        <section className="bg-white border border-slate-200 rounded-[1.75rem] p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-[#1A365D]">
              Need advice choosing a cohort or schedule?
            </h2>
            <p className="text-sm text-slate-600">
              Speak directly with AivonTech Institute Admissions on prerequisites, batch timings, or fee structure.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/institute#enquiry"
              className="px-5 py-2.5 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-xs font-bold transition-colors"
            >
              Ask Admissions
            </Link>
            <Link
              href="/institute/verify"
              className="px-5 py-2.5 rounded-xl border border-slate-200 hover:border-[#00B4D8] text-[#1A365D] text-xs font-bold transition-colors"
            >
              Verify Certificate
            </Link>
          </div>
        </section>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-[#1A365D] disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-sm font-medium text-slate-600">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-[#1A365D] disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
