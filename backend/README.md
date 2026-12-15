# Backend

The NestJS API runs on `127.0.0.1:3002` and uses a local MySQL 8.4 database on `127.0.0.1:3306`. If you already have a `backend/.env`, set `PORT=3002` before starting the API.

## Run locally on Windows

From `backend/`, start the workspace-local MySQL server and then the API.

```powershell
pnpm install
pnpm mysql:start
pnpm start:dev
```

Visit `http://127.0.0.1:3002/health`. The endpoint runs a query against MySQL and returns HTTP 503 if the database is unavailable. To stop MySQL, run `pnpm mysql:stop`.

The development database is `project1`, and the API connects over TLS as `project1_app`. The generated password is in the local `.env` file. The server, database files, TLS certificates, and administrative client configuration are under `.local/mysql/`. Git ignores these local files. Use `.env.example` to connect a fresh checkout to its own MySQL instance and set `DB_SSL_CA` to that instance’s CA certificate.

## Backend folders

| Path | Use |
| --- | --- |
| `routes/` | HTTP request parsing and responses |
| `config/` | Server environment and configuration |
| `db/` | Database connections and client setup |
| `repositories/` | Database queries and other persistence operations |
| `services/` | Business logic shared by routes and other server code |
| `validation/` | Schemas for validating incoming data |

For an endpoint that writes data, validate the request at the route, apply business rules in a service, and perform the database operation in a repository.

## Account authentication

Run `pnpm db:migrate` before starting the API. Provision staff accounts locally with `pnpm auth:user create staff@example.com`. The command prompts for a password of 15 to 128 characters. The API uses salted scrypt hashes for passwords and stores only a hash of each session token.

| Method and path | Behavior |
| --- | --- |
| `POST /auth/login` | Accepts `email` and `password`. Returns a bearer token, its expiry, and the account. |
| `GET /auth/me` | Returns the signed-in account. |
| `POST /auth/logout` | Revokes the current session and returns HTTP 204. |

Send the session token as `Authorization: Bearer <accessToken>` on authenticated requests. Sessions expire after 12 hours. Sign-in attempts are limited across API instances by source and account, and HTTP 429 includes a `Retry-After` header. Sign-in and authenticated responses use `Cache-Control: no-store`.

Login and profile responses include the account’s `role` (`staff`, `admin`, or `customer`).

Use `pnpm auth:user reset-password <email>` to rotate credentials, `pnpm auth:user disable <email>` to suspend access, and `pnpm auth:user enable <email>` to restore access. Password resets and disabling revoke the account’s sessions. Run `pnpm auth:user prune` for routine removal of expired sessions and login counters.

For the auth integration test, set `AUTH_TEST_DB` to a separate disposable MySQL schema that the configured user can access, then run `pnpm test:auth`.

## Admin dashboard API

Sign in through `/auth/login` and send the admin session token in `Authorization: Bearer <accessToken>`. Provision admins locally with `pnpm auth:user create-admin <email>`, or use `pnpm auth:user promote-admin <email>` for an existing account. Promotion preserves the password and revokes existing sessions.

| Method and path | Behavior |
| --- | --- |
| `GET /admin/dashboard` | Appointment counts by status, the next five scheduled appointments, and account totals by role and activity. |
| `GET /admin/users` | List team account summaries. Pass `role=customer` for customer accounts. Use `limit` and `afterId` for pagination. |
| `POST /admin/users` | Create an account with `email` and `password`. Set `role` to `customer` for a customer account. The default is staff. |
| `PATCH /admin/users/:id/status` | Enable or disable a staff account with `{"disabled":true}` or `{"disabled":false}`. Disabling revokes sessions. |
| `POST /admin/users/:id/reset-password` | Set a staff account’s `password` and revoke its sessions. |

Dashboard appointment counts default to the last 30 UTC calendar days, including today. Supply `from` and `to` together as ISO timestamps to select another range. `from` is inclusive and `to` is exclusive. Upcoming appointments and account totals use the current time and account state. For the users list, pass `nextAfterId` as `afterId` to retrieve the next page.

Admins can use the existing appointment endpoints for detailed appointment management. Admin account management uses the local `auth:user` commands.

## Appointment API

Appointment endpoints accept staff and admin session bearer tokens. Customer sessions can list and view bookings whose email matches their account email. Trusted server integrations can also use the optional `APPOINTMENTS_API_TOKEN` in the existing `Authorization: Bearer <token>` header. Keep the integration token on the server when connecting the frontend.

| Method and path | Behavior |
| --- | --- |
| `POST /appointments` | Create a booking. Accepts an optional `Idempotency-Key` header for safe retries. |
| `GET /appointments` | List appointments. Accepts `status`, `from`, `to`, `upcoming`, `limit`, and `cursor`. |
| `GET /appointments/availability` | Check a slot using `startsAt` and `durationMinutes` query parameters. |
| `GET /appointments/:id` | Get one appointment. |
| `PATCH /appointments/:id/schedule` | Reschedule an upcoming appointment using `startsAt` and `durationMinutes`. |
| `POST /appointments/:id/cancel` | Cancel a scheduled appointment and release its slot. |
| `POST /appointments/:id/complete` | Complete a scheduled appointment after it ends. |

### Booking request

```json
{
  "customerName": "Alex Morgan",
  "customerEmail": "alex@example.com",
  "reason": "Consultation",
  "startsAt": "2030-06-12T14:00:00+05:00",
  "durationMinutes": 30
}
```

Provide an email, a phone number (`customerPhone`), or both. Send timestamps with `Z` or an explicit UTC offset. The API returns UTC timestamps. Duration is 1 to 1,440 minutes. Slots can touch at their endpoints. Booking and rescheduling reserve the slot by rechecking availability in a MySQL transaction.

Statuses are `scheduled`, `cancelled`, and `completed`. Cancelled and completed appointments remain in the list. The list sorts by start time and ID, with pages of 25 by default and up to 100. `from` is inclusive and `to` is exclusive. Send `nextCursor` as `cursor` with the same filters to get the next page.

A booking retry with the same idempotency key and equivalent body returns the existing appointment. A reused key with different data, an overlapping booking, or an invalid status change returns HTTP 409. Invalid requests return HTTP 400.

For the MySQL integration test, set `APPOINTMENTS_TEST_DB` to a separate disposable schema that the configured database user can access, then run `pnpm test:appointments`. The test migrates that schema and runs two NestJS API instances against it.
