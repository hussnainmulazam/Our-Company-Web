import type { Metadata } from "next";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://aivontechfrontend.vercel.app"
).replace(/\/$/, "");

const TOP_5_TRENDING_KEYWORDS = [
  "Agentic AI Enterprise Solutions",
  "AI Workflow Automation",
  "Enterprise RAG & Private LLM",
  "Custom AI Software Development",
  "Cloud-Native AI SaaS Platforms",
] as const;

export const TRENDING_SEO_KEYWORDS: string[] = [
  ...TOP_5_TRENDING_KEYWORDS,
  "AIvontech",
  "Autonomous AI Agents",
  "Zero-Trust Cloud Architecture",
  "Enterprise Cybersecurity",
  "Next.js & FastAPI Development",
];

export function buildPageMetadata({
  title,
  description,
  path,
  extraKeywords = [],
}: {
  title: string;
  description: string;
  path: string;
  extraKeywords?: string[];
}): Metadata {
  const canonical = path.startsWith("/") ? path : `/${path}`;
  return {
    title,
    description,
    keywords: [...TOP_5_TRENDING_KEYWORDS, ...extraKeywords, "AIvontech"],
    alternates: { canonical },
    openGraph: {
      title: `${title} | AIvontech`,
      description,
      url: canonical,
      type: "website",
      siteName: "AIvontech",
      images: [
        {
          url: "/companylogo/aivontech-logo-stacked.png",
          width: 1200,
          height: 960,
          alt: "AIvontech — Agentic AI Enterprise Solutions",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | AIvontech`,
      description,
      images: ["/companylogo/aivontech-icon-512.png"],
    },
  };
}

export function buildInstituteMetadata({
  title,
  description,
  path,
  extraKeywords = [],
}: {
  title: string;
  description: string;
  path: string;
  extraKeywords?: string[];
}): Metadata {
  const canonical = path.startsWith("/") ? path : `/${path}`;
  return {
    title,
    description,
    keywords: [
      "AivonTech Institute",
      "AI Engineering Training",
      "Software Development Bootcamp",
      ...extraKeywords,
      "AIvontech",
    ],
    alternates: { canonical },
    openGraph: {
      title: `${title} | AivonTech Institute`,
      description,
      url: canonical,
      type: "website",
      siteName: "AivonTech Institute",
      images: [
        {
          url: "/companylogo/aivontech-logo-stacked.png",
          width: 1200,
          height: 960,
          alt: "AivonTech Institute — Practical AI & Software Engineering Academy",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | AivonTech Institute`,
      description,
      images: ["/companylogo/aivontech-icon-512.png"],
    },
  };
}

export function getOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "AIvontech",
        url: SITE_URL,
        logo: `${SITE_URL}/companylogo/aivontech-icon-512.png`,
        email: "contact@aivontech.com",
        telephone: "+923704570873",
        founder: {
          "@type": "Person",
          name: "Hussnain Mulazam",
          email: "hussnainmulazam@gmail.com",
        },
        description:
          "AIvontech delivers Agentic AI Enterprise Solutions, AI Workflow Automation, Enterprise RAG & Private LLM deployments, Custom AI Software Development, and Cloud-Native AI SaaS Platforms.",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Depalpur, Okara",
          addressRegion: "Punjab",
          addressCountry: "PK",
        },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: "AIvontech",
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
    ],
  };
}
