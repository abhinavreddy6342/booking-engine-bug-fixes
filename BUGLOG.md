# Task 2: Booking Engine Bug Fixes

## 1. Project Overview

**Khelbaadi Turfs Booking Engine** is a Node.js (22.13+) and built-in SQLite (`node:sqlite`) slot-booking API and web application for three turf venues in Indore (Vijay Nagar, Rau, and Palasia). Customers view hourly slots, place a 10-minute hold, and confirm their booking with IST-accurate scheduling, pricing, and Indian mobile number normalisation.

## 2. Test Results Summary

| Stage | Total Tests | Passing | Failing | Skipped |
| --- | --- | --- | --- | --- |
| **Baseline (starter)** | 39 | 22 | 17 | 0 |
| **After 3 mandatory fixes** | 39 | 31 | 8 | 0 |
| **Final (all fixes + 5 new tests)** | 44 | 44 | 0 | 0 |

## 3. Three Mandatory Complaints (C2, C3, C5)

| Bug | Rule Ref | Customer experience | Root cause | Fix | Verification |
| --- | --- | --- | --- | --- | --- |
| **Missing 11 PM slot (C2)** | Section 1 (`lateClose`) | Vijay Nagar Saturday/Friday 23:00–24:00 slot was missing; last slot ended at 23:00. | `src/slots.js` (`openHours`) always used `venue.closes` (`23:00`) and ignored `venue.lateClose` (`Fri`, `Sat` → `24:00`). | Updated `openHours` in `src/slots.js` to check `venue.lateClose.days.includes(weekdayOf(date))` and use `venue.lateClose.closes`. | `test/slots.test.js`: `"VN-C1 on a Saturday also has the late 23:00 slot"` (pass) |
| **Incorrect 5 PM price (C3)** | Section 2 (Peak hours) | Thursday 5 PM box cricket slot was charged ₹800 (off-peak) instead of ₹1,400 (peak). | `src/pricing.js` (`priceFor`) used `if (hour > 17)` instead of `hour >= 17`, so `17:00` stayed at `offPeak`. | Changed the peak threshold in `src/pricing.js` to `if (hour >= 17) price = table.peak;`. | `test/pricing.test.js`: `"weekday box cricket: off-peak before 17:00, peak from 17:00"` (pass) |
| **+91 phone validation (C5)** | Section 4 (Phone numbers) | Entering `+91 98xxx xxxxx` returned `400 INVALID_PHONE` ("Please give a valid 10-digit Indian mobile number"). | `src/phone.js` (`normalisePhone`) only stripped spaces and required 10 digits directly, rejecting `+91`, `91` (12-digit), `0` (11-digit), and hyphens. | Updated `normalisePhone` in `src/phone.js` to strip spaces and hyphens, then strip leading `+91`, 12-digit `91`, or 11-digit `0`, and validate `/^[6-9]\d{9}$/`. | `test/holds.test.js`: `"one phone number may hold at most 2 slots at a time, however it is written"` (pass) |

## 4. All Bugs Fixed (Mandatory + Full Version)

