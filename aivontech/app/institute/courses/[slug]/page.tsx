import type { Metadata } from "next";
import { CourseDetailView } from "@/components/institute/CourseDetailView";
import type { ApiEnvelope, CourseRecord } from "@/lib/api";
import { SITE_URL, buildInstituteMetadata } from "@/lib/seo";

const BACKEND_API_URL = (
  process.env.BACKEND_API_URL ||
  (process.env.VERCEL ? "https://aivontechbackend.vercel.app" : "http://127.0.0.1:8000")
).replace(/\/$/, "");

async function fetchPublicCourse(slug: string): Promise<CourseRecord | null> {
  try {
    const res = await fetch(`${BACKEND_API_URL}/api/v1/institute/courses/${encodeURIComponent(slug)}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const envelope = (await res.json()) as ApiEnvelope<CourseRecord>;
    return envelope?.data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const course = await fetchPublicCourse(slug);
  if (!course) {
    return buildInstituteMetadata({
      title: "Course Details",
      description: "Explore practical engineering and AI certification programs at AivonTech Institute.",
      path: `/institute/courses/${slug}`,
    });
  }

  return buildInstituteMetadata({
    title: course.title,
    description: course.short_description || course.description.slice(0, 155),
    path: `/institute/courses/${course.slug}`,
    extraKeywords: [course.category, `${course.level} course`, course.title],
  });
}

export default async function InstituteCourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = await fetchPublicCourse(slug);

  const jsonLd = course
    ? {
        "@context": "https://schema.org",
        "@type": "Course",
        name: course.title,
        description: course.short_description || course.description,
        provider: {
          "@type": "Organization",
          name: "AivonTech Institute",
          sameAs: SITE_URL,
        },
        url: `${SITE_URL}/institute/courses/${course.slug}`,
        educationalLevel: course.level,
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <CourseDetailView slug={slug} initialCourse={course} />
    </>
  );
}
