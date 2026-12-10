"use client";

import { AdminShell } from "@/components/admin/AdminShell";
import { AnnouncementsManager } from "@/components/admin/AnnouncementsManager";

export default function AdminInstituteAnnouncementsPage() {
  return (
    <AdminShell activeSection="institute-announcements">
      {({ pushToast }) => <AnnouncementsManager onNotify={pushToast} />}
    </AdminShell>
  );
}
