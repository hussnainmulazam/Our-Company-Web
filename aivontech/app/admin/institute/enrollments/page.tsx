"use client";

import { AdminShell } from "@/components/admin/AdminShell";
import { EnrollmentsManager } from "@/components/admin/EnrollmentsManager";

export default function AdminInstituteEnrollmentsPage() {
  return (
    <AdminShell activeSection="institute-enrollments">
      {({ pushToast }) => <EnrollmentsManager onNotify={pushToast} />}
    </AdminShell>
  );
}
