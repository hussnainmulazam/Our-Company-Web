"use client";

import { AdminShell } from "@/components/admin/AdminShell";
import { ResultsManager } from "@/components/admin/ResultsManager";

export default function AdminInstituteResultsPage() {
  return (
    <AdminShell activeSection="institute-results">
      {({ pushToast }) => <ResultsManager onNotify={pushToast} />}
    </AdminShell>
  );
}
