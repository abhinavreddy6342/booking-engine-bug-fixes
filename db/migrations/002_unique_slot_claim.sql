-- Enforce one active/confirmed claim per slot and one booking per slot/hold at the database level.

CREATE TABLE slot_claims (
  slot_id  TEXT PRIMARY KEY,
  hold_id  TEXT NOT NULL REFERENCES holds (id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX bookings_unique_slot ON bookings (slot_id);
CREATE UNIQUE INDEX bookings_unique_hold ON bookings (hold_id);
