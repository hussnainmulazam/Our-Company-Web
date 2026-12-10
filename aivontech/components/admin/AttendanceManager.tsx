"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarCheck, CheckCircle2, Loader2, Save, Users } from "lucide-react";
import {
  api,
  ApiError,
  type AttendanceRecord,
  type AttendanceSheetRow,
  type AttendanceStatus,
  type BatchRecord,
} from "@/lib/api";

interface Props {
  onNotify: (type: "success" | "error", message: string) => void;
}

interface DraftRow {
  student_id: string;
  enrollment_id: string;
  enrollment_code: string;
  student_name: string;
  student_email: string;
  status: AttendanceStatus;
  remarks: string;
  was_marked: boolean;
}

const STATUS_STYLE: Record<AttendanceStatus, string> = {
  present: "bg-emerald-600 text-white border-emerald-600",
  late: "bg-amber-500 text-white border-amber-500",
  absent: "bg-rose-600 text-white border-rose-600",
  excused: "bg-sky-600 text-white border-sky-600",
};

const HISTORY_BADGE: Record<AttendanceStatus, string> = {
  present: "bg-emerald-50 text-emerald-700 border-emerald-200",
  late: "bg-amber-50 text-amber-800 border-amber-200",
  absent: "bg-rose-50 text-rose-700 border-rose-200",
  excused: "bg-sky-50 text-sky-700 border-sky-200",
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function AttendanceManager({ onNotify }: Props) {
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(todayIso);

  const [sheetMeta, setSheetMeta] = useState<{ batch_name: string; course_title: string } | null>(null);
  const [draftRows, setDraftRows] = useState<DraftRow[]>([]);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [savingSheet, setSavingSheet] = useState(false);

  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [historyStatus, setHistoryStatus] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadBatches() {
      try {
        const res = await api.institute.admin.listBatches({ pageSize: 100 });
        if (!active) return;
        setBatches(res.data.items);
        if (res.data.items.length > 0) {
          setSelectedBatchId((prev) => prev || res.data.items[0].id);
        }
      } catch (err) {
        if (active) {
          onNotify("error", err instanceof ApiError ? err.message : "Failed to load batches.");
        }
      }
    }
    loadBatches();
    return () => {
      active = false;
    };
  }, [onNotify]);

  const fetchSheet = useCallback(async () => {
    if (!selectedBatchId || !attendanceDate) {
      setDraftRows([]);
      setSheetMeta(null);
      return;
    }
    setLoadingSheet(true);
    try {
      const res = await api.institute.admin.getAttendanceSheet(selectedBatchId, attendanceDate);
      setSheetMeta({ batch_name: res.data.batch_name, course_title: res.data.course_title });
      setDraftRows(
        res.data.rows.map((row: AttendanceSheetRow) => ({
          student_id: row.student_id,
          enrollment_id: row.enrollment_id,
          enrollment_code: row.enrollment_code,
          student_name: row.student_name,
          student_email: row.student_email,
          status: row.status || "present",
          remarks: row.remarks || "",
          was_marked: row.status !== null,
        })),
      );
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to load attendance sheet.");
      setDraftRows([]);
    } finally {
      setLoadingSheet(false);
    }
  }, [attendanceDate, onNotify, selectedBatchId]);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await api.institute.admin.listAttendance({
        page: historyPage,
        pageSize: 12,
        batchId: selectedBatchId || undefined,
        status: historyStatus || undefined,
      });
      setHistory(res.data.items);
      setHistoryTotalPages(res.data.total_pages);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to load attendance logs.");
    } finally {
      setLoadingHistory(false);
    }
  }, [historyPage, historyStatus, onNotify, selectedBatchId]);

  useEffect(() => {
    fetchSheet();
  }, [fetchSheet]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const updateRowStatus = (studentId: string, status: AttendanceStatus) => {
    setDraftRows((prev) =>
      prev.map((row) => (row.student_id === studentId ? { ...row, status } : row)),
    );
  };

  const updateRowRemarks = (studentId: string, remarks: string) => {
    setDraftRows((prev) =>
      prev.map((row) => (row.student_id === studentId ? { ...row, remarks } : row)),
    );
  };

  const markAll = (status: AttendanceStatus) => {
    setDraftRows((prev) => prev.map((row) => ({ ...row, status })));
  };

  const handleSaveSheet = async () => {
    if (!selectedBatchId || draftRows.length === 0) return;
    setSavingSheet(true);
    try {
      const res = await api.institute.admin.markAttendanceBulk({
        batch_id: selectedBatchId,
        attendance_date: attendanceDate,
        entries: draftRows.map((r) => ({
          student_id: r.student_id,
          status: r.status,
          remarks: r.remarks.trim() || null,
        })),
      });
      onNotify("success", res.message || `Saved attendance for ${draftRows.length} student(s).`);
      await Promise.all([fetchSheet(), fetchHistory()]);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to save attendance.");
    } finally {
      setSavingSheet(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#1A365D] flex items-center gap-2.5">
          <CalendarCheck className="w-6 h-6 text-[#00B4D8]" /> Batch Attendance
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Select a cohort batch and date to mark attendance for enrolled students. Re-saving updates
          the same date cleanly without duplicates.
        </p>
      </div>

      {/* Sheet Selector Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-slate-500">Batch Cohort</label>
            <select
              value={selectedBatchId}
              onChange={(e) => {
                setSelectedBatchId(e.target.value);
                setHistoryPage(1);
              }}
              className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white"
            >
              <option value="">Select a batch...</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} — {b.course_title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-slate-500">Attendance Date</label>
            <input
              type="date"
              value={attendanceDate}
              onChange={(e) => setAttendanceDate(e.target.value)}
              className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 justify-start md:justify-end">
            <button
              type="button"
              disabled={draftRows.length === 0 || savingSheet}
              onClick={() => markAll("present")}
              className="h-10 px-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100 disabled:opacity-50"
            >
              Mark All Present
            </button>
            <button
              type="button"
              disabled={draftRows.length === 0 || savingSheet}
              onClick={handleSaveSheet}
              className="h-10 px-5 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50 transition-colors"
            >
              {savingSheet ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {savingSheet ? "Saving..." : "Save Sheet"}
            </button>
          </div>
        </div>

        {sheetMeta && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
            <span>
              <strong className="text-[#1A365D]">{sheetMeta.batch_name}</strong> ·{" "}
              {sheetMeta.course_title}
            </span>
            <span className="font-semibold text-[#1A365D]">{draftRows.length} roster student(s)</span>
          </div>
        )}

        {loadingSheet ? (
          <div className="py-10 text-center text-slate-500 text-sm flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading batch roster...
          </div>
        ) : !selectedBatchId ? (
          <div className="py-10 text-center text-slate-500 text-sm">
            Create or select an active batch above to mark attendance.
          </div>
        ) : draftRows.length === 0 ? (
          <div className="py-10 text-center text-slate-500 text-sm space-y-1">
            <Users className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="font-semibold text-[#1A365D]">No assigned students in this batch yet.</p>
            <p className="text-xs">Approve enrollments and assign students to this batch first.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-100 text-xs font-bold uppercase text-slate-400">
                <tr>
                  <th className="py-3 pr-4">Student</th>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Attendance Status</th>
                  <th className="py-3 pl-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {draftRows.map((row) => (
                  <tr key={row.student_id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-[#1A365D]">{row.student_name}</p>
                        {row.was_marked && (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                            aria-label="Previously marked"
                          />
                        )}
                      </div>
                      <p className="text-xs text-slate-400">{row.student_email}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                      {row.enrollment_code}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {(["present", "late", "absent", "excused"] as AttendanceStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => updateRowStatus(row.student_id, st)}
                            className={`px-2.5 py-1 rounded-lg border text-xs font-bold capitalize transition-colors ${
                              row.status === st
                                ? STATUS_STYLE[st]
                                : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 pl-4 min-w-[200px]">
                      <input
                        value={row.remarks}
                        onChange={(e) => updateRowRemarks(row.student_id, e.target.value)}
                        placeholder="Optional note..."
                        className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Historical Log Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-[#1A365D]">Recorded Attendance Logs</h2>
          <select
            value={historyStatus}
            onChange={(e) => {
              setHistoryStatus(e.target.value);
              setHistoryPage(1);
            }}
            className="h-9 rounded-xl border border-slate-200 px-3 text-xs bg-white"
          >
            <option value="">All Statuses</option>
            <option value="present">Present</option>
            <option value="late">Late</option>
            <option value="absent">Absent</option>
            <option value="excused">Excused</option>
          </select>
        </div>

        {loadingHistory ? (
          <div className="py-8 text-center text-sm text-slate-500">Loading attendance logs...</div>
        ) : history.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">No attendance logs found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-100 text-xs font-bold uppercase text-slate-400">
                <tr>
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Batch / Course</th>
                  <th className="py-3 px-4">Remarks</th>
                  <th className="py-3 pl-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-3 pr-4 font-semibold text-[#1A365D]">{rec.attendance_date}</td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#1A365D]">{rec.student_name}</p>
                      <p className="text-xs font-mono text-slate-400">{rec.enrollment_code}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-700">{rec.batch_name}</p>
                      <p className="text-xs text-slate-400">{rec.course_title}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-500">{rec.remarks || "—"}</td>
                    <td className="py-3 pl-4 text-right">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full border text-xs font-bold capitalize ${
                          HISTORY_BADGE[rec.status]
                        }`}
                      >
                        {rec.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {historyTotalPages > 1 && (
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={historyPage <= 1}
              onClick={() => setHistoryPage((p) => p - 1)}
              className="px-3 h-8 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-40"
            >
              Prev
            </button>
            <span className="text-xs text-slate-500">
              Page {historyPage} / {historyTotalPages}
            </span>
            <button
              type="button"
              disabled={historyPage >= historyTotalPages}
              onClick={() => setHistoryPage((p) => p + 1)}
              className="px-3 h-8 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
