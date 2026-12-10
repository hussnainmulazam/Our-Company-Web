"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Edit3,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  api,
  ApiError,
  type CourseRecord,
  type FeeCreatePayload,
  type FeeRecord,
  type FeeStatus,
  type FeeSummaryTotals,
  type FeeUpdatePayload,
  type StudentProfileRecord,
} from "@/lib/api";

interface Props {
  onNotify: (type: "success" | "error", message: string) => void;
}

interface FeeFormState {
  student_id: string;
  course_id: string;
  total_amount: string;
  paid_amount: string;
  currency: string;
  due_date: string;
  payment_method: string;
  reference_number: string;
  notes: string;
}

const INITIAL_FORM: FeeFormState = {
  student_id: "",
  course_id: "",
  total_amount: "",
  paid_amount: "0",
  currency: "PKR",
  due_date: "",
  payment_method: "",
  reference_number: "",
  notes: "",
};

const FEE_BADGE: Record<FeeStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  partial: "bg-blue-50 text-blue-800 border-blue-200",
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

function previewAutoStatus(total: string, paid: string): FeeStatus {
  const t = Number(total) || 0;
  const p = Number(paid) || 0;
  if (p >= t && t > 0) return "paid";
  if (t === 0 && p >= 0 && total !== "") return "paid";
  if (p > 0) return "partial";
  return "pending";
}

