"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import {
  DashboardWorkspaceShell,
  type WorkspaceNavGroup,
} from "@/components/DashboardWorkspaceShell";
import { ForcePasswordChangeCard } from "@/components/ForcePasswordChangeCard";
import {
  api,
  ApiError,
  type ContactRecord,
  type JobApplicationRecord,
  type UserPublic,
} from "@/lib/api";

type UserTab = "overview" | "inquiries" | "applications" | "profile";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<UserTab>("overview");
  const [nameInput, setNameInput] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [myContacts, setMyContacts] = useState<ContactRecord[]>([]);
  const [myApps, setMyApps] = useState<JobApplicationRecord[]>([]);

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

  const handleLogout = useCallback(async () => {
    await api.auth.logout();
    router.push("/login");
    router.refresh();
  }, [router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#00B4D8] animate-spin" />
      </div>
    );
  }

  if (user.must_change_password) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="w-full max-w-lg">
          <ForcePasswordChangeCard
            user={user}
            onPasswordChanged={(updatedUser) => {
              setUser(updatedUser);
              setFeedback("Password updated successfully.");
            }}
            onLogout={handleLogout}
          />
        </div>
      </div>
    );
  }

  const navGroups: WorkspaceNavGroup[] = [
    {
      heading: "My Workspace",
      items: [
        {
          id: "overview",
          label: "Overview",
          Icon: LayoutDashboard,
          active: activeTab === "overview",
          onClick: () => setActiveTab("overview"),
        },
        {
          id: "inquiries",
          label: "My Inquiries",
          badge: myContacts.length,
          Icon: MessageSquare,
          active: activeTab === "inquiries",
          onClick: () => setActiveTab("inquiries"),
        },
        {
          id: "applications",
          label: "My Applications",
          badge: myApps.length,
          Icon: Briefcase,
          active: activeTab === "applications",
          onClick: () => setActiveTab("applications"),
        },
        {
          id: "profile",
          label: "Account Profile",
          Icon: UserIcon,
          active: activeTab === "profile",
          onClick: () => setActiveTab("profile"),
        },
      ],
    },
    ...(user.role === "admin"
      ? [
          {
            heading: "Administration",
            accent: "cyan" as const,
            items: [
              {
                id: "adm-co",
                label: "Company Admin",
                Icon: Building2,
                href: "/admin",
                active: false,
              },
              {
                id: "adm-inst",
                label: "Institute Admin",
                Icon: GraduationCap,
                href: "/admin/institute",
                active: false,
              },
            ],
          },
        ]
      : [
          {
            heading: "Learning Portal",
            accent: "cyan" as const,
            items: [
              {
                id: "inst-portal",
                label: "AivonTech Institute",
                Icon: GraduationCap,
                href: "/institute/login",
                active: false,
              },
              {
                id: "inst-courses",
                label: "Browse Courses",
                Icon: ExternalLink,
                href: "/institute/courses",
                active: false,
              },
            ],
          },
        ]),
    {
      heading: "Company Site",
      items: [
        { id: "site-home", label: "Company Website", Icon: ExternalLink, href: "/", active: false },
        { id: "site-careers", label: "Open Positions", Icon: Briefcase, href: "/careers", active: false },
        { id: "site-contact", label: "New Inquiry", Icon: MessageSquare, href: "/contact", active: false },
      ],
    },
  ];

  const tabTitles: Record<UserTab, string> = {
    overview: "Client Dashboard Overview",
    inquiries: "My Project Inquiries",
    applications: "My Career Applications",
    profile: "Account Profile & Settings",
  };

  return (
    <DashboardWorkspaceShell
      brandTitle="AIvontech"
      brandSubtitle="Client Workspace"
      brandHref="/dashboard"
      roleBadge={user.role}
      userName={user.name}
      userEmail={user.email}
      navGroups={navGroups}
      headerLeft={
        <div className="min-w-0">
          <p className="text-sm sm:text-base font-extrabold text-[#1A365D] truncate">
            {tabTitles[activeTab]}
          </p>
        </div>
      }
      headerRight={
        <div className="hidden sm:flex items-center gap-2">
          {user.is_verified ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" /> Verified
            </span>
          ) : (
            <button
              type="button"
              onClick={handleResendVerification}
              className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold hover:bg-amber-100 transition-colors"
            >
              Verify Email
            </button>
          )}
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-[#1A365D] hover:bg-slate-50 text-xs font-bold transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#00B4D8]" /> Website
          </Link>
        </div>
      }
      onLogout={handleLogout}
    >
      <div className="space-y-6">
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

        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* Welcome Card */}
            <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#00B4D8]">
                  Welcome Back
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A365D] mt-1">
                  {user.name}
                </h1>
                <p className="text-sm text-slate-500 mt-0.5">{user.email}</p>
              </div>
              {user.role === "admin" ? (
                <div className="flex flex-wrap gap-2.5">
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1A365D] hover:bg-[#0c1f3a] text-white text-xs font-bold transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#00B4D8]" /> Company Admin
                  </Link>
                  <Link
                    href="/admin/institute"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00B4D8] hover:bg-cyan-600 text-white text-xs font-bold transition-colors"
                  >
                    <GraduationCap className="w-4 h-4" /> Institute Admin
                  </Link>
                </div>
              ) : (
                <Link
                  href="/institute/login"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-xs font-bold transition-colors self-start md:self-auto"
                >
                  <GraduationCap className="w-4 h-4" /> Open Student Learning Portal
                </Link>
              )}
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => setActiveTab("inquiries")}
                className="text-left bg-white border border-slate-200 hover:border-[#00B4D8] rounded-2xl p-5 shadow-xs flex items-center gap-4 transition-colors"
              >
                <div className="w-11 h-11 rounded-xl bg-[#00B4D8]/10 text-[#00B4D8] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    My Inquiries
                  </p>
                  <p className="text-2xl font-extrabold text-[#1A365D]">{myContacts.length}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("applications")}
                className="text-left bg-white border border-slate-200 hover:border-[#00B4D8] rounded-2xl p-5 shadow-xs flex items-center gap-4 transition-colors"
              >
                <div className="w-11 h-11 rounded-xl bg-[#00B4D8]/10 text-[#00B4D8] flex items-center justify-center shrink-0">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Job Applications
                  </p>
                  <p className="text-2xl font-extrabold text-[#1A365D]">{myApps.length}</p>
                </div>
              </button>

              <Link
                href="/institute/courses"
                className="bg-white border border-slate-200 hover:border-[#00B4D8] rounded-2xl p-5 shadow-xs flex items-center gap-4 transition-colors"
              >
                <div className="w-11 h-11 rounded-xl bg-cyan-50 text-[#00B4D8] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    AivonTech Institute
                  </p>
                  <p className="text-sm font-extrabold text-[#1A365D] mt-0.5 flex items-center gap-1">
                    Explore Cohorts <ArrowRight className="w-3.5 h-3.5 text-[#00B4D8]" />
                  </p>
                </div>
              </Link>
            </div>

            {/* Recent Activity Split */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-[2rem] p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-[#1A365D] flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-[#00B4D8]" /> Recent Inquiries
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab("inquiries")}
                    className="text-xs font-bold text-[#00B4D8] hover:underline"
                  >
                    View All
                  </button>
                </div>
                {myContacts.length === 0 ? (
                  <p className="text-sm text-slate-500 font-light">
                    No project inquiries submitted yet.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {myContacts.slice(0, 3).map((c) => (
                      <li key={c.id} className="rounded-xl border border-slate-200/70 bg-slate-50 p-3.5 text-sm space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#1A365D] truncate">{c.service_needed}</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#00B4D8]/10 text-[11px] font-bold uppercase text-[#00B4D8] shrink-0">
                            {c.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-1">{c.message}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-[2rem] p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-[#1A365D] flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-[#00B4D8]" /> Recent Applications
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab("applications")}
                    className="text-xs font-bold text-[#00B4D8] hover:underline"
                  >
                    View All
                  </button>
                </div>
                {myApps.length === 0 ? (
                  <p className="text-sm text-slate-500 font-light">
                    No career applications submitted yet.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {myApps.slice(0, 3).map((app) => (
                      <li key={app.id} className="rounded-xl border border-slate-200/70 bg-slate-50 p-3.5 text-sm space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#1A365D] truncate">{app.resume_filename}</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#00B4D8]/10 text-[11px] font-bold uppercase text-[#00B4D8] shrink-0">
                            {app.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Submitted {new Date(app.created_at).toLocaleDateString()}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "inquiries" && (
          <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-extrabold text-[#1A365D]">
                  My Project Inquiries ({myContacts.length})
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Track status updates on software &amp; AI consulting inquiries you submitted.
                </p>
              </div>
              <Link
                href="/contact"
                className="px-4 py-2 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-xs font-bold transition-colors"
              >
                New Inquiry
              </Link>
            </div>
            {myContacts.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No project inquiries submitted yet.</p>
            ) : (
              <ul className="space-y-3">
                {myContacts.map((c) => (
                  <li key={c.id} className="rounded-xl border border-slate-200/70 bg-slate-50 p-4 text-sm space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1A365D]">{c.service_needed}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#00B4D8]/10 text-[11px] font-bold uppercase text-[#00B4D8] shrink-0">
                        {c.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{c.message}</p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(c.created_at).toLocaleDateString()}
                      {c.estimated_budget ? ` · ${c.estimated_budget}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {activeTab === "applications" && (
          <div className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-extrabold text-[#1A365D]">
                  My Career Applications ({myApps.length})
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Review your submitted job applications and hiring pipeline stage.
                </p>
              </div>
              <Link
                href="/careers"
                className="px-4 py-2 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-xs font-bold transition-colors"
              >
                Browse Open Roles
              </Link>
            </div>
            {myApps.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No career applications submitted yet.</p>
            ) : (
              <ul className="space-y-3">
                {myApps.map((app) => (
                  <li key={app.id} className="rounded-xl border border-slate-200/70 bg-slate-50 p-4 text-sm space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1A365D]">{app.resume_filename}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#00B4D8]/10 text-[11px] font-bold uppercase text-[#00B4D8] shrink-0">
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
        )}

        {activeTab === "profile" && (
          <div className="max-w-xl bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-xs space-y-5">
            <h1 className="text-xl font-extrabold text-[#1A365D] flex items-center gap-2">
              <UserIcon className="w-5 h-5 text-[#00B4D8]" /> Account Profile
            </h1>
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
        )}
      </div>
    </DashboardWorkspaceShell>
  );
}
