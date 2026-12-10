import type { Metadata } from "next";
import { StudentSignupForm } from "@/components/institute/StudentSignupForm";
import { buildInstituteMetadata } from "@/lib/seo";

export const metadata: Metadata = buildInstituteMetadata({
  title: "Student Registration",
  description:
    "Create your AivonTech Institute student account to enroll in AI, web development, and cloud cohorts.",
  path: "/institute/signup",
});

export default function InstituteStudentSignupPage() {
  return <StudentSignupForm />;
}
