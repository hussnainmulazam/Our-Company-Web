"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  Save,
  ShieldAlert,
  User,
} from "lucide-react";
import {
  DashboardWorkspaceShell,
  type WorkspaceNavGroup,
} from "@/components/DashboardWorkspaceShell";
import { ToastContainer, type ToastItem } from "@/components/admin/ToastBanner";
import {
  api,
  ApiError,
  type AnnouncementPriority,
  type AnnouncementRecord,
  type AttendanceRecord,
  type CertificateRecord,
  type EnrollmentRecord,
  type FeeRecord,
  type ResultRecord,
  type StudentAttendanceSummary,
  type StudentFeesSummaryData,
  type StudentProfileRecord,
  type StudentProfileUpdatePayload,
} from "@/lib/api";

type PortalTab =
  | "overview"
  | "courses"
  | "attendance"
  | "results"
  | "fees"
  | "notices"
  | "certificates"
  | "profile";

const PRIORITY_BADGE: Record<AnnouncementPriority, string> = {
  normal: "bg-slate-100 text-slate-700 border-slate-200",
  important: "bg-blue-50 text-blue-800 border-blue-200",
  urgent: "bg-rose-50 text-rose-700 border-rose-200",
};

const FEE_BADGE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  partial: "bg-blue-50 text-blue-800 border-blue-200",
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const ATTENDANCE_BADGE: Record<string, string> = {
  present: "bg-emerald-50 text-emerald-700 border-emerald-200",
  late: "bg-amber-50 text-amber-800 border-amber-200",
  absent: "bg-rose-50 text-rose-700 border-rose-200",
  excused: "bg-sky-50 text-sky-700 border-sky-200",
};

const STATUS_BADGE: Record<string, string> = {
  applied: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-blue-50 text-blue-800 border-blue-200",
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed: "bg-cyan-50 text-cyan-800 border-cyan-200",
  dropped: "bg-slate-100 text-slate-600 border-slate-200",
};

const STATUS_HINT: Record<string, string> = {
  applied: "Application received — awaiting Admissions review",
  approved: "Application approved — batch schedule assignment in progress",
  active: "Actively enrolled — attendance, marks, and batch tracking enabled",
  completed: "Program completed — check Certificates tab for verified credentials",
  dropped: "Enrollment withdrawn",
};

