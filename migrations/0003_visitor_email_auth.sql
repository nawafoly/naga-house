-- NAGA HOUSE: standalone visitor email identity.
-- Does not alter Google visitor or admin tables.

CREATE TABLE visitor_email_users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  password_iterations INTEGER NOT NULL
    CHECK (password_iterations >= 600000),
  email_verified_at TEXT,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'disabled')),
  created_at TEXT NOT NULL DEFAULT
    (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE visitor_email_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  visitor_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT
    (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY (visitor_id)
    REFERENCES visitor_email_users(id) ON DELETE CASCADE
);

CREATE INDEX idx_email_sessions_visitor
  ON visitor_email_sessions(visitor_id);

CREATE INDEX idx_email_sessions_expiry
  ON visitor_email_sessions(expires_at);

CREATE TABLE visitor_email_tokens (
  id TEXT PRIMARY KEY NOT NULL,
  visitor_id TEXT NOT NULL,
  purpose TEXT NOT NULL
    CHECK (purpose IN ('verify_email', 'reset_password')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL DEFAULT
    (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY (visitor_id)
    REFERENCES visitor_email_users(id) ON DELETE CASCADE
);

CREATE INDEX idx_email_tokens_visitor
  ON visitor_email_tokens(visitor_id);

-- Login attempt tracking for server-side throttling.
CREATE TABLE visitor_email_login_attempts (
  identity_hash TEXT PRIMARY KEY NOT NULL,
  failed_count INTEGER NOT NULL DEFAULT 0,
  window_started_at TEXT NOT NULL,
  blocked_until TEXT
);
