"use client";

import { AdminShell } from "@/components/admin/AdminShell";
import { CoursesManager } from "@/components/admin/CoursesManager";

export default function AdminInstituteCoursesPage() {
  return (
    <AdminShell activeSection="institute-courses">
      {({ pushToast }) => <CoursesManager onNotify={pushToast} />}
    </AdminShell>
  );
}
