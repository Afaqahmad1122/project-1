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
