import type { Event, EventQuery } from "../domain";
import type { EventRepository } from "../data";
import { hasEventTimeElapsed } from "../domain/event-availability.ts";

export class EventService {
  private readonly repository: EventRepository;

  constructor(repository: EventRepository) {
    this.repository = repository;
  }

  async getPublishedEvents(): Promise<Event[]> {
    return (await this.repository.getPublished()).filter((event) => !hasEventTimeElapsed(event));
  }

  async getFeaturedEvents(): Promise<Event[]> {
    const isJeddahPublished = (event: Event) =>
      event.status === "published" &&
      !hasEventTimeElapsed(event) &&
      event.location.city.trim().toLowerCase() === "jeddah";

    const featured = (await this.repository.getFeatured()).filter(isJeddahPublished);
    if (featured.length > 0) {
      return featured;
    }

    // Admin-created events default to featured=0. Keep the homepage useful
    // until a deliberate featured selection is available in the admin panel.
    return (await this.getPublishedEvents())
      .filter(isJeddahPublished)
      .slice(0, 3);
  }

  getEventBySlug(slug: string): Promise<Event | null> {
    return this.repository.getBySlug(slug);
  }

  async searchPublishedEvents(query: EventQuery): Promise<Event[]> {
    return (await this.repository.searchPublished(query))
      .filter((event) => !hasEventTimeElapsed(event));
  }

  async getPublishedCategories(): Promise<string[]> {
    const events = await this.getPublishedEvents();

    return [...new Set(events.map((event) => event.category))].sort();
  }
}
