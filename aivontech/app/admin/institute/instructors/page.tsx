"use client";

import { AdminShell } from "@/components/admin/AdminShell";
import { InstructorsManager } from "@/components/admin/InstructorsManager";

export default function AdminInstituteInstructorsPage() {
  return (
    <AdminShell activeSection="institute-instructors">
      {({ pushToast }) => <InstructorsManager onNotify={pushToast} />}
    </AdminShell>
  );
}
