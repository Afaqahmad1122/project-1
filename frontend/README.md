# Daybook frontend

## Run locally

Start the [NestJS backend and MySQL](../backend/README.md), then run the frontend from this directory.

```sh
pnpm install
pnpm dev
```

Open [Daybook](http://localhost:3001) and sign in. Set up `afaqahmadnaeem` with `pnpm auth:user create-super-admin` from `backend/` after migrating. Sign in as that user and open **Organizations → Create organization** to create a workspace and set its administrator’s email and initial password. Organization admins sign in with their email and can manage their workspace, including its staff, customer accounts, and appointments.

The frontend server calls NestJS at `http://127.0.0.1:3002` by default. Set `BACKEND_URL` in `frontend/.env.local` if the backend runs elsewhere. Next.js keeps the NestJS session in an HTTP-only cookie and sends it from the server on authenticated requests.

## Workspace routes

- `/organizations` lets the super admin create organizations and their administrator accounts.
- `/dashboard` shows appointment metrics, upcoming bookings, and team counts for admins.
- `/appointments` supports booking and calendar management for the team. Customers can view bookings made with their account email. Appointment times use Asia/Karachi.
- `/users` lets admins view and create customer accounts.
- `/staff` lets admins create and manage staff accounts.

Run `pnpm lint` and `pnpm build` to check the frontend.