| # | Complaint(s) | Symptom | Root cause (file, function) | Fix | Test that proves it |
| --- | --- | --- | --- | --- | --- |
| 1 | C2 | Missing 23:00 slot at Vijay Nagar on Fri/Sat | `src/slots.js` (`openHours`): ignored `venue.lateClose` | Use `venue.lateClose.closes` when `weekdayOf(date)` is in `lateClose.days` | `test/slots.test.js`: `"VN-C1 on a Saturday also has the late 23:00 slot"` |
| 2 | C3 | 17:00 slot charged off-peak rate (₹800 instead of ₹1,400) | `src/pricing.js` (`priceFor`): `hour > 17` excluded `17` | Changed to `hour >= 17` | `test/pricing.test.js`: `"weekday box cricket: off-peak before 17:00, peak from 17:00"` |
| 3 | C4 | Wrong weekend surcharge in US timezone & missing special-date surcharge | `src/pricing.js` (`priceFor`): `new Date(date).getDay()` used local TZ; `special.dates.includes(date)` checked array of `{date, label}` objects | Use `weekdayOf(date)` from `src/ist.js` and `special.dates.some((d) => d.date === date)` | `test/pricing.test.js`: `"a Monday is not a weekend"`, `"Saturday adds Rs 200 to every slot"`, `"a special date on a weekday adds Rs 200"` |
| 4 | C5 | `+91`, `0`-prefixed, and hyphenated Indian mobile numbers rejected | `src/phone.js` (`normalisePhone`): only stripped spaces and matched 10 digits | Strip `[\s-]`, then strip `+91`, 12-digit `91`, or 11-digit `0` | `test/holds.test.js`: `"one phone number may hold at most 2 slots at a time, however it is written"` |
| 5 | C9 | Prices displayed 100× too high (e.g. `₹160,000` instead of `₹1,600`) | `public/format.js` (`formatRupees`): formatted raw paise with `en-US` instead of dividing by 100 with `en-IN` | Divide by 100 and format with `toLocaleString('en-IN')`, showing 2 decimals only when `paise % 100 !== 0` | `test/format.test.js`: `"paise are shown as rupees"`, `"large amounts use Indian grouping (lakh and crore)"`, `"paise are shown only when they are not zero"` |
| 6 | C10 | Slots starting in `< 60` min or already started showed `free` and could be held in non-IST TZ | `src/slots.js` (`slotStartMs`): `new Date(\`${date}T${hh(hour)}:00\`).getTime()` parsed in machine local TZ | Replaced with `istMs(date, hour)` from `src/ist.js` | `test/holds.test.js`: `"a slot that starts in less than 60 minutes cannot be held"`, `"a slot that has already started cannot be held"`, `test/slots.test.js`: `"slots that start in less than 60 minutes show as closed"` |
| 7 | C6, C7 | Expired holds stayed `held` in grid and still counted toward the 2-hold limit | `src/slots.js` (`gridFor`) and `src/holds.js` (`createHold`): checked `status = 'active'` without `expires_at > now` | Added `expires_at > now` filter to `gridFor` and `createHold` hold-limit query | `test/holds.test.js`: `"when a hold expires, the slot is free again"` |
| 8 | C8 | Expired holds could be confirmed (`200`), and double-tapping Confirm created duplicate bookings | `src/holds.js` (`confirmHold`): never checked `now >= hold.expires_at` and never checked if `hold.status === 'confirmed'` | Reject `now >= hold.expires_at` with `410 HOLD_EXPIRED`; return existing booking from `bookings` when `hold.status === 'confirmed'` | `test/holds.test.js`: `"confirming at or after expiry gives 410 HOLD_EXPIRED"`, `"confirming twice returns the same booking (safe to retry)"` |
| 9 | C1 | Concurrent Hold requests caused double bookings | `src/holds.js` (`createHold`): `await priceFor(...)` between JS check and `INSERT`, with no DB uniqueness constraint | Added `db/migrations/002_unique_slot_claim.sql` (`slot_claims` PK on `slot_id`, unique indexes on `bookings`), moved `priceFor` before `BEGIN IMMEDIATE`, and caught constraint errors as `409 SLOT_TAKEN` | `test/holds.test.js`: `"twenty people press Hold on the same slot at the same moment: exactly one wins"` |

## 5. Before-and-After Screenshots

- Before 11 PM slot fix: `docs/screenshots/before-11pm-slot.png`
- Before 5 PM price fix: `docs/screenshots/before-5pm-price.png`
- Before +91 phone fix: `docs/screenshots/before-phone-91.png`
- After 11 PM slot fix: `docs/screenshots/after-11pm-slot.png`
- After 5 PM price fix: `docs/screenshots/after-5pm-price.png`
- After +91 phone fix: `docs/screenshots/after-phone-91.png`
- Full booking demonstration (Saturday, 19 Dec 2026 at Vijay Nagar `VN-C1`, booking ref `KB-V5LKGS`): `docs/screenshot-booking.png`

