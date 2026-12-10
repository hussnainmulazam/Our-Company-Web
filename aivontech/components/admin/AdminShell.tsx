"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BadgeCheck,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  CalendarCheck,
  ClipboardCheck,
  CreditCard,
  ExternalLink,
  FileText,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import {
  DashboardWorkspaceShell,
  type WorkspaceNavGroup,
} from "@/components/DashboardWorkspaceShell";
import { ToastContainer, type ToastItem } from "@/components/admin/ToastBanner";
import { ForcePasswordChangeCard } from "@/components/ForcePasswordChangeCard";
import { api, ApiError, type UserPublic } from "@/lib/api";

export type CompanyTab = "overview" | "jobs" | "applications" | "users";

interface AdminShellProps {
  activeSection:
    | CompanyTab
    | "institute-overview"
    | "institute-courses"
    | "institute-instructors"
    | "institute-batches"
    | "institute-enrollments"
    | "institute-students"
    | "institute-attendance"
    | "institute-results"
    | "institute-fees"
    | "institute-announcements"
    | "institute-certificates"
    | "institute-enquiries";
  onSelectCompanyTab?: (tab: CompanyTab) => void;
  children: (ctx: {
    user: UserPublic;
    pushToast: (type: "success" | "error", message: string) => void;
  }) => React.ReactNode;
}

const SECTION_LABELS: Record<AdminShellProps["activeSection"], string> = {
  overview: "Overview & Inquiries",
  jobs: "Manage Jobs",
  applications: "Applications",
  users: "Users & Roles",
  "institute-overview": "Institute Overview",
  "institute-courses": "Courses",
  "institute-instructors": "Instructors",
  "institute-batches": "Batches",
  "institute-enrollments": "Enrollments",
  "institute-students": "Students",
  "institute-attendance": "Attendance",
  "institute-results": "Results & Marks",
  "institute-fees": "Fees & Payments",
  "institute-announcements": "Announcements",
  "institute-certificates": "Certificates",
  "institute-enquiries": "Enquiries",
};

