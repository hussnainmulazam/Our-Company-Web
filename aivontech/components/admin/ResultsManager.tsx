"use client";

import { useCallback, useEffect, useState } from "react";
import { Award, Edit3, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import {
  api,
  ApiError,
  type AssessmentType,
  type CourseRecord,
  type ResultCreatePayload,
  type ResultRecord,
  type ResultUpdatePayload,
  type StudentProfileRecord,
} from "@/lib/api";

interface Props {
  onNotify: (type: "success" | "error", message: string) => void;
}

interface ResultFormState {
  student_id: string;
  course_id: string;
  assessment_title: string;
  assessment_type: AssessmentType;
  marks_obtained: string;
  max_marks: string;
  grade: string;
  remarks: string;
}

const INITIAL_FORM: ResultFormState = {
  student_id: "",
  course_id: "",
  assessment_title: "",
  assessment_type: "exam",
  marks_obtained: "",
  max_marks: "100",
  grade: "",
  remarks: "",
};

const ASSESSMENT_TYPES: AssessmentType[] = [
  "quiz",
  "assignment",
  "midterm",
  "final",
  "project",
  "exam",
];

export function ResultsManager({ onNotify }: Props) {
  const [results, setResults] = useState<ResultRecord[]>([]);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [students, setStudents] = useState<StudentProfileRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ResultRecord | null>(null);
  const [form, setForm] = useState<ResultFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState<ResultRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchResults = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.institute.admin.listResults({
        page,
        pageSize: 12,
        search,
        courseId: courseFilter || undefined,
        assessmentType: typeFilter || undefined,
      });
      setResults(res.data.items);
      setTotal(res.data.total);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to load results.");
    } finally {
      setLoading(false);
    }
  }, [courseFilter, onNotify, page, search, typeFilter]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  useEffect(() => {
    let active = true;
    async function loadLookups() {
      try {
        const [coursesRes, studentsRes] = await Promise.all([
          api.institute.admin.listCourses({ pageSize: 100 }),
          api.institute.admin.listStudents({ pageSize: 100 }),
        ]);
        if (!active) return;
        setCourses(coursesRes.data.items);
        setStudents(studentsRes.data.items);
      } catch {
        // Non-fatal; listResults toast covers access errors
      }
    }
    loadLookups();
    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      ...INITIAL_FORM,
      student_id: students[0]?.id || "",
      course_id: courses[0]?.id || "",
    });
    setModalOpen(true);
  };

  const openEditModal = (row: ResultRecord) => {
    setEditing(row);
    setFormError(null);
    setForm({
      student_id: row.student_id,
      course_id: row.course_id,
      assessment_title: row.assessment_title,
      assessment_type: row.assessment_type,
      marks_obtained: String(row.marks_obtained),
      max_marks: String(row.max_marks),
      grade: row.grade || "",
      remarks: row.remarks || "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const marks = Number(form.marks_obtained);
    const maxMarks = Number(form.max_marks);
    if (!Number.isFinite(marks) || marks < 0 || !Number.isFinite(maxMarks) || maxMarks <= 0) {
      setFormError("Marks must be non-negative and maximum marks must be greater than 0.");
      return;
    }
    if (marks > maxMarks) {
      setFormError("Marks obtained cannot exceed maximum marks.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const payload: ResultUpdatePayload = {
          assessment_title: form.assessment_title.trim(),
          assessment_type: form.assessment_type,
          marks_obtained: marks,
          max_marks: maxMarks,
          grade: form.grade.trim() || null,
          remarks: form.remarks.trim() || null,
        };
        const res = await api.institute.admin.updateResult(editing.id, payload);
        onNotify("success", res.message || "Result updated.");
      } else {
        if (!form.student_id || !form.course_id) {
          setFormError("Please select both a student and a course.");
          setSaving(false);
          return;
        }
        const payload: ResultCreatePayload = {
          student_id: form.student_id,
          course_id: form.course_id,
          assessment_title: form.assessment_title.trim(),
          assessment_type: form.assessment_type,
          marks_obtained: marks,
          max_marks: maxMarks,
          grade: form.grade.trim() || null,
          remarks: form.remarks.trim() || null,
        };
        const res = await api.institute.admin.createResult(payload);
        onNotify("success", res.message || "Result recorded.");
      }
      setModalOpen(false);
      await fetchResults();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Failed to save result.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.institute.admin.deleteResult(confirmDelete.id);
      onNotify("success", `Result '${confirmDelete.assessment_title}' deleted safely.`);
      setConfirmDelete(null);
      await fetchResults();
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to delete result.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1A365D] flex items-center gap-2.5">
            <Award className="w-6 h-6 text-[#00B4D8]" /> Results & Marks
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Record graded assessments, scores, and automatic percentage/grade calculations per student.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 h-10 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-sm font-bold transition-colors"
        >
          <Plus className="w-4 h-4" /> Add Result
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
            placeholder="Search by assessment, student name, or code..."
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
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white capitalize"
          >
            <option value="">All Types</option>
            {ASSESSMENT_TYPES.map((t) => (
              <option key={t} value={t} className="capitalize">
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading results...
          </div>
        ) : results.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500 space-y-1">
            <p className="font-bold text-[#1A365D]">No assessment results found</p>
            <p>Click &ldquo;Add Result&rdquo; to evaluate a student&apos;s exam or project.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Course & Assessment</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Score</th>
                  <th className="py-3.5 px-4">Grade</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1A365D]">{r.student_name}</p>
                      <p className="text-xs font-mono text-slate-400">{r.enrollment_code}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1A365D]">{r.assessment_title}</p>
                      <p className="text-xs text-slate-500">{r.course_title}</p>
                    </td>
                    <td className="py-3.5 px-4 capitalize text-slate-600">{r.assessment_type}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1A365D]">
                        {r.marks_obtained} / {r.max_marks}
                      </p>
                      <p className="text-xs text-slate-400">{r.percentage}%</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex px-2.5 py-1 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-800 text-xs font-extrabold">
                        {r.grade || "—"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(r)}
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#1A365D] hover:bg-slate-50"
                          title="Edit result"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(r)}
                          className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Soft delete result"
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
          <span>{total} total record(s)</span>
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
                {editing ? "Edit Assessment Result" : "Record Assessment Result"}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Student *</label>
                  <select
                    disabled={!!editing}
                    required
                    value={form.student_id}
                    onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white disabled:bg-slate-50"
                  >
                    <option value="">Select student...</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.enrollment_code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Course *</label>
                  <select
                    disabled={!!editing}
                    required
                    value={form.course_id}
                    onChange={(e) => setForm({ ...form, course_id: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white disabled:bg-slate-50"
                  >
                    <option value="">Select course...</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">
                    Assessment Title *
                  </label>
                  <input
                    required
                    minLength={2}
                    value={form.assessment_title}
                    onChange={(e) => setForm({ ...form, assessment_title: e.target.value })}
                    placeholder="e.g. Midterm Practical Exam"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Type</label>
                  <select
                    value={form.assessment_type}
                    onChange={(e) =>
                      setForm({ ...form, assessment_type: e.target.value as AssessmentType })
                    }
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white capitalize"
                  >
                    {ASSESSMENT_TYPES.map((t) => (
                      <option key={t} value={t} className="capitalize">
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">
                    Marks Obtained *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.marks_obtained}
                    onChange={(e) => setForm({ ...form, marks_obtained: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Max Marks *</label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.max_marks}
                    onChange={(e) => setForm({ ...form, max_marks: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">
                    Grade (optional)
                  </label>
                  <input
                    value={form.grade}
                    onChange={(e) => setForm({ ...form, grade: e.target.value })}
                    placeholder="Auto if empty"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Remarks</label>
                <textarea
                  rows={2}
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                />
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
                  {saving ? "Saving..." : editing ? "Save Changes" : "Record Result"}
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
            <h3 className="text-lg font-extrabold text-[#1A365D]">Delete Result?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              This will soft-delete{" "}
              <span className="font-bold text-[#1A365D]">{confirmDelete.assessment_title}</span>{" "}
              for {confirmDelete.student_name}.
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
