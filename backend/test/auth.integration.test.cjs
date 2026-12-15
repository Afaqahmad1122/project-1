const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { createHash, randomBytes, randomUUID } = require("node:crypto");
const { test } = require("node:test");
const { NestFactory } = require("@nestjs/core");
const { createConnection } = require("mysql2/promise");
const { AppModule } = require("../dist/app.module.js");
const { databaseConfig } = require("../dist/config/database.config.js");

function digest(value) {
  return createHash("sha256").update(value).digest();
}

test("staff sessions, credential rotation, and cross-instance login throttling", { timeout: 60_000 }, async (t) => {
  const testDatabase = process.env.AUTH_TEST_DB;
  assert.ok(testDatabase && testDatabase !== databaseConfig().database, "Set AUTH_TEST_DB to a separate MySQL test schema.");
  process.env.DB_NAME = testDatabase;
  execFileSync(process.execPath, [require.resolve("../dist/db/migrate.js")], { stdio: "inherit" });

  const suffix = randomUUID();
  const email = `staff-${suffix}@example.test`;
  const unknownEmail = `unknown-${suffix}@example.test`;
  const throttledEmail = `throttle-${suffix}@example.test`;
  const password = randomBytes(24).toString("base64url");
  const replacement = randomBytes(24).toString("base64url");
  const { connectionLimit, ...config } = databaseConfig();
  const connection = await createConnection(config);
  const apps = [];
  t.after(async () => {
    try {
      await connection.execute("DELETE FROM auth_users WHERE email = ?", [email]);
      await connection.execute("DELETE FROM auth_login_limits WHERE bucket IN (?, ?, ?, ?)",
        [digest("ip:127.0.0.1"), ...[email, unknownEmail, throttledEmail].map((address) => digest(`email:${address}`))]);
    } finally {
      await Promise.all([connection.end(), ...apps.map((app) => app.close())]);
    }
  });

  function userCommand(action, input) {
    const args = action === "prune" ? [action] : [action, email];
    execFileSync(process.execPath, [require.resolve("../dist/auth/manage-users.js"), ...args], {
      input: input === undefined ? undefined : `${input}\n`,
    });
  }

  userCommand("create", password);
  async function startApi() {
    const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
    apps.push(app);
    await app.listen(0, "127.0.0.1");
    return app.getUrl();
  }

  const first = await startApi();
  const second = await startApi();
  async function request(base, path, { method = "GET", body, token } = {}) {
    const headers = {};
    if (body) headers["content-type"] = "application/json";
    if (token) headers.authorization = `Bearer ${token}`;
    const response = await fetch(`${base}${path}`, {
      method, headers, body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    return { status: response.status, headers: response.headers, body: response.status === 204 ? null : await response.json() };
  }

  const login = (base, address, suppliedPassword) => request(base, "/auth/login", {
    method: "POST", body: { email: address, password: suppliedPassword },
  });
  const me = (base, token) => request(base, "/auth/me", { token });

  assert.equal((await me(first)).status, 401);
  assert.equal((await login(first, "invalid", password)).status, 400);
  const denied = await login(first, email, "incorrect password");
  assert.equal(denied.status, 401);
  assert.deepEqual((await login(second, unknownEmail, "incorrect password")).body, denied.body);

  const signedIn = await login(first, email.toUpperCase(), password);
  assert.equal(signedIn.status, 200);
  assert.equal(signedIn.headers.get("cache-control"), "no-store");
  const { user, accessToken } = signedIn.body;
  assert.equal(user.email, email);
  assert.equal(signedIn.body.tokenType, "Bearer");
  assert.match(accessToken, /^[A-Za-z0-9_-]{43}$/);
  assert.ok(Date.parse(signedIn.body.expiresAt) > Date.now());
  assert.deepEqual((await me(second, accessToken)).body, user);
  assert.equal((await request(second, "/appointments", { token: accessToken })).status, 200);

  const serviceToken = process.env.APPOINTMENTS_API_TOKEN;
  if (serviceToken) {
    assert.equal((await request(first, "/appointments", { token: serviceToken })).status, 200);
    assert.equal((await me(first, serviceToken)).status, 401);
  }

  const [[stored]] = await connection.execute("SELECT password_hash FROM auth_users WHERE id = ?", [user.id]);
  assert.match(stored.password_hash, /^scrypt-v1\$/);
  assert.notEqual(stored.password_hash, password);
  const [[session]] = await connection.execute("SELECT token_hash FROM auth_sessions WHERE user_id = ?", [user.id]);
  assert.deepEqual(session.token_hash, digest(accessToken));

  const another = await login(second, email, password);
  assert.equal(another.status, 200);
  assert.notEqual(another.body.accessToken, accessToken);
  assert.equal((await request(first, "/auth/logout", { method: "POST", token: accessToken })).status, 204);
  assert.equal((await me(second, accessToken)).status, 401);
  assert.equal((await me(first, another.body.accessToken)).status, 200);

  await connection.execute("UPDATE auth_sessions SET expires_at = UTC_TIMESTAMP(3) - INTERVAL 1 SECOND WHERE token_hash = ?",
    [digest(another.body.accessToken)]);
  assert.equal((await me(second, another.body.accessToken)).status, 401);
  userCommand("prune");
  const [expired] = await connection.execute("SELECT token_hash FROM auth_sessions WHERE token_hash = ?",
    [digest(another.body.accessToken)]);
  assert.equal(expired.length, 0);

  const beforeReset = await login(first, email, password);
  assert.equal(beforeReset.status, 200);
  userCommand("reset-password", replacement);
  assert.equal((await me(second, beforeReset.body.accessToken)).status, 401);
  assert.equal((await login(first, email, password)).status, 401);
  const afterReset = await login(second, email, replacement);
  assert.equal(afterReset.status, 200);
  userCommand("disable");
  assert.equal((await me(first, afterReset.body.accessToken)).status, 401);
  assert.equal((await login(second, email, replacement)).status, 401);
  userCommand("enable");
  assert.equal((await login(first, email, replacement)).status, 200);

  const attempts = await Promise.all(Array.from({ length: 14 }, (_, index) =>
    login(index % 2 === 0 ? first : second, throttledEmail, "incorrect password"),
  ));
  assert.equal(attempts.filter(({ status }) => status === 401).length, 12);
  const limited = attempts.filter(({ status }) => status === 429);
  assert.equal(limited.length, 2);
  assert.ok(limited.every(({ headers }) => Number(headers.get("retry-after")) > 0));
});
