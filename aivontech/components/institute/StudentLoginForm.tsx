"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, GraduationCap, Loader2, Lock, Mail } from "lucide-react";
import { ToastContainer, type ToastItem } from "@/components/admin/ToastBanner";
import { ExistingCompanySessionCard } from "@/components/institute/ExistingCompanySessionCard";
import { Logo } from "@/components/Logo";
import { api, ApiError } from "@/lib/api";
import { sanitizeInstituteNextPath } from "@/lib/utils";

export function StudentLoginForm() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);

  const pushToast = useCallback((type: "success" | "error", message: string) => {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const navigateToStudentPortal = useCallback(() => {
    const rawNext =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("next")
        : null;
    const safeNext = sanitizeInstituteNextPath(rawNext, "/institute/student");
    router.push(safeNext);
    router.refresh();
  }, [router]);

  const handleSessionError = useCallback(
    (msg: string) => {
      setErrorMessage(msg);
      pushToast("error", msg);
    },
    [pushToast],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!email.trim() || !password) {
      const msg = "Please enter both your email address and password.";
      setErrorMessage(msg);
      pushToast("error", msg);
      return;
    }

    setSubmitting(true);
    try {
      await api.institute.auth.login({ email: email.trim(), password });
      navigateToStudentPortal();
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Unable to sign in right now. Please try again.";
      setErrorMessage(msg);
      pushToast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] bg-[#F8FAFC] flex items-center justify-center px-4 sm:px-6 py-16">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-[2rem] p-8 sm:p-10 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1A365D] flex items-center justify-center p-2.5 shadow-sm">
            <Logo variant="icon" className="w-full h-full" />
          </div>
          <span className="inline-flex items-center gap-1.5 text-[#00B4D8] font-bold tracking-[0.18em] uppercase text-xs pt-2">
            <GraduationCap className="w-4 h-4" /> AivonTech Institute
          </span>
          <h1 className="text-3xl font-extrabold text-[#1A365D] tracking-tight">Student Login</h1>
          <p className="text-sm text-slate-500 font-light">
            Sign in to access My Learning, enrollments, attendance, fees, and certificates.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {errorMessage}
          </div>
        )}

        <ExistingCompanySessionCard
          mode="login"
          onActivated={navigateToStudentPortal}
          onError={handleSessionError}
        />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="student-login-email" className="text-xs font-bold uppercase text-slate-500 block">
              Student Email *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="student-login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                className="w-full h-11 rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-4 text-sm focus:border-[#00B4D8] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="student-login-password" className="text-xs font-bold uppercase text-slate-500 block">
              Password *
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="student-login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full h-11 rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-11 text-sm focus:border-[#00B4D8] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#1A365D] p-1 rounded"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Signing in...
              </>
            ) : (
              <>
                Sign in to My Learning <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 text-center space-y-2 text-sm text-slate-500">
          <p>
            New to AivonTech Institute?{" "}
            <Link href="/institute/signup" className="font-bold text-[#00B4D8] hover:underline">
              Create student account
            </Link>
          </p>
          <p className="text-xs text-slate-400">
            Student sessions are isolated and never affect AIvontech company/admin accounts.
          </p>
        </div>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
