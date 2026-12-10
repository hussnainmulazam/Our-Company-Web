"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Briefcase,
  FileText,
  Loader2,
  Mail,
  MessageSquare,
  Users,
} from "lucide-react";
import { AdminShell, type CompanyTab } from "@/components/admin/AdminShell";
import { ApplicationsManager } from "@/components/admin/ApplicationsManager";
import { JobsManager } from "@/components/admin/JobsManager";
import {
  api,
  ApiError,
  type AdminOverviewData,
  type ContactRecord,
  type UserPublic,
} from "@/lib/api";

function AdminCompanyPortal({
  user,
  activeTab,
  setActiveTab,
  pushToast,
}: {
  user: UserPublic;
  activeTab: CompanyTab;
  setActiveTab: (tab: CompanyTab) => void;
  pushToast: (type: "success" | "error", message: string) => void;
}) {
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [selectedJobFilter, setSelectedJobFilter] = useState("");
  const [loadingData, setLoadingData] = useState(true);

  const loadOverviewAndAdminData = useCallback(async () => {
    try {
      const [overviewRes, usersRes, contactsRes] = await Promise.all([
        api.admin.overview(),
        api.users.listAll(1, 50),
        api.contact.listAll(1, 50),
      ]);
      setOverview(overviewRes.data);
      setUsers(usersRes.items);
      setContacts(contactsRes.items);
    } catch (err) {
      pushToast(
        "error",
        err instanceof ApiError ? err.message : "Failed to load dashboard overview.",
      );
    } finally {
      setLoadingData(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadOverviewAndAdminData();
  }, [loadOverviewAndAdminData]);

  const handleJumpToJobApplicants = (jobId: string) => {
    setSelectedJobFilter(jobId);
    setActiveTab("applications");
  };

  const appCounts = overview?.applications_by_status ?? {
    pending: 0,
    reviewed: 0,
    shortlisted: 0,
    rejected: 0,
    hired: 0,
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#00B4D8]/10 flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5 text-[#00B4D8]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Job Postings</p>
            <p className="text-2xl font-extrabold text-[#1A365D]">
              {loadingData ? "—" : (overview?.jobs_total ?? 0)}
            </p>
            <p className="text-[11px] text-slate-500">
              {overview?.jobs_by_status?.active ?? 0} active · {overview?.jobs_by_status?.draft ?? 0} draft ·{" "}
              {overview?.jobs_by_status?.closed ?? 0} closed
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#00B4D8]/10 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5 text-[#00B4D8]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Applications</p>
            <p className="text-2xl font-extrabold text-[#1A365D]">
              {loadingData ? "—" : (overview?.applications_total ?? 0)}
            </p>
            <p className="text-[11px] text-slate-500">
              {appCounts.pending ?? 0} pending · {appCounts.shortlisted ?? 0} shortlisted
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#00B4D8]/10 flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5 text-[#00B4D8]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Inquiries</p>
            <p className="text-2xl font-extrabold text-[#1A365D]">
              {loadingData ? "—" : (overview?.contacts_count ?? 0)}
            </p>
            <p className="text-[11px] text-slate-500">
              {overview?.subscribers_count ?? 0} newsletter subscribers
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#00B4D8]/10 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 text-[#00B4D8]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Registered Users</p>
            <p className="text-2xl font-extrabold text-[#1A365D]">
              {loadingData ? "—" : (overview?.users_count ?? 0)}
            </p>
            <p className="text-[11px] text-slate-500">Role-governed accounts</p>
          </div>
        </div>
      </div>

      {/* Per-Status Applications Breakdown Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#1A365D]">
          Applications by Stage
        </span>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["pending", "Pending", "bg-amber-50 text-amber-800 border-amber-200"],
              ["reviewed", "Reviewed", "bg-blue-50 text-blue-800 border-blue-200"],
              ["shortlisted", "Shortlisted", "bg-cyan-50 text-cyan-800 border-cyan-200"],
              ["rejected", "Rejected", "bg-rose-50 text-rose-700 border-rose-200"],
              ["hired", "Hired", "bg-emerald-50 text-emerald-700 border-emerald-200"],
            ] as const
          ).map(([key, label, tone]) => (
            <span
              key={key}
              className={`px-3 py-1 rounded-full border text-xs font-bold ${tone}`}
            >
              {label}: {appCounts[key] ?? 0}
            </span>
          ))}
        </div>
      </div>

      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Per-job Applicant Counts */}
          <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#1A365D] flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-[#00B4D8]" /> Applicants per Job
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab("jobs")}
                className="text-xs font-bold text-[#00B4D8] hover:underline"
              >
                Manage Jobs
              </button>
            </div>
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {(overview?.top_jobs ?? []).map((job) => (
                <div
                  key={job.id}
                  className="rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#1A365D] truncate">{job.title}</p>
                    <p className="text-xs text-slate-500">
                      {job.category} · {job.status} · {job.location}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleJumpToJobApplicants(job.id)}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-[#00B4D8]/10 hover:bg-[#00B4D8]/20 text-xs font-bold text-[#1A365D]"
                  >
                    {job.applications_count ?? 0} applicants · View
                  </button>
                </div>
              ))}
              {(overview?.top_jobs ?? []).length === 0 && (
                <p className="text-sm text-slate-500 font-light">No jobs posted yet.</p>
              )}
            </div>
          </div>

          {/* Inbound Inquiries */}
          <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-[#1A365D] flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#00B4D8]" /> Inbound Inquiries ({contacts.length})
            </h2>
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {contacts.map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-200 p-4 text-sm space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#1A365D] break-all">
                      {c.full_name} ({c.email})
                    </span>
                    <select
                      aria-label={`Status for inquiry from ${c.full_name}`}
                      value={c.status}
                      onChange={async (e) => {
                        const nextStatus = e.target.value as ContactRecord["status"];
                        try {
                          const updated = await api.contact.updateStatus(c.id, nextStatus);
                          setContacts((prev) => prev.map((item) => (item.id === c.id ? updated : item)));
                          pushToast("success", `Updated inquiry status to ${updated.status}.`);
                        } catch (err) {
                          pushToast(
                            "error",
                            err instanceof ApiError ? err.message : "Failed to update inquiry status.",
                          );
                        }
                      }}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold"
                    >
                      <option value="new">new</option>
                      <option value="in_review">in_review</option>
                      <option value="contacted">contacted</option>
                      <option value="closed">closed</option>
                    </select>
                  </div>
                  <p className="text-xs text-slate-600">
                    {c.service_needed} — {c.message}
                  </p>
                </div>
              ))}
              {contacts.length === 0 && (
                <p className="text-sm text-slate-500 font-light">No inquiries found.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "jobs" && (
        <JobsManager
          onNotify={pushToast}
          onDataChanged={loadOverviewAndAdminData}
          onViewApplicants={handleJumpToJobApplicants}
        />
      )}

      {activeTab === "applications" && (
        <ApplicationsManager
          jobs={overview?.top_jobs ?? []}
          initialJobFilter={selectedJobFilter}
          onClearInitialJobFilter={() => setSelectedJobFilter("")}
          onNotify={pushToast}
          onDataChanged={loadOverviewAndAdminData}
        />
      )}

      {activeTab === "users" && (
        <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm space-y-4">
          <h2 className="text-lg font-extrabold text-[#1A365D] flex items-center gap-2">
            <Mail className="w-5 h-5 text-[#00B4D8]" /> User Directory & Role Assignment
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                  <th className="py-3 pr-4">Name</th>
                  <th className="py-3 pr-4">Email</th>
                  <th className="py-3 pr-4">Verified</th>
                  <th className="py-3 pr-4">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4 font-semibold text-[#1A365D]">{u.name}</td>
                    <td className="py-3 pr-4 text-slate-600 break-all">{u.email}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          u.is_verified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {u.is_verified ? "verified" : "pending"}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      {u.role === "student" ? (
                        <span className="px-2.5 py-1 rounded-lg bg-cyan-50 text-cyan-800 text-xs font-bold border border-cyan-200">
                          student
                        </span>
                      ) : (
                        <select
                          aria-label={`Role for ${u.email}`}
                          disabled={u.id === user.id}
                          value={u.role === "admin" ? "admin" : "user"}
                          onChange={async (e) => {
                            const nextRole = e.target.value as "user" | "admin";
                            try {
                              const updated = await api.users.updateRole(u.id, nextRole);
                              setUsers((prev) => prev.map((item) => (item.id === u.id ? updated : item)));
                              pushToast("success", `Updated role for ${updated.email} to ${updated.role}.`);
                            } catch (err) {
                              pushToast(
                                "error",
                                err instanceof ApiError ? err.message : "Failed to update role.",
                              );
                            }
                          }}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold disabled:opacity-60"
                        >
                          <option value="user">user</option>
                          <option value="admin">admin</option>
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlTab = searchParams.get("tab");
  const activeTab: CompanyTab =
    urlTab === "jobs" || urlTab === "applications" || urlTab === "users" || urlTab === "overview"
      ? urlTab
      : "overview";

  const setActiveTab = useCallback(
    (tab: CompanyTab) => {
      router.replace(tab === "overview" ? "/admin" : `/admin?tab=${tab}`, { scroll: false });
    },
    [router],
  );

  return (
    <AdminShell activeSection={activeTab} onSelectCompanyTab={setActiveTab}>
      {({ user, pushToast }) => (
        <AdminCompanyPortal
          user={user}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          pushToast={pushToast}
        />
      )}
    </AdminShell>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[75vh] bg-[#F8FAFC] pt-28 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[#00B4D8] animate-spin" />
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
