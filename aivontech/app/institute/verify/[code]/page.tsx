import type { Metadata } from "next";
import { CertificateVerifyView } from "@/components/institute/CertificateVerifyView";
import type { ApiEnvelope, PublicCertificateVerifyData } from "@/lib/api";
import { buildInstituteMetadata } from "@/lib/seo";

const BACKEND_API_URL = (
  process.env.BACKEND_API_URL ||
  (process.env.VERCEL ? "https://aivontechbackend.vercel.app" : "http://127.0.0.1:8000")
).replace(/\/$/, "");

interface VerifyResult {
  record: PublicCertificateVerifyData | null;
  checked: boolean;
}

async function fetchVerification(code: string): Promise<VerifyResult> {
  try {
    const res = await fetch(
      `${BACKEND_API_URL}/api/v1/institute/verify/${encodeURIComponent(code)}`,
      { cache: "no-store" },
    );
    if (res.status === 404) {
      return { record: null, checked: true };
    }
    if (!res.ok) {
      return { record: null, checked: false };
    }
    const payload = (await res.json()) as ApiEnvelope<PublicCertificateVerifyData>;
    return { record: payload?.data ?? null, checked: true };
  } catch {
    return { record: null, checked: false };
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const decoded = decodeURIComponent(code);
  const { record } = await fetchVerification(decoded);

  return buildInstituteMetadata({
    title: record ? `Certificate ${record.certificate_number}` : `Verify Certificate ${decoded}`,
    description: record
      ? `Credential verification for ${record.student_name} — ${record.course_title} at AivonTech Institute.`
      : "Public verification for AivonTech Institute completion certificates.",
    path: `/institute/verify/${encodeURIComponent(decoded)}`,
  });
}

export default async function InstituteVerifyCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const decoded = decodeURIComponent(code);
  const { record, checked } = await fetchVerification(decoded);

  return (
    <CertificateVerifyView
      initialCode={decoded}
      initialRecord={record}
      initialChecked={checked}
    />
  );
}
