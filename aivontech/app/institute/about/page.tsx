import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BadgeCheck,
  CalendarCheck,
  CheckCircle2,
  Code2,
  CreditCard,
  GraduationCap,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { buildInstituteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildInstituteMetadata({
  title: "About",
  description:
    "Learn how AivonTech Institute trains software engineers and AI practitioners through live cohorts, code reviews, and verifiable credentials.",
  path: "/institute/about",
  extraKeywords: ["About AivonTech Institute", "AI Training Academy Depalpur Okara"],
});

export default function InstituteAboutPage() {
  return (
    <div className="bg-[#F8FAFC] py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-12">
        {/* Hero */}
        <section className="rounded-[2.25rem] bg-gradient-to-br from-[#0F2544] via-[#1A365D] to-[#0B4F6C] text-white p-8 sm:p-12 shadow-xl space-y-5">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold uppercase tracking-wider text-cyan-200">
            <GraduationCap className="w-4 h-4" /> About AivonTech Institute
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Bridging Enterprise Software Craft with Hands-On Engineering Education
          </h1>
          <p className="text-slate-200 text-base sm:text-lg font-light leading-relaxed max-w-3xl">
            Created inside AIvontech, our Institute trains aspiring engineers and working developers to design,
            test, secure, and deploy real-world AI and cloud software systems with complete academic accountability.
          </p>
        </section>

        {/* Mission & Methodology */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-[2rem] p-7 shadow-xs space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#00B4D8]/10 text-[#00B4D8] flex items-center justify-center">
              <Code2 className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-extrabold text-[#1A365D]">Practitioner-First Curriculum</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Every module mirrors engineering workflows used on client delivery teams—from database schema design and
              automated tests to containerized deployments and security reviews.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-[2rem] p-7 shadow-xs space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#00B4D8]/10 text-[#00B4D8] flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-extrabold text-[#1A365D]">Accountable Cohort Model</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Students learn in structured batches with fixed timings, tracked attendance, graded milestone
              assessments, and direct mentor feedback—both in-person at Depalpur and live online.
            </p>
          </div>
        </section>

        {/* Academic Governance & Portal Transparency */}
        <section className="bg-white border border-slate-200 rounded-[2rem] p-8 shadow-sm space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#00B4D8]">
              Clear Academic Policies
            </p>
            <h2 className="text-2xl font-extrabold text-[#1A365D]">
              How Admissions, Attendance, Fees &amp; Grading Operate
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-5 space-y-2">
              <p className="font-bold text-[#1A365D] flex items-center gap-2 text-sm">
                <CalendarCheck className="w-4 h-4 text-[#00B4D8]" /> Live Seat &amp; Batch Assignment
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Public catalogs reflect real available batch seats. Approved applicants are placed into named cohorts with fixed class timings and assigned lead instructors.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-5 space-y-2">
              <p className="font-bold text-[#1A365D] flex items-center gap-2 text-sm">
                <CreditCard className="w-4 h-4 text-[#00B4D8]" /> Transparent Auto-Calculated Fees
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Student invoices inside My Learning track total tuition billed, verified payments received, pending balances, and receipt references without hidden charges.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-5 space-y-2">
              <p className="font-bold text-[#1A365D] flex items-center gap-2 text-sm">
                <ShieldCheck className="w-4 h-4 text-[#00B4D8]" /> Role-Isolated Student Data
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Every student accesses only their own enrollments, attendance, results, invoices, and certificates via backend-verified authentication.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-5 space-y-2">
              <p className="font-bold text-[#1A365D] flex items-center gap-2 text-sm">
                <BadgeCheck className="w-4 h-4 text-[#00B4D8]" /> Public Employer Verification
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Issued completion certificates include downloadable PDFs and permanent verification codes checkable on our{" "}
                <Link href="/institute/verify" className="font-bold text-[#00B4D8] hover:underline">
                  Verify Certificate
                </Link>{" "}
                registry.
              </p>
            </div>
          </div>
        </section>

        {/* What Sets Graduates Apart */}
        <section className="bg-white border border-slate-200 rounded-[2rem] p-8 shadow-sm space-y-6">
          <div className="flex items-center gap-3">
            <Award className="w-6 h-6 text-[#00B4D8]" />
            <h2 className="text-2xl font-extrabold text-[#1A365D]">Graduate Standards</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-slate-700">
            {[
              "Production repositories reviewed against industry engineering checklists",
              "Evaluated capstone project & graded milestone transcripts",
              "Unique verification code on every issued completion certificate",
              "Exposure to real hiring workflows at AIvontech Careers",
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 bg-slate-50 rounded-xl p-4 border border-slate-100">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Campus & Links */}
        <section className="bg-white border border-slate-200 rounded-[2rem] p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#00B4D8]">
              <MapPin className="w-4 h-4" /> Campus &amp; Live Hybrid Cohorts
            </div>
            <h2 className="text-xl font-extrabold text-[#1A365D]">
              Depalpur, District Okara, Punjab · Live Remote Across Pakistan
            </h2>
            <p className="text-sm text-slate-500">
              Admissions Desk (Mon–Sat, 9:00 AM – 6:00 PM PKT): 03704570873 · contact@aivontech.com
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/institute/courses"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1A365D] hover:bg-[#00B4D8] text-white text-sm font-bold transition-colors"
            >
              View Courses <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/institute/verify"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-200 hover:border-[#00B4D8] text-[#1A365D] text-sm font-bold transition-colors"
            >
              Verify Certificate
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#1A365D] text-sm font-bold transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Back to AivonTech
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
