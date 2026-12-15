# Backend

The NestJS API runs on `127.0.0.1:3001` and uses a local MySQL 8.4 database on `127.0.0.1:3306`.

## Run locally on Windows

From `backend/`, start the workspace-local MySQL server and then the API.

```powershell
pnpm install
pnpm mysql:start
pnpm start:dev
```

Visit `http://127.0.0.1:3001/health`. The endpoint runs a query against MySQL and returns HTTP 503 if the database is unavailable. To stop MySQL, run `pnpm mysql:stop`.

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

## Appointment API

From `backend/`, run `pnpm db:migrate` to apply schema changes before starting the API. Set `APPOINTMENTS_API_TOKEN` to a random secret. Use that secret in `Authorization: Bearer <token>` for all appointment endpoints and keep it on the server when integrating the frontend.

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
