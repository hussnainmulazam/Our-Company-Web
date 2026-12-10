"use client";

import { AdminShell } from "@/components/admin/AdminShell";
import { FeesManager } from "@/components/admin/FeesManager";

export default function AdminInstituteFeesPage() {
  return (
    <AdminShell activeSection="institute-fees">
      {({ pushToast }) => <FeesManager onNotify={pushToast} />}
    </AdminShell>
  );
}
