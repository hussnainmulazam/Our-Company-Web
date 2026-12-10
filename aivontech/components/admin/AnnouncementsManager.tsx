"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Edit3, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import {
  api,
  ApiError,
  type AnnouncementCreatePayload,
  type AnnouncementPriority,
  type AnnouncementRecord,
  type AnnouncementUpdatePayload,
  type CourseRecord,
} from "@/lib/api";

interface Props {
  onNotify: (type: "success" | "error", message: string) => void;
}

interface AnnouncementFormState {
  course_id: string;
  title: string;
  content: string;
  priority: AnnouncementPriority;
  is_published: boolean;
}

const INITIAL_FORM: AnnouncementFormState = {
  course_id: "",
  title: "",
  content: "",
  priority: "normal",
  is_published: true,
};

const PRIORITY_BADGE: Record<AnnouncementPriority, string> = {
  normal: "bg-slate-100 text-slate-700 border-slate-200",
  important: "bg-blue-50 text-blue-800 border-blue-200",
  urgent: "bg-rose-50 text-rose-700 border-rose-200",
};

export function AnnouncementsManager({ onNotify }: Props) {
  const [items, setItems] = useState<AnnouncementRecord[]>([]);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AnnouncementRecord | null>(null);
  const [form, setForm] = useState<AnnouncementFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState<AnnouncementRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.institute.admin.listAnnouncements({
        page,
        pageSize: 12,
        search,
        courseId: courseFilter || undefined,
        priority: priorityFilter || undefined,
      });
      setItems(res.data.items);
      setTotal(res.data.total);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to load announcements.");
    } finally {
      setLoading(false);
    }
  }, [courseFilter, onNotify, page, priorityFilter, search]);

  useEffect(() => {
    fetchAnnouncements();
  }, [fetchAnnouncements]);

  useEffect(() => {
    let active = true;
    async function loadCourses() {
      try {
        const res = await api.institute.admin.listCourses({ pageSize: 100 });
        if (active) setCourses(res.data.items);
      } catch {
        // Non-fatal
      }
    }
    loadCourses();
    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = () => {
    setEditing(null);
    setFormError(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEditModal = (row: AnnouncementRecord) => {
    setEditing(row);
    setFormError(null);
    setForm({
      course_id: row.course_id || "",
      title: row.title,
      content: row.content,
      priority: row.priority,
      is_published: row.is_published,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (form.title.trim().length < 3 || form.content.trim().length < 5) {
      setFormError("Title must be at least 3 characters and content at least 5 characters.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const payload: AnnouncementUpdatePayload = {
          course_id: form.course_id || null,
          title: form.title.trim(),
          content: form.content.trim(),
          priority: form.priority,
          is_published: form.is_published,
        };
        const res = await api.institute.admin.updateAnnouncement(editing.id, payload);
        onNotify("success", res.message || "Announcement updated.");
      } else {
        const payload: AnnouncementCreatePayload = {
          course_id: form.course_id || null,
          title: form.title.trim(),
          content: form.content.trim(),
          priority: form.priority,
          is_published: form.is_published,
        };
        const res = await api.institute.admin.createAnnouncement(payload);
        onNotify("success", res.message || "Announcement created.");
      }
      setModalOpen(false);
      await fetchAnnouncements();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Failed to save announcement.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.institute.admin.deleteAnnouncement(confirmDelete.id);
      onNotify("success", `Announcement '${confirmDelete.title}' deleted safely.`);
      setConfirmDelete(null);
      await fetchAnnouncements();
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to delete announcement.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1A365D] flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-[#00B4D8]" /> Announcements
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Publish institute-wide notices or course-specific updates visible only to enrolled
            students.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 h-10 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-sm font-bold transition-colors"
        >
          <Plus className="w-4 h-4" /> Post Announcement
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap gap-3 items-center justify-between">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search announcements..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
          >
            <option value="">All Scopes</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
          >
            <option value="">All Priorities</option>
            <option value="normal">Normal</option>
            <option value="important">Important</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading announcements...
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500 space-y-1">
            <p className="font-bold text-[#1A365D]">No announcements posted yet</p>
            <p>Click &ldquo;Post Announcement&rdquo; to share updates with students.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Title & Message</th>
                  <th className="py-3.5 px-4">Audience</th>
                  <th className="py-3.5 px-4">Priority</th>
                  <th className="py-3.5 px-4">Visibility</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4 max-w-md">
                      <p className="font-bold text-[#1A365D]">{item.title}</p>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">{item.content}</p>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {item.course_title || "All Students"}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-bold capitalize ${
                          PRIORITY_BADGE[item.priority]
                        }`}
                      >
                        {item.priority}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {item.is_published ? (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                          Published
                        </span>
                      ) : (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-xs font-bold">
                          Draft
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#1A365D] hover:bg-slate-50"
                          title="Edit announcement"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(item)}
                          className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Soft delete announcement"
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

        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>{total} total notice(s)</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 h-8 rounded-lg border border-slate-200 font-semibold disabled:opacity-40"
            >
              Prev
            </button>
            <span>
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 h-8 rounded-lg border border-slate-200 font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[105] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#1A365D]">
                {editing ? "Edit Announcement" : "Post Announcement"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium px-3.5 py-2.5">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Title *</label>
                <input
                  required
                  minLength={3}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Exam Schedule Update"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">
                    Target Audience
                  </label>
                  <select
                    value={form.course_id}
                    onChange={(e) => setForm({ ...form, course_id: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
                  >
                    <option value="">All Students (Global)</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value as AnnouncementPriority })
                    }
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
                  >
                    <option value="normal">Normal</option>
                    <option value="important">Important</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Message *</label>
                <textarea
                  required
                  minLength={5}
                  rows={4}
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                  className="rounded border-slate-300 text-[#00B4D8]"
                />
                Publish immediately to eligible students
              </label>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="px-5 h-10 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 h-10 rounded-xl bg-[#1A365D] hover:bg-[#0c1f3a] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {saving ? "Saving..." : editing ? "Save Changes" : "Post Notice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[110] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 space-y-5 shadow-2xl">
            <h3 className="text-lg font-extrabold text-[#1A365D]">Delete Announcement?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              This will soft-delete{" "}
              <span className="font-bold text-[#1A365D]">{confirmDelete.title}</span> and hide it
              from student portals.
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
