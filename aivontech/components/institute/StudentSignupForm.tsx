"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  User,
} from "lucide-react";
import { ToastContainer, type ToastItem } from "@/components/admin/ToastBanner";
import { Logo } from "@/components/Logo";
import { api, ApiError } from "@/lib/api";
import { sanitizeInstituteNextPath } from "@/lib/utils";

export function StudentSignupForm() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [education, setEducation] = useState("");
  const [websiteHp, setWebsiteHp] = useState("");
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (name.trim().length < 2) {
      const msg = "Please enter your full name (at least 2 characters).";
      setErrorMessage(msg);
      pushToast("error", msg);
      return;
    }
    if (password.length < 8) {
      const msg =
        "Password must be at least 8 characters and include upper, lower, digit, and symbol.";
      setErrorMessage(msg);
      pushToast("error", msg);
      return;
    }

    setSubmitting(true);
    try {
      await api.institute.auth.signup({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || null,
        city: city.trim() || null,
        education: education.trim() || null,
        website_hp: websiteHp || undefined,
      });
      const rawNext =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")
          : null;
      const safeNext = sanitizeInstituteNextPath(rawNext, "/institute/student");
      router.push(safeNext);
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Registration failed. Please verify your inputs.";
      setErrorMessage(msg);
      pushToast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[82vh] bg-[#F8FAFC] flex items-center justify-center px-4 sm:px-6 py-16">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-[2rem] p-8 sm:p-10 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1A365D] flex items-center justify-center p-2.5 shadow-sm">
            <Logo variant="icon" className="w-full h-full" />
          </div>
          <span className="inline-flex items-center gap-1.5 text-[#00B4D8] font-bold tracking-[0.18em] uppercase text-xs pt-2">
            <GraduationCap className="w-4 h-4" /> AivonTech Institute Admissions
          </span>
          <h1 className="text-3xl font-extrabold text-[#1A365D] tracking-tight">Student Registration</h1>
          <p className="text-sm text-slate-500 font-light">
            Create your student account to enroll in cohorts, track attendance, and download certificates.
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

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Anti-bot honeypot field */}
          <input
            type="text"
            name="website_hp"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={websiteHp}
            onChange={(e) => setWebsiteHp(e.target.value)}
            className="hidden"
          />

          <div className="space-y-1.5">
            <label htmlFor="stu-name" className="text-xs font-bold uppercase text-slate-500 block">
              Full Name *
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="stu-name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Zainab Fatima"
                className="w-full h-11 rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-4 text-sm focus:border-[#00B4D8] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="stu-email" className="text-xs font-bold uppercase text-slate-500 block">
              Email Address *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="stu-email"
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
            <label htmlFor="stu-password" className="text-xs font-bold uppercase text-slate-500 block">
              Password *
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="stu-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 chars, upper/lower, number & symbol"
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
            <p className="text-[11px] text-slate-400">
              Use at least 8 characters with uppercase, lowercase, digit, and special character (avoid common
              passphrases).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="stu-phone" className="text-xs font-bold uppercase text-slate-500 block">
                Phone
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="stu-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300 0000000"
                  className="w-full h-11 rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-4 text-sm focus:border-[#00B4D8] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="stu-city" className="text-xs font-bold uppercase text-slate-500 block">
                City
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="stu-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Okara / Lahore"
                  className="w-full h-11 rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-4 text-sm focus:border-[#00B4D8] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="stu-education" className="text-xs font-bold uppercase text-slate-500 block">
              Current Education / Background
            </label>
            <input
              id="stu-education"
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              placeholder="e.g. BS Computer Science, Self-taught Developer"
              className="w-full h-11 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 text-sm focus:border-[#00B4D8] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Creating student account...
              </>
            ) : (
              <>
                Create Student Account <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <p className="pt-2 border-t border-slate-100 text-center text-sm text-slate-500">
          Already enrolled or registered?{" "}
          <Link href="/institute/login" className="font-bold text-[#00B4D8] hover:underline">
            Sign in
          </Link>
        </p>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
