import { OctagonAlert, WifiOff } from "lucide-react";
import { Badge } from "@/components/ui";
import type { AlarmStatus, AlarmType } from "@/lib/types";

export const ALARM_TYPE_LABEL: Record<AlarmType, string> = { threshold: "Melewati ambang", offline: "Sensor tidak aktif" };
const STATUS: Record<AlarmStatus, string> = { active: "Aktif", acknowledged: "Diakui", resolved: "Selesai" };

export const alarmStatusLabel = (s: AlarmStatus) => STATUS[s];

/** Alarm type badge (design.md §3.5): threshold = danger, offline = offline tone. */
export function AlarmTypeBadge({ type }: { type: AlarmType }) {
  return (
    <Badge tone={type === "threshold" ? "danger" : "offline"} icon={type === "threshold" ? OctagonAlert : WifiOff}>
      {ALARM_TYPE_LABEL[type]}
    </Badge>
  );
}
