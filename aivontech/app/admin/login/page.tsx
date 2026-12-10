"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Logo } from "@/components/Logo";

function AdminLoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await api.auth.adminLogin({ email: email.trim(), password });
      const safeNext =
        nextPath.startsWith("/admin") && !nextPath.startsWith("//") && nextPath !== "/admin/login"
          ? nextPath
          : "/admin";
      router.push(safeNext);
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

  return (
    <div className="min-h-[82vh] bg-[#F8FAFC] flex items-center justify-center px-6 py-24">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-[2rem] p-8 md:p-10 shadow-xl">
        <div className="mb-8 text-center">
          <Logo variant="stacked" className="h-14 w-auto mx-auto mb-5" priority />
          <span className="inline-flex items-center gap-1.5 text-[#00B4D8] font-bold tracking-[0.2em] uppercase text-xs mb-3">
            <ShieldCheck className="w-4 h-4" /> Admin Portal
          </span>
          <h1 className="text-3xl font-extrabold text-[#1A365D] tracking-tight">
            Admin Sign In
          </h1>
          <p className="text-slate-500 text-sm font-light mt-2">
            Authorized personnel only. Failed attempts are rate-limited.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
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
                placeholder="admin@company.com"
                className="w-full h-12 bg-[#F8FAFC] border border-slate-200 text-slate-800 rounded-xl pl-11 pr-4 focus:outline-none focus:ring-2 focus:ring-[#00B4D8] focus:border-transparent"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="admin-login-password" className="text-sm font-bold text-[#1A365D] block">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                id="admin-login-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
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

        <p className="mt-6 text-center text-sm text-slate-500">
          Client account?{" "}
          <Link href="/login" className="font-bold text-[#00B4D8] hover:underline">
            Go to standard login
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
