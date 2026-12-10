import { Suspense } from "react";
import type { Metadata } from "next";
import { GraduationCap } from "lucide-react";
import { CoursesCatalog } from "@/components/institute/CoursesCatalog";
import { buildInstituteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildInstituteMetadata({
  title: "Courses & Certifications",
  description:
    "Browse instructor-led AI, full-stack web engineering, cloud, and cybersecurity courses at AivonTech Institute.",
  path: "/institute/courses",
  extraKeywords: [
    "AI Certification Courses",
    "Software Engineering Bootcamp",
    "Practical Tech Training Pakistan",
  ],
});

function CoursesCatalogFallback() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white border border-slate-200 rounded-[1.75rem] p-5 space-y-4 animate-pulse"
          >
            <div className="h-44 bg-slate-200 rounded-2xl" />
            <div className="h-6 w-3/4 bg-slate-200 rounded" />
            <div className="h-12 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function InstituteCoursesPage() {
  return (
    <div className="bg-[#F8FAFC]">
      <div className="max-w-7xl mx-auto pt-12 px-4 sm:px-6 lg:px-8">
        <section className="rounded-[2.25rem] bg-gradient-to-br from-[#0F2544] via-[#1A365D] to-[#0B4F6C] text-white p-8 sm:p-12 shadow-xl relative overflow-hidden">
          <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-[#00B4D8]/20 blur-3xl pointer-events-none" />
          <div className="relative z-10 max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold uppercase tracking-wider text-cyan-200">
              <GraduationCap className="w-4 h-4" /> AivonTech Institute Catalog
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Industry-Led AI & Software Engineering Programs
            </h1>
            <p className="text-slate-200 text-base sm:text-lg font-light leading-relaxed">
              Practical cohort-based courses crafted by practicing enterprise architects. Build real production
              systems with verified completion credentials.
            </p>
          </div>
        </section>
      </div>

      <Suspense fallback={<CoursesCatalogFallback />}>
        <CoursesCatalog />
      </Suspense>
    </div>
  );
}
