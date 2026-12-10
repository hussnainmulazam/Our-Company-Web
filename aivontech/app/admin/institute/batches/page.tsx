"use client";

import { AdminShell } from "@/components/admin/AdminShell";
import { BatchesManager } from "@/components/admin/BatchesManager";

export default function AdminInstituteBatchesPage() {
  return (
    <AdminShell activeSection="institute-batches">
      {({ pushToast }) => <BatchesManager onNotify={pushToast} />}
    </AdminShell>
  );
}
