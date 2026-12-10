"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Plus,
  Search,
  Star,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  api,
  ApiError,
  type CourseLevel,
  type CoursePayload,
  type CourseRecord,
  type CourseStatus,
  type InstructorRecord,
  type SyllabusModule,
} from "@/lib/api";

interface Props {
  onNotify: (type: "success" | "error", message: string) => void;
}

interface SyllabusDraftRow {
  title: string;
  duration: string;
  topicsText: string;
}

interface CourseFormState {
  title: string;
  slug: string;
  short_description: string;
  description: string;
  category: string;
  level: CourseLevel;
  duration: string;
  fee: string;
  currency: string;
  instructor_id: string;
  thumbnail_url: string;
  total_seats: string;
  start_date: string;
  status: CourseStatus;
  is_featured: boolean;
  syllabusRows: SyllabusDraftRow[];
}

const INITIAL_FORM: CourseFormState = {
  title: "",
  slug: "",
  short_description: "",
  description: "",
  category: "AI & Data Science",
  level: "beginner",
  duration: "12 Weeks",
  fee: "0",
  currency: "PKR",
  instructor_id: "",
  thumbnail_url: "",
  total_seats: "30",
  start_date: "",
  status: "active",
  is_featured: false,
  syllabusRows: [{ title: "Module 1: Foundations", duration: "2 Weeks", topicsText: "" }],
};

const MAX_THUMB_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_EXT = /\.(jpg|jpeg|png|webp)$/i;

