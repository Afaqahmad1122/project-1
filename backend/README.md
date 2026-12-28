# Backend

The NestJS API runs on `127.0.0.1:3002` and uses a local MySQL 8.4 database on `127.0.0.1:3306`. If you already have a `backend/.env`, set `PORT=3002` before starting the API.

## Run locally on Windows

From `backend/`, start the workspace-local MySQL server and then the API.

```powershell
pnpm install
pnpm mysql:start
pnpm db:migrate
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

Run `pnpm db:migrate` before starting the API. Run `pnpm auth:user create-super-admin` once to set the password for `afaqahmadnaeem`. Sign in with that username and use **Organizations → Create organization** to create a workspace and its first administrator account. Organization staff, customer accounts, and appointments belong to that workspace. The migration groups previous accounts and appointments under **Existing workspace**.

The CLI prompts for a password of 15 to 128 characters. The API uses salted scrypt hashes for passwords and stores only a hash of each session token.

| Method and path | Behavior |
| --- | --- |
| `POST /auth/login` | Accepts `email` and `password`. The `email` field accepts `afaqahmadnaeem` for the super admin. Returns a bearer token, its expiry, and the account. |
| `GET /auth/me` | Returns the signed-in account. |
| `POST /auth/logout` | Revokes the current session and returns HTTP 204. |

Send the session token as `Authorization: Bearer <accessToken>` on authenticated requests. Sessions expire after 12 hours. Sign-in attempts are limited across API instances by source and account, and HTTP 429 includes a `Retry-After` header. Sign-in and authenticated responses use `Cache-Control: no-store`.

Login and profile responses include the account’s `role` (`super_admin`, `admin`, `staff`, or `customer`) and its organization ID and name when applicable.

Use `pnpm auth:user reset-password <email-or-username>` to rotate credentials, `pnpm auth:user disable <email-or-username>` to suspend access, and `pnpm auth:user enable <email-or-username>` to restore access. Password resets and disabling revoke the account’s sessions. Run `pnpm auth:user prune` for routine removal of expired sessions and login counters.

Run `pnpm auth:user --help` to see all user-management commands.

For the auth integration test, set `AUTH_TEST_DB` to a separate disposable MySQL schema that the configured user can access, then run `pnpm test:auth`.

## Admin dashboard API

The super admin can list organizations at `GET /platform/organizations` and create one at `POST /platform/organizations` with `name`, `adminEmail`, and `password`. The organization and its first admin are created in a single transaction.

Sign in through `/auth/login` and send the organization admin session token in `Authorization: Bearer <accessToken>`. To provision a staff member or admin in **Existing workspace** from the command line, use `pnpm auth:user create <email>` or `pnpm auth:user create-admin <email>`. Use `pnpm auth:user promote-admin <email>` to promote an account within its current organization. Promotion preserves the password and revokes existing sessions.

| Method and path | Behavior |
| --- | --- |
| `GET /admin/dashboard` | Appointment counts by status, the next five scheduled appointments, and account totals by role and activity. |
| `GET /admin/users` | List team account summaries. Pass `role=customer` for customer accounts. Use `limit` and `afterId` for pagination. |
| `POST /admin/users` | Create an account with `email` and `password`. Set `role` to `customer` for a customer account. The default is staff. |
| `PATCH /admin/users/:id/status` | Enable or disable a staff account with `{"disabled":true}` or `{"disabled":false}`. Disabling revokes sessions. |
| `POST /admin/users/:id/reset-password` | Set a staff account’s `password` and revoke its sessions. |

Dashboard appointment counts default to the last 30 UTC calendar days, including today. Supply `from` and `to` together as ISO timestamps to select another range. `from` is inclusive and `to` is exclusive. Upcoming appointments and account totals use the current time and account state. For the users list, pass `nextAfterId` as `afterId` to retrieve the next page.

Admins can use the existing appointment endpoints for detailed appointment management. Admin account management uses the local `auth:user` commands.

## Medicines API

Use an organization admin session token in `Authorization: Bearer <accessToken>`. The session determines which organization’s catalog the API reads and updates.

| Method and path | Behavior |
| --- | --- |
| `GET /admin/medicines` | List medicines newest first. The optional `search` parameter matches part of the name without regard to case. The optional `maxStock` parameter includes medicines with stock at or below the given whole number from 0 to 4,294,967,295. Use `maxStock=0` for out-of-stock medicines. The default page size is 25 and the maximum `limit` is 100. Pass `nextBeforeId` as `beforeId` with the same filters to load the next page. |
| `POST /admin/medicines` | Create a medicine with a required `name` and optional `strength`, `dosageForm`, and `stockQuantity`. Returns HTTP 201 and the saved medicine. |
| `GET /admin/medicines/:id` | Read a medicine by ID. |
| `GET /admin/medicines/:id/stock-history` | Return the latest 20 stock changes in `data`, newest first. Each entry includes `id`, `previousQuantity`, `newQuantity`, `changedAt`, `changedByEmail`, and `note`. The email is `null` when the editor was never recorded or the account is no longer accessible to the organization. The note is `null` when none was recorded. |
| `PATCH /admin/medicines/:id` | Update one or more of `name`, `strength`, `dosageForm`, and `stockQuantity`. Omitted fields keep their values. Send an empty string to clear `strength` or `dosageForm`. |

The API trims surrounding whitespace. Names can be up to 120 characters, and strength and dosage form can be up to 60 characters each. A duplicate name, strength, and dosage form in the same organization returns HTTP 409. A medicine ID outside the organization’s catalog returns HTTP 404.

`stockQuantity` is a whole number from 0 to 4,294,967,295. Existing medicines and new medicines created without a quantity start at 0.

Stock history starts when the stock history migration is applied. A new medicine with positive stock records a change from 0 to its starting quantity. Supply `stockChangeNote` with a positive starting quantity on create or with `stockQuantity` on update to attach up to 240 characters to the history entry. Saving the same quantity leaves the history as it is.

## Appointment API

Appointment endpoints accept staff and admin sessions for their organization. Customer sessions can list and view bookings in their organization whose email matches their account email. Trusted server integrations for **Existing workspace** can use the optional `APPOINTMENTS_API_TOKEN` in the `Authorization: Bearer <token>` header. Keep the integration token on the server when connecting the frontend.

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
