"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Loader2,
  Search,
  X,
} from "lucide-react";
import {
  api,
  ApiError,
  type BatchRecord,
  type CourseRecord,
  type EnrollmentRecord,
  type EnrollmentStatus,
} from "@/lib/api";

interface Props {
  onNotify: (type: "success" | "error", message: string) => void;
}

const STATUS_BADGE: Record<string, string> = {
  applied: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-blue-50 text-blue-800 border-blue-200",
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed: "bg-cyan-50 text-cyan-800 border-cyan-200",
  dropped: "bg-slate-100 text-slate-600 border-slate-200",
};

export function EnrollmentsManager({ onNotify }: Props) {
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [reviewing, setReviewing] = useState<EnrollmentRecord | null>(null);
  const [formStatus, setFormStatus] = useState<EnrollmentStatus>("active");
  const [formBatchId, setFormBatchId] = useState("");
  const [formProgress, setFormProgress] = useState("0");
  const [formAdminNotes, setFormAdminNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [quickUpdatingId, setQuickUpdatingId] = useState<string | null>(null);

  const fetchEnrollments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.institute.admin.listEnrollments({
        page,
        pageSize: 15,
        search,
        courseId: courseFilter || undefined,
        status: statusFilter || undefined,
      });
      setEnrollments(res.data.items);
      setTotal(res.data.total);
      setTotalPages(res.data.total_pages);
      setStatusCounts(res.data.status_counts || {});
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to load enrollments.");
    } finally {
      setLoading(false);
    }
  }, [courseFilter, onNotify, page, search, statusFilter]);

  useEffect(() => {
    fetchEnrollments();
  }, [fetchEnrollments]);

  useEffect(() => {
    Promise.all([
      api.institute.admin.listCourses({ page: 1, pageSize: 100 }),
      api.institute.admin.listBatches({ page: 1, pageSize: 200 }),
    ])
      .then(([cRes, bRes]) => {
        setCourses(cRes.data.items);
        setBatches(bRes.data.items);
      })
      .catch(() => {});
  }, []);

  const openReviewModal = (enr: EnrollmentRecord) => {
    setReviewing(enr);
    setFormStatus(enr.status);
    setFormBatchId(enr.batch_id || "");
    setFormProgress(String(enr.progress_percent));
    setFormAdminNotes(enr.admin_notes || "");
  };

  const handleQuickApproveActivate = async (enr: EnrollmentRecord, nextStatus: EnrollmentStatus) => {
    setQuickUpdatingId(enr.id);
    try {
      const res = await api.institute.admin.updateEnrollment(enr.id, { status: nextStatus });
      onNotify("success", res.message);
      await fetchEnrollments();
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to update enrollment.");
    } finally {
      setQuickUpdatingId(null);
    }
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewing) return;
    setSaving(true);
    try {
      const prog = Math.min(100, Math.max(0, Number(formProgress) || 0));
      const res = await api.institute.admin.updateEnrollment(reviewing.id, {
        status: formStatus,
        batch_id: formBatchId || null,
        progress_percent: prog,
        admin_notes: formAdminNotes.trim() || null,
      });
      onNotify("success", res.message);
      setReviewing(null);
      await fetchEnrollments();
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to update enrollment.");
    } finally {
      setSaving(false);
    }
  };

  const eligibleBatches = reviewing
    ? batches.filter((b) => b.course_id === reviewing.course_id && b.status !== "cancelled")
    : [];

  return (
    <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1A365D] flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-[#00B4D8]" /> Course Enrollments ({total})
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Approve course applications, assign batches, and update student learning progress.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(["applied", "approved", "active", "completed", "dropped"] as const).map((st) => (
            <span
              key={st}
              className={`px-2.5 py-1 rounded-full border text-xs font-bold capitalize ${STATUS_BADGE[st]}`}
            >
              {st}: {statusCounts[st] ?? 0}
            </span>
          ))}
        </div>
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
            placeholder="Search student name, email, code, or course..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 text-sm focus:border-[#00B4D8] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter enrollments by course"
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
          aria-label="Filter enrollments by status"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-medium bg-white"
        >
          <option value="">All Statuses</option>
          <option value="applied">Applied</option>
          <option value="approved">Approved</option>
          <option value="active">Active</option>
          <option value="completed">Completed</option>
          <option value="dropped">Dropped</option>
        </select>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : enrollments.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-slate-200 rounded-2xl">
          <p className="text-sm font-semibold text-slate-600">No enrollments found.</p>
          <p className="text-xs text-slate-400 mt-1">
            Enrollments submitted by students appear here immediately.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-4">Student</th>
                <th className="py-3 pr-4">Course</th>
                <th className="py-3 pr-4">Batch</th>
                <th className="py-3 pr-4">Progress</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {enrollments.map((enr) => (
                <tr key={enr.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pr-4">
                    <p className="font-bold text-[#1A365D]">{enr.student_name}</p>
                    <p className="text-xs text-slate-500">
                      {enr.enrollment_code} · {enr.student_email}
                    </p>
                  </td>
                  <td className="py-3.5 pr-4 font-semibold text-slate-700">{enr.course.title}</td>
                  <td className="py-3.5 pr-4 text-xs text-slate-600">
                    {enr.batch ? (
                      <>
                        <p className="font-bold text-[#1A365D]">{enr.batch.name}</p>
                        <p>{enr.batch.timing}</p>
                      </>
                    ) : (
                      <span className="text-amber-700 font-semibold">Unassigned</span>
                    )}
                  </td>
                  <td className="py-3.5 pr-4 text-xs font-bold text-[#1A365D]">{enr.progress_percent}%</td>
                  <td className="py-3.5 pr-4">
                    <span
                      className={`px-2.5 py-1 rounded-full border text-xs font-bold capitalize ${
                        STATUS_BADGE[enr.status] || STATUS_BADGE.applied
                      }`}
                    >
                      {enr.status}
                    </span>
                  </td>
                  <td className="py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      {enr.status === "applied" && (
                        <button
                          type="button"
                          disabled={quickUpdatingId === enr.id}
                          onClick={() => handleQuickApproveActivate(enr, "active")}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                        >
                          {quickUpdatingId === enr.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          Approve & Activate
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openReviewModal(enr)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-[#1A365D] hover:bg-slate-50 text-xs font-bold"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Manage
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

      {/* Review / Batch Assignment Modal */}
      {reviewing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[110] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-[2rem] border border-slate-200 max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-[#1A365D]">
                  Manage Enrollment — {reviewing.student_name}
                </h3>
                <p className="text-xs text-slate-500">
                  {reviewing.course.title} · {reviewing.enrollment_code}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setReviewing(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {reviewing.application_notes && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
                <span className="font-bold text-[#1A365D]">Student Note:</span> {reviewing.application_notes}
              </div>
            )}

            <form onSubmit={handleSaveReview} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as EnrollmentStatus)}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
                  >
                    <option value="applied">Applied</option>
                    <option value="approved">Approved</option>
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                    <option value="dropped">Dropped</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Progress (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={formProgress}
                    onChange={(e) => setFormProgress(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Assign Course Batch</label>
                <select
                  value={formBatchId}
                  onChange={(e) => setFormBatchId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
                >
                  <option value="">No batch assigned</option>
                  {eligibleBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.timing}) — {b.enrolled_count}/{b.capacity}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Admin Notes</label>
                <textarea
                  rows={3}
                  value={formAdminNotes}
                  onChange={(e) => setFormAdminNotes(e.target.value)}
                  placeholder="Optional remarks visible internally..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setReviewing(null)}
                  className="px-4 h-10 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 h-10 rounded-xl bg-[#1A365D] hover:bg-[#0c1f3a] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {saving ? "Saving..." : "Save Enrollment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
