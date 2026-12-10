"use client";

import { AdminShell } from "@/components/admin/AdminShell";
import { StudentsManager } from "@/components/admin/StudentsManager";

export default function AdminInstituteStudentsPage() {
  return (
    <AdminShell activeSection="institute-students">
      {({ pushToast }) => <StudentsManager onNotify={pushToast} />}
    </AdminShell>
  );
}