export function CoursesManager({ onNotify }: Props) {
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [instructors, setInstructors] = useState<InstructorRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseRecord | null>(null);
  const [form, setForm] = useState<CourseFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<CourseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.institute.admin.listCourses({
        page,
        pageSize: 10,
        search,
        status: statusFilter || undefined,
        level: levelFilter || undefined,
        sortBy,
        sortDir,
      });
      setCourses(res.data.items);
      setTotal(res.data.total);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to load courses.");
    } finally {
      setLoading(false);
    }
  }, [levelFilter, onNotify, page, search, sortBy, sortDir, statusFilter]);

  const fetchInstructors = useCallback(async () => {
    try {
      const res = await api.institute.admin.listInstructors({ page: 1, pageSize: 100 });
      setInstructors(res.data.items);
    } catch {
      // Non-blocking fallback
    }
  }, []);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  useEffect(() => {
    fetchInstructors();
  }, [fetchInstructors]);

  const openCreateModal = () => {
    fetchInstructors();
    setEditingCourse(null);
    setForm(INITIAL_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (course: CourseRecord) => {
    fetchInstructors();
    setEditingCourse(course);
    setForm({
      title: course.title,
      slug: course.slug,
      short_description: course.short_description || "",
      description: course.description,
      category: course.category,
      level: course.level,
      duration: course.duration,
      fee: String(course.fee),
      currency: course.currency || "PKR",
      instructor_id: course.instructor_id || "",
      thumbnail_url: course.thumbnail_url || "",
      total_seats: String(course.total_seats),
      start_date: course.start_date || "",
      status: course.status,
      is_featured: course.is_featured,
      syllabusRows:
        course.syllabus && course.syllabus.length > 0
          ? course.syllabus.map((m) => ({
              title: m.title,
              duration: m.duration || "",
              topicsText: (m.topics || []).join("\n"),
            }))
          : [],
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleThumbnailUpload = async (file: File | null) => {
    if (!file) return;
    if (!ALLOWED_IMAGE_EXT.test(file.name)) {
      setFormError("Only JPG, PNG, and WEBP thumbnails are accepted.");
      return;
    }
    if (file.size > MAX_THUMB_BYTES) {
      setFormError("Thumbnail exceeds the 2 MB size limit.");
      return;
    }

    setUploadingThumb(true);
    setFormError(null);
    try {
      const res = await api.institute.admin.uploadThumbnail(file);
      setForm((prev) => ({ ...prev, thumbnail_url: res.data.thumbnail_url }));
      onNotify("success", `Uploaded thumbnail '${res.data.filename}'.`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Thumbnail upload failed.";
      setFormError(msg);
      onNotify("error", msg);
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleAddSyllabusModule = () => {
    setForm((prev) => ({
      ...prev,
      syllabusRows: [
        ...prev.syllabusRows,
        { title: `Module ${prev.syllabusRows.length + 1}`, duration: "", topicsText: "" },
      ],
    }));
  };

  const handleRemoveSyllabusModule = (index: number) => {
    setForm((prev) => ({
      ...prev,
      syllabusRows: prev.syllabusRows.filter((_, idx) => idx !== index),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.title.trim().length < 3) {
      setFormError("Course title must be at least 3 characters.");
      return;
    }
    if (form.description.trim().length < 10) {
      setFormError("Course description must be at least 10 characters.");
      return;
    }
    const feeNum = Number(form.fee);
    const seatsNum = Number(form.total_seats);
    if (Number.isNaN(feeNum) || feeNum < 0) {
      setFormError("Fee must be zero or a positive number.");
      return;
    }
    if (!Number.isInteger(seatsNum) || seatsNum < 1) {
      setFormError("Total seats must be a whole number of at least 1.");
      return;
    }

    const syllabus: SyllabusModule[] = form.syllabusRows
      .filter((row) => row.title.trim().length >= 2)
      .map((row, idx) => ({
        module: idx + 1,
        title: row.title.trim(),
        duration: row.duration.trim() || null,
        topics: row.topicsText
          .split(/\r?\n/)
          .map((t) => t.trim())
          .filter(Boolean),
      }));

    const payload: CoursePayload = {
      title: form.title.trim(),
      slug: form.slug.trim() || null,
      short_description: form.short_description.trim() || null,
      description: form.description.trim(),
      syllabus,
      category: form.category.trim(),
      level: form.level,
      duration: form.duration.trim(),
      fee: feeNum,
      currency: form.currency.trim().toUpperCase() || "PKR",
      instructor_id: form.instructor_id || null,
      thumbnail_url: form.thumbnail_url.trim() || null,
      total_seats: seatsNum,
      start_date: form.start_date || null,
      status: form.status,
      is_featured: form.is_featured,
    };

    setSaving(true);
    try {
      if (editingCourse) {
        const res = await api.institute.admin.updateCourse(editingCourse.id, payload);
        onNotify("success", res.message);
      } else {
        const res = await api.institute.admin.createCourse(payload);
        onNotify("success", res.message);
        setPage(1);
      }
      setModalOpen(false);
      await fetchCourses();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to save course.";
      setFormError(msg);
      onNotify("error", msg);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (course: CourseRecord) => {
    setTogglingId(course.id);
    try {
      const res = await api.institute.admin.toggleCourseStatus(course.id);
      setCourses((prev) => prev.map((c) => (c.id === course.id ? res.data : c)));
      onNotify("success", res.message);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to toggle course status.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      const res = await api.institute.admin.deleteCourse(confirmDelete.id);
      onNotify("success", res.message);
      setConfirmDelete(null);
      await fetchCourses();
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to delete course.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1A365D] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#00B4D8]" /> Institute Courses ({total})
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Only active courses appear publicly on /institute/courses.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1A365D] hover:bg-[#0c1f3a] text-white text-sm font-bold shadow-sm transition-colors self-start md:self-auto"
        >
          <Plus className="w-4 h-4" /> Create Course
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by title, slug, category, or description..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 text-sm focus:border-[#00B4D8] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter courses by status"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-medium bg-white"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="inactive">Inactive</option>
        </select>

        <select
          aria-label="Filter courses by level"
          value={levelFilter}
          onChange={(e) => {
            setPage(1);
            setLevelFilter(e.target.value);
          }}
          className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-medium bg-white"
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
          className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-medium bg-white"
        >
          <option value="created_at:desc">Newest First</option>
          <option value="title:asc">Title (A-Z)</option>
          <option value="fee:asc">Fee (Low to High)</option>
          <option value="fee:desc">Fee (High to Low)</option>
        </select>
      </div>

      {/* Table / Loading Skeleton / Empty State */}
      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-slate-200 rounded-2xl">
          <p className="text-sm font-semibold text-slate-600">No courses found matching current filters.</p>
          <p className="text-xs text-slate-400 mt-1">
            Create your first course to publish on AivonTech Institute.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-4">Course</th>
                <th className="py-3 pr-4">Category & Level</th>
                <th className="py-3 pr-4">Fee & Duration</th>
                <th className="py-3 pr-4">Instructor</th>
                <th className="py-3 pr-4">Seats Left</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {courses.map((course) => (
                <tr key={course.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-3">
                      {course.thumbnail_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={course.thumbnail_url}
                          alt={course.title}
                          className="w-12 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-10 rounded-lg bg-[#1A365D]/5 border border-slate-200 flex items-center justify-center shrink-0">
                          <ImageIcon className="w-4 h-4 text-slate-400" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-bold text-[#1A365D] truncate max-w-[210px]">{course.title}</p>
                          {course.is_featured && (
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-slate-400 truncate max-w-[220px]">
                          /{course.slug}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 pr-4">
                    <p className="font-semibold text-slate-700">{course.category}</p>
                    <p className="text-xs text-slate-500 capitalize">{course.level}</p>
                  </td>
                  <td className="py-3.5 pr-4 text-slate-600">
                    <p className="font-semibold text-[#1A365D]">
                      {course.fee === 0 ? "Free" : `${course.currency} ${course.fee.toLocaleString()}`}
                    </p>
                    <p className="text-xs text-slate-400">{course.duration}</p>
                  </td>
                  <td className="py-3.5 pr-4 text-slate-600">
                    {course.instructor?.full_name || "Unassigned"}
                  </td>
                  <td className="py-3.5 pr-4">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#00B4D8]/10 text-[#1A365D] text-xs font-bold">
                      {course.seats_left} / {course.total_seats}
                    </span>
                  </td>
                  <td className="py-3.5 pr-4">
                    <button
                      type="button"
                      disabled={togglingId === course.id}
                      onClick={() => handleToggleStatus(course)}
                      title="Click to toggle active/inactive"
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                        course.status === "active"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                          : course.status === "draft"
                            ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                            : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                      }`}
                    >
                      {togglingId === course.id && <Loader2 className="w-3 h-3 animate-spin" />}
                      {course.status}
                    </button>
                  </td>
                  <td className="py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      {course.status === "active" && (
                        <Link
                          href={`/institute/courses/${course.slug}`}
                          target="_blank"
                          aria-label={`View ${course.title} public page`}
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#00B4D8] hover:bg-slate-50"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Link>
                      )}
                      <button
                        type="button"
                        aria-label={`Edit ${course.title}`}
                        onClick={() => openEditModal(course)}
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#1A365D] hover:bg-slate-50"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${course.title}`}
                        onClick={() => setConfirmDelete(course)}
                        className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Create / Edit Course Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[110] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-[2rem] border border-slate-200 max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xl font-extrabold text-[#1A365D]">
                {editingCourse ? `Edit Course: ${editingCourse.title}` : "Create Institute Course"}
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-5">
              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Course Title *</label>
                  <input
                    required
                    minLength={3}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Full Stack Web & AI Engineering"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">
                    URL Slug (auto-generated if blank)
                  </label>
                  <input
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    placeholder="full-stack-web-development"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Category *</label>
                  <input
                    required
                    minLength={2}
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="AI & Data Science"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Level *</label>
                  <select
                    value={form.level}
                    onChange={(e) => setForm({ ...form, level: e.target.value as CourseLevel })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Duration *</label>
                  <input
                    required
                    minLength={2}
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    placeholder="12 Weeks"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Fee *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.fee}
                    onChange={(e) => setForm({ ...form, fee: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Currency</label>
                  <input
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    placeholder="PKR"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm uppercase"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Total Seats *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.total_seats}
                    onChange={(e) => setForm({ ...form, total_seats: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Start Date</label>
                  <input
                    type="date"
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Instructor</label>
                  <select
                    value={form.instructor_id}
                    onChange={(e) => setForm({ ...form, instructor_id: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
                  >
                    <option value="">Unassigned</option>
                    {instructors.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.full_name}
                        {!inst.is_active ? " (inactive)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Status *</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as CourseStatus })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
                  >
                    <option value="draft">Draft (hidden publicly)</option>
                    <option value="active">Active (public catalog)</option>
                    <option value="inactive">Inactive (hidden publicly)</option>
                  </select>
                </div>

                <label className="h-10 inline-flex items-center gap-2.5 px-3 rounded-xl border border-slate-200 cursor-pointer text-sm font-semibold text-[#1A365D]">
                  <input
                    type="checkbox"
                    checked={form.is_featured}
                    onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                    className="w-4 h-4 accent-[#00B4D8]"
                  />
                  Featured Course
                </label>
              </div>

              {/* Thumbnail Upload */}
              <div className="space-y-2 rounded-2xl border border-slate-200 p-4 bg-slate-50/50">
                <label className="text-xs font-bold uppercase text-slate-500 block">
                  Course Thumbnail (JPG, PNG, or WEBP · max 2 MB)
                </label>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#1A365D] cursor-pointer shadow-xs">
                    {uploadingThumb ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UploadCloud className="w-4 h-4 text-[#00B4D8]" />
                    )}
                    {uploadingThumb ? "Uploading..." : "Upload Thumbnail"}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        handleThumbnailUpload(f);
                        e.target.value = "";
                      }}
                    />
                  </label>

                  {form.thumbnail_url && (
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={form.thumbnail_url}
                        alt="Course thumbnail preview"
                        className="w-16 h-12 rounded-lg object-cover border border-slate-200"
                      />
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, thumbnail_url: "" })}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Remove thumbnail
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Short Summary</label>
                <input
                  value={form.short_description}
                  onChange={(e) => setForm({ ...form, short_description: e.target.value })}
                  placeholder="Hands-on cohort mastering production full-stack & AI deployment."
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Full Description *</label>
                <textarea
                  required
                  minLength={10}
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe outcomes, target audience, projects, and prerequisites..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                />
              </div>

              {/* Syllabus Builder */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase text-slate-500">
                    Curriculum / Syllabus Modules
                  </label>
                  <button
                    type="button"
                    onClick={handleAddSyllabusModule}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#00B4D8] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Module
                  </button>
                </div>

                <div className="space-y-3">
                  {form.syllabusRows.map((mod, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-200 p-3.5 space-y-2.5 bg-slate-50/40">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold uppercase text-[#1A365D]">
                          Module {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSyllabusModule(idx)}
                          className="text-xs font-semibold text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          value={mod.title}
                          onChange={(e) => {
                            const next = [...form.syllabusRows];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setForm({ ...form, syllabusRows: next });
                          }}
                          placeholder="Module title"
                          className="sm:col-span-2 h-9 rounded-lg border border-slate-200 px-3 text-sm bg-white"
                        />
                        <input
                          value={mod.duration}
                          onChange={(e) => {
                            const next = [...form.syllabusRows];
                            next[idx] = { ...next[idx], duration: e.target.value };
                            setForm({ ...form, syllabusRows: next });
                          }}
                          placeholder="e.g. 2 Weeks"
                          className="h-9 rounded-lg border border-slate-200 px-3 text-sm bg-white"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={mod.topicsText}
                        onChange={(e) => {
                          const next = [...form.syllabusRows];
                          next[idx] = { ...next[idx], topicsText: e.target.value };
                          setForm({ ...form, syllabusRows: next });
                        }}
                        placeholder={"Topics (one per line)\nFastAPI REST & SQLModel\nNext.js App Router"}
                        className="w-full rounded-lg border border-slate-200 p-2.5 text-sm bg-white"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="px-5 h-10 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingThumb}
                  className="px-6 h-10 rounded-xl bg-[#1A365D] hover:bg-[#0c1f3a] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {saving ? "Saving..." : editingCourse ? "Save Changes" : "Create Course"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Soft Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[110] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 space-y-5 shadow-2xl">
            <h3 className="text-lg font-extrabold text-[#1A365D]">Delete Course?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              This will soft-delete <span className="font-bold text-[#1A365D]">{confirmDelete.title}</span> and hide it
              from both the admin list and public Institute catalog. Existing student records stay archived safely.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
                className="px-4 h-10 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-5 h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                {deleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
