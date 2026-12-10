"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  GraduationCap,
  Loader2,
  LogOut,
  MessageSquare,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import {
  api,
  ApiError,
  type ContactRecord,
  type JobApplicationRecord,
  type UserPublic,
} from "@/lib/api";
import { ForcePasswordChangeCard } from "@/components/ForcePasswordChangeCard";
import { Logo } from "@/components/Logo";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [nameInput, setNameInput] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [myContacts, setMyContacts] = useState<ContactRecord[]>([]);
  const [myApps, setMyApps] = useState<JobApplicationRecord[]>([]);

  const [adminContacts, setAdminContacts] = useState<ContactRecord[]>([]);
  const [adminApps, setAdminApps] = useState<JobApplicationRecord[]>([]);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const [me, contactsRes, appsRes] = await Promise.all([
          api.auth.me(),
          api.contact.listMine(),
          api.careers.listMyApplications(),
        ]);
        if (!active) return;
        if (me.role === "student") {
          router.replace("/institute/student");
          return;
        }
        setUser(me);
        setNameInput(me.name);
        setMyContacts(contactsRes.items);
        setMyApps(appsRes.items);

        if (me.role === "admin") {
          const [allContacts, allApps] = await Promise.all([
            api.contact.listAll(),
            api.careers.listAllApplications(),
          ]);
          if (!active) return;
          setAdminContacts(allContacts.items);
          setAdminApps(allApps.items);
        }
      } catch {
        if (active) {
          router.replace("/login?next=/dashboard");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [router]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const updated = await api.users.updateMe({ name: nameInput.trim() });
      setUser(updated);
      setFeedback("Profile updated successfully.");
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Could not update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await api.auth.resendVerification(user.email);
      setFeedback(res.message);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Unable to resend verification email.");
    }
  };

  const handleLogout = async () => {
    await api.auth.logout();
    router.push("/login");
    router.refresh();
  };

  if (loading || !user) {
    return (
      <div className="min-h-[75vh] bg-[#F8FAFC] pt-28 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#00B4D8] animate-spin" />
      </div>
    );
  }

  if (user.must_change_password) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] pt-28 pb-20 px-4 sm:px-6 lg:px-8">
        <ForcePasswordChangeCard
          user={user}
          onPasswordChanged={(updatedUser) => {
            setUser(updatedUser);
            setFeedback("Password updated successfully.");
          }}
          onLogout={handleLogout}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pt-28 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Account Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 shrink-0 rounded-2xl bg-[#1A365D]/5 border border-slate-200 flex items-center justify-center p-2.5">
              <Logo variant="icon" className="w-full h-full" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#1A365D] truncate">
                  {user.name}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#00B4D8]/10 text-[#00B4D8]">
                  {user.role}
                </span>
              </div>
              <p className="text-sm text-slate-500 truncate">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {user.is_verified ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                <CheckCircle2 className="w-4 h-4" /> Verified Account
              </span>
            ) : (
              <button
                type="button"
                onClick={handleResendVerification}
                className="px-4 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold hover:bg-amber-100 transition-colors"
              >
                Verify Email
              </button>
            )}
            {user.role === "admin" && (
              <>
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1A365D] text-white hover:bg-[#0c1f3a] text-xs font-bold transition-colors"
                >
                  <Building2 className="w-4 h-4 text-[#00B4D8]" /> Company Admin
                </Link>
                <Link
                  href="/admin/institute"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00B4D8] text-white hover:bg-cyan-600 text-xs font-bold transition-colors"
                >
                  <GraduationCap className="w-4 h-4" /> Institute Admin
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </div>

        {/* Quick Actions Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            href="/contact"
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-bold text-[#1A365D] hover:border-[#00B4D8] transition-colors shadow-sm"
          >
            <span>Submit Project Inquiry</span>
            <ArrowRight className="w-4 h-4 text-[#00B4D8]" />
          </Link>
          <Link
            href="/careers"
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-bold text-[#1A365D] hover:border-[#00B4D8] transition-colors shadow-sm"
          >
            <span>Explore Open Roles</span>
            <ArrowRight className="w-4 h-4 text-[#00B4D8]" />
          </Link>
          <Link
            href="/services"
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-bold text-[#1A365D] hover:border-[#00B4D8] transition-colors shadow-sm"
          >
            <span>View All Services</span>
            <ArrowRight className="w-4 h-4 text-[#00B4D8]" />
          </Link>
          <Link
            href="/institute/login"
            className="flex items-center justify-between rounded-2xl border border-cyan-200 bg-cyan-50/70 px-5 py-4 text-sm font-bold text-[#1A365D] hover:border-[#00B4D8] transition-colors shadow-sm"
          >
            <span>AivonTech Institute Portal</span>
            <GraduationCap className="w-4 h-4 text-[#00B4D8]" />
          </Link>
        </div>

        {feedback && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {feedback}
          </div>
        )}
        {errorMsg && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Profile & Activity Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Account Profile */}
          <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm flex flex-col justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-[#1A365D] mb-4 flex items-center gap-2">
                <UserIcon className="w-5 h-5 text-[#00B4D8]" /> Account Profile
              </h2>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#00B4D8]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Email Address
                  </label>
                  <input
                    type="email"
                    disabled
                    value={user.email}
                    className="w-full h-11 rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm text-slate-500 cursor-not-allowed"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full h-11 rounded-xl bg-[#1A365D] hover:bg-[#0c1f3a] text-white font-bold text-sm transition-colors disabled:opacity-60"
                >
                  {savingProfile ? "Saving..." : "Save Changes"}
                </button>
              </form>
            </div>
          </div>

          {/* My Inquiries */}
          <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm">
            <h2 className="text-lg font-extrabold text-[#1A365D] mb-4 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#00B4D8]" /> My Inquiries ({myContacts.length})
            </h2>
            {myContacts.length === 0 ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-500 font-light">
                  No project inquiries submitted yet.
                </p>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-[#00B4D8] hover:underline"
                >
                  Start an inquiry <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              <ul className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {myContacts.map((c) => (
                  <li key={c.id} className="rounded-xl border border-slate-200/70 bg-slate-50 p-4 text-sm space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1A365D] truncate">{c.service_needed}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#00B4D8]/10 text-[11px] font-bold uppercase text-[#00B4D8] shrink-0">
                        {c.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{c.message}</p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(c.created_at).toLocaleDateString()}
                      {c.estimated_budget ? ` • ${c.estimated_budget}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* My Applications */}
          <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm">
            <h2 className="text-lg font-extrabold text-[#1A365D] mb-4 flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-[#00B4D8]" /> My Applications ({myApps.length})
            </h2>
            {myApps.length === 0 ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-500 font-light">
                  No career applications submitted yet.
                </p>
                <Link
                  href="/careers"
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-[#00B4D8] hover:underline"
                >
                  Browse open positions <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              <ul className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {myApps.map((app) => (
                  <li key={app.id} className="rounded-xl border border-slate-200/70 bg-slate-50 p-4 text-sm space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1A365D] truncate">{app.resume_filename}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#00B4D8]/10 text-[11px] font-bold uppercase text-[#00B4D8] shrink-0">
                        {app.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Submitted {new Date(app.created_at).toLocaleDateString()}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Admin Panel */}
        {user.role === "admin" && (
          <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-sm space-y-8">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
              <ShieldCheck className="w-6 h-6 text-[#00B4D8]" />
              <h2 className="text-xl font-extrabold text-[#1A365D]">Admin Operations</h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Inbound Inquiries ({adminContacts.length})
                </h3>
                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {adminContacts.map((c) => (
                    <div key={c.id} className="rounded-xl border border-slate-200 p-4 text-sm space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#1A365D] break-all">
                          {c.full_name} ({c.email})
                        </span>
                        <select
                          aria-label={`Status for inquiry from ${c.full_name}`}
                          value={c.status}
                          onChange={async (e) => {
                            const status = e.target.value as ContactRecord["status"];
                            const updated = await api.contact.updateStatus(c.id, status);
                            setAdminContacts((prev) =>
                              prev.map((item) => (item.id === c.id ? updated : item)),
                            );
                          }}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold"
                        >
                          <option value="new">new</option>
                          <option value="in_review">in_review</option>
                          <option value="contacted">contacted</option>
                          <option value="closed">closed</option>
                        </select>
                      </div>
                      <p className="text-xs text-slate-600">{c.service_needed} — {c.message}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Candidate Applications ({adminApps.length})
                </h3>
                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {adminApps.map((app) => (
                    <div key={app.id} className="rounded-xl border border-slate-200 p-4 text-sm space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#1A365D] break-all">
                          {app.first_name} {app.last_name} ({app.email})
                        </span>
                        <select
                          aria-label={`Status for application from ${app.first_name} ${app.last_name}`}
                          value={app.status}
                          onChange={async (e) => {
                            const status = e.target.value as JobApplicationRecord["status"];
                            const updated = await api.careers.updateApplicationStatus(app.id, status);
                            setAdminApps((prev) =>
                              prev.map((item) => (item.id === app.id ? updated : item)),
                            );
                          }}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold"
                        >
                          <option value="pending">Pending</option>
                          <option value="reviewed">Reviewed</option>
                          <option value="shortlisted">Shortlisted</option>
                          <option value="rejected">Rejected</option>
                          <option value="hired">Hired</option>
                        </select>
                      </div>
                      <a
                        href={api.careers.resumeDownloadUrl(app.id)}
                        className="text-xs font-bold text-[#00B4D8] hover:underline"
                      >
                        Download Resume ({app.resume_filename})
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
