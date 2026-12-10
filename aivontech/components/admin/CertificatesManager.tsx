"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import {
  api,
  ApiError,
  type CertificateRecord,
  type CourseRecord,
  type EnrollmentRecord,
} from "@/lib/api";

interface Props {
  onNotify: (type: "success" | "error", message: string) => void;
}

export function CertificatesManager({ onNotify }: Props) {
  const [certs, setCerts] = useState<CertificateRecord[]>([]);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [completedEnrollments, setCompletedEnrollments] = useState<EnrollmentRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [revokedFilter, setRevokedFilter] = useState("");

  const [issueOpen, setIssueOpen] = useState(false);
  const [selectedEnrollmentId, setSelectedEnrollmentId] = useState("");
  const [gradeInput, setGradeInput] = useState("");
  const [issueError, setIssueError] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);

  const [revokeTarget, setRevokeTarget] = useState<CertificateRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revoking, setRevoking] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState<CertificateRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCertificates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.institute.admin.listCertificates({
        page,
        pageSize: 12,
        search,
        courseId: courseFilter || undefined,
        isRevoked:
          revokedFilter === "revoked"
            ? true
            : revokedFilter === "active"
              ? false
              : undefined,
      });
      setCerts(res.data.items);
      setTotal(res.data.total);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to load certificates.");
    } finally {
      setLoading(false);
    }
  }, [courseFilter, onNotify, page, revokedFilter, search]);

  const loadLookups = useCallback(async () => {
    try {
      const [coursesRes, enrRes] = await Promise.all([
        api.institute.admin.listCourses({ pageSize: 100 }),
        api.institute.admin.listEnrollments({ pageSize: 100, status: "completed" }),
      ]);
      setCourses(coursesRes.data.items);
      setCompletedEnrollments(enrRes.data.items);
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    fetchCertificates();
  }, [fetchCertificates]);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  const openIssueModal = () => {
    setIssueError(null);
    setGradeInput("");
    setSelectedEnrollmentId(completedEnrollments[0]?.id || "");
    setIssueOpen(true);
  };

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setIssueError(null);
    if (!selectedEnrollmentId) {
      setIssueError("Select a completed student enrollment first.");
      return;
    }

    setIssuing(true);
    try {
      const res = await api.institute.admin.issueCertificate({
        enrollment_id: selectedEnrollmentId,
        grade: gradeInput.trim() || null,
      });
      onNotify("success", res.message || "Certificate issued.");
      setIssueOpen(false);
      await fetchCertificates();
    } catch (err) {
      setIssueError(err instanceof ApiError ? err.message : "Failed to issue certificate.");
    } finally {
      setIssuing(false);
    }
  };

  const handleToggleRevoke = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokeTarget) return;
    setRevoking(true);
    const nextRevoked = !revokeTarget.is_revoked;
    try {
      const res = await api.institute.admin.revokeCertificate(revokeTarget.id, {
        is_revoked: nextRevoked,
        revoked_reason: nextRevoked ? revokeReason.trim() || null : null,
      });
      onNotify("success", res.message || "Certificate status updated.");
      setRevokeTarget(null);
      setRevokeReason("");
      await fetchCertificates();
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to update certificate.");
    } finally {
      setRevoking(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.institute.admin.deleteCertificate(confirmDelete.id);
      onNotify("success", `Certificate ${confirmDelete.certificate_number} deleted safely.`);
      setConfirmDelete(null);
      await fetchCertificates();
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to delete certificate.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1A365D] flex items-center gap-2.5">
            <BadgeCheck className="w-6 h-6 text-[#00B4D8]" /> Certificates
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Issue verifiable completion certificates to graduates with status{" "}
            <span className="font-semibold text-[#1A365D]">completed</span>, copy verify links, or
            revoke credentials if needed.
          </p>
        </div>

        <button
          type="button"
          onClick={openIssueModal}
          className="inline-flex items-center gap-2 px-5 h-10 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-sm font-bold transition-colors"
        >
          <Plus className="w-4 h-4" /> Issue Certificate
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
            placeholder="Search by student name, cert number, or verify code..."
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
            value={revokedFilter}
            onChange={(e) => {
              setRevokedFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
          >
            <option value="">All Standing</option>
            <option value="active">Valid</option>
            <option value="revoked">Revoked</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading certificates...
          </div>
        ) : certs.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500 space-y-1">
            <p className="font-bold text-[#1A365D]">No certificates issued yet</p>
            <p>Mark a student&apos;s enrollment as completed and click &ldquo;Issue Certificate&rdquo;.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Course & Grade</th>
                  <th className="py-3.5 px-4">Codes</th>
                  <th className="py-3.5 px-4">Standing</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {certs.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1A365D]">{c.student_name}</p>
                      <p className="text-xs font-mono text-slate-400">{c.enrollment_code}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#1A365D]">{c.course_title}</p>
                      <p className="text-xs text-slate-500">
                        Issued {new Date(c.issued_at).toLocaleDateString()}
                        {c.grade ? ` · Grade ${c.grade}` : ""}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs">
                      <p className="font-bold text-[#1A365D]">{c.certificate_number}</p>
                      <p className="text-slate-400">{c.verification_code}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      {c.is_revoked ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                          <ShieldAlert className="w-3 h-3" /> Revoked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                          <CheckCircle2 className="w-3 h-3" /> Valid
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            const url = `${window.location.origin}/institute/verify/${c.verification_code}`;
                            await navigator.clipboard?.writeText(url);
                            onNotify("success", "Verification link copied to clipboard.");
                          }}
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#1A365D] hover:bg-slate-50"
                          title="Copy public verify link"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <Link
                          href={`/institute/verify/${encodeURIComponent(c.verification_code)}`}
                          target="_blank"
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#00B4D8] hover:bg-slate-50"
                          title="Open public verification page"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setRevokeTarget(c);
                            setRevokeReason(c.revoked_reason || "");
                          }}
                          className={`px-2.5 h-8 rounded-lg border text-xs font-bold inline-flex items-center gap-1 ${
                            c.is_revoked
                              ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              : "border-amber-200 text-amber-800 hover:bg-amber-50"
                          }`}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {c.is_revoked ? "Reinstate" : "Revoke"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(c)}
                          className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Soft delete certificate"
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
          <span>{total} total certificate(s)</span>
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

      {/* Issue Certificate Modal */}
      {issueOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[105] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#1A365D]">Issue Completion Certificate</h2>
              <button
                type="button"
                onClick={() => setIssueOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {issueError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium px-3.5 py-2.5">
                {issueError}
              </div>
            )}

            <form onSubmit={handleIssue} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">
                  Completed Enrollment *
                </label>
                <select
                  required
                  value={selectedEnrollmentId}
                  onChange={(e) => setSelectedEnrollmentId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
                >
                  <option value="">Select completed student...</option>
                  {completedEnrollments.map((enr) => (
                    <option key={enr.id} value={enr.id}>
                      {enr.student_name} ({enr.enrollment_code}) — {enr.course.title}
                    </option>
                  ))}
                </select>
                {completedEnrollments.length === 0 && (
                  <p className="text-xs text-amber-700 mt-1">
                    No enrollments currently have status &ldquo;completed&rdquo;. Update an
                    enrollment to completed under Enrollments first.
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">
                  Grade Override (optional)
                </label>
                <input
                  value={gradeInput}
                  maxLength={20}
                  onChange={(e) => setGradeInput(e.target.value)}
                  placeholder="Auto-fills from latest graded result if left blank"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={issuing}
                  onClick={() => setIssueOpen(false)}
                  className="px-5 h-10 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={issuing || !selectedEnrollmentId}
                  className="px-6 h-10 rounded-xl bg-[#1A365D] hover:bg-[#0c1f3a] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
                >
                  {issuing && <Loader2 className="w-4 h-4 animate-spin" />}
                  {issuing ? "Issuing..." : "Generate Certificate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Revoke / Reinstate Modal */}
      {revokeTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[105] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 space-y-5 shadow-2xl">
            <h3 className="text-lg font-extrabold text-[#1A365D]">
              {revokeTarget.is_revoked ? "Reinstate Certificate?" : "Revoke Certificate?"}
            </h3>
            <p className="text-sm text-slate-600">
              Credential <strong className="font-mono">{revokeTarget.certificate_number}</strong> for{" "}
              <strong>{revokeTarget.student_name}</strong>.
            </p>

            <form onSubmit={handleToggleRevoke} className="space-y-4">
              {!revokeTarget.is_revoked && (
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">
                    Revocation Reason (optional)
                  </label>
                  <input
                    value={revokeReason}
                    onChange={(e) => setRevokeReason(e.target.value)}
                    placeholder="Reason displayed on public verify lookup..."
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  disabled={revoking}
                  onClick={() => setRevokeTarget(null)}
                  className="px-4 h-10 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={revoking}
                  className={`px-5 h-10 rounded-xl text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60 ${
                    revokeTarget.is_revoked
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-amber-600 hover:bg-amber-700"
                  }`}
                >
                  {revoking && <Loader2 className="w-4 h-4 animate-spin" />}
                  {revokeTarget.is_revoked ? "Confirm Reinstate" : "Confirm Revoke"}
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
            <h3 className="text-lg font-extrabold text-[#1A365D]">Delete Certificate?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              This will soft-delete certificate{" "}
              <span className="font-mono font-bold text-[#1A365D]">
                {confirmDelete.certificate_number}
              </span>{" "}
              issued to {confirmDelete.student_name}.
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
