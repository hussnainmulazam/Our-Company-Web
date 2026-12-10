"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { api, ApiError, type UserPublic } from "@/lib/api";
import { Logo } from "@/components/Logo";

type WorkspaceTarget = "choose" | "company" | "institute";

function AdminLoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next") || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [workspaceTarget, setWorkspaceTarget] = useState<WorkspaceTarget>(() => {
    if (nextParam.startsWith("/admin/institute")) return "institute";
    if (nextParam.startsWith("/admin?tab=")) return "company";
    return "choose";
  });
  const [existingUser, setExistingUser] = useState<UserPublic | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.auth
      .session()
      .then((res) => {
        if (!active) return;
        setExistingUser(res.authenticated ? res.user : null);
        setSessionChecked(true);
      })
      .catch(() => {
        if (active) setSessionChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const resolveDestination = (target: WorkspaceTarget): string => {
    if (nextParam.startsWith("/admin") && !nextParam.startsWith("//") && nextParam !== "/admin/login") {
      if (target === "institute" && !nextParam.startsWith("/admin/institute")) {
        return "/admin/institute";
      }
      if (target === "company" && nextParam.startsWith("/admin/institute")) {
        return "/admin";
      }
      return nextParam;
    }
    if (target === "institute") return "/admin/institute";
    if (target === "company") return "/admin";
    return "/admin?workspace=choose";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await api.auth.adminLogin({ email: email.trim(), password });
      const dest = resolveDestination(workspaceTarget);
      router.push(dest);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to sign in right now. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOutExisting = async () => {
    await api.auth.logout();
    setExistingUser(null);
    router.refresh();
  };

  return (
    <div className="min-h-[82vh] bg-[#F8FAFC] flex items-center justify-center px-6 py-24">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-[2rem] p-8 md:p-10 shadow-xl space-y-6">
        <div className="text-center">
          <Logo variant="stacked" className="h-14 w-auto mx-auto mb-5" priority />
          <span className="inline-flex items-center gap-1.5 text-[#00B4D8] font-bold tracking-[0.2em] uppercase text-xs mb-3">
            <ShieldCheck className="w-4 h-4" /> Unified Admin Portal
          </span>
          <h1 className="text-3xl font-extrabold text-[#1A365D] tracking-tight">
            Admin Sign In
          </h1>
          <p className="text-slate-500 text-sm font-light mt-2">
            One admin console for AivonTech Company and AivonTech Institute.
          </p>
        </div>

        {/* Already signed in as Admin -> Instant Workspace Selection */}
        {sessionChecked && existingUser?.role === "admin" && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
            <div className="space-y-0.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                Active Admin Session
              </p>
              <p className="text-xs text-slate-600 truncate">
                Signed in as <span className="font-bold text-[#1A365D]">{existingUser.email}</span>
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Link
                href="/admin"
                className="flex items-center justify-center gap-1.5 h-10 rounded-xl bg-[#1A365D] hover:bg-[#0c1f3a] text-white text-xs font-bold transition-colors"
              >
                <Building2 className="w-3.5 h-3.5" /> Company Admin
              </Link>
              <Link
                href="/admin/institute"
                className="flex items-center justify-center gap-1.5 h-10 rounded-xl bg-[#00B4D8] hover:bg-cyan-600 text-white text-xs font-bold transition-colors"
              >
                <GraduationCap className="w-3.5 h-3.5" /> Institute Admin
              </Link>
            </div>
            <button
              type="button"
              onClick={handleSignOutExisting}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-rose-600 pt-1"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign out and switch admin account
            </button>
          </div>
        )}

        {/* Signed in as non-admin standard user notice */}
        {sessionChecked && existingUser && existingUser.role !== "admin" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 space-y-1">
            <p className="font-bold">Admin privileges required</p>
            <p>
              Currently signed in as <span className="font-semibold">{existingUser.email}</span> (
              {existingUser.role}). Enter administrator credentials below to switch into the Admin Console.
            </p>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-login-email" className="text-sm font-bold text-[#1A365D] block">
              Admin Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                id="admin-login-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@aivontech.com"
                className="w-full h-12 bg-[#F8FAFC] border border-slate-200 text-slate-800 rounded-xl pl-11 pr-4 focus:outline-none focus:ring-2 focus:ring-[#00B4D8] focus:border-transparent"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="admin-login-password" className="text-sm font-bold text-[#1A365D] block">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-[#00B4D8] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                id="admin-login-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full h-12 bg-[#F8FAFC] border border-slate-200 text-slate-800 rounded-xl pl-11 pr-11 focus:outline-none focus:ring-2 focus:ring-[#00B4D8] focus:border-transparent"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Open into AivonTech or AivonTech Institute (or prompt selector) */}
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
              Open Workspace After Sign In
            </span>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
              {(
                [
                  ["choose", "Choose"],
                  ["company", "AivonTech"],
                  ["institute", "Institute"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setWorkspaceTarget(val)}
                  className={`py-2 rounded-lg text-xs font-bold transition-all ${
                    workspaceTarget === val
                      ? "bg-[#1A365D] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#1A365D]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-12 bg-[#1A365D] hover:bg-[#0c1f3a] text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Authenticating...
              </>
            ) : (
              <>
                Sign in to Admin Console <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <p className="text-center text-sm text-slate-500 pt-1">
          Client or student account?{" "}
          <Link href="/login" className="font-bold text-[#00B4D8] hover:underline">
            Standard login
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[82vh] bg-[#F8FAFC]" />}>
      <AdminLoginFormContent />
    </Suspense>
  );
}
