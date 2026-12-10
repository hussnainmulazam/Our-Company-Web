"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Edit3,
  Loader2,
  Plus,
  Search,
  Trash2,
  UploadCloud,
  UserCheck,
  X,
} from "lucide-react";
import {
  api,
  ApiError,
  type InstructorPayload,
  type InstructorRecord,
} from "@/lib/api";

interface Props {
  onNotify: (type: "success" | "error", message: string) => void;
}

interface InstructorFormState {
  full_name: string;
  email: string;
  phone: string;
  title: string;
  specialization: string;
  bio: string;
  avatar_url: string;
  is_active: boolean;
}

const INITIAL_FORM: InstructorFormState = {
  full_name: "",
  email: "",
  phone: "",
  title: "",
  specialization: "",
  bio: "",
  avatar_url: "",
  is_active: true,
};

const MAX_THUMB_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_EXT = /\.(jpg|jpeg|png|webp)$/i;

export function InstructorsManager({ onNotify }: Props) {
  const [items, setItems] = useState<InstructorRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InstructorRecord | null>(null);
  const [form, setForm] = useState<InstructorFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<InstructorRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchInstructors = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.institute.admin.listInstructors({
        page,
        pageSize: 10,
        search,
        isActive: activeFilter === "" ? undefined : activeFilter === "true",
        sortBy,
        sortDir,
      });
      setItems(res.data.items);
      setTotal(res.data.total);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to load instructors.");
    } finally {
      setLoading(false);
    }
  }, [activeFilter, onNotify, page, search, sortBy, sortDir]);

  useEffect(() => {
    fetchInstructors();
  }, [fetchInstructors]);

  const openCreateModal = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (inst: InstructorRecord) => {
    setEditing(inst);
    setForm({
      full_name: inst.full_name,
      email: inst.email || "",
      phone: inst.phone || "",
      title: inst.title || "",
      specialization: inst.specialization || "",
      bio: inst.bio || "",
      avatar_url: inst.avatar_url || "",
      is_active: inst.is_active,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleAvatarUpload = async (file: File | null) => {
    if (!file) return;
    if (!ALLOWED_IMAGE_EXT.test(file.name)) {
      setFormError("Only JPG, PNG, and WEBP image files are accepted.");
      return;
    }
    if (file.size > MAX_THUMB_BYTES) {
      setFormError("Image exceeds the 2 MB size limit.");
      return;
    }

    setUploadingAvatar(true);
    setFormError(null);
    try {
      const res = await api.institute.admin.uploadThumbnail(file);
      setForm((prev) => ({ ...prev, avatar_url: res.data.thumbnail_url }));
      onNotify("success", `Uploaded photo '${res.data.filename}'.`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Photo upload failed.";
      setFormError(msg);
      onNotify("error", msg);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (form.full_name.trim().length < 2) {
      setFormError("Instructor full name must be at least 2 characters.");
      return;
    }

    const payload: InstructorPayload = {
      full_name: form.full_name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      title: form.title.trim() || null,
      specialization: form.specialization.trim() || null,
      bio: form.bio.trim() || null,
      avatar_url: form.avatar_url.trim() || null,
      is_active: form.is_active,
    };

    setSaving(true);
    try {
      if (editing) {
        const res = await api.institute.admin.updateInstructor(editing.id, payload);
        onNotify("success", res.message);
      } else {
        const res = await api.institute.admin.createInstructor(payload);
        onNotify("success", res.message);
      }
      setModalOpen(false);
      await fetchInstructors();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to save instructor.";
      setFormError(msg);
      onNotify("error", msg);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (inst: InstructorRecord) => {
    setTogglingId(inst.id);
    try {
      const res = await api.institute.admin.toggleInstructorActive(inst.id);
      setItems((prev) => prev.map((row) => (row.id === inst.id ? res.data : row)));
      onNotify("success", res.message);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to toggle instructor status.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      const res = await api.institute.admin.deleteInstructor(confirmDelete.id);
      onNotify("success", res.message);
      setConfirmDelete(null);
      await fetchInstructors();
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to delete instructor.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1A365D] flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-[#00B4D8]" /> Institute Instructors ({total})
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Manage faculty profiles assigned to AivonTech Institute courses.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1A365D] hover:bg-[#0c1f3a] text-white text-sm font-bold shadow-sm transition-colors self-start md:self-auto"
        >
          <Plus className="w-4 h-4" /> Add Instructor
        </button>
      </div>

      {/* Filters & Sorting */}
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
            placeholder="Search by name, email, title, or specialization..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 text-sm focus:border-[#00B4D8] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter instructors by status"
          value={activeFilter}
          onChange={(e) => {
            setPage(1);
            setActiveFilter(e.target.value as "" | "true" | "false");
          }}
          className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-medium bg-white"
        >
          <option value="">All Statuses</option>
          <option value="true">Active Only</option>
          <option value="false">Inactive Only</option>
        </select>

        <select
          aria-label="Sort instructors"
          value={`${sortBy}:${sortDir}`}
          onChange={(e) => {
            const [col, dir] = e.target.value.split(":");
            setSortBy(col);
            setSortDir(dir as "asc" | "desc");
          }}
          className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-medium bg-white"
        >
          <option value="created_at:desc">Newest First</option>
          <option value="created_at:asc">Oldest First</option>
          <option value="full_name:asc">Name (A-Z)</option>
          <option value="full_name:desc">Name (Z-A)</option>
        </select>
      </div>

      {/* Table / Loading Skeleton / Empty State */}
      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-slate-200 rounded-2xl">
          <p className="text-sm font-semibold text-slate-600">No instructors match the current filters.</p>
          <p className="text-xs text-slate-400 mt-1">
            Add an instructor profile to assign faculty to courses.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-4">Instructor</th>
                <th className="py-3 pr-4">Specialization</th>
                <th className="py-3 pr-4">Contact</th>
                <th className="py-3 pr-4">Courses</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((inst) => (
                <tr key={inst.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-3">
                      {inst.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={inst.avatar_url}
                          alt={inst.full_name}
                          className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[#1A365D]/10 text-[#1A365D] flex items-center justify-center text-xs font-extrabold shrink-0">
                          {inst.full_name
                            .split(" ")
                            .map((p) => p[0])
                            .slice(0, 2)
                            .join("")
                            .toUpperCase()}
                        </div>
                      )}
                      <div>
                        <p className="font-bold text-[#1A365D]">{inst.full_name}</p>
                        <p className="text-xs text-slate-500">{inst.title || "Faculty Member"}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 pr-4 text-slate-600">
                    {inst.specialization || "General Tech"}
                  </td>
                  <td className="py-3.5 pr-4 text-xs text-slate-500">
                    <div>{inst.email || "—"}</div>
                    {inst.phone && <div>{inst.phone}</div>}
                  </td>
                  <td className="py-3.5 pr-4">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#00B4D8]/10 text-[#1A365D] text-xs font-bold">
                      {inst.courses_count} assigned
                    </span>
                  </td>
                  <td className="py-3.5 pr-4">
                    <button
                      type="button"
                      disabled={togglingId === inst.id}
                      onClick={() => handleToggleActive(inst)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                        inst.is_active
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                          : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                      }`}
                    >
                      {togglingId === inst.id && <Loader2 className="w-3 h-3 animate-spin" />}
                      {inst.is_active ? "active" : "inactive"}
                    </button>
                  </td>
                  <td className="py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Edit ${inst.full_name}`}
                        onClick={() => openEditModal(inst)}
                        className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#1A365D] hover:bg-slate-50"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${inst.full_name}`}
                        onClick={() => setConfirmDelete(inst)}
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

      {/* Create / Edit Instructor Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[110] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-[2rem] border border-slate-200 max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xl font-extrabold text-[#1A365D]">
                {editing ? `Edit Instructor: ${editing.full_name}` : "Add New Instructor"}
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
                  <label className="text-xs font-bold uppercase text-slate-500">Full Name *</label>
                  <input
                    required
                    minLength={2}
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    placeholder="Dr. Ayesha Tariq"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Title / Role</label>
                  <input
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Principal AI Architect"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="instructor@aivontech.com"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Phone</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+92 300 0000000"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Specialization</label>
                  <input
                    value={form.specialization}
                    onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                    placeholder="Agentic AI & Distributed Systems"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Status</label>
                  <select
                    value={form.is_active ? "active" : "inactive"}
                    onChange={(e) => setForm({ ...form, is_active: e.target.value === "active" })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Photo Upload */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase text-slate-500">
                  Profile Photo (JPG/PNG/WEBP, max 2 MB)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#1A365D] cursor-pointer">
                    {uploadingAvatar ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UploadCloud className="w-4 h-4 text-[#00B4D8]" />
                    )}
                    {uploadingAvatar ? "Uploading..." : "Upload Photo"}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        handleAvatarUpload(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {form.avatar_url && (
                    <div className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={form.avatar_url}
                        alt="Avatar preview"
                        className="w-9 h-9 rounded-full object-cover border border-slate-200"
                      />
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, avatar_url: "" })}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Bio</label>
                <textarea
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder="Industry experience, engineering leadership, and teaching background..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                />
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
                  disabled={saving || uploadingAvatar}
                  className="px-6 h-10 rounded-xl bg-[#1A365D] hover:bg-[#0c1f3a] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {saving ? "Saving..." : editing ? "Save Changes" : "Create Instructor"}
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
            <h3 className="text-lg font-extrabold text-[#1A365D]">Delete Instructor?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              This will soft-delete <span className="font-bold text-[#1A365D]">{confirmDelete.full_name}</span> and
              unassign them from active courses safely without deleting those courses.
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
