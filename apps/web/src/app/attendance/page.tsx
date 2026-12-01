import { ScheduledModulePage } from "@/components/scheduled-module-page";

export default function AttendancePage() {
  return (
    <ScheduledModulePage
      title="Smart Attendance & Offline Sync"
      phase="EDU-04"
      summary="QR check-in/check-out, teacher class marking, IndexedDB offline recording queue, duplicate prevention, and late/absence detection."
    />
  );
}