export function StudentPortalView() {
  const router = useRouter();
  const [student, setStudent] = useState<StudentProfileRecord | null>(null);
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
  const [attendance, setAttendance] = useState<StudentAttendanceSummary | null>(null);
  const [results, setResults] = useState<ResultRecord[]>([]);
  const [feesData, setFeesData] = useState<StudentFeesSummaryData | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<PortalTab>("overview");
  const [saving, setSaving] = useState(false);

  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formCity, setFormCity] = useState("");
  const [formEducation, setFormEducation] = useState("");
  const [formGuardianName, setFormGuardianName] = useState("");
  const [formGuardianPhone, setFormGuardianPhone] = useState("");
  const [formDob, setFormDob] = useState("");
  const [formBio, setFormBio] = useState("");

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

  const hydrateForm = (data: StudentProfileRecord) => {
    setFormName(data.name || "");
    setFormPhone(data.phone || "");
    setFormCity(data.city || "");
    setFormEducation(data.education || "");
    setFormGuardianName(data.guardian_name || "");
    setFormGuardianPhone(data.guardian_phone || "");
    setFormDob(data.date_of_birth || "");
    setFormBio(data.bio || "");
  };

  useEffect(() => {
    let active = true;
    async function loadPortalData() {
      try {
        const [meRes, enrRes, attRes, resList, feeRes, annRes, certRes] = await Promise.all([
          api.institute.student.me(),
          api.institute.student.listEnrollments(),
          api.institute.student.getAttendance(),
          api.institute.student.listResults(),
          api.institute.student.listFees(),
          api.institute.student.listAnnouncements(),
          api.institute.student.listCertificates(),
        ]);
        if (!active) return;
        setStudent(meRes.data);
        setEnrollments(enrRes.data);
        setAttendance(attRes.data);
        setResults(resList.data);
        setFeesData(feeRes.data);
        setAnnouncements(annRes.data);
        setCertificates(certRes.data);
        hydrateForm(meRes.data);
      } catch (err) {
        if (active) {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            router.replace("/institute/login?next=/institute/student");
            return;
          }
          pushToast("error", err instanceof ApiError ? err.message : "Failed to load student data.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadPortalData();
    return () => {
      active = false;
    };
  }, [pushToast, router]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formName.trim().length < 2) {
      pushToast("error", "Full name must be at least 2 characters.");
      return;
    }

    const payload: StudentProfileUpdatePayload = {
      name: formName.trim(),
      phone: formPhone.trim() || null,
      city: formCity.trim() || null,
      education: formEducation.trim() || null,
      guardian_name: formGuardianName.trim() || null,
      guardian_phone: formGuardianPhone.trim() || null,
      date_of_birth: formDob || null,
      bio: formBio.trim() || null,
    };

    setSaving(true);
    try {
      const res = await api.institute.student.updateMe(payload);
      setStudent(res.data);
      hydrateForm(res.data);
      pushToast("success", res.message);
    } catch (err) {
      pushToast("error", err instanceof ApiError ? err.message : "Failed to update student profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = useCallback(async () => {
    await api.institute.auth.logout();
    router.push("/institute/login");
    router.refresh();
  }, [router]);

  if (loading || !student) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#00B4D8] animate-spin" />
      </div>
    );
  }

  const navGroups: WorkspaceNavGroup[] = [
    {
      heading: "My Learning",
      accent: "cyan",
      items: [
        {
          id: "overview",
          label: "Overview",
          Icon: LayoutDashboard,
          active: activeTab === "overview",
          onClick: () => setActiveTab("overview"),
        },
        {
          id: "courses",
          label: "My Courses",
          badge: enrollments.length,
          Icon: BookOpen,
          active: activeTab === "courses",
          onClick: () => setActiveTab("courses"),
        },
        {
          id: "attendance",
          label: "Attendance",
          badge: attendance ? `${attendance.attendance_percentage}%` : undefined,
          Icon: CalendarCheck,
          active: activeTab === "attendance",
          onClick: () => setActiveTab("attendance"),
        },
        {
          id: "results",
          label: "Results & Marks",
          badge: results.length,
          Icon: Award,
          active: activeTab === "results",
          onClick: () => setActiveTab("results"),
        },
        {
          id: "fees",
          label: "Fee Ledger",
          Icon: CreditCard,
          active: activeTab === "fees",
          onClick: () => setActiveTab("fees"),
        },
        {
          id: "notices",
          label: "Announcements",
          badge: announcements.length,
          Icon: Bell,
          active: activeTab === "notices",
          onClick: () => setActiveTab("notices"),
        },
        {
          id: "certificates",
          label: "Certificates",
          badge: certificates.length,
          Icon: BadgeCheck,
          active: activeTab === "certificates",
          onClick: () => setActiveTab("certificates"),
        },
        {
          id: "profile",
          label: "Profile & Details",
          Icon: User,
          active: activeTab === "profile",
          onClick: () => setActiveTab("profile"),
        },
      ],
    },
    {
      heading: "Institute & Site",
      items: [
        { id: "pub-courses", label: "Browse Courses", Icon: BookOpen, href: "/institute/courses", active: false },
        { id: "pub-verify", label: "Verify Certificate", Icon: BadgeCheck, href: "/institute/verify", active: false },
        { id: "pub-inst", label: "Institute Home", Icon: GraduationCap, href: "/institute", active: false },
        { id: "pub-co", label: "Company Website", Icon: Building2, href: "/", active: false },
      ],
    },
  ];

  const tabTitles: Record<PortalTab, string> = {
    overview: "Student Learning Overview",
    courses: "My Enrolled Courses",
    attendance: "Attendance Summary & History",
    results: "Assessments, Marks & Grades",
    fees: "Fee Invoices & Payment Ledger",
    notices: "Institute Announcements",
    certificates: "My Certificates",
    profile: "Personal & Academic Profile",
  };

  return (
    <>
      <DashboardWorkspaceShell
        brandTitle="AivonTech Institute"
        brandSubtitle="Student Portal"
        brandHref="/institute/student"
        roleBadge={student.enrollment_code}
        userName={student.name}
        userEmail={student.email}
        navGroups={navGroups}
        headerLeft={
          <div className="flex items-center gap-2.5 min-w-0">
            <GraduationCap className="w-5 h-5 text-[#00B4D8] shrink-0 hidden sm:block" />
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-extrabold text-[#1A365D] truncate">
                {tabTitles[activeTab]}
              </p>
            </div>
          </div>
        }
        headerRight={
          <div className="hidden sm:flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" /> Active Student
            </span>
            <Link
              href="/institute/courses"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-xs font-bold transition-colors"
            >
              Browse Courses
            </Link>
          </div>
        }
        onLogout={handleLogout}
      >
        <div className="space-y-6">
          {/* Student Header Summary Strip */}
          {activeTab === "overview" && (
            <>
              <section className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00B4D8]/10 text-[#1A365D] text-xs font-extrabold">
                    <GraduationCap className="w-3.5 h-3.5 text-[#00B4D8]" /> {student.enrollment_code}
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A365D] pt-1">
                    Welcome back, {student.name}
                  </h1>
                  <p className="text-sm text-slate-500">{student.email}</p>
                </div>
                <div className="flex flex-wrap gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab("profile")}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 hover:border-[#00B4D8] text-[#1A365D] text-xs font-bold transition-colors"
                  >
                    Edit Profile
                  </button>
                  <Link
                    href="/institute/courses"
                    className="px-4 py-2.5 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-xs font-bold transition-colors"
                  >
                    Apply for New Course
                  </Link>
                </div>
              </section>

              {/* Clickable KPI Cards */}
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab("courses")}
                  className="text-left bg-white border border-slate-200 hover:border-[#00B4D8] rounded-2xl p-5 shadow-xs flex items-center gap-4 transition-colors"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#00B4D8]/10 text-[#00B4D8] flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Enrollments</p>
                    <p className="text-2xl font-extrabold text-[#1A365D]">{student.enrollments_count}</p>
                    <p className="text-[11px] text-slate-500">{student.active_courses_count} active</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("attendance")}
                  className="text-left bg-white border border-slate-200 hover:border-[#00B4D8] rounded-2xl p-5 shadow-xs flex items-center gap-4 transition-colors"
                >
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Attendance</p>
                    <p className="text-2xl font-extrabold text-[#1A365D]">
                      {attendance ? `${attendance.attendance_percentage}%` : "0%"}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {attendance ? `${attendance.records.length} logged sessions` : "No logs yet"}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("fees")}
                  className="text-left bg-white border border-slate-200 hover:border-[#00B4D8] rounded-2xl p-5 shadow-xs flex items-center gap-4 transition-colors"
                >
                  <div className="w-11 h-11 rounded-xl bg-cyan-50 text-[#00B4D8] flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Fee Pending</p>
                    <p className="text-xl font-extrabold text-[#1A365D]">
                      PKR {(feesData?.summary.total_pending ?? 0).toLocaleString()}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Paid PKR {(feesData?.summary.total_collected ?? 0).toLocaleString()}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("certificates")}
                  className="text-left bg-white border border-slate-200 hover:border-[#00B4D8] rounded-2xl p-5 shadow-xs flex items-center gap-4 transition-colors"
                >
                  <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Completed</p>
                    <p className="text-2xl font-extrabold text-[#1A365D]">{student.completed_courses_count}</p>
                    <p className="text-[11px] text-slate-500">{certificates.length} certificate(s)</p>
                  </div>
                </button>
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-[2rem] p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-extrabold text-[#1A365D]">Enrolled Courses</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab("courses")}
                      className="text-xs font-bold text-[#00B4D8] hover:underline"
                    >
                      View All
                    </button>
                  </div>
                  {enrollments.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      You have not applied to a course yet. Browse the catalog to reserve a seat.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {enrollments.slice(0, 4).map((enr) => (
                        <div
                          key={enr.id}
                          className="rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-[#1A365D] truncate">{enr.course.title}</p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {enr.batch ? `${enr.batch.name} · ${enr.batch.timing}` : "Batch assignment pending"}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 px-2.5 py-1 rounded-full border text-xs font-bold capitalize ${
                              STATUS_BADGE[enr.status] || STATUS_BADGE.applied
                            }`}
                          >
                            {enr.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-[2rem] p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-extrabold text-[#1A365D] flex items-center gap-2">
                      <User className="w-5 h-5 text-[#00B4D8]" /> Student Profile Summary
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab("profile")}
                      className="text-xs font-bold text-[#00B4D8] hover:underline"
                    >
                      Edit Profile
                    </button>
                  </div>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pt-2">
                    <div>
                      <dt className="text-xs text-slate-400 font-bold uppercase">Student ID</dt>
                      <dd className="font-mono font-bold text-[#1A365D]">{student.enrollment_code}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-400 font-bold uppercase">City</dt>
                      <dd className="text-slate-700">{student.city || "Not provided"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-400 font-bold uppercase">Phone</dt>
                      <dd className="text-slate-700">{student.phone || "Not provided"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-400 font-bold uppercase">Education</dt>
                      <dd className="text-slate-700">{student.education || "Not provided"}</dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    onClick={() => setActiveTab("results")}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00B4D8] hover:underline pt-2"
                  >
                    View assessment results ({results.length}) <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {announcements.length > 0 && (
                <section className="bg-white border border-slate-200 rounded-[2rem] p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-extrabold text-[#1A365D] flex items-center gap-2">
                      <Bell className="w-5 h-5 text-[#00B4D8]" /> Latest Institute Announcements
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab("notices")}
                      className="text-xs font-bold text-[#00B4D8] hover:underline"
                    >
                      All Notices ({announcements.length})
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {announcements.slice(0, 2).map((notice) => (
                      <div
                        key={notice.id}
                        className="rounded-2xl border border-slate-200 p-4 space-y-2 bg-slate-50/50"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold capitalize ${
                              PRIORITY_BADGE[notice.priority]
                            }`}
                          >
                            {notice.priority}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {notice.course_title || "All Students"} ·{" "}
                            {new Date(notice.published_at).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="font-bold text-[#1A365D] text-sm">{notice.title}</p>
                        <p className="text-xs text-slate-600 line-clamp-2">{notice.content}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {/* My Courses Tab */}
          {activeTab === "courses" && (
            <div className="space-y-4">
              {enrollments.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-[2rem] p-10 text-center space-y-4 shadow-xs">
                  <BookOpen className="w-10 h-10 text-[#00B4D8] mx-auto" />
                  <h2 className="text-xl font-extrabold text-[#1A365D]">No Course Enrollments Yet</h2>
                  <p className="text-sm text-slate-500 max-w-md mx-auto">
                    Explore active courses to apply and join an upcoming cohort.
                  </p>
                  <Link
                    href="/institute/courses"
                    className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#1A365D] text-white text-sm font-bold"
                  >
                    Browse Active Courses
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {enrollments.map((enr) => (
                    <article
                      key={enr.id}
                      className="bg-white border border-slate-200 rounded-[2rem] p-6 shadow-xs space-y-4 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#00B4D8]">
                              {enr.course.category} · {enr.course.level}
                            </span>
                            <h2 className="text-lg font-extrabold text-[#1A365D] mt-0.5">
                              {enr.course.title}
                            </h2>
                          </div>
                          <span
                            className={`shrink-0 px-3 py-1 rounded-full border text-xs font-extrabold capitalize ${
                              STATUS_BADGE[enr.status] || STATUS_BADGE.applied
                            }`}
                          >
                            {enr.status}
                          </span>
                        </div>

                        <p className="text-xs text-slate-500">
                          {STATUS_HINT[enr.status] || STATUS_HINT.applied}
                        </p>

                        <div className="space-y-1.5">
                          <div className="flex justify-between text-xs text-slate-500 font-semibold">
                            <span>Course Progress</span>
                            <span>{enr.progress_percent}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-[#00B4D8] rounded-full transition-all"
                              style={{ width: `${Math.min(100, Math.max(0, enr.progress_percent))}%` }}
                            />
                          </div>
                        </div>

                        {enr.batch ? (
                          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1">
                            <p className="font-bold text-[#1A365D]">Batch: {enr.batch.name}</p>
                            <p className="text-slate-600 flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-[#00B4D8]" /> {enr.batch.timing}
                            </p>
                            {enr.batch.instructor_name && (
                              <p className="text-slate-500">Instructor: {enr.batch.instructor_name}</p>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-xl bg-amber-50/70 border border-amber-200/70 p-3 text-xs text-amber-800">
                            Batch assignment pending admin confirmation.
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" /> Applied{" "}
                          {new Date(enr.applied_at).toLocaleDateString()}
                        </span>
                        {enr.course.slug && (
                          <Link
                            href={`/institute/courses/${enr.course.slug}`}
                            className="inline-flex items-center gap-1 font-bold text-[#1A365D] hover:text-[#00B4D8]"
                          >
                            Course Details <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Attendance Tab */}
          {activeTab === "attendance" && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                  <p className="text-xs font-bold uppercase text-slate-400">Attendance Rate</p>
                  <p className="text-2xl font-extrabold text-[#1A365D] mt-1">
                    {attendance ? `${attendance.attendance_percentage}%` : "0%"}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                  <p className="text-xs font-bold uppercase text-emerald-600">Present</p>
                  <p className="text-2xl font-extrabold text-[#1A365D] mt-1">
                    {attendance?.present_count ?? 0}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                  <p className="text-xs font-bold uppercase text-amber-600">Late</p>
                  <p className="text-2xl font-extrabold text-[#1A365D] mt-1">
                    {attendance?.late_count ?? 0}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                  <p className="text-xs font-bold uppercase text-rose-600">Absent</p>
                  <p className="text-2xl font-extrabold text-[#1A365D] mt-1">
                    {attendance?.absent_count ?? 0}
                  </p>
                </div>
              </div>

              <section className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-xs space-y-4">
                <div>
                  <h2 className="text-lg font-extrabold text-[#1A365D]">Attendance History</h2>
                  <p className="text-xs text-slate-500">
                    Daily attendance log across your assigned batches.
                  </p>
                </div>

                {!attendance || attendance.records.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">No attendance logs recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="border-b border-slate-100 text-xs font-bold uppercase text-slate-400">
                        <tr>
                          <th className="py-3 pr-4">Date</th>
                          <th className="py-3 px-4">Course</th>
                          <th className="py-3 px-4">Batch</th>
                          <th className="py-3 px-4">Remarks</th>
                          <th className="py-3 pl-4 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {attendance.records.map((rec: AttendanceRecord) => (
                          <tr key={rec.id} className="hover:bg-slate-50/70">
                            <td className="py-3.5 pr-4 font-semibold text-[#1A365D]">
                              {rec.attendance_date}
                            </td>
                            <td className="py-3.5 px-4 text-slate-700">{rec.course_title}</td>
                            <td className="py-3.5 px-4 text-slate-600">{rec.batch_name}</td>
                            <td className="py-3.5 px-4 text-slate-500">{rec.remarks || "—"}</td>
                            <td className="py-3.5 pl-4 text-right">
                              <span
                                className={`inline-flex px-2.5 py-1 rounded-full border text-xs font-bold capitalize ${
                                  ATTENDANCE_BADGE[rec.status] || ATTENDANCE_BADGE.present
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
              </section>
            </div>
          )}

          {/* Results Tab */}
          {activeTab === "results" && (
            <section className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-xs space-y-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#1A365D]">Assessments &amp; Marks</h2>
                <p className="text-xs text-slate-500">
                  Evaluated quizzes, assignments, projects, and exams recorded by faculty.
                </p>
              </div>

              {results.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">No assessment results recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="border-b border-slate-100 text-xs font-bold uppercase text-slate-400">
                      <tr>
                        <th className="py-3 pr-4">Assessment</th>
                        <th className="py-3 px-4">Course</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">Marks</th>
                        <th className="py-3 px-4">Percentage</th>
                        <th className="py-3 pl-4 text-right">Grade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {results.map((r: ResultRecord) => (
                        <tr key={r.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 pr-4">
                            <p className="font-bold text-[#1A365D]">{r.assessment_title}</p>
                            {r.remarks && <p className="text-xs text-slate-500">{r.remarks}</p>}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600">{r.course_title}</td>
                          <td className="py-3.5 px-4 capitalize text-slate-600">{r.assessment_type}</td>
                          <td className="py-3.5 px-4 font-semibold text-[#1A365D]">
                            {r.marks_obtained} / {r.max_marks}
                          </td>
                          <td className="py-3.5 px-4 text-slate-700">{r.percentage}%</td>
                          <td className="py-3.5 pl-4 text-right">
                            <span className="inline-flex px-2.5 py-1 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-800 text-xs font-extrabold">
                              {r.grade || "—"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Fees Tab */}
          {activeTab === "fees" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase text-slate-400">Total Billed</p>
                  <p className="text-2xl font-extrabold text-[#1A365D] mt-1">
                    PKR {(feesData?.summary.total_billed ?? 0).toLocaleString()}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase text-emerald-600">Total Paid</p>
                  <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                    PKR {(feesData?.summary.total_collected ?? 0).toLocaleString()}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase text-amber-600">Balance Pending</p>
                  <p className="text-2xl font-extrabold text-[#1A365D] mt-1">
                    PKR {(feesData?.summary.total_pending ?? 0).toLocaleString()}
                  </p>
                </div>
              </div>

              <section className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-xs space-y-4">
                <div>
                  <h2 className="text-lg font-extrabold text-[#1A365D]">Fee Invoices &amp; Payments</h2>
                  <p className="text-xs text-slate-500">
                    Fee status is calculated automatically from total invoiced and paid amounts.
                  </p>
                </div>

                {!feesData || feesData.items.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">No fee invoices issued for your account yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="border-b border-slate-100 text-xs font-bold uppercase text-slate-400">
                        <tr>
                          <th className="py-3 pr-4">Course</th>
                          <th className="py-3 px-4">Total</th>
                          <th className="py-3 px-4">Paid</th>
                          <th className="py-3 px-4">Pending</th>
                          <th className="py-3 px-4">Due Date</th>
                          <th className="py-3 pl-4 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {feesData.items.map((fee: FeeRecord) => (
                          <tr key={fee.id} className="hover:bg-slate-50/70">
                            <td className="py-3.5 pr-4">
                              <p className="font-bold text-[#1A365D]">{fee.course_title}</p>
                              {fee.reference_number && (
                                <p className="text-xs text-slate-400">Ref: {fee.reference_number}</p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-medium text-slate-700">
                              {fee.currency} {fee.total_amount.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-emerald-700">
                              {fee.currency} {fee.paid_amount.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-4 font-bold text-[#1A365D]">
                              {fee.currency} {fee.pending_amount.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-4 text-slate-500">{fee.due_date || "—"}</td>
                            <td className="py-3.5 pl-4 text-right">
                              <span
                                className={`inline-flex px-2.5 py-1 rounded-full border text-xs font-bold capitalize ${
                                  FEE_BADGE[fee.status] || FEE_BADGE.pending
                                }`}
                              >
                                {fee.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* Notices Tab */}
          {activeTab === "notices" && (
            <section className="space-y-4">
              {announcements.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-[2rem] p-10 text-center space-y-2 shadow-xs">
                  <Bell className="w-10 h-10 text-[#00B4D8] mx-auto" />
                  <h2 className="text-xl font-extrabold text-[#1A365D]">No Institute Notices Yet</h2>
                  <p className="text-sm text-slate-500">
                    General notices and cohort updates for your courses will appear here.
                  </p>
                </div>
              ) : (
                announcements.map((notice) => (
                  <article
                    key={notice.id}
                    className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-xs font-bold capitalize ${
                            PRIORITY_BADGE[notice.priority]
                          }`}
                        >
                          {notice.priority}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                          {notice.course_title || "Institute-Wide"}
                        </span>
                      </div>
                      <time className="text-xs text-slate-400">
                        {new Date(notice.published_at).toLocaleDateString()}
                      </time>
                    </div>
                    <h2 className="text-lg font-extrabold text-[#1A365D]">{notice.title}</h2>
                    <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed">
                      {notice.content}
                    </p>
                  </article>
                ))
              )}
            </section>
          )}

          {/* Certificates Tab */}
          {activeTab === "certificates" && (
            <section className="space-y-4">
              {certificates.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-[2rem] p-10 text-center space-y-2 shadow-xs">
                  <Award className="w-10 h-10 text-[#00B4D8] mx-auto" />
                  <h2 className="text-xl font-extrabold text-[#1A365D]">No Certificates Earned Yet</h2>
                  <p className="text-sm text-slate-500 max-w-md mx-auto">
                    Completion certificates issued by AivonTech Institute after your enrollment status
                    reaches <span className="font-semibold text-[#1A365D]">completed</span> will appear
                    here with PDF download and public verification links.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {certificates.map((cert) => (
                    <article
                      key={cert.id}
                      className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#00B4D8]/10 text-[#1A365D] text-xs font-bold font-mono">
                            <BadgeCheck className="w-3.5 h-3.5 text-[#00B4D8]" />
                            {cert.certificate_number}
                          </span>
                          {cert.is_revoked ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                              <ShieldAlert className="w-3.5 h-3.5" /> Revoked
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                            </span>
                          )}
                        </div>

                        <div>
                          <h2 className="text-lg font-extrabold text-[#1A365D]">{cert.course_title}</h2>
                          <p className="text-xs text-slate-500 mt-1">
                            Issued {new Date(cert.issued_at).toLocaleDateString()}
                            {cert.grade ? ` · Grade: ${cert.grade}` : ""}
                          </p>
                        </div>

                        <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                          <div>
                            <span className="text-slate-400 font-semibold">Verification Code: </span>
                            <span className="font-mono font-bold text-[#1A365D]">
                              {cert.verification_code}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              const url = `${window.location.origin}/institute/verify/${cert.verification_code}`;
                              await navigator.clipboard?.writeText(url);
                              pushToast("success", "Verification link copied.");
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#1A365D] hover:bg-white"
                            title="Copy public verification link"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {cert.is_revoked && cert.revoked_reason && (
                          <p className="text-xs text-rose-600 bg-rose-50 rounded-xl px-3 py-2">
                            Reason: {cert.revoked_reason}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                        {!cert.is_revoked && (
                          <a
                            href={api.institute.student.certificateDownloadUrl(cert.id)}
                            download
                            className="inline-flex items-center gap-2 px-4 h-9 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-xs font-bold transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" /> Download PDF
                          </a>
                        )}
                        <Link
                          href={`/institute/verify/${encodeURIComponent(cert.verification_code)}`}
                          className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl border border-slate-200 text-slate-700 hover:border-[#00B4D8] hover:text-[#1A365D] text-xs font-bold transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Verify Credential
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Profile Tab */}
          {activeTab === "profile" && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-slate-200 rounded-[2rem] p-6 sm:p-8 shadow-xs space-y-5"
            >
              <div>
                <h2 className="text-xl font-extrabold text-[#1A365D]">Personal &amp; Academic Profile</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Changes save directly to your own AivonTech Institute student profile.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Full Name *</label>
                  <input
                    required
                    minLength={2}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Email (read-only)</label>
                  <input
                    disabled
                    value={student.email}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-slate-50 text-slate-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Phone</label>
                  <input
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">City</label>
                  <input
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Date of Birth</label>
                  <input
                    type="date"
                    value={formDob}
                    onChange={(e) => setFormDob(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Education</label>
                  <input
                    value={formEducation}
                    onChange={(e) => setFormEducation(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Guardian Name</label>
                  <input
                    value={formGuardianName}
                    onChange={(e) => setFormGuardianName(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-500">Guardian Phone</label>
                  <input
                    value={formGuardianPhone}
                    onChange={(e) => setFormGuardianPhone(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold uppercase text-slate-500">Learning Goals / Bio</label>
                <textarea
                  rows={3}
                  value={formBio}
                  onChange={(e) => setFormBio(e.target.value)}
                  placeholder="Tell instructors about your engineering interests and background..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 h-11 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-sm font-bold transition-colors disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saving ? "Saving..." : "Save Profile"}
                </button>
              </div>
            </form>
          )}
        </div>
      </DashboardWorkspaceShell>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
