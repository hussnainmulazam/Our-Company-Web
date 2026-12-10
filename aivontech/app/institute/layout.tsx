import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: {
    default: "AivonTech Institute | Practical AI & Software Engineering Academy",
    template: "%s | AivonTech Institute",
  },
  description:
    "Industry-led AI engineering, full-stack software development, cloud DevOps, and cybersecurity programs built by AIvontech architects.",
  alternates: {
    canonical: "/institute",
  },
  openGraph: {
    title: "AivonTech Institute | Practical AI & Software Engineering Academy",
    description:
      "Master enterprise AI agents, cloud engineering, and modern full-stack software with practicing AivonTech engineers.",
    url: "/institute",
    type: "website",
    siteName: "AivonTech Institute",
    images: [
      {
        url: `${SITE_URL}/companylogo/aivontech-logo-stacked.png`,
        width: 1200,
        height: 960,
        alt: "AivonTech Institute",
      },
    ],
  },
};

export default function InstituteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
