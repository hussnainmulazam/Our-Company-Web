"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Logo } from "@/components/Logo";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"loading" | "success" | "error">(
    token ? "loading" : "error",
  );
  const [message, setMessage] = useState<string>(
    token ? "Verifying your email address..." : "No verification token was provided.",
  );

  useEffect(() => {
    if (!token) return;
    let active = true;
    api.auth
      .verifyEmail(token)
      .then((res) => {
        if (!active) return;
        setStatus("success");
        setMessage(res.message);
      })
      .catch((err) => {
        if (!active) return;
        setStatus("error");
        setMessage(err instanceof ApiError ? err.message : "Verification link is invalid or expired.");
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="min-h-[80vh] bg-[#F8FAFC] flex items-center justify-center px-6 py-20">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-[2rem] p-8 md:p-10 shadow-xl text-center space-y-5">
        <Logo variant="stacked" className="h-14 w-auto mx-auto" />
        {status === "loading" && (
          <>
            <Loader2 className="w-12 h-12 text-[#00B4D8] animate-spin mx-auto" />
            <h1 className="text-2xl font-extrabold text-[#1A365D]">Verifying email...</h1>
            <p className="text-slate-500 text-sm">{message}</p>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h1 className="text-2xl font-extrabold text-[#1A365D]">Email Verified</h1>
            <p className="text-slate-600 text-sm">{message}</p>
            <Link
              href="/"
              className="inline-block px-6 py-3 bg-[#1A365D] text-white font-bold rounded-xl text-sm"
            >
              Back to Home
            </Link>
          </>
        )}

        {status === "error" && (
          <>
            <XCircle className="w-12 h-12 text-rose-500 mx-auto" />
            <h1 className="text-2xl font-extrabold text-[#1A365D]">Verification Failed</h1>
            <p className="text-slate-600 text-sm">{message}</p>
            <Link
              href="/login"
              className="inline-block px-6 py-3 bg-[#1A365D] text-white font-bold rounded-xl text-sm"
            >
              Back to Sign in
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-[80vh] bg-[#F8FAFC]" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
