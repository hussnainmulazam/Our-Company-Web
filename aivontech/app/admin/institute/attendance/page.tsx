"use client";

import { AdminShell } from "@/components/admin/AdminShell";
import { AttendanceManager } from "@/components/admin/AttendanceManager";

export default function AdminInstituteAttendancePage() {
  return (
    <AdminShell activeSection="institute-attendance">
      {({ pushToast }) => <AttendanceManager onNotify={pushToast} />}
    </AdminShell>
  );
}
