import type { MetadataRoute } from "next";
import { servicesRegistry } from "@/lib/data/services";
import { SITE_URL } from "@/lib/seo";

const BACKEND_API_URL = (
  process.env.BACKEND_API_URL ||
  (process.env.VERCEL ? "https://aivontechbackend.vercel.app" : "http://127.0.0.1:8000")
).replace(/\/$/, "");

async function fetchActiveCourseSlugs(): Promise<string[]> {
  try {
    const res = await fetch(`${BACKEND_API_URL}/api/v1/institute/courses?page=1&page_size=50`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as {
      data?: { items?: Array<{ slug?: string }> };
    };
    return (payload?.data?.items || [])
      .map((item) => item.slug)
      .filter((slug): slug is string => Boolean(slug));
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = [
    "",
    "/services",
    "/about",
    "/pricing",
    "/careers",
    "/security",
    "/faq",
    "/contact",
    "/privacy",
    "/terms",
    "/institute",
    "/institute/courses",
    "/institute/about",
    "/institute/verify",
  ];

  const now = new Date();

  const baseEntries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: now,
    changeFrequency:
      route === "" || route === "/careers" || route.startsWith("/institute")
        ? "weekly"
        : "monthly",
    priority:
      route === ""
        ? 1.0
        : route === "/services" || route === "/pricing" || route === "/institute"
          ? 0.9
          : 0.8,
  }));

  const serviceEntries: MetadataRoute.Sitemap = servicesRegistry.map((service) => ({
    url: `${SITE_URL}/services/${service.id}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.85,
  }));

  const activeSlugs = await fetchActiveCourseSlugs();
  const courseEntries: MetadataRoute.Sitemap = activeSlugs.map((slug) => ({
    url: `${SITE_URL}/institute/courses/${slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  return [...baseEntries, ...serviceEntries, ...courseEntries];
}
