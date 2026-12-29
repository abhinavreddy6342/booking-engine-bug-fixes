# Task 2: Booking Engine Bug Fixes

**Khelbaadi Turfs Booking Engine** — Node.js and SQLite slot-booking API and web interface for three turf venues in Indore (Vijay Nagar, Rau, and Palasia).

## Overview

Customers can browse hourly slots, place a 10-minute hold, and confirm a booking with IST-accurate scheduling, dynamic weekday/weekend/festival pricing, and Indian mobile number normalisation.

## Key Features & Fixes

- **Late-night Friday/Saturday slots:** Fixed `openHours` in [src/slots.js](src/slots.js) to respect `venue.lateClose`, restoring the 23:00–24:00 slot at Vijay Nagar.
- **Peak, weekend & special-date pricing:** Fixed the 17:00 peak boundary (`hour >= 17`), IST weekend detection (`weekdayOf`), and `special-dates.json` object lookup in [src/pricing.js](src/pricing.js).
- **Rupee formatting:** Fixed [public/format.js](public/format.js) to convert paise to rupees (`/ 100`) using `en-IN` grouping instead of displaying raw paise.
- **Indian phone normalisation:** Updated [src/phone.js](src/phone.js) to accept spaces, hyphens, `+91`, 12-digit `91`, and 11-digit `0` prefixes and normalise to 10 digits.
- **IST timezone independence:** Replaced local-timezone `Date` parsing in `slotStartMs` and `priceFor` with helpers from [src/ist.js](src/ist.js).
- **Database-level double-booking prevention:** Added [db/migrations/002_unique_slot_claim.sql](db/migrations/002_unique_slot_claim.sql) with `slot_claims` (`PRIMARY KEY (slot_id)`) and unique `bookings` indexes, plus synchronous `BEGIN IMMEDIATE` transactions in [src/holds.js](src/holds.js).
- **Hold expiration & idempotent confirmation:** Enforced `now >= expires_at` (`410 HOLD_EXPIRED`), expired-hold cleanup, and idempotent `confirmHold` returning the original `bookingRef`.

## Tech Stack

- **Runtime:** Node.js `>=22.13` (ESM, zero external npm dependencies)
- **Database:** Built-in SQLite (`node:sqlite`)
- **Frontend:** Vanilla HTML/CSS/ES modules (`public/`)
- **Testing:** Built-in `node:test` and `node:assert/strict`

## Testing & Verification

```bash
# Run all 44 tests (39 original + 5 new rule tests) in America/Los_Angeles TZ
npm test

# Replay recorded soft-launch traffic
npm run replay -- data/replay-2026-11-28.jsonl
npm run replay -- data/replay-2026-12-05.jsonl

# Run demo server (clock set to 2026-12-18 16:30 IST)
npm run demo
```

### Verification Results

- **`npm test`:** 44 / 44 passing (up from 22 / 39 at baseline).
- **2026-11-28 self-check replay:** `Every response matches what was expected.` (`fingerprint 43ce276db1`).
- **2026-12-05 proof replay:** `fingerprint c81cc53bd3`.

## Screenshots

- Booking demonstration (Saturday, 19 Dec 2026 at Vijay Nagar `VN-C1`): [docs/screenshot-booking.png](docs/screenshot-booking.png)
- Before/after mandatory bug screenshots: [docs/screenshots/](docs/screenshots/)

## Bug Log

Full root-cause analysis, migration details, and verification records are documented in [BUGLOG.md](BUGLOG.md).
