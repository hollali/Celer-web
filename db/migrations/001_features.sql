-- Celer compatibility migration
-- Apply with: psql "$DATABASE_URL" -f db/migrations/001_features.sql
-- (or paste into the Neon SQL editor)
--
-- The deployed database already contains these tables and columns. This file
-- is idempotent so it is safe to run anywhere, and it documents the columns the
-- app depends on. It never drops or rewrites data.

-- Ride lifecycle ----------------------------------------------------------
ALTER TABLE rides ADD COLUMN IF NOT EXISTS ride_status TEXT NOT NULL DEFAULT 'requested';
ALTER TABLE rides ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP;
ALTER TABLE rides ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP;
ALTER TABLE rides ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT now();
ALTER TABLE rides ADD COLUMN IF NOT EXISTS promo_code TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'rides_ride_status_check'
  ) THEN
    ALTER TABLE rides
      ADD CONSTRAINT rides_ride_status_check
      CHECK (ride_status IN ('requested', 'accepted', 'arrived', 'in_progress', 'completed', 'canceled'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS rides_user_id_idx ON rides (user_id);

-- In-ride chat ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS conversations (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  driver_id INTEGER REFERENCES drivers(id),
  is_support BOOLEAN DEFAULT false,
  is_safety BOOLEAN DEFAULT false,
  is_promo BOOLEAN DEFAULT false,
  last_message TEXT,
  last_message_at TIMESTAMP DEFAULT now(),
  user_unread INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('user', 'driver', 'support', 'safety', 'promo')),
  sender_name TEXT NOT NULL DEFAULT 'Unknown',
  text TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS messages_conversation_id_idx ON messages (conversation_id, created_at);

-- Ratings -----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ratings (
  id SERIAL PRIMARY KEY,
  ride_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  driver_id INTEGER NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT DEFAULT '',
  created_at TIMESTAMP DEFAULT now()
);

-- Users lookup ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS users_email_idx ON users (email);
CREATE INDEX IF NOT EXISTS users_clerk_id_idx ON users (clerk_id);
