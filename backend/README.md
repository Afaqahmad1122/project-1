# Backend

This directory is a scaffold for a separate backend service. It does not have a server entry point yet.

| Path | Use |
| --- | --- |
| `routes/` | HTTP request parsing and responses |
| `config/` | Server environment and configuration |
| `db/` | Database connections and client setup |
| `repositories/` | Database queries and other persistence operations |
| `services/` | Business logic shared by routes and other server code |
| `validation/` | Schemas for validating incoming data |

For an endpoint that writes data, validate the request at the route, apply business rules in a service, and perform the database operation in a repository.
