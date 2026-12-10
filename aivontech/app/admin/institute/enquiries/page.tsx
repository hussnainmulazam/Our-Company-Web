"use client";

import { AdminShell } from "@/components/admin/AdminShell";
import { InquiriesManager } from "@/components/admin/InquiriesManager";

export default function AdminInstituteEnquiriesPage() {
  return (
    <AdminShell activeSection="institute-enquiries">
      {({ pushToast }) => <InquiriesManager onNotify={pushToast} />}
    </AdminShell>
  );
}
