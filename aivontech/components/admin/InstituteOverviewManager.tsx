"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  ClipboardList,
  CreditCard,
  GraduationCap,
  Loader2,
  MessageSquare,
  RefreshCw,
  Users,
} from "lucide-react";
import { api, ApiError, type InstituteOverviewData } from "@/lib/api";

interface Props {
  onNotify: (type: "success" | "error", message: string) => void;
}

export function InstituteOverviewManager({ onNotify }: Props) {
  const [overview, setOverview] = useState<InstituteOverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.institute.admin.getOverview();
      setOverview(res.data);
    } catch (err) {
      onNotify("error", err instanceof ApiError ? err.message : "Failed to load institute metrics.");
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading || !overview) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-slate-500 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-[#00B4D8]" /> Loading institute metrics...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1A365D] flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-[#00B4D8]" /> AivonTech Institute Overview
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Live operational metrics, enrollment funnel counts per status, fee balances, and
            course seat utilization.
          </p>
        </div>

        <button
          type="button"
          onClick={loadOverview}
          className="inline-flex items-center gap-2 px-4 h-10 rounded-xl border border-slate-200 bg-white text-sm font-bold text-[#1A365D] hover:border-[#00B4D8]"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Required Top KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-400">Total Students</span>
            <GraduationCap className="w-5 h-5 text-[#00B4D8]" />
          </div>
          <p className="text-3xl font-extrabold text-[#1A365D]">{overview.total_students}</p>
          <p className="text-xs text-slate-500">{overview.active_students} active accounts</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-400">Active Courses</span>
            <BookOpen className="w-5 h-5 text-[#00B4D8]" />
          </div>
          <p className="text-3xl font-extrabold text-[#1A365D]">{overview.active_courses}</p>
          <p className="text-xs text-slate-500">
            of {overview.total_courses} total courses · {overview.active_batches} active batches
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-400">Active Enrollments</span>
            <Users className="w-5 h-5 text-emerald-600" />
          </div>
          <p className="text-3xl font-extrabold text-[#1A365D]">{overview.active_enrollments}</p>
          <p className="text-xs text-slate-500">
            {overview.completed_enrollments} completed · {overview.total_enrollments} total
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-400">New Applications</span>
            <ClipboardList className="w-5 h-5 text-amber-600" />
          </div>
          <p className="text-3xl font-extrabold text-amber-700">{overview.new_applications}</p>
          <Link
            href="/admin/institute/enrollments"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#00B4D8] hover:underline"
          >
            Review pending applications <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-400">Fees Pending</span>
            <CreditCard className="w-5 h-5 text-rose-600" />
          </div>
          <p className="text-3xl font-extrabold text-[#1A365D]">
            PKR {overview.fees_pending.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500">
            Collected PKR {overview.fees_collected.toLocaleString()} / PKR{" "}
            {overview.fees_billed.toLocaleString()}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-400">
              Enquiries &amp; Credentials
            </span>
            <MessageSquare className="w-5 h-5 text-[#00B4D8]" />
          </div>
          <p className="text-3xl font-extrabold text-[#1A365D]">{overview.pending_inquiries}</p>
          <p className="text-xs text-slate-500 flex items-center justify-between">
            <span>New enquiries ({overview.total_inquiries} total)</span>
            <span className="inline-flex items-center gap-1 font-bold text-[#1A365D]">
              <Award className="w-3.5 h-3.5 text-[#00B4D8]" /> {overview.certificates_issued} certs
            </span>
          </p>
        </div>
      </section>

      {/* Counts Per Status */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#1A365D]">
            Enrollments by Status
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            {(["applied", "approved", "active", "completed", "dropped"] as const).map((st) => (
              <div key={st} className="rounded-xl bg-slate-50 p-3">
                <p className="capitalize text-slate-500 font-semibold">{st}</p>
                <p className="text-lg font-extrabold text-[#1A365D]">
                  {overview.enrollments_by_status[st] ?? 0}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#1A365D]">
            Courses by Status
          </h2>
          <div className="grid grid-cols-3 gap-2 text-xs">
            {(["active", "draft", "inactive"] as const).map((st) => (
              <div key={st} className="rounded-xl bg-slate-50 p-3">
                <p className="capitalize text-slate-500 font-semibold">{st}</p>
                <p className="text-lg font-extrabold text-[#1A365D]">
                  {overview.courses_by_status[st] ?? 0}
                </p>
              </div>
            ))}
          </div>
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 pt-2">
            Instructors
          </h3>
          <p className="text-sm font-bold text-[#1A365D]">
            {overview.total_instructors} active/registered instructor(s)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#1A365D]">
            Fees &amp; Enquiries by Status
          </h2>
          <div className="grid grid-cols-3 gap-2 text-xs">
            {(["pending", "partial", "paid"] as const).map((st) => (
              <div key={st} className="rounded-xl bg-slate-50 p-3">
                <p className="capitalize text-slate-500 font-semibold">Fee {st}</p>
                <p className="text-lg font-extrabold text-[#1A365D]">
                  {overview.fees_by_status[st] ?? 0}
                </p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-1.5 text-[11px] pt-1">
            {(["new", "contacted", "resolved", "closed"] as const).map((st) => (
              <div key={st} className="rounded-lg bg-slate-50 px-2 py-1.5 text-center">
                <p className="capitalize text-slate-400">{st}</p>
                <p className="font-extrabold text-[#1A365D]">
                  {overview.inquiries_by_status[st] ?? 0}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Per Course & Per Status Breakdown Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#1A365D]">
              Enrollments per Course &amp; Status
            </h2>
            <p className="text-xs text-slate-500">
              Real-time seat capacity and enrollment distribution across each course.
            </p>
          </div>
          <Link
            href="/admin/institute/courses"
            className="text-xs font-bold text-[#00B4D8] hover:underline"
          >
            Manage Courses
          </Link>
        </div>

        {overview.enrollments_per_course.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No courses created yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">Course</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Seats Left</th>
                  <th className="py-3 px-3">Applied</th>
                  <th className="py-3 px-3">Approved</th>
                  <th className="py-3 px-3">Active</th>
                  <th className="py-3 px-3">Completed</th>
                  <th className="py-3 px-3">Dropped</th>
                  <th className="py-3 px-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.enrollments_per_course.map((row) => (
                  <tr key={row.course_id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-[#1A365D]">{row.course_title}</td>
                    <td className="py-3 px-3 capitalize text-xs font-semibold text-slate-600">
                      {row.course_status}
                    </td>
                    <td className="py-3 px-3 text-slate-700 font-medium">
                      {row.seats_left} / {row.total_seats}
                    </td>
                    <td className="py-3 px-3 text-amber-700 font-semibold">{row.applied_count}</td>
                    <td className="py-3 px-3 text-blue-700 font-semibold">{row.approved_count}</td>
                    <td className="py-3 px-3 text-emerald-700 font-bold">{row.active_count}</td>
                    <td className="py-3 px-3 text-cyan-800 font-semibold">{row.completed_count}</td>
                    <td className="py-3 px-3 text-slate-500">{row.dropped_count}</td>
                    <td className="py-3 px-4 text-right font-extrabold text-[#1A365D]">
                      {row.total_enrollments}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
