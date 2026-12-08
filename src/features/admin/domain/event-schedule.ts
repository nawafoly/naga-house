import { formatSaudiEventDate } from "../../events/domain/event-date.ts";

/** The admin list must show structured date when exact start time is unknown. */
export function getAdminEventSchedule(
  startAt: string | null,
  scheduleLabel: string | null,
  eventDate: string | null = null,
): string {
  if (startAt?.trim()) return startAt.trim();
  if (eventDate?.trim()) {
    return `${formatSaudiEventDate(eventDate)}${scheduleLabel?.trim() ? " — " + scheduleLabel.trim() : ""}`;
  }
  return scheduleLabel?.trim() || "غير محدد";
}
