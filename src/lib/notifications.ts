// F6 notification preview text (design.md §3.5.1). Messages are never actually sent.
import { KAWASAN_DISTRICT, companyName, getPoint } from "./data/points";
import { NOTIFY_EMAIL } from "./data/users";
import { fmtDateTimeText, fmtNum } from "./format";
import type { Alarm } from "./types";

export interface NotificationPreview {
  telegramLines: string[];
  email: { to: string; subject: string; body: string[] };
}

export function buildNotification(alarm: Alarm, intervalMinutes?: number): NotificationPreview | null {
  const p = getPoint(alarm.pointId);
  if (!p) return null;
  const kind = p.kind === "well" ? `Sumur bor, ${companyName(p.companyId)}` : "Sensor level rob";
  const location = `${p.kawasan}, Kec. ${KAWASAN_DISTRICT[p.kawasan]}`;
  const lines: string[] = [];
  let subject: string;

  if (alarm.type === "threshold") {
    lines.push("PERINGATAN — Melewati ambang", `Titik: ${p.id} (${kind})`, `Lokasi: ${location}`);
    if (p.kind === "well") {
      lines.push(`Volume hari ini: ${fmtNum(alarm.value ?? 0)} m³ (kuota ${fmtNum(alarm.threshold ?? 0)} m³)`);
      subject = `[Pantau Pesisir] ${p.id} melewati kuota harian`;
    } else {
      lines.push(`Level genangan: ${fmtNum(alarm.value ?? 0)} cm (ambang ${fmtNum(alarm.threshold ?? 0)} cm)`);
      subject = `[Pantau Pesisir] ${p.id} melewati ambang level rob`;
    }
    lines.push(`Waktu: ${fmtDateTimeText(alarm.startedAt)}`, `Detail: /titik/${p.id}`);
  } else {
    lines.push("PERINGATAN — Sensor tidak aktif", `Titik: ${p.id} (${kind})`, `Lokasi: ${location}`);
    const interval = intervalMinutes ? ` (interval ${intervalMinutes} menit)` : "";
    lines.push(`Data terakhir: ${fmtDateTimeText(alarm.lastSeenAt ?? alarm.startedAt)}${interval}`, `Detail: /titik/${p.id}`);
    subject = `[Pantau Pesisir] ${p.id} tidak mengirim data`;
  }
  return { telegramLines: lines, email: { to: NOTIFY_EMAIL, subject, body: lines } };
}
