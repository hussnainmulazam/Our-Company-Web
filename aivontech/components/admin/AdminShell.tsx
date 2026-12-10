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
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FileText,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { ToastContainer, type ToastItem } from "@/components/admin/ToastBanner";
import { ForcePasswordChangeCard } from "@/components/ForcePasswordChangeCard";
import { Logo } from "@/components/Logo";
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

export function AdminShell({
  activeSection,
  onSelectCompanyTab,
  children,
}: AdminShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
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
          router.replace(me.role === "student" ? "/institute" : "/dashboard");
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
          onPasswordChanged={(updated) => {
            setUser(updated);
            pushToast("success", "Temporary password updated. Welcome to Admin Console.");
          }}
          onLogout={handleLogout}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  const companyNavItems: { id: CompanyTab; label: string; Icon: typeof LayoutDashboard; href: string }[] = [
    { id: "overview", label: "Overview & Inquiries", Icon: LayoutDashboard, href: "/admin" },
    { id: "jobs", label: "Manage Jobs", Icon: Briefcase, href: "/admin?tab=jobs" },
    { id: "applications", label: "Applications", Icon: FileText, href: "/admin?tab=applications" },
    { id: "users", label: "Users & Roles", Icon: Users, href: "/admin?tab=users" },
  ];

  const instituteNavItems = [
    {
      id: "institute-overview" as const,
      label: "Overview",
      Icon: BarChart3,
      href: "/admin/institute",
    },
    {
      id: "institute-courses" as const,
      label: "Courses",
      Icon: BookOpen,
      href: "/admin/institute/courses",
    },
    {
      id: "institute-batches" as const,
      label: "Batches",
      Icon: Layers,
      href: "/admin/institute/batches",
    },
    {
      id: "institute-enrollments" as const,
      label: "Enrollments",
      Icon: ClipboardCheck,
      href: "/admin/institute/enrollments",
    },
    {
      id: "institute-students" as const,
      label: "Students",
      Icon: GraduationCap,
      href: "/admin/institute/students",
    },
    {
      id: "institute-instructors" as const,
      label: "Instructors",
      Icon: UserCheck,
      href: "/admin/institute/instructors",
    },
    {
      id: "institute-attendance" as const,
      label: "Attendance",
      Icon: CalendarCheck,
      href: "/admin/institute/attendance",
    },
    {
      id: "institute-results" as const,
      label: "Results & Marks",
      Icon: Award,
      href: "/admin/institute/results",
    },
    {
      id: "institute-fees" as const,
      label: "Fees & Payments",
      Icon: CreditCard,
      href: "/admin/institute/fees",
    },
    {
      id: "institute-announcements" as const,
      label: "Announcements",
      Icon: Bell,
      href: "/admin/institute/announcements",
    },
    {
      id: "institute-certificates" as const,
      label: "Certificates",
      Icon: BadgeCheck,
      href: "/admin/institute/certificates",
    },
    {
      id: "institute-enquiries" as const,
      label: "Enquiries",
      Icon: MessageSquare,
      href: "/admin/institute/enquiries",
    },
  ];

  const renderSidebarLinks = (closeOnClick = false) => (
    <nav aria-label="Admin navigation" className="space-y-6">
      <div className="space-y-1.5">
        <p className="px-3 text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
          Company Portal
        </p>
        {companyNavItems.map(({ id, label, Icon, href }) => {
          const isActive = activeSection === id;
          if (onSelectCompanyTab) {
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectCompanyTab(id);
                  if (closeOnClick) setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors text-left ${
                  isActive
                    ? "bg-[#1A365D] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-[#1A365D]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          }
          return (
            <Link
              key={id}
              href={href}
              onClick={() => closeOnClick && setMobileNavOpen(false)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                isActive
                  ? "bg-[#1A365D] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-[#1A365D]"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>

      <div className="space-y-1.5 pt-4 border-t border-slate-100">
        <p className="px-3 text-[11px] font-extrabold uppercase tracking-widest text-[#00B4D8] flex items-center gap-1.5">
          <GraduationCap className="w-3.5 h-3.5" /> Institute
        </p>
        {instituteNavItems.map(({ id, label, Icon, href }) => {
          const isActive = activeSection === id;
          return (
            <Link
              key={id}
              href={href}
              onClick={() => closeOnClick && setMobileNavOpen(false)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                isActive
                  ? "bg-[#1A365D] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-[#1A365D]"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] pt-28 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Admin Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200 rounded-[2rem] p-5 sm:p-7 shadow-sm">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              aria-label="Toggle admin sidebar"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="lg:hidden p-2.5 rounded-xl border border-slate-200 text-[#1A365D] hover:bg-slate-50"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="w-12 h-12 shrink-0 rounded-2xl bg-[#1A365D]/5 border border-slate-200 flex items-center justify-center p-2">
              <Logo variant="icon" className="w-full h-full" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#1A365D] truncate">
                  AIvontech Admin Console
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-[#00B4D8]/10 text-[#00B4D8]">
                  <ShieldCheck className="w-3.5 h-3.5" /> {user.role}
                </span>
              </div>
              <p className="text-sm text-slate-500 truncate">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
              <CheckCircle2 className="w-4 h-4" /> Protected Session
            </span>
            <Link
              href="/careers"
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-[#1A365D] hover:bg-slate-50 text-sm font-semibold transition-colors"
            >
              Public Careers
            </Link>
            <Link
              href="/institute/courses"
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-[#1A365D] hover:bg-slate-50 text-sm font-semibold transition-colors"
            >
              Institute Courses
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </div>

        {/* Mobile Drawer Navigation */}
        {mobileNavOpen && (
          <div className="lg:hidden bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            {renderSidebarLinks(true)}
          </div>
        )}

        {/* Sidebar + Main Content Grid */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          <aside className="hidden lg:block w-64 shrink-0 bg-white border border-slate-200 rounded-[2rem] p-5 shadow-sm sticky top-28">
            {renderSidebarLinks()}
          </aside>

          <div className="flex-1 min-w-0 w-full space-y-6">
            {children({ user, pushToast })}
          </div>
        </div>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
