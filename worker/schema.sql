-- Loners D1 schema. Idempotent: safe to re-apply. Local reset:
-- npx wrangler d1 execute DB --local --file worker/schema.sql --yes
CREATE TABLE IF NOT EXISTS otp (
  email TEXT PRIMARY KEY,
  hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  expires INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS otp_send_log (
  key TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_send_log ON otp_send_log (key, at);
CREATE TABLE IF NOT EXISTS sessions (
  hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_email ON sessions (email);
CREATE TABLE IF NOT EXISTS stamps (
  email TEXT NOT NULL,
  iso TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (email, iso)
);
CREATE INDEX IF NOT EXISTS idx_stamps_email ON stamps (email);
-- One row per visited place; dedupes on (email, place). iso mirrors PLACES
-- so the leaderboard can count countries without joining client data.
CREATE TABLE IF NOT EXISTS visits (
  email TEXT NOT NULL,
  place TEXT NOT NULL,
  iso TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (email, place)
);
CREATE INDEX IF NOT EXISTS idx_visits_email ON visits (email);
-- Traveller display name + leaderboard visibility (public defaults to shown).
CREATE TABLE IF NOT EXISTS accounts (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  public INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS chat (
  room TEXT NOT NULL,
  ephemeral_id TEXT NOT NULL,
  name TEXT NOT NULL,
  text TEXT NOT NULL,
  at INTEGER NOT NULL,
  reported INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_chat_room_at ON chat (room, at);
