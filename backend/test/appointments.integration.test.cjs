const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");
const { NestFactory } = require("@nestjs/core");
const { createConnection } = require("mysql2/promise");
const { AppModule } = require("../dist/app.module.js");
const { databaseConfig } = require("../dist/config/database.config.js");

test("appointment lifecycle and concurrent writes across two NestJS instances", { timeout: 45_000 }, async (t) => {
  const testDatabase = process.env.APPOINTMENTS_TEST_DB;
  assert.ok(testDatabase && testDatabase !== databaseConfig().database, "Set APPOINTMENTS_TEST_DB to a separate MySQL test schema.");
  const token = process.env.APPOINTMENTS_API_TOKEN;
  assert.ok(token, "Set APPOINTMENTS_API_TOKEN for the integration test.");
  process.env.DB_NAME = testDatabase;
  execFileSync(process.execPath, [require.resolve("../dist/db/migrate.js")], { stdio: "inherit" });

  const { connectionLimit, ...config } = databaseConfig();
  const connection = await createConnection(config);
  const marker = `appointment-test-${randomUUID()}`;
  const apps = [];
  t.after(async () => {
    try {
      await connection.execute("DELETE FROM appointments WHERE reason = ?", [marker]);
    } finally {
      await Promise.all([connection.end(), ...apps.map((app) => app.close())]);
    }
  });

  async function startApp() {
    const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
    apps.push(app);
    await app.listen(0, "127.0.0.1");
    return app.getUrl();
  }

  const firstApi = await startApp();
  const secondApi = await startApp();

  async function request(base, path = "", { method = "GET", body, key, authorized = true } = {}) {
    const headers = {};
    if (authorized) headers.authorization = `Bearer ${token}`;
    if (body !== undefined) headers["content-type"] = "application/json";
    if (key) headers["idempotency-key"] = key;
    const response = await fetch(`${base}/appointments${path}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    return { status: response.status, headers: response.headers, body: await response.json() };
  }

  const baseTime = Date.now() + 7 * 24 * 60 * 60_000;
  const time = (offset) => new Date(baseTime + offset * 60_000).toISOString();
  const booking = (startsAt) => ({
    customerName: "Test Customer",
    customerEmail: "customer@example.test",
    reason: marker,
    startsAt,
    durationMinutes: 60,
  });
  const create = (base, body, key) => request(base, "", { method: "POST", body, key });
  const reschedule = (base, id, startsAt) => request(base, `/${id}/schedule`, {
    method: "PATCH", body: { startsAt, durationMinutes: 60 },
  });
  const availability = (startsAt) => request(firstApi, `/availability?${new URLSearchParams({ startsAt, durationMinutes: "60" })}`);

  const unauthorized = await request(firstApi, "", { authorized: false });
  assert.equal(unauthorized.status, 401);
  assert.equal(unauthorized.headers.get("cache-control"), "no-store");
  assert.equal((await create(firstApi, { ...booking(time(0)), customerEmail: undefined })).status, 400);
  assert.equal((await create(firstApi, booking(new Date(Date.now() - 60_000).toISOString()))).status, 400);
  assert.equal((await request(firstApi, "?cursor=bad")).status, 400);

  const candidates = Array.from({ length: 8 }, (_, index) => ({
    api: index % 2 === 0 ? firstApi : secondApi,
    body: booking(time((index % 2) * 15)),
    key: `${marker}-${index}`,
  }));
  const attempts = await Promise.all(candidates.map(({ api, body, key }) => create(api, body, key)));
  assert.deepEqual(attempts.map(({ status }) => status).sort(), [201, 409, 409, 409, 409, 409, 409, 409]);
  const winnerIndex = attempts.findIndex(({ status }) => status === 201);
  const winner = attempts[winnerIndex].body;
  assert.equal(winner.startsAt, candidates[winnerIndex].body.startsAt);
  assert.equal((await request(firstApi, `/${winner.id}`)).body.id, winner.id);
  assert.equal((await availability(winner.startsAt)).body.available, false);

  const { body: original, key } = candidates[winnerIndex];
  assert.equal((await create(secondApi, original, key)).body.id, winner.id);
  assert.equal((await create(secondApi, { ...original, customerName: "Different Customer" }, key)).status, 409);

  const adjoining = await create(firstApi, booking(winner.endsAt));
  assert.equal(adjoining.status, 201);
  assert.equal((await reschedule(firstApi, adjoining.body.id, winner.startsAt)).status, 409);

  const sharedKey = `${marker}-retry`;
  const retries = await Promise.all([firstApi, secondApi].map((api) => create(api, booking(time(180)), sharedKey)));
  assert.deepEqual(retries.map(({ status }) => status), [201, 201]);
  assert.equal(retries[0].body.id, retries[1].body.id);

  const changes = await Promise.all([
    reschedule(firstApi, winner.id, time(300)), reschedule(secondApi, adjoining.body.id, time(300)),
  ]);
  assert.deepEqual(changes.map(({ status }) => status).sort(), [200, 409]);
  const moved = changes.find(({ status }) => status === 200).body;
  assert.equal(moved.startsAt, time(300));

  const filters = new URLSearchParams({ from: time(0), to: time(420), upcoming: "true", status: "scheduled", limit: "1" });
  const page1 = await request(firstApi, `?${filters}`);
  assert.equal(page1.status, 200);
  assert.equal(page1.body.data.length, 1);
  assert.ok(page1.body.nextCursor);
  filters.set("cursor", page1.body.nextCursor);
  const page2 = await request(secondApi, `?${filters}`);
  assert.equal(page2.status, 200);
  assert.equal(page2.body.data.length, 1);
  assert.notEqual(page2.body.data[0].id, page1.body.data[0].id);

  assert.equal((await request(firstApi, `/${moved.id}/complete`, { method: "POST" })).status, 409);
  const cancelled = await request(firstApi, `/${moved.id}/cancel`, { method: "POST" });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.status, "cancelled");
  assert.deepEqual((await request(secondApi, `/${moved.id}/cancel`, { method: "POST" })).body, cancelled.body);
  assert.equal((await availability(moved.startsAt)).body.available, true);

  const [past] = await connection.execute(`
    INSERT INTO appointments (customer_name, customer_email, reason, starts_at, ends_at)
    VALUES ('Past Customer', 'past@example.test', ?, UTC_TIMESTAMP(3) - INTERVAL 2 HOUR, UTC_TIMESTAMP(3) - INTERVAL 1 HOUR)
  `, [marker]);
  const completed = await request(firstApi, `/${past.insertId}/complete`, { method: "POST" });
  assert.equal(completed.status, 200);
  assert.equal(completed.body.status, "completed");
  assert.equal((await request(firstApi, `/${past.insertId}/cancel`, { method: "POST" })).status, 409);
});
