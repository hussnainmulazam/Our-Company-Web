"use client";

import { AdminShell } from "@/components/admin/AdminShell";
import { CertificatesManager } from "@/components/admin/CertificatesManager";

export default function AdminInstituteCertificatesPage() {
  return (
    <AdminShell activeSection="institute-certificates">
      {({ pushToast }) => <CertificatesManager onNotify={pushToast} />}
    </AdminShell>
  );
}
