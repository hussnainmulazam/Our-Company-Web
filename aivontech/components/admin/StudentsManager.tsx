"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Download,
  Edit3,
  GraduationCap,
  Loader2,
  Search,
  X,
} from "lucide-react";
import {
  api,
  ApiError,
  type AdminStudentUpdatePayload,
  type StudentProfileRecord,
} from "@/lib/api";

interface Props {
  onNotify: (type: "success" | "error", message: string) => void;
}

export function StudentsManager({ onNotify }: Props) {
  const [students, setStudents] = useState<StudentProfileRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [editing, setEditing] = useState<StudentProfileRecord | null>(null);
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formCity, setFormCity] = useState("");
  const [formEducation, setFormEducation] = useState("");
  const [formActive, setFormActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.institute.admin.listStudents({
        page,
        pageSize: 15,
        search,
        isActive: activeFilter === "" ? undefined : activeFilter === "true",
      });
      setStudents(res.data.items);
      setTotal(res.data.total);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to load students.");
    } finally {
      setLoading(false);
    }
  }, [activeFilter, onNotify, page, search]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const openEditModal = (s: StudentProfileRecord) => {
    setEditing(s);
    setFormName(s.name);
    setFormPhone(s.phone || "");
    setFormCity(s.city || "");
    setFormEducation(s.education || "");
    setFormActive(s.is_active);
  };

  const handleToggleActive = async (s: StudentProfileRecord) => {
    setTogglingId(s.id);
    try {
      const res = await api.institute.admin.updateStudent(s.id, { is_active: !s.is_active });
      setStudents((prev) => prev.map((row) => (row.id === s.id ? res.data : row)));
      onNotify("success", res.message);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to update student status.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const payload: AdminStudentUpdatePayload = {
        name: formName.trim(),
        phone: formPhone.trim() || null,
        city: formCity.trim() || null,
        education: formEducation.trim() || null,
        is_active: formActive,
      };
      const res = await api.institute.admin.updateStudent(editing.id, payload);
      onNotify("success", res.message);
      setEditing(null);
      await fetchStudents();
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to save student.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1A365D] flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-[#00B4D8]" /> Institute Students ({total})
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Search, edit student records, toggle portal access, and export directory to CSV.
          </p>
        </div>

        <a
          href={api.institute.admin.exportStudentsCsvUrl({
            search,
            isActive: activeFilter === "" ? undefined : activeFilter === "true",
          })}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#1A365D] text-sm font-bold self-start md:self-auto"
        >
          <Download className="w-4 h-4 text-[#00B4D8]" /> Export CSV
        </a>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by name, email, code, phone, or city..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 text-sm focus:border-[#00B4D8] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter students by active status"
          value={activeFilter}
          onChange={(e) => {
            setPage(1);
            setActiveFilter(e.target.value as "" | "true" | "false");
          }}
          className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-medium bg-white"
        >
          <option value="">All Students</option>
          <option value="true">Active Only</option>
          <option value="false">Deactivated Only</option>
        </select>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : students.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-slate-200 rounded-2xl">
          <p className="text-sm font-semibold text-slate-600">No students match current filters.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-4">Student</th>
                <th className="py-3 pr-4">Code</th>
                <th className="py-3 pr-4">Location & Contact</th>
                <th className="py-3 pr-4">Courses</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pr-4">
                    <p className="font-bold text-[#1A365D]">{s.name}</p>
                    <p className="text-xs text-slate-500">{s.email}</p>
                  </td>
                  <td className="py-3.5 pr-4 font-mono text-xs font-bold text-[#1A365D]">
                    {s.enrollment_code}
                  </td>
                  <td className="py-3.5 pr-4 text-xs text-slate-600">
                    <div>{s.city || "—"}</div>
                    <div>{s.phone || "—"}</div>
                  </td>
                  <td className="py-3.5 pr-4 text-xs">
                    <span className="font-bold text-[#1A365D]">{s.active_courses_count} active</span>{" "}
                    <span className="text-slate-400">({s.enrollments_count} total)</span>
                  </td>
                  <td className="py-3.5 pr-4">
                    <button
                      type="button"
                      disabled={togglingId === s.id}
                      onClick={() => handleToggleActive(s)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                        s.is_active
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                          : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                      }`}
                    >
                      {togglingId === s.id && <Loader2 className="w-3 h-3 animate-spin" />}
                      {s.is_active ? "active" : "deactivated"}
                    </button>
                  </td>
                  <td className="py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => openEditModal(s)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-[#1A365D] hover:bg-slate-50"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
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

      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[110] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-[2rem] border border-slate-200 max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-[#1A365D]">Edit Student Profile</h3>
                <p className="text-xs text-slate-500">
                  {editing.enrollment_code} · {editing.email}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEditing(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Full Name *</label>
                <input
                  required
                  minLength={2}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Phone</label>
                  <input
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">City</label>
                  <input
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Education</label>
                <input
                  value={formEducation}
                  onChange={(e) => setFormEducation(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#1A365D]">
                <input
                  type="checkbox"
                  checked={formActive}
                  onChange={(e) => setFormActive(e.target.checked)}
                  className="w-4 h-4 accent-[#00B4D8]"
                />
                Student Account Active (can sign into portal)
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditing(null)}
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
                  {saving ? "Saving..." : "Save Student"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
