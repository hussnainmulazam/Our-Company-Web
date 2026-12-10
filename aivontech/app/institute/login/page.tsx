import type { Metadata } from "next";
import { StudentLoginForm } from "@/components/institute/StudentLoginForm";
import { buildInstituteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildInstituteMetadata({
  title: "Student Login",
  description:
    "Sign in to your AivonTech Institute student account to access My Learning, enrollments, attendance, and certificates.",
  path: "/institute/login",
});

export default function InstituteStudentLoginPage() {
  return <StudentLoginForm />;
}
