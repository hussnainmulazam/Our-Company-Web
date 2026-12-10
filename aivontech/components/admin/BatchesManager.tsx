"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  Edit3,
  Layers,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  api,
  ApiError,
  type BatchPayload,
  type BatchRecord,
  type BatchStatus,
  type CourseRecord,
  type InstructorRecord,
} from "@/lib/api";

interface Props {
  onNotify: (type: "success" | "error", message: string) => void;
}

interface BatchFormState {
  course_id: string;
  instructor_id: string;
  name: string;
  timing: string;
  start_date: string;
  end_date: string;
  capacity: string;
  status: BatchStatus;
}

const INITIAL_FORM: BatchFormState = {
  course_id: "",
  instructor_id: "",
  name: "",
  timing: "",
  start_date: "",
  end_date: "",
  capacity: "30",
  status: "upcoming",
};

export function BatchesManager({ onNotify }: Props) {
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [instructors, setInstructors] = useState<InstructorRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BatchRecord | null>(null);
  const [form, setForm] = useState<BatchFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState<BatchRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchBatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.institute.admin.listBatches({
        page,
        pageSize: 10,
        search,
        courseId: courseFilter || undefined,
        status: statusFilter || undefined,
      });
      setBatches(res.data.items);
      setTotal(res.data.total);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to load batches.");
    } finally {
      setLoading(false);
    }
  }, [courseFilter, onNotify, page, search, statusFilter]);

  useEffect(() => {
    fetchBatches();
  }, [fetchBatches]);

  useEffect(() => {
    Promise.all([
      api.institute.admin.listCourses({ page: 1, pageSize: 100 }),
      api.institute.admin.listInstructors({ page: 1, pageSize: 100 }),
    ])
      .then(([cRes, iRes]) => {
        setCourses(cRes.data.items);
        setInstructors(iRes.data.items);
      })
      .catch(() => {});
  }, []);

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      ...INITIAL_FORM,
      course_id: courses[0]?.id || "",
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (batch: BatchRecord) => {
    setEditing(batch);
    setForm({
      course_id: batch.course_id,
      instructor_id: batch.instructor_id || "",
      name: batch.name,
      timing: batch.timing,
      start_date: batch.start_date || "",
      end_date: batch.end_date || "",
      capacity: String(batch.capacity),
      status: batch.status,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.course_id) {
      setFormError("Please select a course.");
      return;
    }
    if (form.name.trim().length < 2 || form.timing.trim().length < 2) {
      setFormError("Batch name and timing are required.");
      return;
    }
    const capacityNum = Number(form.capacity);
    if (!Number.isInteger(capacityNum) || capacityNum < 1) {
      setFormError("Capacity must be at least 1.");
      return;
    }

    const payload: BatchPayload = {
      course_id: form.course_id,
      instructor_id: form.instructor_id || null,
      name: form.name.trim(),
      timing: form.timing.trim(),
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      capacity: capacityNum,
      status: form.status,
    };

    setSaving(true);
    try {
      if (editing) {
        const res = await api.institute.admin.updateBatch(editing.id, payload);
        onNotify("success", res.message);
      } else {
        const res = await api.institute.admin.createBatch(payload);
        onNotify("success", res.message);
      }
      setModalOpen(false);
      await fetchBatches();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to save batch.";
      setFormError(msg);
      onNotify("error", msg);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      const res = await api.institute.admin.deleteBatch(confirmDelete.id);
      onNotify("success", res.message);
      setConfirmDelete(null);
      await fetchBatches();
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to delete batch.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1A365D] flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#00B4D8]" /> Course Batches ({total})
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Schedule timed cohorts and assign faculty per course.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1A365D] hover:bg-[#0c1f3a] text-white text-sm font-bold shadow-sm transition-colors self-start md:self-auto"
        >
          <Plus className="w-4 h-4" /> Create Batch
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
            placeholder="Search batches by name or timing..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 text-sm focus:border-[#00B4D8] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter batches by course"
          value={courseFilter}
          onChange={(e) => {
            setPage(1);
            setCourseFilter(e.target.value);
          }}
          className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-medium bg-white"
        >
          <option value="">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter batches by status"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-medium bg-white"
        >
          <option value="">All Statuses</option>
          <option value="upcoming">Upcoming</option>
          <option value="active">Active</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : batches.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-slate-200 rounded-2xl">
          <p className="text-sm font-semibold text-slate-600">No batches found.</p>
          <p className="text-xs text-slate-400 mt-1">Create a batch to organize enrolled students.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-4">Batch & Timing</th>
                <th className="py-3 pr-4">Course</th>
                <th className="py-3 pr-4">Instructor</th>
                <th className="py-3 pr-4">Dates</th>
                <th className="py-3 pr-4">Enrolled</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pr-4">
                    <p className="font-bold text-[#1A365D]">{b.name}</p>
                    <p className="text-xs text-slate-500">{b.timing}</p>
                  </td>
                  <td className="py-3.5 pr-4 font-semibold text-slate-700">{b.course_title}</td>
                  <td className="py-3.5 pr-4 text-slate-600">{b.instructor_name || "Unassigned"}</td>
                  <td className="py-3.5 pr-4 text-xs text-slate-500">
                    {b.start_date ? (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {b.start_date} {b.end_date ? `→ ${b.end_date}` : ""}
                      </span>
                    ) : (
                      "Flexible / TBD"
                    )}
                  </td>
                  <td className="py-3.5 pr-4">
                    <span className="px-2.5 py-1 rounded-lg bg-[#00B4D8]/10 text-[#1A365D] text-xs font-bold">
                      {b.enrolled_count} / {b.capacity}
                    </span>
                  </td>
                  <td className="py-3.5 pr-4">
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold capitalize">
                      {b.status}
                    </span>
                  </td>
                  <td className="py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Edit ${b.name}`}
                        onClick={() => openEditModal(b)}
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#1A365D]"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${b.name}`}
                        onClick={() => setConfirmDelete(b)}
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

      {/* Create / Edit Batch Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[110] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-[2rem] border border-slate-200 max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xl font-extrabold text-[#1A365D]">
                {editing ? `Edit Batch: ${editing.name}` : "Create Course Batch"}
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

            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-4">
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
                  <label className="text-xs font-bold uppercase text-slate-500">Course *</label>
                  <select
                    required
                    value={form.course_id}
                    onChange={(e) => setForm({ ...form, course_id: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
                  >
                    <option value="">Select Course...</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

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
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Batch Name *</label>
                  <input
                    required
                    minLength={2}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Cohort Spring 2027 - Evening"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Schedule / Timing *</label>
                  <input
                    required
                    minLength={2}
                    value={form.timing}
                    onChange={(e) => setForm({ ...form, timing: e.target.value })}
                    placeholder="Sat-Sun · 10:00 AM - 1:00 PM"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Start Date</label>
                  <input
                    type="date"
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">End Date</label>
                  <input
                    type="date"
                    value={form.end_date}
                    onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Capacity *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.capacity}
                    onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as BatchStatus })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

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
                  {saving ? "Saving..." : editing ? "Save Changes" : "Create Batch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[110] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 space-y-5 shadow-2xl">
            <h3 className="text-lg font-extrabold text-[#1A365D]">Delete Batch?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              This will soft-delete <span className="font-bold text-[#1A365D]">{confirmDelete.name}</span> and
              unassign students from this batch safely without removing their course enrollments.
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
