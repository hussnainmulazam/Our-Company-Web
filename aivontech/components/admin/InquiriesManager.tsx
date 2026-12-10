"use client";

import { useCallback, useEffect, useState } from "react";
import { Edit3, Loader2, MessageSquare, Search, Trash2, X } from "lucide-react";
import {
  api,
  ApiError,
  type CourseRecord,
  type InquiryStatus,
  type InstituteInquiryRecord,
} from "@/lib/api";

interface Props {
  onNotify: (type: "success" | "error", message: string) => void;
}

const STATUS_BADGE: Record<InquiryStatus, string> = {
  new: "bg-amber-50 text-amber-800 border-amber-200",
  contacted: "bg-blue-50 text-blue-800 border-blue-200",
  resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-slate-100 text-slate-600 border-slate-200",
};

export function InquiriesManager({ onNotify }: Props) {
  const [items, setItems] = useState<InstituteInquiryRecord[]>([]);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [courseFilter, setCourseFilter] = useState("");

  const [editing, setEditing] = useState<InstituteInquiryRecord | null>(null);
  const [nextStatus, setNextStatus] = useState<InquiryStatus>("new");
  const [notesInput, setNotesInput] = useState("");
  const [saving, setSaving] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState<InstituteInquiryRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchInquiries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.institute.admin.listInquiries({
        page,
        pageSize: 12,
        search,
        status: statusFilter || undefined,
        courseId: courseFilter || undefined,
      });
      setItems(res.data.items);
      setCounts(res.data.counts_by_status);
      setTotal(res.data.total);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to load enquiries.");
    } finally {
      setLoading(false);
    }
  }, [courseFilter, onNotify, page, search, statusFilter]);

  useEffect(() => {
    fetchInquiries();
  }, [fetchInquiries]);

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

  const openEditModal = (row: InstituteInquiryRecord) => {
    setEditing(row);
    setNextStatus(row.status);
    setNotesInput(row.admin_notes || "");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await api.institute.admin.updateInquiry(editing.id, {
        status: nextStatus,
        admin_notes: notesInput.trim() || null,
      });
      onNotify("success", res.message || "Enquiry updated.");
      setEditing(null);
      await fetchInquiries();
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to update enquiry.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.institute.admin.deleteInquiry(confirmDelete.id);
      onNotify("success", `Enquiry from ${confirmDelete.full_name} deleted safely.`);
      setConfirmDelete(null);
      await fetchInquiries();
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to delete enquiry.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#1A365D] flex items-center gap-2.5">
          <MessageSquare className="w-6 h-6 text-[#00B4D8]" /> Admissions Enquiries
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Follow up on prospective student questions submitted on the AivonTech Institute website.
        </p>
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
            placeholder="Search by name, email, or message..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
          >
            <option value="">All Statuses</option>
            <option value="new">New ({counts.new ?? 0})</option>
            <option value="contacted">Contacted ({counts.contacted ?? 0})</option>
            <option value="resolved">Resolved ({counts.resolved ?? 0})</option>
            <option value="closed">Closed ({counts.closed ?? 0})</option>
          </select>

          <select
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
          >
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading enquiries...
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500 space-y-1">
            <p className="font-bold text-[#1A365D]">No admissions enquiries found</p>
            <p>Incoming leads submitted on /institute#enquiry will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Prospective Student</th>
                  <th className="py-3.5 px-4">Course & Message</th>
                  <th className="py-3.5 px-4">Received</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1A365D]">{item.full_name}</p>
                      <p className="text-xs text-slate-500">{item.email}</p>
                      {item.phone && <p className="text-xs text-slate-400">{item.phone}</p>}
                    </td>
                    <td className="py-3.5 px-4 max-w-md">
                      <p className="text-xs font-bold text-[#00B4D8]">
                        {item.course_title || "General Admissions"}
                      </p>
                      <p className="text-xs text-slate-600 line-clamp-2 mt-0.5">{item.message}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {new Date(item.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-bold capitalize ${
                          STATUS_BADGE[item.status]
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#1A365D] hover:bg-slate-50"
                          title="Update status & notes"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(item)}
                          className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Soft delete enquiry"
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
          <span>{total} matching enquiry record(s)</span>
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

      {/* Update Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[105] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#1A365D]">
                Follow Up: {editing.full_name}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 text-xs space-y-1.5">
              <p className="font-bold text-[#1A365D]">
                {editing.email} {editing.phone ? `· ${editing.phone}` : ""}
              </p>
              <p className="text-[#00B4D8] font-semibold">
                {editing.course_title || "General Admissions"}
              </p>
              <p className="text-slate-700 whitespace-pre-line pt-1">{editing.message}</p>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Status</label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as InquiryStatus)}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">
                  Counselor Notes
                </label>
                <textarea
                  rows={3}
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Internal notes about counseling call or follow-up..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditing(null)}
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
                  {saving ? "Saving..." : "Save Update"}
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
            <h3 className="text-lg font-extrabold text-[#1A365D]">Delete Enquiry?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              This will soft-delete the enquiry from{" "}
              <span className="font-bold text-[#1A365D]">{confirmDelete.full_name}</span>.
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
