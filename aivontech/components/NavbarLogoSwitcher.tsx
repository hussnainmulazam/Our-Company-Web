"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Building2,
  ExternalLink,
  GraduationCap,
  LayoutDashboard,
  ShieldCheck,
} from "lucide-react";
import { Logo } from "@/components/Logo";

interface NavbarLogoSwitcherProps {
  variant: "company" | "institute";
  userRole?: string | null;
}

export function NavbarLogoSwitcher({ variant, userRole }: NavbarLogoSwitcherProps) {
  const [open, setOpen] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const openMenu = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpen(true);
  };

  const scheduleClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
    }, 150);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative z-30 flex shrink-0 items-center"
      onMouseEnter={openMenu}
      onMouseLeave={scheduleClose}
      onFocus={openMenu}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          scheduleClose();
        }
      }}
    >
      {variant === "company" ? (
        <Link
          href="/"
          aria-haspopup="menu"
          aria-expanded={open}
          className="flex shrink-0 items-center px-2 py-1 text-sm font-normal text-black rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8]"
        >
          <Logo className="h-8 w-auto" priority />
        </Link>
      ) : (
        <Link
          href="/institute"
          aria-haspopup="menu"
          aria-expanded={open}
          className="flex shrink-0 items-center gap-2.5 group px-1 py-0.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8]"
        >
          <span className="w-8 h-8 rounded-xl bg-[#1A365D] flex items-center justify-center p-1.5 shadow-sm group-hover:bg-[#00B4D8] transition-colors">
            <Logo variant="icon" className="w-full h-full" />
          </span>
          <span className="text-sm sm:text-base font-extrabold tracking-tight text-[#1A365D] whitespace-nowrap">
            AivonTech <span className="text-[#00B4D8]">Institute</span>
          </span>
        </Link>
      )}

      {open && (
        <div
          role="menu"
          aria-label="AivonTech platforms and admin consoles"
          onMouseEnter={openMenu}
          onMouseLeave={scheduleClose}
          className="absolute left-0 top-full pt-2.5 w-72 z-50"
        >
          <div className="rounded-2xl bg-white border border-slate-200/90 shadow-2xl shadow-slate-900/12 p-2 space-y-1">
            <p className="px-3 pt-1.5 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
              Websites
            </p>

            {variant === "company" ? (
              <Link
                href="/"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50/80 text-[#1A365D] hover:bg-[#00B4D8]/10 transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#1A365D] text-white flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold truncate">AivonTech Company</span>
                    <span className="block text-[11px] text-slate-500 truncate">Services &amp; Careers</span>
                  </span>
                </span>
              </Link>
            ) : (
              <a
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[#1A365D] hover:bg-[#00B4D8]/10 transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#1A365D] text-white flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold truncate">AivonTech Company</span>
                    <span className="block text-[11px] text-slate-500 truncate">Open main site</span>
                  </span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </a>
            )}

            {variant === "institute" ? (
              <Link
                href="/institute"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50/80 text-[#1A365D] hover:bg-[#00B4D8]/10 transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#00B4D8] text-white flex items-center justify-center shrink-0">
                    <GraduationCap className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold truncate">AivonTech Institute</span>
                    <span className="block text-[11px] text-slate-500 truncate">Academy &amp; Courses</span>
                  </span>
                </span>
              </Link>
            ) : (
              <a
                href="/institute"
                target="_blank"
                rel="noopener noreferrer"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[#1A365D] hover:bg-[#00B4D8]/10 transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#00B4D8] text-white flex items-center justify-center shrink-0">
                    <GraduationCap className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold truncate">AivonTech Institute</span>
                    <span className="block text-[11px] text-slate-500 truncate">Open in new tab</span>
                  </span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-[#00B4D8] shrink-0" />
              </a>
            )}

            {userRole === "user" && (
              <Link
                href="/dashboard"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[#1A365D] hover:bg-slate-100/80 transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-slate-100 text-[#1A365D] flex items-center justify-center shrink-0">
                    <LayoutDashboard className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold truncate">Client Dashboard</span>
                    <span className="block text-[11px] text-slate-500 truncate">Inquiries &amp; profile</span>
                  </span>
                </span>
              </Link>
            )}

            <div className="my-1.5 border-t border-slate-100" />
            <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-[#00B4D8]">
              Admin Pages (New Tab)
            </p>

            <a
              href="/admin"
              target="_blank"
              rel="noopener noreferrer"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[#1A365D] hover:bg-slate-100/80 transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-slate-100 text-[#1A365D] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-extrabold truncate">AivonTech Admin</span>
                  <span className="block text-[11px] text-slate-500 truncate">Company console</span>
                </span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </a>

            <a
              href="/admin/institute"
              target="_blank"
              rel="noopener noreferrer"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[#1A365D] hover:bg-cyan-50/80 transition-colors"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-cyan-50 text-[#00B4D8] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-extrabold truncate">Institute Admin</span>
                  <span className="block text-[11px] text-slate-500 truncate">Courses, batches &amp; fees</span>
                </span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-[#00B4D8] shrink-0" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
