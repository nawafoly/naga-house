import type { Event } from "./event";
import { isValidEventDate } from "./event-date.ts";

/**
 * A conservative, display-only expiry check.
 *
 * - Use a precise end time when supplied.
 * - Without an end time, allow a full 24 hours after the start to avoid
 *   hiding an event as soon as its doors open.
 * - With a calendar-only date, hide after the following Saudi day to allow
 *   performances that finish after midnight, without inventing a start time.
 * - Without a structured date, never infer an end from free text.
 *
 * Multi-day events must set endAt to preserve accurate public visibility.
 * This deliberately does NOT mutate an event's D1 status or audit history.
 */
const DEFAULT_EVENT_WINDOW_MS = 24 * 60 * 60 * 1000;

export function hasEventTimeElapsed(
  event: Pick<Event, "startAt" | "endAt" | "eventDate">,
  nowMs: number = Date.now()
): boolean {
  const explicitEnd = event.endAt?.trim();
  const start = event.startAt?.trim();
  if (!Number.isFinite(nowMs)) return false;
  if (explicitEnd || start) {
    const timeMs = Date.parse(explicitEnd || start!);
    if (!Number.isFinite(timeMs)) return false;
    const expiryMs = explicitEnd ? timeMs : timeMs + DEFAULT_EVENT_WINDOW_MS;
    return nowMs >= expiryMs;
  }
  const date = event.eventDate?.trim();
  if (!date || !isValidEventDate(date)) return false;
  // 00:00 Riyadh on the event day + 48h => after the following day.
  return nowMs >= Date.parse(`${date}T00:00:00+03:00`) + 2 * DEFAULT_EVENT_WINDOW_MS;
}
