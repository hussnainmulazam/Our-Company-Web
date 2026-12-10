"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  GraduationCap,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { NavbarLogoSwitcher } from "@/components/NavbarLogoSwitcher";
import { api, type StudentProfileRecord, type UserPublic } from "@/lib/api";

const INSTITUTE_NAV_LINKS = [
  { label: "Home", href: "/institute" },
  { label: "Courses", href: "/institute/courses" },
  { label: "Verify Certificate", href: "/institute/verify" },
  { label: "About", href: "/institute/about" },
] as const;

export function InstituteNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [student, setStudent] = useState<StudentProfileRecord | null>(null);
  const [companyUser, setCompanyUser] = useState<UserPublic | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([api.institute.auth.session(), api.auth.session()]).then(
      ([stuResult, coResult]) => {
        if (!active) return;
        if (stuResult.status === "fulfilled") {
          setStudent(stuResult.value.data.authenticated ? stuResult.value.data.student : null);
        } else {
          setStudent(null);
        }
        if (coResult.status === "fulfilled") {
          setCompanyUser(coResult.value.authenticated ? coResult.value.user : null);
        } else {
          setCompanyUser(null);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleStudentLogout = async () => {
    try {
      await api.institute.auth.logout();
    } finally {
      setStudent(null);
      setMobileOpen(false);
      router.push("/institute");
      router.refresh();
    }
  };

  const isLinkActive = (href: string) => {
    if (href === "/institute") {
      return pathname === "/institute";
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      {/* Subtle Top Company Bridge Bar */}
      <div className="bg-[#0F2544] text-slate-200 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4">
          <span className="truncate font-medium text-slate-300">
            Official Training Academy of AIvontech
          </span>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-bold text-cyan-300 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 rounded shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to AivonTech
          </Link>
        </div>
      </div>

      {/* Main Institute Navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <NavbarLogoSwitcher variant="institute" />

        {/* Desktop Links */}
        <nav aria-label="AivonTech Institute navigation" className="hidden md:flex items-center gap-1">
          {INSTITUTE_NAV_LINKS.map((item) => {
            const active = isLinkActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8] ${
                  active
                    ? "bg-[#1A365D]/8 text-[#1A365D]"
                    : "text-slate-600 hover:text-[#1A365D] hover:bg-slate-100/80"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          {student && (
            <Link
              href="/institute/student"
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8] ${
                isLinkActive("/institute/student")
                  ? "bg-[#00B4D8]/15 text-[#1A365D]"
                  : "text-slate-600 hover:text-[#1A365D] hover:bg-slate-100/80"
              }`}
            >
              My Learning
            </Link>
          )}
        </nav>

        {/* Desktop Auth Actions */}
        <div className="hidden md:flex items-center gap-2.5">
          {companyUser?.role === "admin" && (
            <a
              href="/admin/institute"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-[#1A365D] hover:bg-slate-50 text-xs font-bold transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#00B4D8]" /> Admin Console
            </a>
          )}
          {student ? (
            <>
              <Link
                href="/institute/student"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00B4D8]/10 hover:bg-[#00B4D8]/20 text-[#1A365D] text-xs font-extrabold transition-colors"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#00B4D8]" />
                {student.name.split(" ")[0]} · My Learning
              </Link>
              <button
                type="button"
                onClick={handleStudentLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/institute/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-[#1A365D] hover:bg-slate-50 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8]"
              >
                <LogIn className="w-4 h-4 text-[#00B4D8]" />
                Student Login
              </Link>
              <Link
                href="/institute/signup"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-sm font-bold shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8]"
              >
                <GraduationCap className="w-4 h-4" /> Enroll / Sign up
              </Link>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          aria-label="Toggle institute navigation menu"
          aria-expanded={mobileOpen}
          aria-controls="institute-mobile-menu"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden p-2 rounded-xl border border-slate-200 text-[#1A365D] hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8]"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          id="institute-mobile-menu"
          className="md:hidden border-t border-slate-100 bg-white px-4 py-4 space-y-3"
        >
          <nav aria-label="Mobile institute navigation" className="flex flex-col space-y-1">
            {INSTITUTE_NAV_LINKS.map((item) => {
              const active = isLinkActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                    active
                      ? "bg-[#1A365D]/8 text-[#1A365D]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-[#1A365D]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {student && (
              <Link
                href="/institute/student"
                onClick={() => setMobileOpen(false)}
                className="px-3.5 py-2.5 rounded-xl text-sm font-bold bg-[#00B4D8]/10 text-[#1A365D]"
              >
                My Learning
              </Link>
            )}
          </nav>

          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            {companyUser?.role === "admin" && (
              <a
                href="/admin/institute"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-[#1A365D] hover:bg-slate-50"
              >
                <ShieldCheck className="w-4 h-4 text-[#00B4D8]" /> Institute Admin Console
              </a>
            )}
            {student ? (
              <button
                type="button"
                onClick={handleStudentLogout}
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="w-4 h-4" /> Sign out ({student.enrollment_code})
              </button>
            ) : (
              <>
                <Link
                  href="/institute/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-[#1A365D] hover:bg-slate-50"
                >
                  <LogIn className="w-4 h-4 text-[#00B4D8]" /> Student Login
                </Link>
                <Link
                  href="/institute/signup"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-[#1A365D] text-white text-sm font-bold"
                >
                  <GraduationCap className="w-4 h-4" /> Student Sign up
                </Link>
              </>
            )}
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to AivonTech
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
