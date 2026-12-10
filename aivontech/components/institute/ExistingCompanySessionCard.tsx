"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { api, ApiError, type UserPublic } from "@/lib/api";

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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

interface ExistingCompanySessionCardProps {
  mode: "login" | "signup";
  phone?: string;
  city?: string;
  education?: string;
  onActivated: () => void;
  onError: (message: string) => void;
}

export function ExistingCompanySessionCard({
  mode,
  phone,
  city,
  education,
  onActivated,
  onError,
}: ExistingCompanySessionCardProps) {
  const [companyUser, setCompanyUser] = useState<UserPublic | null>(null);
  const [checked, setChecked] = useState(false);
  const [activating, setActivating] = useState(false);
  const activatingRef = useRef(false);

  const handleActivate = useCallback(async () => {
    if (activatingRef.current) return;
    activatingRef.current = true;
    setActivating(true);
    try {
      await api.institute.auth.activateStudent({
        phone: phone?.trim() || null,
        city: city?.trim() || null,
        education: education?.trim() || null,
      });
      onActivated();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unable to activate student access for your AivonTech account right now.";
      onError(msg);
      activatingRef.current = false;
      setActivating(false);
    }
  }, [phone, city, education, onActivated, onError]);

  useEffect(() => {
    let active = true;
    const isOAuthReturn =
      mode === "login" &&
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("oauth") === "1";

    api.auth
      .session()
      .then(async (res) => {
        if (!active) return;
        if (res.authenticated && res.user) {
          setCompanyUser(res.user);
          if (isOAuthReturn && res.user.role === "user" && !activatingRef.current) {
            activatingRef.current = true;
            setActivating(true);
            try {
              await api.institute.auth.activateStudent();
              if (active) {
                onActivated();
              }
              return;
            } catch (err) {
              if (!active) return;
              const msg =
                err instanceof ApiError
                  ? err.message
                  : "Unable to activate student access for your AivonTech account right now.";
              onError(msg);
              activatingRef.current = false;
              setActivating(false);
            }
          }
        }
        if (active) setChecked(true);
      })
      .catch(() => {
        if (active) setChecked(true);
      });
    return () => {
      active = false;
    };
  }, [mode, onActivated, onError]);

  if (!checked) {
    return null;
  }

  if (companyUser && companyUser.role === "user") {
    return (
      <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-[#0096B8] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#1A365D]">
              Signed in to AivonTech as {companyUser.email}
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              Use your existing AivonTech account ({companyUser.name}) to enter the Student Portal with
              one click — no separate registration or password required.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={activating}
          onClick={handleActivate}
          className="w-full h-11 rounded-xl bg-[#00B4D8] hover:bg-[#1A365D] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
        >
          {activating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Opening Student Portal...
            </>
          ) : (
            <>
              Continue as {companyUser.name || companyUser.email} <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    );
  }

  if (companyUser && companyUser.role === "admin") {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 flex items-start gap-2">
        <span className="font-semibold">Admin session active:</span>
        <span>
          Signed in as {companyUser.email}. Student accounts use separate cookies and require a
          non-admin learner email.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <a
        href={api.auth.googleLoginUrl("/institute/login?oauth=1")}
        className="w-full h-11 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#1A365D] font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors shadow-sm"
      >
        <GoogleIcon />
        Continue with Google (AivonTech Account)
      </a>
      <p className="text-center text-[11px] text-slate-500">
        Already registered on the AivonTech site?{" "}
        <Link
          href="/login?next=%2Finstitute%2Flogin"
          className="font-semibold text-[#00B4D8] hover:underline"
        >
          Sign in with your AivonTech account
        </Link>
      </p>
      <div className="flex items-center gap-3 pt-1">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="text-[11px] uppercase tracking-widest text-slate-400 font-semibold">
          {mode === "signup" ? "or register with email" : "or student email & password"}
        </span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>
    </div>
  );
}
