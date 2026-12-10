-- STAGING only after a verified backup; production migration is separate.
-- Adds a calendar date without inventing the event's start time.
-- Existing rows retain NULL and are not rewritten.
ALTER TABLE events ADD COLUMN event_date TEXT
  CHECK (
    event_date IS NULL OR
    (length(event_date) = 10 AND event_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
  );
CREATE INDEX idx_events_calendar_date ON events(event_date, status, deleted_at);
