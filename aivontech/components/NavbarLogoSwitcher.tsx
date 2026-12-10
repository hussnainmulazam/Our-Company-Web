"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  GraduationCap,
  ShieldCheck,
} from "lucide-react";
import { Logo } from "@/components/Logo";

interface NavbarLogoSwitcherProps {
  variant?: "company" | "institute";
  userRole?: string | null;
}

export function NavbarLogoSwitcher({ userRole }: NavbarLogoSwitcherProps) {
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

  const isAdmin = userRole === "admin";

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
      <Link
        href="/"
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex shrink-0 items-center px-2 py-1 text-sm font-normal text-black rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B4D8]"
      >
        <Logo className="h-8 w-auto" priority />
      </Link>

      {open && (
        <div
          role="menu"
          aria-label="Websites"
          onMouseEnter={openMenu}
          onMouseLeave={scheduleClose}
          className="absolute left-0 top-full pt-2.5 w-72 z-50"
        >
          <div className="rounded-2xl bg-white border border-slate-200/90 shadow-2xl shadow-slate-900/12 p-2 space-y-1">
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

            {isAdmin && (
              <a
                href="/admin?workspace=choose"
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
                    <span className="block text-xs font-extrabold truncate">Admin Dashboard</span>
                    <span className="block text-[11px] text-slate-500 truncate">Open in new tab</span>
                  </span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
