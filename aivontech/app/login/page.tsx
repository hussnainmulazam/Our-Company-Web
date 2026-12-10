"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Loader2, Lock, Mail } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Logo } from "@/components/Logo";

function GoogleIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const oauthError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    oauthError ? "Google sign-in could not be completed. Please try again." : null,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const auth = await api.auth.login({ email: email.trim(), password });
      const explicitNext = searchParams.get("next");
      const defaultTarget = auth.user?.role === "admin" ? "/admin?workspace=choose" : "/dashboard";
      const candidateNext = explicitNext || defaultTarget;
      const safeNext =
        candidateNext.startsWith("/") && !candidateNext.startsWith("//")
          ? candidateNext
          : defaultTarget;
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
    <div className="min-h-[80vh] bg-[#F8FAFC] flex items-center justify-center px-6 py-20">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-[2rem] p-8 md:p-10 shadow-xl">
        <div className="mb-8 text-center">
          <Logo variant="stacked" className="h-16 w-auto mx-auto mb-5" priority />
          <span className="text-[#00B4D8] font-bold tracking-[0.2em] uppercase text-xs block mb-3">
            Client Portal
          </span>
          <h1 className="text-3xl font-extrabold text-[#1A365D] tracking-tight">
            Sign in to AIvontech
          </h1>
          <p className="text-slate-500 text-sm font-light mt-2">
            Access your architectural inquiries, applications, and workspace.
          </p>
        </div>

        <a
          href={api.auth.googleLoginUrl(nextPath)}
          className="w-full h-12 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#1A365D] font-semibold text-sm flex items-center justify-center gap-3 transition-colors shadow-sm"
        >
          <GoogleIcon />
          Continue with Google
        </a>

        <div className="my-6 flex items-center gap-4">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-xs uppercase tracking-widest text-slate-400 font-semibold">or</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {errorMessage && (
          <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="login-email" className="text-sm font-bold text-[#1A365D] block">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full h-12 bg-[#F8FAFC] border border-slate-200 text-slate-800 rounded-xl pl-11 pr-4 focus:outline-none focus:ring-2 focus:ring-[#00B4D8] focus:border-transparent"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="text-sm font-bold text-[#1A365D] block">
                Password
              </label>
              <Link href="/forgot-password" className="text-xs font-semibold text-[#00B4D8] hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full h-12 bg-[#F8FAFC] border border-slate-200 text-slate-800 rounded-xl pl-11 pr-4 focus:outline-none focus:ring-2 focus:ring-[#00B4D8] focus:border-transparent"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-12 bg-[#1A365D] hover:bg-[#0c1f3a] text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Signing in...
              </>
            ) : (
              <>
                Sign in <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="font-bold text-[#00B4D8] hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[80vh] bg-[#F8FAFC]" />}>
      <LoginFormContent />
    </Suspense>
  );
}
