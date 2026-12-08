import {
  eventSchema,
  isTrustedTicketUrl,
  type Event,
  type EventQuery,
} from "../domain";

import type { EventRepository } from "./event.repository";

import { curatedEvents } from "./curated-events";
import { diningEvents } from "./dining-events";
import { entertainmentEvents } from "./entertainment-events";
import { familyEvents } from "./family-events";

function validateCuratedEvents(
  sourceEvents: Event[]
): Event[] {
  const validatedEvents =
    eventSchema.array().parse(sourceEvents);

  const ids = new Set<string>();
  const slugs = new Set<string>();
  const safeEvents: Event[] = [];

  for (const event of validatedEvents) {
    if (ids.has(event.id)) {
      throw new Error(
        `Duplicate event id: ${event.id}`
      );
    }

    if (slugs.has(event.slug)) {
      throw new Error(
        `Duplicate event slug: ${event.slug}`
      );
    }

    if (!isTrustedTicketUrl(event.ticketProvider, event.ticketUrl)) {
      // Design-only fixtures can be stale. Never expose an untrusted booking
      // link or crash production D1 pages because an unused fixture is invalid.
      continue;
    }

    ids.add(event.id);
    slugs.add(event.slug);
    safeEvents.push(event);
  }

  return safeEvents;
}

// Validate legacy design fixtures on first use, not when the production
// Worker imports this module while serving events from the D1 database.
let cachedEvents: Event[] | undefined;
function getCuratedEvents(): Event[] {
  if (!cachedEvents) {
    cachedEvents = validateCuratedEvents([
      ...curatedEvents,
      ...entertainmentEvents,
      ...familyEvents,
      ...diningEvents,
    ]);
  }
  return cachedEvents;
}

export class CuratedEventRepository
  implements EventRepository
{
  async getAll(): Promise<Event[]> {
    return getCuratedEvents();
  }

  async getPublished(): Promise<Event[]> {
    return getCuratedEvents().filter(
      (event) => event.status === "published"
    );
  }

  async getFeatured(): Promise<Event[]> {
    return getCuratedEvents().filter(
      (event) =>
        event.status === "published" &&
        event.featured
    );
  }

  async getBySlug(
    slug: string
  ): Promise<Event | null> {
    return (
      getCuratedEvents().find(
        (event) => event.slug === slug
      ) ?? null
    );
  }

  async searchPublished(
    query: EventQuery
  ): Promise<Event[]> {
    const search =
      query.search?.trim().toLowerCase();

    const category =
      query.category?.trim().toLowerCase();

    const city =
      query.city?.trim().toLowerCase();

    return getCuratedEvents().filter((event) => {
      if (event.status !== "published") {
        return false;
      }

      if (
        category &&
        event.category.toLowerCase() !== category
      ) {
        return false;
      }

      if (
        city &&
        event.location.city.toLowerCase() !== city
      ) {
        return false;
      }

      if (!search) {
        return true;
      }

      const searchableText = [
        event.titleAr,
        event.titleEn,
        event.descriptionAr,
        event.descriptionEn,
        event.location.city,
        event.location.venue,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(search);
    });
  }
}