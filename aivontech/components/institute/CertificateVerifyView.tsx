"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  BookOpen,
  Calendar,
  CheckCircle2,
  Loader2,
  Search,
  ShieldAlert,
} from "lucide-react";
import { api, ApiError, type PublicCertificateVerifyData } from "@/lib/api";

interface Props {
  initialCode?: string;
  initialRecord?: PublicCertificateVerifyData | null;
  initialChecked?: boolean;
}

export function CertificateVerifyView({
  initialCode = "",
  initialRecord = null,
  initialChecked = false,
}: Props) {
  const router = useRouter();
  const [codeInput, setCodeInput] = useState(initialCode);
  const [record, setRecord] = useState<PublicCertificateVerifyData | null>(initialRecord);
  const [notFound, setNotFound] = useState(initialChecked && !initialRecord && Boolean(initialCode));
  const [loading, setLoading] = useState(Boolean(initialCode) && !initialChecked);

  useEffect(() => {
    if (!initialCode || initialChecked) return;
    let active = true;
    async function lookup() {
      setLoading(true);
      setNotFound(false);
      try {
        const res = await api.institute.verifyCertificate(initialCode);
        if (!active) return;
        setRecord(res.data);
      } catch (err) {
        if (!active) return;
        setRecord(null);
        setNotFound(err instanceof ApiError ? err.status === 404 : true);
      } finally {
        if (active) setLoading(false);
      }
    }
    lookup();
    return () => {
      active = false;
    };
  }, [initialChecked, initialCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = codeInput.trim();
    if (!trimmed) return;
    router.push(`/institute/verify/${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="bg-[#F8FAFC] min-h-[75vh] py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <header className="text-center space-y-3">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#00B4D8]/10 text-[#1A365D] text-xs font-extrabold uppercase tracking-wider">
            <BadgeCheck className="w-4 h-4 text-[#00B4D8]" /> Public Credential Registry
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1A365D]">
            Certificate Verification
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto">
            Confirm the authenticity and standing of any AivonTech Institute certificate using its
            verification code or certificate number.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <label htmlFor="verify-code-input" className="sr-only">
              Verification code or certificate number
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="verify-code-input"
              required
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Enter verification code (e.g. AIV-VER-...) or certificate number"
              className="w-full h-11 pl-10 pr-4 rounded-2xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#00B4D8]/30 focus:border-[#00B4D8]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-11 px-6 rounded-2xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify Code"}
          </button>
        </form>

        {loading && (
          <div className="bg-white border border-slate-200 rounded-[2rem] p-12 text-center space-y-3 shadow-sm">
            <Loader2 className="w-8 h-8 text-[#00B4D8] animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-600">
              Checking credential registry...
            </p>
          </div>
        )}

        {!loading && !record && !notFound && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#00B4D8]">
                1. Enter Credential Code
              </span>
              <p className="text-xs text-slate-600 leading-relaxed">
                Look up using either the verification code (<span className="font-mono">AIV-VER-...</span>) or certificate number printed on the graduate PDF.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#00B4D8]">
                2. Instant Registry Match
              </span>
              <p className="text-xs text-slate-600 leading-relaxed">
                Confirms graduate name, completed program, student ID, issue date, and academic grade directly from AivonTech Institute records.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#00B4D8]">
                3. Revocation Check
              </span>
              <p className="text-xs text-slate-600 leading-relaxed">
                Clearly displays authentic vs revoked credential status so employers and institutions can rely on verified outcomes.
              </p>
            </div>
          </section>
        )}

        {!loading && notFound && (
          <div className="bg-white border border-rose-200 rounded-[2rem] p-8 sm:p-10 text-center space-y-3 shadow-sm">
            <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto" />
            <h2 className="text-xl font-extrabold text-[#1A365D]">
              Certificate Not Found
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              No active certificate matched code{" "}
              <span className="font-mono font-bold text-[#1A365D]">{initialCode}</span>. Please
              double-check the verification code and try again.
            </p>
          </div>
        )}

        {!loading && record && (
          <article
            className={`bg-white rounded-[2rem] p-8 sm:p-10 shadow-sm border space-y-6 ${
              record.valid ? "border-emerald-200" : "border-rose-200"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="flex items-center gap-3">
                {record.valid ? (
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                    <ShieldAlert className="w-7 h-7" />
                  </div>
                )}
                <div>
                  <p
                    className={`text-xs font-extrabold uppercase tracking-wider ${
                      record.valid ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {record.valid ? "Verified Authentic Credential" : "Revoked Credential"}
                  </p>
                  <h2 className="text-2xl font-extrabold text-[#1A365D]">{record.student_name}</h2>
                </div>
              </div>

              <span className="px-3.5 py-1.5 rounded-xl bg-slate-100 font-mono text-xs font-bold text-[#1A365D]">
                {record.certificate_number}
              </span>
            </div>

            {!record.valid && record.revoked_reason && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
                <strong>Revocation Notice:</strong> {record.revoked_reason}
              </div>
            )}

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
              <div className="rounded-2xl bg-slate-50 p-4">
                <dt className="text-xs font-bold uppercase text-slate-400">Completed Program</dt>
                <dd className="font-bold text-[#1A365D] mt-1 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#00B4D8] shrink-0" />
                  {record.course_title}
                </dd>
                <dd className="text-xs text-slate-500 mt-1">
                  {record.course_category} · {record.course_duration}
                </dd>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <dt className="text-xs font-bold uppercase text-slate-400">Standing & Grade</dt>
                <dd className="font-bold text-[#1A365D] mt-1 flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#00B4D8] shrink-0" />
                  {record.grade || "Completed in Good Standing"}
                </dd>
                <dd className="text-xs font-mono text-slate-500 mt-1">
                  Student ID: {record.enrollment_code}
                </dd>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <dt className="text-xs font-bold uppercase text-slate-400">Issue Date</dt>
                <dd className="font-semibold text-[#1A365D] mt-1 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#00B4D8]" />
                  {new Date(record.issued_at).toLocaleDateString()}
                </dd>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <dt className="text-xs font-bold uppercase text-slate-400">Verification Code</dt>
                <dd className="font-mono font-bold text-[#1A365D] mt-1">
                  {record.verification_code}
                </dd>
              </div>
            </dl>

            {record.course_slug && (
              <div className="pt-2">
                <Link
                  href={`/institute/courses/${record.course_slug}`}
                  className="inline-flex items-center gap-2 text-sm font-bold text-[#1A365D] hover:text-[#00B4D8]"
                >
                  Explore {record.course_title} syllabus <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </article>
        )}
      </div>
    </div>
  );
}
