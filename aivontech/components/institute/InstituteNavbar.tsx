"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import {
  MobileNav,
  MobileNavHeader,
  MobileNavMenu,
  MobileNavToggle,
  Navbar,
  NavbarButton,
  NavBody,
  NavItems,
} from "@/components/ui/resizable-navbar";
import { api, type StudentProfileRecord } from "@/lib/api";

export function InstituteNavbar() {
  const navItems = [
    { name: "Home", link: "/institute" },
    { name: "Courses", link: "/institute/courses" },
    { name: "Verify Certificate", link: "/institute/verify" },
    { name: "About", link: "/institute/about" },
    { name: "AivonTech", link: "/", newTab: true },
  ];

  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [student, setStudent] = useState<StudentProfileRecord | null>(null);

  useEffect(() => {
    let active = true;
    api.institute.auth
      .session()
      .then((res) => {
        if (active) {
          setStudent(res.data.authenticated ? res.data.student : null);
        }
      })
      .catch(() => {
        if (active) setStudent(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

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

  return (
    <div className="relative w-full">
      <Navbar>
        {/* Desktop Floating Navbar (matches AivonTech Company Navbar) */}
        <NavBody>
          <Link
            href="/institute"
            className="flex shrink-0 items-center gap-2.5 group px-1 py-0.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8]"
          >
            <span className="w-8 h-8 rounded-xl bg-[#1A365D] flex items-center justify-center p-1.5 shadow-sm group-hover:bg-[#00B4D8] transition-colors">
              <Logo variant="icon" className="w-full h-full" />
            </span>
            <span className="text-sm sm:text-base font-extrabold tracking-tight text-[#1A365D] whitespace-nowrap">
              AivonTech <span className="text-[#00B4D8]">Institute</span>
            </span>
          </Link>
          <NavItems items={navItems} />
          <div className="relative z-20 flex shrink-0 items-center gap-2 whitespace-nowrap">
            {student ? (
              <>
                <NavbarButton href="/institute/student" variant="secondary">
                  Dashboard
                </NavbarButton>
                <NavbarButton
                  as="button"
                  type="button"
                  onClick={handleStudentLogout}
                  variant="primary"
                >
                  Sign out
                </NavbarButton>
              </>
            ) : (
              <>
                <NavbarButton href="/institute/login" variant="secondary">
                  Student Login
                </NavbarButton>
                <NavbarButton href="/institute/signup" variant="primary">
                  Enroll Now
                </NavbarButton>
              </>
            )}
          </div>
        </NavBody>

        {/* Mobile Floating Navbar */}
        <MobileNav>
          <MobileNavHeader>
            <Link
              href="/institute"
              className="flex shrink-0 items-center gap-2.5 group px-1 py-0.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8]"
            >
              <span className="w-8 h-8 rounded-xl bg-[#1A365D] flex items-center justify-center p-1.5 shadow-sm group-hover:bg-[#00B4D8] transition-colors">
                <Logo variant="icon" className="w-full h-full" />
              </span>
              <span className="text-sm sm:text-base font-extrabold tracking-tight text-[#1A365D] whitespace-nowrap">
                AivonTech <span className="text-[#00B4D8]">Institute</span>
              </span>
            </Link>
            <MobileNavToggle
              isOpen={mobileOpen}
              onClick={() => setMobileOpen(!mobileOpen)}
            />
          </MobileNavHeader>

          <MobileNavMenu
            isOpen={mobileOpen}
            onClose={() => setMobileOpen(false)}
          >
            {navItems.map((item, idx) =>
              item.newTab ? (
                <a
                  key={`inst-mobile-${idx}`}
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileOpen(false)}
                  className="relative text-neutral-600 dark:text-neutral-300"
                >
                  <span className="block">{item.name}</span>
                </a>
              ) : (
                <Link
                  key={`inst-mobile-${idx}`}
                  href={item.link}
                  onClick={() => setMobileOpen(false)}
                  className="relative text-neutral-600 dark:text-neutral-300"
                >
                  <span className="block">{item.name}</span>
                </Link>
              ),
            )}

            <div className="flex w-full flex-col gap-3 pt-2 border-t border-slate-100">
              {student ? (
                <>
                  <NavbarButton
                    href="/institute/student"
                    onClick={() => setMobileOpen(false)}
                    variant="secondary"
                    className="w-full"
                  >
                    Dashboard
                  </NavbarButton>
                  <NavbarButton
                    as="button"
                    type="button"
                    onClick={handleStudentLogout}
                    variant="primary"
                    className="w-full"
                  >
                    Sign out ({student.enrollment_code})
                  </NavbarButton>
                </>
              ) : (
                <>
                  <NavbarButton
                    href="/institute/login"
                    onClick={() => setMobileOpen(false)}
                    variant="secondary"
                    className="w-full"
                  >
                    Student Login
                  </NavbarButton>
                  <NavbarButton
                    href="/institute/signup"
                    onClick={() => setMobileOpen(false)}
                    variant="primary"
                    className="w-full"
                  >
                    Enroll Now
                  </NavbarButton>
                </>
              )}
            </div>
          </MobileNavMenu>
        </MobileNav>
      </Navbar>
    </div>
  );
}
