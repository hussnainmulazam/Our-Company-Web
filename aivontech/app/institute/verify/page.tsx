import type { Metadata } from "next";
import { CertificateVerifyView } from "@/components/institute/CertificateVerifyView";
import { buildInstituteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildInstituteMetadata({
  title: "Verify Certificate",
  description:
    "Verify the authenticity of any AivonTech Institute certificate using its unique verification code.",
  path: "/institute/verify",
});

export default function InstituteVerifyIndexPage() {
  return <CertificateVerifyView />;
}
