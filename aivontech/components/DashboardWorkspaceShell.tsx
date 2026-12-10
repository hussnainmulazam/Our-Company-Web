"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { LogOut, Menu, X } from "lucide-react";
import { Logo } from "@/components/Logo";

export interface WorkspaceNavItem {
  id: string;
  label: string;
  Icon: LucideIcon;
  href?: string;
  active: boolean;
  badge?: string | number;
  external?: boolean;
  onClick?: () => void;
}

export interface WorkspaceNavGroup {
  heading?: string;
  accent?: "cyan" | "slate";
  items: WorkspaceNavItem[];
}

interface DashboardWorkspaceShellProps {
  brandTitle: string;
  brandSubtitle: string;
  brandHref: string;
  roleBadge: string;
  userName: string;
  userEmail: string;
  navGroups: WorkspaceNavGroup[];
  sidebarHeaderExtra?: React.ReactNode;
  headerLeft?: React.ReactNode;
  headerCenter?: React.ReactNode;
  headerRight?: React.ReactNode;
  onLogout: () => void;
  children: React.ReactNode;
}

export function DashboardWorkspaceShell({
  brandTitle,
  brandSubtitle,
  brandHref,
  roleBadge,
  userName,
  userEmail,
  navGroups,
  sidebarHeaderExtra,
  headerLeft,
  headerCenter,
  headerRight,
  onLogout,
  children,
}: DashboardWorkspaceShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const initials = (userName || userEmail || "U")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const renderSidebarBody = (closeOnSelect = false) => (
    <div className="flex flex-col h-full bg-[#0F2544] text-slate-200">
      {/* Brand Block */}
      <div className="shrink-0 px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2">
        <Link
          href={brandHref}
          onClick={() => closeOnSelect && setMobileOpen(false)}
          className="flex items-center gap-3 min-w-0 group"
        >
          <span className="w-9 h-9 rounded-xl bg-white/10 group-hover:bg-[#00B4D8]/25 flex items-center justify-center p-1.5 shrink-0 transition-colors">
            <Logo variant="icon" className="w-full h-full" />
          </span>
          <div className="min-w-0">
            <span className="block text-sm font-extrabold text-white truncate">
              {brandTitle}
            </span>
            <span className="block text-[10px] font-bold uppercase tracking-widest text-cyan-300 truncate">
              {brandSubtitle}
            </span>
          </div>
        </Link>
        {closeOnSelect && (
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Optional Sidebar Switcher */}
      {sidebarHeaderExtra && (
        <div className="shrink-0 px-4 pt-4">{sidebarHeaderExtra}</div>
      )}

      {/* Navigation Links */}
      <nav
        aria-label="Workspace sidebar navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-6"
      >
        {navGroups.map((group, gIdx) => (
          <div key={group.heading || `group-${gIdx}`} className="space-y-1">
            {group.heading && (
              <p
                className={`px-3 pb-1 text-[10px] font-extrabold uppercase tracking-widest ${
                  group.accent === "cyan" ? "text-cyan-300" : "text-slate-400"
                }`}
              >
                {group.heading}
              </p>
            )}
            {group.items.map(({ id, label, Icon, href, active, badge, onClick }) => {
              const baseClasses = `w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all text-left ${
                active
                  ? "bg-[#00B4D8] text-[#0F2544] font-extrabold shadow-sm"
                  : "text-slate-300 hover:bg-white/8 hover:text-white"
              }`;

              const content = (
                <>
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? "text-[#0F2544]" : "text-cyan-300/80"
                      }`}
                    />
                    <span className="truncate">{label}</span>
                  </span>
                  {badge !== undefined && badge !== "" && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${
                        active
                          ? "bg-[#0F2544]/15 text-[#0F2544]"
                          : "bg-white/10 text-cyan-200"
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </>
              );

              if (onClick || !href) {
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onClick?.();
                      if (closeOnSelect) setMobileOpen(false);
                    }}
                    className={baseClasses}
                  >
                    {content}
                  </button>
                );
              }

              return (
                <Link
                  key={id}
                  href={href}
                  onClick={() => closeOnSelect && setMobileOpen(false)}
                  className={baseClasses}
                >
                  {content}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Pinned Account & Sign Out Footer */}
      <div className="shrink-0 p-4 border-t border-white/10 bg-[#0B1C34] space-y-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#00B4D8]/20 border border-cyan-400/30 text-cyan-200 font-extrabold text-xs flex items-center justify-center shrink-0">
            {initials || "A"}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-bold text-white truncate">{userName}</p>
              <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-bold uppercase text-cyan-200 shrink-0">
                {roleBadge}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">{userEmail}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (closeOnSelect) setMobileOpen(false);
            onLogout();
          }}
          className="w-full h-9 rounded-xl border border-white/15 bg-white/5 hover:bg-rose-500/20 hover:border-rose-400/40 text-xs font-bold text-slate-200 hover:text-white flex items-center justify-center gap-2 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Static Desktop Sidebar */}
      <aside className="hidden lg:block w-72 shrink-0 sticky top-0 h-screen z-30 border-r border-slate-800/80 shadow-lg">
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation drawer"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Compact Top Workspace Bar */}
        <header className="sticky top-0 z-20 min-h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open workspace menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-[#1A365D] hover:bg-slate-50"
            >
              <Menu className="w-5 h-5" />
            </button>
            {headerLeft}
          </div>

          {headerCenter && (
            <div className="flex items-center justify-center">{headerCenter}</div>
          )}

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {headerRight}
            <button
              type="button"
              onClick={onLogout}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign out
            </button>
          </div>
        </header>

        {/* Dashboard Body */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