## 6. Database-Level Double-Booking Protection

- **Migration file:** `db/migrations/002_unique_slot_claim.sql` (`db/migrations/001_create_tables.sql` left untouched).
- **Schema enforcement:**
  - `slot_claims (slot_id TEXT PRIMARY KEY, hold_id TEXT NOT NULL REFERENCES holds (id) ON DELETE CASCADE)` guarantees at the SQLite engine level that at most one active or confirmed claim can exist per `slot_id`.
  - `bookings_unique_slot` (`UNIQUE` on `bookings (slot_id)`) and `bookings_unique_hold` (`UNIQUE` on `bookings (hold_id)`) prevent duplicate bookings at the database level.
- **Transactional hold claim:** `createHold` computes `await priceFor(...)` before opening a synchronous `BEGIN IMMEDIATE ... COMMIT` transaction, clears any expired `active` claim on `slot_id` (`expires_at <= now`), checks the 2-hold limit (`expires_at > now`), inserts into `holds`, and inserts into `slot_claims`. Any `ERR_SQLITE_CONSTRAINT` error rolls back and returns `409 SLOT_TAKEN`.

## 7. Hold Expiration & Idempotent Confirmation

- **Hold expiration boundary (Section 3 & 5):** A hold is valid only while `now < expires_at`. At exactly 10 minutes and 0 seconds (`now === expires_at`), `confirmHold` returns `410 HOLD_EXPIRED`, `gridFor` treats the slot as `free`, and `createHold` excludes it from the active hold limit and allows a new hold to claim the slot.
- **Idempotent confirmation (Section 5):** Inside `BEGIN IMMEDIATE`, if `hold.status === 'confirmed'`, `confirmHold` queries `bookings` by `hold_id` and returns `200` with the exact same `bookingRef`, `slotId`, and `amountPaise` without creating a second booking row.

## 8. IST Timezone Corrections

- All tests run in `America/Los_Angeles` via `test/helpers/server.js` and `tools/replay.js`.
- `src/slots.js` (`slotStartMs`) now uses `istMs(date, hour)` from `src/ist.js` instead of `new Date(...)` in the host's local timezone.
- `src/pricing.js` (`priceFor`) now uses `weekdayOf(date)` from `src/ist.js` instead of `new Date(date).getDay()`.
- Verified with `npm run demo -- --tz=Asia/Tokyo` vs `npm run demo` on `2026-12-18` for `VN-C1`: both return `17:00` as `closed` and `18:00` as `free`.

## 9. Additional Tests Implemented (`test/my-rules.test.js`)

Five original tests were added alongside the starter example test:
1. `section 3 & 5: hold expiration boundary at exactly 10m 00s is expired (410 HOLD_EXPIRED) and frees slot`
2. `section 8: database-level slot_claims primary key rejects duplicate active slot claims`
3. `section 5: confirming the same valid hold twice is idempotent and creates only one booking row`
4. `section 3 & 9: timezone-independent IST notice check allows hold at exactly 60 minutes before start`
5. `section 1 & 2: Friday late 23:00 slot at Vijay Nagar and Christmas Day football surcharge pricing`

## 10. Replay Results

- **Self-check day (`2026-11-28`, `replay-output/2026-11-28-summary.txt`):**
  `Every response matches what was expected.`
  `fingerprint 43ce276db1`
- **Proof day (`2026-12-05`, `replay-output/2026-12-05-summary.txt`):**
  `fingerprint c81cc53bd3`

## 11. Final Verification Status & One Thing Learned

- **Status:** All 44 tests (`npm test`) pass, both replay verifications pass with committed summaries matching, and the booking demonstration on Saturday 19 Dec 2026 (`VN-C1`) succeeded (`KB-V5LKGS`).
- **One thing I learned:** Checking availability in JavaScript before an `await` and inserting afterward creates a race window where concurrent requests all pass the check; enforcing uniqueness with a SQLite primary key / unique index inside a synchronous `BEGIN IMMEDIATE` transaction eliminates double bookings at the database level.
