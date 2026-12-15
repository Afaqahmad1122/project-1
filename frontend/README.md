# Daybook frontend

## Run locally

Start the [NestJS backend and MySQL](../backend/README.md), then run the frontend from this directory.

```sh
pnpm install
pnpm dev
```

Open [Daybook](http://localhost:3000) and sign in with an existing admin or staff account.

The frontend server calls NestJS at `http://127.0.0.1:3001` by default. Set `BACKEND_URL` in `frontend/.env.local` if the backend runs elsewhere. Next.js keeps the NestJS session in an HTTP-only cookie and sends it from the server on authenticated requests.

## Workspace routes

- `/dashboard` shows appointment metrics, upcoming bookings, and team counts for admins.
- `/appointments` supports booking, availability checks, date and status filtering, rescheduling, cancellation, and completion. Appointment times use Asia/Karachi.
- `/staff` lets admins create and manage staff accounts.

Run `pnpm lint` and `pnpm build` to check the frontend.
