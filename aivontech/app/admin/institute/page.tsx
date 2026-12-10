"use client";

import { AdminShell } from "@/components/admin/AdminShell";
import { InstituteOverviewManager } from "@/components/admin/InstituteOverviewManager";

export default function AdminInstituteOverviewPage() {
  return (
    <AdminShell activeSection="institute-overview">
      {({ pushToast }) => <InstituteOverviewManager onNotify={pushToast} />}
    </AdminShell>
  );
}
