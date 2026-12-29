// YOUR tests. Add at least 5 tests here for rules that the provided tests do not cover.
// Give each test a name that says which rule it checks (see docs/booking-rules.md).
//
// Ideas: the 12-digit "91..." phone form; a hold placed exactly 60 minutes before
// the slot starts; the 23:00 slot at Vijay Nagar on a Friday (and that it does not
// exist on a Thursday); a phone whose hold limit frees up when one hold expires;
// releasing a hold twice; a released hold making the slot free again; the
// Christmas Day price of the Rau football pitch.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { slotAt, startServer } from './helpers/server.js';

let app;
before(async () => { app = await startServer('2026-12-17T10:00:00+05:30'); });
after(async () => { await app.close(); });

test('example: the health check answers', async () => {
  const res = await app.get('/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
});

test('section 3 & 5: hold expiration boundary at exactly 10m 00s is expired (410 HOLD_EXPIRED) and frees slot', async () => {
  app.setNow('2026-12-17T10:00:00+05:30');
  const holdRes = await app.post('/api/holds', {
    slotId: 'VN-C1-2026-12-20-10',
    name: 'Aarav',
    phone: '9826011111',
  });
  assert.equal(holdRes.status, 201);

  // At exactly 10 minutes 0 seconds (now === expiresAt), hold must be expired.
  app.setNow('2026-12-17T10:10:00+05:30');
  const confirmRes = await app.post(`/api/holds/${holdRes.body.holdId}/confirm`);
  assert.equal(confirmRes.status, 410);
  assert.equal(confirmRes.body.error.code, 'HOLD_EXPIRED');

  const gridRes = await app.get('/api/slots?pitch=VN-C1&date=2026-12-20');
  assert.equal(slotAt(gridRes.body, '10:00').status, 'free');
});

test('section 8: database-level slot_claims primary key rejects duplicate active slot claims', async () => {
  app.setNow('2026-12-17T10:00:00+05:30');
  const holdRes = await app.post('/api/holds', {
    slotId: 'VN-C2-2026-12-20-11',
    name: 'Diya',
    phone: '9826022222',
  });
  assert.equal(holdRes.status, 201);

  // Direct DB insert into slot_claims for the same slot_id must fail at SQLite level.
  assert.throws(() => {
    app.db.prepare('INSERT INTO slot_claims (slot_id, hold_id) VALUES (?, ?)').run(
      'VN-C2-2026-12-20-11',
      holdRes.body.holdId,
    );
  }, /UNIQUE|PRIMARY KEY|constraint/i);
});

test('section 5: confirming the same valid hold twice is idempotent and creates only one booking row', async () => {
  app.setNow('2026-12-17T10:00:00+05:30');
  const holdRes = await app.post('/api/holds', {
    slotId: 'RAU-C1-2026-12-20-12',
    name: 'Kabir',
    phone: '9826033333',
  });
  assert.equal(holdRes.status, 201);

  const first = await app.post(`/api/holds/${holdRes.body.holdId}/confirm`);
  assert.equal(first.status, 200);
  const second = await app.post(`/api/holds/${holdRes.body.holdId}/confirm`);
  assert.equal(second.status, 200);
  assert.equal(second.body.bookingRef, first.body.bookingRef);

  const count = app.db.prepare('SELECT COUNT(*) AS n FROM bookings WHERE hold_id = ?').get(holdRes.body.holdId).n;
  assert.equal(count, 1);
});

test('section 3 & 9: timezone-independent IST notice check allows hold at exactly 60 minutes before start', async () => {
  // Server runs in America/Los_Angeles (via test helper), but slot time 17:00 IST must be evaluated in IST.
  app.setNow('2026-12-18T16:00:00+05:30');
  const okRes = await app.post('/api/holds', {
    slotId: 'VN-C1-2026-12-18-17',
    name: 'Meera',
    phone: '9826044444',
  });
  assert.equal(okRes.status, 201);

  // 1 millisecond after 16:00 IST (less than 60 minutes before 17:00 IST) must be rejected with 422 TOO_SOON.
  app.setNow('2026-12-18T16:00:00.001+05:30');
  const tooSoonRes = await app.post('/api/holds', {
    slotId: 'VN-C2-2026-12-18-17',
    name: 'Rohan',
    phone: '9826055555',
  });
  assert.equal(tooSoonRes.status, 422);
  assert.equal(tooSoonRes.body.error.code, 'TOO_SOON');
});

test('section 1 & 2: Friday late 23:00 slot at Vijay Nagar and Christmas Day football surcharge pricing', async () => {
  app.setNow('2026-12-17T10:00:00+05:30');
  // Friday 2026-12-18 at Vijay Nagar has 23:00 slot at 100000 (weekday late, no weekend surcharge).
  const friGrid = await app.get('/api/slots?pitch=VN-C1&date=2026-12-18');
  assert.equal(friGrid.status, 200);
  const friLate = slotAt(friGrid.body, '23:00');
  assert.ok(friLate, 'expected 23:00 slot on Friday at Vijay Nagar');
  assert.equal(friLate.pricePaise, 100000);

  // Christmas Day (2026-12-25, Friday) at Rau 5-a-side football peak (18:00): 160000 + 20000 = 180000.
  const xmasGrid = await app.get('/api/slots?pitch=RAU-F1&date=2026-12-25');
  assert.equal(xmasGrid.status, 200);
  assert.equal(slotAt(xmasGrid.body, '18:00').pricePaise, 180000);
});