export function FeesManager({ onNotify }: Props) {
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [summary, setSummary] = useState<FeeSummaryTotals>({
    total_billed: 0,
    total_collected: 0,
    total_pending: 0,
    counts_by_status: {},
  });
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [students, setStudents] = useState<StudentProfileRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FeeRecord | null>(null);
  const [form, setForm] = useState<FeeFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [paymentTarget, setPaymentTarget] = useState<FeeRecord | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
  const [paymentRef, setPaymentRef] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [recordingPayment, setRecordingPayment] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState<FeeRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchFees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.institute.admin.listFees({
        page,
        pageSize: 12,
        search,
        courseId: courseFilter || undefined,
        status: statusFilter || undefined,
      });
      setFees(res.data.items);
      setSummary(res.data.summary);
      setTotal(res.data.total);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to load fees.");
    } finally {
      setLoading(false);
    }
  }, [courseFilter, onNotify, page, search, statusFilter]);

  useEffect(() => {
    fetchFees();
  }, [fetchFees]);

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
        // Non-fatal
      }
    }
    loadLookups();
    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = () => {
    const firstCourse = courses[0];
    setEditing(null);
    setFormError(null);
    setForm({
      ...INITIAL_FORM,
      student_id: students[0]?.id || "",
      course_id: firstCourse?.id || "",
      total_amount: firstCourse ? String(firstCourse.fee) : "",
    });
    setModalOpen(true);
  };

  const openEditModal = (row: FeeRecord) => {
    setEditing(row);
    setFormError(null);
    setForm({
      student_id: row.student_id,
      course_id: row.course_id,
      total_amount: String(row.total_amount),
      paid_amount: String(row.paid_amount),
      currency: row.currency,
      due_date: row.due_date || "",
      payment_method: row.payment_method || "",
      reference_number: row.reference_number || "",
      notes: row.notes || "",
    });
    setModalOpen(true);
  };

  const openPaymentModal = (row: FeeRecord) => {
    setPaymentTarget(row);
    setPaymentAmount(String(row.pending_amount));
    setPaymentMethod(row.payment_method || "Bank Transfer");
    setPaymentRef("");
    setPaymentNotes("");
    setPaymentError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const totalNum = Number(form.total_amount);
    const paidNum = Number(form.paid_amount || 0);
    if (!Number.isFinite(totalNum) || totalNum < 0 || !Number.isFinite(paidNum) || paidNum < 0) {
      setFormError("Amounts must be zero or positive.");
      return;
    }
    if (paidNum > totalNum) {
      setFormError("Paid amount cannot exceed total fee amount.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const payload: FeeUpdatePayload = {
          total_amount: totalNum,
          paid_amount: paidNum,
          currency: form.currency.trim() || "PKR",
          due_date: form.due_date || null,
          payment_method: form.payment_method.trim() || null,
          reference_number: form.reference_number.trim() || null,
          notes: form.notes.trim() || null,
        };
        const res = await api.institute.admin.updateFee(editing.id, payload);
        onNotify("success", res.message || `Fee updated (${res.data.status}).`);
      } else {
        if (!form.student_id || !form.course_id) {
          setFormError("Select both a student and a course.");
          setSaving(false);
          return;
        }
        const payload: FeeCreatePayload = {
          student_id: form.student_id,
          course_id: form.course_id,
          total_amount: totalNum,
          paid_amount: paidNum,
          currency: form.currency.trim() || "PKR",
          due_date: form.due_date || null,
          payment_method: form.payment_method.trim() || null,
          reference_number: form.reference_number.trim() || null,
          notes: form.notes.trim() || null,
        };
        const res = await api.institute.admin.createFee(payload);
        onNotify("success", res.message || `Fee created (${res.data.status}).`);
      }
      setModalOpen(false);
      await fetchFees();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Failed to save fee record.");
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentTarget) return;
    setPaymentError(null);

    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentError("Payment amount must be greater than zero.");
      return;
    }
    if (amount > paymentTarget.pending_amount) {
      setPaymentError(
        `Payment exceeds remaining balance (${paymentTarget.currency} ${paymentTarget.pending_amount.toLocaleString()}).`,
      );
      return;
    }

    setRecordingPayment(true);
    try {
      const res = await api.institute.admin.recordFeePayment(paymentTarget.id, {
        amount,
        payment_method: paymentMethod.trim() || null,
        reference_number: paymentRef.trim() || null,
        notes: paymentNotes.trim() || null,
      });
      onNotify("success", res.message || `Payment recorded (${res.data.status}).`);
      setPaymentTarget(null);
      await fetchFees();
    } catch (err) {
      setPaymentError(err instanceof ApiError ? err.message : "Failed to record payment.");
    } finally {
      setRecordingPayment(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.institute.admin.deleteFee(confirmDelete.id);
      onNotify("success", `Fee record for ${confirmDelete.student_name} deleted safely.`);
      setConfirmDelete(null);
      await fetchFees();
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to delete fee record.");
    } finally {
      setDeleting(false);
    }
  };

  const computedPreview = previewAutoStatus(form.total_amount, form.paid_amount);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1A365D] flex items-center gap-2.5">
            <CreditCard className="w-6 h-6 text-[#00B4D8]" /> Fees & Payments
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Issue course invoices and record installment payments. Status (Pending / Partial / Paid)
            is automatically calculated on the backend.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 h-10 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-sm font-bold transition-colors"
        >
          <Plus className="w-4 h-4" /> Create Fee Invoice
        </button>
      </div>

      {/* Real DB Totals */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Billed</p>
          <p className="text-2xl font-extrabold text-[#1A365D] mt-1">
            PKR {summary.total_billed.toLocaleString()}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Collected</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">
            PKR {summary.total_collected.toLocaleString()}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Pending Balance
          </p>
          <p className="text-2xl font-extrabold text-amber-700 mt-1">
            PKR {summary.total_pending.toLocaleString()}
          </p>
        </div>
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
            placeholder="Search by student, enrollment code, or payment ref..."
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
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending ({summary.counts_by_status.pending ?? 0})</option>
            <option value="partial">Partial ({summary.counts_by_status.partial ?? 0})</option>
            <option value="paid">Paid ({summary.counts_by_status.paid ?? 0})</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading fee ledger...
          </div>
        ) : fees.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500 space-y-1">
            <p className="font-bold text-[#1A365D]">No fee records found</p>
            <p>Click &ldquo;Create Fee Invoice&rdquo; to bill an enrolled student.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Course</th>
                  <th className="py-3.5 px-4">Total / Paid</th>
                  <th className="py-3.5 px-4">Pending</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fees.map((fee) => (
                  <tr key={fee.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[#1A365D]">{fee.student_name}</p>
                      <p className="text-xs font-mono text-slate-400">{fee.enrollment_code}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#1A365D]">{fee.course_title}</p>
                      {fee.reference_number && (
                        <p className="text-xs text-slate-400">Ref: {fee.reference_number}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#1A365D]">
                        {fee.currency} {fee.total_amount.toLocaleString()}
                      </p>
                      <p className="text-xs text-emerald-700 font-medium">
                        Paid {fee.currency} {fee.paid_amount.toLocaleString()}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#1A365D]">
                      {fee.currency} {fee.pending_amount.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full border text-xs font-bold capitalize ${
                          FEE_BADGE[fee.status]
                        }`}
                      >
                        {fee.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {fee.pending_amount > 0 ? (
                          <button
                            type="button"
                            onClick={() => openPaymentModal(fee)}
                            className="px-2.5 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                            title="Record installment payment"
                          >
                            <Banknote className="w-3.5 h-3.5" /> Pay
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 px-2">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Settled
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(fee)}
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#1A365D] hover:bg-slate-50"
                          title="Edit fee invoice"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(fee)}
                          className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Soft delete fee invoice"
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
          <span>{total} total invoice(s)</span>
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

      {/* Create / Edit Fee Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[105] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#1A365D]">
                {editing ? "Edit Fee Invoice" : "Create Fee Invoice"}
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
                    onChange={(e) => {
                      const c = courses.find((item) => item.id === e.target.value);
                      setForm({
                        ...form,
                        course_id: e.target.value,
                        total_amount: c ? String(c.fee) : form.total_amount,
                      });
                    }}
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">
                    Total Amount *
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.total_amount}
                    onChange={(e) => setForm({ ...form, total_amount: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Paid Amount</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.paid_amount}
                    onChange={(e) => setForm({ ...form, paid_amount: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Currency</label>
                  <input
                    value={form.currency}
                    maxLength={10}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-slate-600">
                  Server-calculated fee status from Total &amp; Paid amounts:
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full border font-bold capitalize ${
                    FEE_BADGE[computedPreview]
                  }`}
                >
                  {computedPreview}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Due Date</label>
                  <input
                    type="date"
                    value={form.due_date}
                    onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Method</label>
                  <input
                    value={form.payment_method}
                    onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                    placeholder="Bank / Cash / Card"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Reference #</label>
                  <input
                    value={form.reference_number}
                    onChange={(e) => setForm({ ...form, reference_number: e.target.value })}
                    placeholder="TX-001"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
                  {saving ? "Saving..." : editing ? "Save Invoice" : "Create Invoice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Installment Payment Modal */}
      {paymentTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[105] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#1A365D]">Record Payment</h2>
              <button
                type="button"
                onClick={() => setPaymentTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 text-xs space-y-1">
              <p className="font-bold text-[#1A365D]">
                {paymentTarget.student_name} · {paymentTarget.course_title}
              </p>
              <p className="text-slate-600">
                Remaining Balance:{" "}
                <strong className="text-[#1A365D]">
                  {paymentTarget.currency} {paymentTarget.pending_amount.toLocaleString()}
                </strong>
              </p>
            </div>

            {paymentError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium px-3.5 py-2.5">
                {paymentError}
              </div>
            )}

            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">
                  Payment Amount ({paymentTarget.currency}) *
                </label>
                <input
                  required
                  type="number"
                  min="1"
                  step="0.01"
                  max={paymentTarget.pending_amount}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Method</label>
                  <input
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Reference #</label>
                  <input
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="TX-2026-01"
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Note</label>
                <input
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  placeholder="Optional receipt remark..."
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={recordingPayment}
                  onClick={() => setPaymentTarget(null)}
                  className="px-4 h-10 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recordingPayment}
                  className="px-5 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60"
                >
                  {recordingPayment && <Loader2 className="w-4 h-4 animate-spin" />}
                  {recordingPayment ? "Recording..." : "Save Payment"}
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
            <h3 className="text-lg font-extrabold text-[#1A365D]">Delete Fee Invoice?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              This will soft-delete the invoice for{" "}
              <span className="font-bold text-[#1A365D]">{confirmDelete.student_name}</span> (
              {confirmDelete.course_title}).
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
