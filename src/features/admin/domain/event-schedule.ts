import { formatSaudiEventDate } from "../../events/domain/event-date.ts";

/** Display UTC timestamps in Saudi local time without mutating stored UTC values. */
export function getAdminEventSchedule(
  startAt: string | null,
  scheduleLabel: string | null,
  eventDate: string | null = null,
): string {
  if (startAt?.trim()) {
    const raw = startAt.trim();
    const date = new Date(raw);
    if (Number.isFinite(date.getTime())) {
      return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Riyadh",
      }).format(date);
    }
    // Preserve diagnostic visibility for malformed legacy records.
    return raw;
  }
  if (eventDate?.trim()) {
    return `${formatSaudiEventDate(eventDate)}${scheduleLabel?.trim() ? " — " + scheduleLabel.trim() : ""}`;
  }
  return scheduleLabel?.trim() || "غير محدد";
}
