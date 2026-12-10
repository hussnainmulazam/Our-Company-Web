"use client";

import { usePathname } from "next/navigation";
import { FloatingContact } from "@/components/floating-contact";
import { Footer } from "@/components/Footer";
import { InstituteFooter } from "@/components/institute/InstituteFooter";
import { InstituteNavbar } from "@/components/institute/InstituteNavbar";
import NavbarDemo from "@/components/resizable-navbar-demo";

export function SiteChromeShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";

  const isAdminDashboard =
    pathname === "/admin" ||
    (pathname.startsWith("/admin/") && !pathname.startsWith("/admin/login"));
  const isUserDashboard =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const isStudentDashboard =
    pathname === "/institute/student" || pathname.startsWith("/institute/student/");

  if (isAdminDashboard || isUserDashboard || isStudentDashboard) {
    return <main className="flex-1 min-h-screen">{children}</main>;
  }

  const isInstitute = pathname === "/institute" || pathname.startsWith("/institute/");

  if (isInstitute) {
    return (
      <>
        <InstituteNavbar />
        <main className="flex-1 pt-20">{children}</main>
        <InstituteFooter />
      </>
    );
  }

  return (
    <>
      <NavbarDemo />
      <main className="flex-1 pt-20">{children}</main>
      <Footer />
      <FloatingContact />
    </>
  );
}
