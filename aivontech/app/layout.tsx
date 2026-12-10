
import type { Metadata } from "next";
import { Inter, Geist } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { SiteChromeShell } from "@/components/SiteChromeShell";
import { getOrganizationJsonLd, SITE_URL, TRENDING_SEO_KEYWORDS } from "@/lib/seo";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "AIvontech | Agentic AI Enterprise Solutions & Custom AI Software Development",
    template: "%s | AIvontech",
  },
  description:
    "AIvontech engineers Agentic AI Enterprise Solutions, AI Workflow Automation, Enterprise RAG & Private LLM deployments, Custom AI Software Development, and Cloud-Native AI SaaS Platforms.",
  keywords: TRENDING_SEO_KEYWORDS,
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/companylogo/aivontech-favicon.svg", type: "image/svg+xml" },
      { url: "/companylogo/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/companylogo/favicon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/companylogo/aivontech-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/companylogo/favicon-180.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/companylogo/favicon-32.png"],
  },
  openGraph: {
    title: "AIvontech | Agentic AI Enterprise Solutions & Custom AI Software Development",
    description:
      "Deploy Agentic AI Enterprise Solutions, AI Workflow Automation, Enterprise RAG & Private LLMs, and Cloud-Native AI SaaS Platforms built for global scale.",
    url: "/",
    siteName: "AIvontech",
    type: "website",
    images: [
      {
        url: "/companylogo/aivontech-logo-stacked.png",
        width: 1200,
        height: 960,
        alt: "AIvontech Stacked Logo",
      },
      {
        url: "/companylogo/aivontech-logo-horizontal.png",
        width: 1520,
        height: 360,
        alt: "AIvontech Horizontal Logo",
      },
      {
        url: "/companylogo/aivontech-logo-horizontal-dark.png",
        width: 1520,
        height: 360,
        alt: "AIvontech Dark Horizontal Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AIvontech | Agentic AI Enterprise Solutions & Custom AI Software Development",
    description:
      "AI Workflow Automation, Enterprise RAG & Private LLMs, and Cloud-Native AI SaaS Platforms.",
    images: ["/companylogo/aivontech-icon-512.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn("h-full antialiased scroll-smooth", "font-sans", geist.variable)} suppressHydrationWarning>
      <body className={`${inter.className} min-h-full flex flex-col bg-white text-slate-800`} suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(getOrganizationJsonLd()) }}
        />
        <SiteChromeShell>{children}</SiteChromeShell>
      </body>
    </html>
  );
}
