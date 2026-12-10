"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { NavbarLogoSwitcher } from "@/components/NavbarLogoSwitcher";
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
          <NavbarLogoSwitcher variant="institute" />
          <NavItems items={navItems} />
          <div className="relative z-20 flex shrink-0 items-center gap-2 whitespace-nowrap">
            {student ? (
              <>
                <NavbarButton href="/institute/student" variant="secondary">
                  My Learning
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
            <NavbarLogoSwitcher variant="institute" />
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
                    My Learning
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
