import type { Event } from "./event";

/**
 * A conservative, display-only expiry check.
 *
 * - Use a precise end time when supplied.
 * - Without an end time, allow a full 24 hours after the start to avoid
 *   hiding an event as soon as its doors open.
 * - Without a dated start, do not infer an end from a free-text schedule.
 *
 * Multi-day events must set endAt to preserve accurate public visibility.
 * This deliberately does NOT mutate an event's D1 status or audit history.
 */
const DEFAULT_EVENT_WINDOW_MS = 24 * 60 * 60 * 1000;

export function hasEventTimeElapsed(
  event: Pick<Event, "startAt" | "endAt">,
  nowMs: number = Date.now()
): boolean {
  const explicitEnd = event.endAt?.trim();
  const start = event.startAt?.trim();
  const raw = explicitEnd || start;
  if (!raw || !Number.isFinite(nowMs)) return false;

  const timeMs = Date.parse(raw);
  if (!Number.isFinite(timeMs)) return false;

  const expiryMs = explicitEnd ? timeMs : timeMs + DEFAULT_EVENT_WINDOW_MS;
  return nowMs >= expiryMs;
}
