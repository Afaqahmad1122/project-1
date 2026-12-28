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

test("staff sessions, credential rotation, and cross-instance login throttling", { timeout: 90_000 }, async (t) => {
  const testDatabase = process.env.AUTH_TEST_DB;
  assert.ok(testDatabase && testDatabase !== databaseConfig().database, "Set AUTH_TEST_DB to a separate MySQL test schema.");
  process.env.DB_NAME = testDatabase;
  execFileSync(process.execPath, [require.resolve("../dist/db/migrate.js")], { stdio: "inherit" });

  const suffix = randomUUID();
  const email = `staff-${suffix}@example.test`;
  const unknownEmail = `unknown-${suffix}@example.test`;
  const throttledEmail = `throttle-${suffix}@example.test`;
  const adminEmail = `admin-${suffix}@example.test`;
  const managedEmail = `managed-${suffix}@example.test`;
  const customerEmail = `customer-${suffix}@example.test`;
  const marker = `admin-test-${suffix}`;
  const password = randomBytes(24).toString("base64url");
  const replacement = randomBytes(24).toString("base64url");
  const { connectionLimit, ...config } = databaseConfig();
  const connection = await createConnection(config);
  const apps = [];
  t.after(async () => {
    try {
      await connection.execute("DELETE FROM appointments WHERE reason = ?", [marker]);
      await connection.execute("DELETE FROM auth_users WHERE email IN (?, ?, ?, ?)", [email, adminEmail, managedEmail, customerEmail]);
      await connection.execute("DELETE FROM auth_login_limits WHERE bucket IN (?, ?, ?, ?, ?, ?, ?)",
        [digest("ip:127.0.0.1"), ...[email, unknownEmail, throttledEmail, adminEmail, managedEmail, customerEmail].map((address) => digest(`email:${address}`))]);
    } finally {
      await Promise.all([connection.end(), ...apps.map((app) => app.close())]);
    }
  });

  function userCommand(action, input, address = email) {
    const args = ["prune", "create-super-admin"].includes(action) ? [action] : [action, address];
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
  async function request(base, path, { method = "GET", body, token, idempotencyKey } = {}) {
    const headers = {};
    if (body) headers["content-type"] = "application/json";
    if (token) headers.authorization = `Bearer ${token}`;
    if (idempotencyKey) headers["idempotency-key"] = idempotencyKey;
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
  assert.equal(user.role, "staff");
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
  const staffSession = await login(first, email, replacement);
  assert.equal(staffSession.status, 200);

  const attempts = await Promise.all(Array.from({ length: 14 }, (_, index) =>
    login(index % 2 === 0 ? first : second, throttledEmail, "incorrect password"),
  ));
  assert.equal(attempts.filter(({ status }) => status === 401).length, 12);
  const limited = attempts.filter(({ status }) => status === 429);
  assert.equal(limited.length, 2);
  assert.ok(limited.every(({ headers }) => Number(headers.get("retry-after")) > 0));

  await t.test("admin dashboard access, metrics, and staff management", async () => {
    const adminPassword = randomBytes(24).toString("base64url");
    const managedPassword = randomBytes(24).toString("base64url");
    const rotatedPassword = randomBytes(24).toString("base64url");
    userCommand("create-admin", adminPassword, adminEmail);

    assert.equal((await request(first, "/admin/dashboard")).status, 401);
    assert.equal((await request(first, "/admin/dashboard", { token: staffSession.body.accessToken })).status, 403);
    assert.equal((await request(second, "/admin/users", {
      method: "POST", token: staffSession.body.accessToken, body: { email: managedEmail, password: managedPassword },
    })).status, 403);
    if (serviceToken) assert.equal((await request(second, "/admin/users", { token: serviceToken })).status, 401);

    const signedInAdmin = await login(first, adminEmail, adminPassword);
    assert.equal(signedInAdmin.status, 200);
    const { accessToken: adminToken, user: admin } = signedInAdmin.body;
    assert.equal(admin.role, "admin");
    assert.equal((await me(second, adminToken)).body.role, "admin");

    const staffBody = { email: managedEmail, password: managedPassword };
    const createStaff = (base, body = staffBody) => request(base, "/admin/users", { method: "POST", token: adminToken, body });
    assert.equal((await createStaff(first, { ...staffBody, role: "admin" })).status, 400);
    const creations = await Promise.all([createStaff(first), createStaff(second)]);
    assert.deepEqual(creations.map(({ status }) => status).sort(), [201, 409]);
    const { body: staff } = creations.find(({ status }) => status === 201);
    assert.deepEqual(Object.keys(staff).sort(), ["createdAt", "disabledAt", "email", "id", "role"]);
    assert.equal(staff.email, managedEmail);
    assert.equal(staff.role, "staff");

    const list = await request(first, "/admin/users?limit=1", { token: adminToken });
    assert.equal(list.status, 200);
    assert.equal(list.body.data.length, 1);
    assert.equal(list.body.nextAfterId, list.body.data[0].id);
    const next = await request(second, `/admin/users?limit=1&afterId=${list.body.nextAfterId}`, { token: adminToken });
    assert.ok(next.body.data[0].id > list.body.nextAfterId);

    const now = Date.now();
    const dayMs = 86_400_000;
    const from = new Date(now - 4 * dayMs);
    const to = new Date(now - 2 * dayMs);
    for (const [index, status] of ["scheduled", "completed", "cancelled", "scheduled"].entries()) {
      const startsAt = index === 3 ? to : new Date(from.getTime() + index * 3_600_000);
      const endsAt = new Date(startsAt.getTime() + 1_800_000);
      await connection.execute(`
        INSERT INTO appointments (customer_name, customer_email, reason, starts_at, ends_at, status)
        VALUES ('Dashboard Customer', 'customer@example.test', ?, ?, ?, ?)
      `, [marker, startsAt, endsAt, status]);
    }
    const upcoming = await request(first, "/appointments", {
      method: "POST", token: adminToken, body: {
        startsAt: new Date(now + 2 * dayMs).toISOString(), durationMinutes: 30,
        customerName: "Dashboard Customer", customerEmail: "customer@example.test", reason: marker,
      },
    });
    assert.equal(upcoming.status, 201);
    assert.equal((await request(first, `/admin/dashboard?from=${from.toISOString()}`, { token: adminToken })).status, 400);
    const range = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
    const dashboard = await request(second, `/admin/dashboard?${range}`, { token: adminToken });
    assert.equal(dashboard.status, 200);
    assert.equal(dashboard.headers.get("cache-control"), "no-store");
    assert.deepEqual(dashboard.body.range, { from: from.toISOString(), to: to.toISOString() });
    const { upcoming: slots, ...counts } = dashboard.body.appointments;
    assert.deepEqual(counts, { scheduled: 1, completed: 1, cancelled: 1, total: 3 });
    assert.deepEqual(Object.keys(slots.find(({ id }) => id === upcoming.body.id)).sort(), ["customerName", "endsAt", "id", "startsAt"]);
    assert.equal(dashboard.body.users.admins, 1);
    assert.equal(dashboard.body.users.staff, 2);

    const customerBody = { email: customerEmail.toUpperCase(), password: randomBytes(24).toString("base64url"), role: "customer" };
    const createCustomer = (token) => request(first, "/admin/users", { method: "POST", token, body: customerBody });
    assert.equal((await createCustomer(staffSession.body.accessToken)).status, 403);
    const customer = await createCustomer(adminToken);
    assert.equal(customer.status, 201);
    assert.equal(customer.body.email, customerEmail);
    assert.equal(customer.body.role, "customer");
    assert.equal((await createCustomer(adminToken)).status, 409);

    const customers = await request(second, "/admin/users?role=customer", { token: adminToken });
    assert.ok(customers.body.data.some(({ id }) => id === customer.body.id));
    const team = await request(second, "/admin/users", { token: adminToken });
    assert.ok(team.body.data.every(({ role }) => role !== "customer"));

    const customerLogin = await login(second, customerEmail, customerBody.password);
    assert.equal(customerLogin.status, 200);
    const customerToken = customerLogin.body.accessToken;
    assert.equal((await me(first, customerToken)).body.role, "customer");
    assert.equal((await createCustomer(customerToken)).status, 403);
    assert.equal((await request(first, "/admin/dashboard", { token: customerToken })).status, 403);

    const customerBooking = await request(first, "/appointments", {
      method: "POST", token: adminToken, body: {
        startsAt: new Date(now + 3 * dayMs).toISOString(), durationMinutes: 30,
        customerName: "Customer Account", customerEmail: customerBody.email, reason: marker,
      },
    });
    assert.equal(customerBooking.status, 201);
    const customerAppointments = await request(second, "/appointments", { token: customerToken });
    assert.equal(customerAppointments.status, 200);
    assert.deepEqual(customerAppointments.body.data.map(({ id }) => id), [customerBooking.body.id]);
    assert.equal((await request(first, `/appointments/${customerBooking.body.id}`, { token: customerToken })).status, 200);
    assert.equal((await request(first, `/appointments/${upcoming.body.id}`, { token: customerToken })).status, 404);
    assert.equal((await request(first, "/appointments", { method: "POST", token: customerToken })).status, 403);
    assert.equal((await request(first, "/appointments/availability", { token: customerToken })).status, 403);
    assert.equal((await request(first, `/appointments/${customerBooking.body.id}/cancel`, { method: "POST", token: customerToken })).status, 403);

    const setDisabled = (id, disabled) => request(first, `/admin/users/${id}/status`, {
      method: "PATCH", token: adminToken, body: { disabled },
    });
    const reset = (id) => request(second, `/admin/users/${id}/reset-password`, {
      method: "POST", token: adminToken, body: { password: rotatedPassword },
    });
    const managed = await login(first, managedEmail, managedPassword);
    assert.equal(managed.status, 200);
    assert.equal((await reset(admin.id)).status, 404);
    assert.equal((await setDisabled(admin.id, true)).status, 404);
    assert.equal((await reset(staff.id)).status, 204);
    assert.equal((await me(first, managed.body.accessToken)).status, 401);
    const rotated = await login(second, managedEmail, rotatedPassword);
    assert.equal(rotated.status, 200);
    assert.ok((await setDisabled(staff.id, true)).body.disabledAt);
    assert.equal((await me(second, rotated.body.accessToken)).status, 401);
    assert.equal((await login(first, managedEmail, rotatedPassword)).status, 401);
    assert.equal((await setDisabled(staff.id, false)).body.disabledAt, null);
    assert.equal((await login(second, managedEmail, rotatedPassword)).status, 200);

    userCommand("promote-admin");
    assert.equal((await me(second, staffSession.body.accessToken)).status, 401);
    const promoted = await login(first, email, replacement);
    assert.equal(promoted.body.user.role, "admin");
    assert.equal((await request(second, "/admin/dashboard", { token: promoted.body.accessToken })).status, 200);
  });

  await t.test("super admin provisions independent organization workspaces", async (organizationTest) => {
    const username = "afaqahmadnaeem";
    const tenantPassword = randomBytes(24).toString("base64url");
    const adminA = `org-a-${suffix}@example.test`;
    const adminB = `org-b-${suffix}@example.test`;
    const staffB = `org-b-staff-${suffix}@example.test`;
    const customerA = `org-a-customer-${suffix}@example.test`;
    const names = [`Organization A ${suffix}`, `Organization B ${suffix}`, `Duplicate admin ${suffix}`];
    userCommand("create-super-admin", tenantPassword);
    organizationTest.after(async () => {
      await connection.execute("DELETE FROM appointments WHERE reason = ? AND organization_id <> 1", [marker]);
      await connection.execute("DELETE FROM auth_users WHERE username = ? OR email IN (?, ?, ?, ?)",
        [username, adminA, adminB, staffB, customerA]);
      await connection.execute("DELETE FROM organizations WHERE name IN (?, ?, ?)", names);
      await connection.execute("DELETE FROM auth_login_limits WHERE bucket IN (?, ?, ?, ?, ?)",
        [username, adminA, adminB, staffB, customerA].map((address) => digest(`email:${address}`)));
    });

    const owner = await login(first, username, tenantPassword);
    assert.equal(owner.status, 200);
    assert.equal(owner.body.user.role, "super_admin");
    assert.equal(owner.body.user.username, username);
    assert.equal(owner.body.user.organizationId, null);
    const ownerToken = owner.body.accessToken;
    const organizations = "/platform/organizations";
    const provision = (base, name, adminEmail, token = ownerToken) => request(base, organizations, {
      token, method: "POST", body: { name, adminEmail, password: tenantPassword },
    });
    assert.equal((await request(first, organizations)).status, 401);
    assert.equal((await request(first, "/appointments", { token: ownerToken })).status, 403);
    assert.equal((await request(first, "/admin/dashboard", { token: ownerToken })).status, 403);

    const [orgA, orgB] = await Promise.all([provision(first, names[0], adminA), provision(second, names[1], adminB)]);
    assert.equal(orgA.status, 201);
    assert.equal(orgB.status, 201);
    assert.notEqual(orgA.body.id, orgB.body.id);
    assert.equal((await provision(first, names[2], adminA)).status, 409);
    const list = await request(second, organizations, { token: ownerToken });
    assert.ok(list.body.data.some(({ id, adminEmail }) => id === orgA.body.id && adminEmail === adminA));
    assert.ok(list.body.data.some(({ id, adminEmail }) => id === orgB.body.id && adminEmail === adminB));
    assert.ok(list.body.data.every(({ name }) => name !== names[2]));
    const page = await request(first, `${organizations}?limit=1`, { token: ownerToken });
    assert.equal(page.body.nextBeforeId, page.body.data[0].id);
    const next = await request(first, `${organizations}?limit=1&beforeId=${page.body.nextBeforeId}`, { token: ownerToken });
    assert.ok(next.body.data[0].id < page.body.nextBeforeId);

    const [signedInA, signedInB] = await Promise.all([
      login(first, adminA, tenantPassword), login(second, adminB, tenantPassword),
    ]);
    for (const [result, org] of [[signedInA, orgA], [signedInB, orgB]]) {
      assert.equal(result.status, 200);
      assert.equal(result.body.user.role, "admin");
      assert.equal(result.body.user.organizationId, org.body.id);
      assert.equal(result.body.user.organizationName, org.body.name);
    }
    const tokenA = signedInA.body.accessToken;
    const tokenB = signedInB.body.accessToken;
    assert.equal((await request(first, organizations, { token: tokenA })).status, 403);
    assert.equal((await provision(first, names[2], staffB, tokenA)).status, 403);

    const addAccount = (token, email, role) => request(second, "/admin/users", {
      token, method: "POST", body: { email, role, password: tenantPassword },
    });
    const member = await addAccount(tokenB, staffB);
    assert.equal(member.status, 201);
    assert.equal((await addAccount(tokenA, customerA, "customer")).status, 201);
    const rosterA = await request(first, "/admin/users", { token: tokenA });
    const rosterB = await request(first, "/admin/users", { token: tokenB });
    assert.deepEqual(rosterA.body.data.map(({ email }) => email), [adminA]);
    assert.deepEqual(rosterB.body.data.map(({ email }) => email), [adminB, staffB]);
    assert.deepEqual((await request(first, "/admin/users?role=customer", { token: tokenB })).body.data, []);
    assert.equal((await request(first, `/admin/users/${member.body.id}/status`, {
      token: tokenA, method: "PATCH", body: { disabled: true },
    })).status, 404);

    const startsAt = new Date(Date.now() + 3_600_000).toISOString();
    const booking = { startsAt, durationMinutes: 30, customerName: "Shared contact", customerEmail: customerA, reason: marker };
    const book = (base, token) => request(base, "/appointments", { token, method: "POST", body: booking, idempotencyKey: marker });
    const bookingA = await book(first, tokenA);
    const availability = new URLSearchParams({ startsAt, durationMinutes: "30" });
    assert.equal(bookingA.status, 201);
    assert.equal((await request(second, `/appointments/availability?${availability}`, { token: tokenB })).body.available, true);
    const bookingB = await book(second, tokenB);
    assert.equal(bookingB.status, 201);
    assert.notEqual(bookingA.body.id, bookingB.body.id);
    assert.deepEqual((await request(second, "/appointments", { token: tokenA })).body.data.map(({ id }) => id), [bookingA.body.id]);
    assert.equal((await request(second, `/appointments/${bookingB.body.id}`, { token: tokenA })).status, 404);
    assert.equal((await request(second, `/appointments/${bookingB.body.id}/cancel`, { token: tokenA, method: "POST" })).status, 404);
    assert.equal((await request(second, "/admin/dashboard", { token: tokenA })).body.users.staff, 0);
    assert.equal((await request(second, "/admin/dashboard", { token: tokenB })).body.users.staff, 1);

    const { body: { accessToken: customerToken } } = await login(first, customerA, tenantPassword);
    const customerBookings = await request(second, "/appointments", { token: customerToken });
    assert.deepEqual(customerBookings.body.data.map(({ id }) => id), [bookingA.body.id]);
    assert.equal((await request(first, `/appointments/${bookingB.body.id}`, { token: customerToken })).status, 404);

    await organizationTest.test("only organization admins can add, list, and edit their own medicines", async (medicineTest) => {
      medicineTest.after(async () => {
        await connection.execute("DELETE FROM medicines WHERE organization_id IN (?, ?)", [orgA.body.id, orgB.body.id]);
      });

      const path = "/admin/medicines";
      const details = { name: "Example medicine", strength: "10 mg", dosageForm: "Tablet" };
      const addMedicine = (base, token, body = details) => request(base, path, { method: "POST", token, body });
      const listMedicines = (token, query = "") => request(second, `${path}${query}`, { token });
      const staff = await login(first, staffB, tenantPassword);
      assert.equal(staff.status, 200);
      assert.equal((await addMedicine(first)).status, 401);
      for (const token of [staff.body.accessToken, customerToken, ownerToken]) {
        assert.equal((await addMedicine(first, token)).status, 403);
        assert.equal((await listMedicines(token)).status, 403);
      }
      assert.equal((await addMedicine(first, tokenA, { name: "   " })).status, 400);
      assert.equal((await addMedicine(first, tokenA, { ...details, organizationId: orgB.body.id })).status, 400);
      assert.equal((await addMedicine(first, tokenA, { ...details, stockChangeNote: "Initial shipment" })).status, 400);

      const attempts = await Promise.all([addMedicine(first, tokenA), addMedicine(second, tokenA)]);
      assert.deepEqual(attempts.map(({ status }) => status).sort(), [201, 409]);
      const { body: medicine } = attempts.find(({ status }) => status === 201);
      assert.deepEqual(medicine, { id: medicine.id, ...details, stockQuantity: 0 });
      assert.equal((await addMedicine(first, tokenA, { ...details, name: " example medicine " })).status, 409);
      assert.deepEqual((await listMedicines(tokenB)).body, { data: [], nextBeforeId: null });
      const other = await addMedicine(first, tokenB);
      assert.equal(other.status, 201);
      assert.deepEqual((await listMedicines(tokenB)).body.data, [other.body]);

      const newest = await addMedicine(first, tokenA, {
        name: "Other medicine", stockQuantity: 12, stockChangeNote: "  Initial shipment  ",
      });
      assert.equal(newest.status, 201);
      assert.deepEqual(newest.body, { id: newest.body.id, name: "Other medicine", strength: "", dosageForm: "", stockQuantity: 12 });
      const firstPage = await listMedicines(tokenA, "?limit=1");
      assert.deepEqual(firstPage.body, { data: [newest.body], nextBeforeId: newest.body.id });
      const secondPage = await listMedicines(tokenA, `?limit=1&beforeId=${newest.body.id}`);
      assert.deepEqual(secondPage.body, { data: [medicine], nextBeforeId: null });

      assert.deepEqual((await listMedicines(tokenA, "?search=%20EXAM%20&limit=1")).body, { data: [medicine], nextBeforeId: null });
      assert.deepEqual((await listMedicines(tokenA, "?search=medicine&limit=1")).body, firstPage.body);
      assert.deepEqual((await listMedicines(tokenA, `?search=medicine&limit=1&beforeId=${newest.body.id}`)).body, secondPage.body);
      assert.deepEqual((await listMedicines(tokenB, "?search=Other")).body, { data: [], nextBeforeId: null });
      assert.deepEqual((await listMedicines(tokenA, "?search=%25")).body, { data: [], nextBeforeId: null });

      const medicinePath = `${path}/${medicine.id}`;
      const readMedicine = (token) => request(second, medicinePath, { token });
      const editMedicine = (token, body) => request(first, medicinePath, { method: "PATCH", token, body });
      const readHistory = (token, id = medicine.id) => request(second, `${path}/${id}/stock-history`, { token });
      const quantities = (response) => response.body.data.map(({ previousQuantity, newQuantity }) => [previousQuantity, newQuantity]);
      assert.deepEqual((await readMedicine(tokenA)).body, medicine);
      assert.equal((await readMedicine(tokenB)).status, 404);
      assert.equal((await readMedicine(staff.body.accessToken)).status, 403);
      assert.equal((await readHistory()).status, 401);
      assert.equal((await readHistory(staff.body.accessToken)).status, 403);
      assert.equal((await readHistory(tokenB)).status, 404);
      assert.equal((await readHistory(tokenA, "bad-id")).status, 400);
      assert.deepEqual((await readHistory(tokenA)).body, { data: [] });
      const initialStock = await readHistory(tokenA, newest.body.id);
      assert.equal(initialStock.status, 200);
      assert.deepEqual(quantities(initialStock), [[0, 12]]);
      assert.ok(Number.isFinite(Date.parse(initialStock.body.data[0].changedAt)));
      assert.equal(initialStock.body.data[0].changedByEmail, adminA);
      assert.equal(initialStock.body.data[0].note, "Initial shipment");
      assert.equal((await editMedicine(tokenB, { stockQuantity: 4 })).status, 404);
      assert.equal((await editMedicine(staff.body.accessToken, { stockQuantity: 4 })).status, 403);
      assert.equal((await editMedicine(tokenA, { organizationId: orgB.body.id })).status, 400);
      assert.equal((await editMedicine(tokenA, { stockQuantity: 2, changedByUserId: signedInB.body.user.id })).status, 400);
      assert.equal((await editMedicine(tokenA, {})).status, 400);
      assert.equal((await editMedicine(tokenA, { stockChangeNote: "Without a quantity" })).status, 400);
      assert.equal((await editMedicine(tokenA, { stockQuantity: 3, stockChangeNote: "a".repeat(241) })).status, 400);
      for (const stockQuantity of [-1, 1.5, "4", 4_294_967_296]) {
        assert.equal((await editMedicine(tokenA, { stockQuantity })).status, 400);
      }

      const conflict = await editMedicine(tokenA, { name: newest.body.name, strength: "", dosageForm: "", stockQuantity: 9 });
      assert.equal(conflict.status, 409);
      assert.deepEqual((await readMedicine(tokenA)).body, medicine);
      assert.deepEqual((await readHistory(tokenA)).body, { data: [] });

      const edit = await editMedicine(tokenA, {
        name: " Renamed medicine ", dosageForm: "", stockQuantity: 7, stockChangeNote: "  Counted 7 units  ",
      });
      assert.equal(edit.status, 200);
      assert.deepEqual(edit.body, { ...medicine, name: "Renamed medicine", dosageForm: "", stockQuantity: 7 });
      assert.equal((await editMedicine(tokenA, { name: edit.body.name })).status, 200);
      assert.equal((await editMedicine(tokenA, { stockQuantity: 7, stockChangeNote: "Resubmitted count" })).status, 200);
      assert.deepEqual((await readMedicine(tokenA)).body, edit.body);
      assert.deepEqual((await listMedicines(tokenA, "?search=renamed")).body.data, [edit.body]);
      const clearedStock = await editMedicine(tokenA, { stockQuantity: 0, stockChangeNote: "  " });
      assert.equal(clearedStock.status, 200);
      assert.deepEqual(clearedStock.body, { ...edit.body, stockQuantity: 0 });
      const adjustmentHistory = await readHistory(tokenA);
      assert.deepEqual(quantities(adjustmentHistory), [[7, 0], [0, 7]]);
      assert.deepEqual(adjustmentHistory.body.data.map(({ note }) => note), [null, "Counted 7 units"]);
      assert.deepEqual((await listMedicines(tokenB)).body.data, [other.body]);

      const lowStock = await addMedicine(first, tokenA, { name: "Low stock medicine", stockQuantity: 5 });
      assert.equal(lowStock.status, 201);
      const stockFilters = "?search=medicine&maxStock=5&limit=1";
      assert.deepEqual((await listMedicines(tokenA, stockFilters)).body, {
        data: [lowStock.body], nextBeforeId: lowStock.body.id,
      });
      assert.deepEqual((await listMedicines(tokenA, `${stockFilters}&beforeId=${lowStock.body.id}`)).body, {
        data: [clearedStock.body], nextBeforeId: null,
      });
      assert.deepEqual((await listMedicines(tokenA, "?maxStock=0")).body.data, [clearedStock.body]);
      assert.deepEqual((await listMedicines(tokenB, "?maxStock=5")).body.data, [other.body]);
      for (const maxStock of ["", "-1", "1.5", "4294967296"]) {
        assert.equal((await listMedicines(tokenA, `?maxStock=${maxStock}`)).status, 400);
      }

      const concurrentUpdates = await Promise.all([
        editMedicine(tokenA, { stockQuantity: 3 }),
        request(second, medicinePath, { method: "PATCH", token: tokenA, body: { stockQuantity: 8 } }),
      ]);
      assert.deepEqual(concurrentUpdates.map(({ status }) => status), [200, 200]);
      const history = await readHistory(tokenA);
      assert.deepEqual(history.body.data.map(({ changedByEmail }) => changedByEmail), [adminA, adminA, adminA, adminA]);
      const [latestChange, firstChange, ...earlierChanges] = quantities(history);
      assert.deepEqual([latestChange[1], firstChange[1]].sort((a, b) => a - b), [3, 8]);
      assert.equal(firstChange[0], 0);
      assert.equal(latestChange[0], firstChange[1]);
      assert.equal((await readMedicine(tokenA)).body.stockQuantity, latestChange[1]);
      assert.deepEqual(earlierChanges, [[7, 0], [0, 7]]);

      const updateOther = await request(first, `${path}/${other.body.id}`, {
        method: "PATCH", token: tokenB, body: { stockQuantity: 2 },
      });
      assert.equal(updateOther.status, 200);
      const otherHistory = await readHistory(tokenB, other.body.id);
      assert.deepEqual(quantities(otherHistory), [[0, 2]]);
      assert.equal(otherHistory.body.data[0].changedByEmail, adminB);
      assert.equal((await readHistory(tokenA, other.body.id)).status, 404);

      const initialChangeId = initialStock.body.data[0].id;
      await connection.execute("UPDATE medicine_stock_changes SET changed_by_user_id = NULL WHERE id = ?", [initialChangeId]);
      const legacyHistory = await readHistory(tokenA, newest.body.id);
      assert.deepEqual(quantities(legacyHistory), [[0, 12]]);
      assert.equal(legacyHistory.body.data[0].changedByEmail, null);
    });
  });
});