export function AdminShell({
  activeSection,
  onSelectCompanyTab,
  children,
}: AdminShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);

  const pushToast = useCallback((type: "success" | "error", message: string) => {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const me = await api.auth.me();
        if (!active) return;
        if (me.role !== "admin") {
          router.replace(`/admin/login?next=${encodeURIComponent(pathname || "/admin")}`);
          return;
        }
        setUser(me);
      } catch (err) {
        if (active) {
          if (err instanceof ApiError && err.status !== 401 && err.status !== 403) {
            pushToast("error", err.message);
          }
          router.replace(`/admin/login?next=${encodeURIComponent(pathname || "/admin")}`);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [pathname, pushToast, router]);

  const handleLogout = async () => {
    await api.auth.logout();
    router.push("/admin/login");
    router.refresh();
  };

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
            onPasswordChanged={(updated) => {
              setUser(updated);
              pushToast("success", "Temporary password updated. Welcome to Admin Console.");
            }}
            onLogout={handleLogout}
          />
        </div>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  const activeWorkspace: "company" | "institute" = activeSection.startsWith("institute-")
    ? "institute"
    : "company";

  const companyNavItems: { id: CompanyTab; label: string; Icon: typeof LayoutDashboard; href: string }[] = [
    { id: "overview", label: "Overview & Inquiries", Icon: LayoutDashboard, href: "/admin" },
    { id: "jobs", label: "Manage Jobs", Icon: Briefcase, href: "/admin?tab=jobs" },
    { id: "applications", label: "Applications", Icon: FileText, href: "/admin?tab=applications" },
    { id: "users", label: "Users & Roles", Icon: Users, href: "/admin?tab=users" },
  ];

  const instituteNavItems = [
    { id: "institute-overview" as const, label: "Overview", Icon: BarChart3, href: "/admin/institute" },
    { id: "institute-courses" as const, label: "Courses", Icon: BookOpen, href: "/admin/institute/courses" },
    { id: "institute-batches" as const, label: "Batches", Icon: Layers, href: "/admin/institute/batches" },
    { id: "institute-enrollments" as const, label: "Enrollments", Icon: ClipboardCheck, href: "/admin/institute/enrollments" },
    { id: "institute-students" as const, label: "Students", Icon: GraduationCap, href: "/admin/institute/students" },
    { id: "institute-instructors" as const, label: "Instructors", Icon: UserCheck, href: "/admin/institute/instructors" },
    { id: "institute-attendance" as const, label: "Attendance", Icon: CalendarCheck, href: "/admin/institute/attendance" },
    { id: "institute-results" as const, label: "Results & Marks", Icon: Award, href: "/admin/institute/results" },
    { id: "institute-fees" as const, label: "Fees & Payments", Icon: CreditCard, href: "/admin/institute/fees" },
    { id: "institute-announcements" as const, label: "Announcements", Icon: Bell, href: "/admin/institute/announcements" },
    { id: "institute-certificates" as const, label: "Certificates", Icon: BadgeCheck, href: "/admin/institute/certificates" },
    { id: "institute-enquiries" as const, label: "Enquiries", Icon: MessageSquare, href: "/admin/institute/enquiries" },
  ];

  const navGroups: WorkspaceNavGroup[] =
    activeWorkspace === "company"
      ? [
          {
            heading: "AivonTech Company",
            items: companyNavItems.map((item) => ({
              id: item.id,
              label: item.label,
              Icon: item.Icon,
              href: onSelectCompanyTab ? undefined : item.href,
              active: activeSection === item.id,
              onClick: onSelectCompanyTab ? () => onSelectCompanyTab(item.id) : undefined,
            })),
          },
          {
            heading: "Public Site",
            items: [
              { id: "pub-home", label: "Company Website", Icon: ExternalLink, href: "/", active: false },
              { id: "pub-careers", label: "Public Careers", Icon: Briefcase, href: "/careers", active: false },
            ],
          },
        ]
      : [
          {
            heading: "AivonTech Institute",
            accent: "cyan",
            items: instituteNavItems.map((item) => ({
              id: item.id,
              label: item.label,
              Icon: item.Icon,
              href: item.href,
              active: activeSection === item.id,
            })),
          },
          {
            heading: "Public Site",
            items: [
              { id: "pub-inst", label: "Institute Website", Icon: ExternalLink, href: "/institute", active: false },
              { id: "pub-courses", label: "Active Courses", Icon: BookOpen, href: "/institute/courses", active: false },
              { id: "pub-co", label: "Company Website", Icon: Building2, href: "/", active: false },
            ],
          },
        ];

  const workspaceToggle = (size: "sidebar" | "header") => (
    <div
      role="group"
      aria-label="Switch Admin Workspace"
      className={`inline-flex items-center gap-1 rounded-xl p-1 ${
        size === "sidebar"
          ? "w-full grid grid-cols-2 bg-white/10 border border-white/10"
          : "bg-slate-100 border border-slate-200"
      }`}
    >
      <Link
        href="/admin"
        className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
          activeWorkspace === "company"
            ? size === "sidebar"
              ? "bg-white text-[#0F2544] shadow-xs"
              : "bg-[#1A365D] text-white shadow-xs"
            : size === "sidebar"
              ? "text-slate-300 hover:text-white"
              : "text-slate-600 hover:text-[#1A365D]"
        }`}
      >
        <Building2 className="w-3.5 h-3.5" /> AivonTech
      </Link>
      <div className="flex items-center gap-0.5 flex-1">
        <Link
          href="/admin/institute"
          className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
            activeWorkspace === "institute"
              ? "bg-[#00B4D8] text-[#0F2544] shadow-xs"
              : size === "sidebar"
                ? "text-slate-300 hover:text-white"
                : "text-slate-600 hover:text-[#1A365D]"
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" /> Institute
        </Link>
        {size === "header" && (
          <a
            href="/admin/institute"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open Institute Admin in new tab"
            title="Open Institute Admin in new tab"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[#1A365D] hover:bg-white transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );

  return (
    <>
      <DashboardWorkspaceShell
        brandTitle="AIvontech"
        brandSubtitle="Admin Console"
        brandHref="/admin"
        roleBadge={user.role}
        userName={user.name}
        userEmail={user.email}
        navGroups={navGroups}
        sidebarHeaderExtra={workspaceToggle("sidebar")}
        headerLeft={
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#00B4D8] shrink-0 hidden sm:block" />
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-extrabold text-[#1A365D] truncate">
                {activeWorkspace === "institute" ? "AivonTech Institute" : "AivonTech Company"}
                <span className="text-slate-400 font-normal mx-1.5">·</span>
                <span className="text-[#0096B8]">{SECTION_LABELS[activeSection]}</span>
              </p>
            </div>
          </div>
        }
        headerCenter={workspaceToggle("header")}
        headerRight={
          <div className="hidden sm:flex items-center gap-2">
            <a
              href={activeWorkspace === "institute" ? "/institute" : "/"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-[#1A365D] hover:bg-slate-50 text-xs font-bold transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#00B4D8]" />
              {activeWorkspace === "institute" ? "Institute Site" : "Company Site"}
            </a>
          </div>
        }
        onLogout={handleLogout}
      >
        {children({ user, pushToast })}
      </DashboardWorkspaceShell>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
