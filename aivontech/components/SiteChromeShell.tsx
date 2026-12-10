"use client";

import { usePathname } from "next/navigation";
import { FloatingContact } from "@/components/floating-contact";
import { Footer } from "@/components/Footer";
import { InstituteFooter } from "@/components/institute/InstituteFooter";
import { InstituteNavbar } from "@/components/institute/InstituteNavbar";
import NavbarDemo from "@/components/resizable-navbar-demo";

export function SiteChromeShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const isInstitute = pathname === "/institute" || pathname.startsWith("/institute/");

  if (isInstitute) {
    return (
      <>
        <InstituteNavbar />
        <main className="flex-1">{children}</main>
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
