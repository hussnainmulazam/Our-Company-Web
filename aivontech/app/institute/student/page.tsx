import type { Metadata } from "next";
import { StudentPortalView } from "@/components/institute/StudentPortalView";
import { buildInstituteMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...buildInstituteMetadata({
    title: "My Learning Portal",
    description:
      "Access your AivonTech Institute student profile, enrolled cohorts, attendance, grades, fees, and certificates.",
    path: "/institute/student",
  }),
  robots: { index: false, follow: false },
};

export default function InstituteStudentPortalPage() {
  return <StudentPortalView />;
}
