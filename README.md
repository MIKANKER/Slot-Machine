# TrelloLite (Simplified Trello)

Full-stack task boards with collaboration and real-time updates.

## Prereqs

- Node.js 20+
- Docker (for MongoDB) or a local MongoDB instance

## Setup

1) Start MongoDB:

```bash
docker compose up -d
```

2) Configure backend env:

```bash
cp backend/.env.example backend/.env
```

3) (Optional) Configure frontend env:

```bash
cp frontend/.env.example frontend/.env
```

4) Install deps (recommended via Corepack + pnpm):

```bash
corepack enable
pnpm install
```

5) Run dev:

```bash
pnpm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:4000

## Notes

- Auth uses JWT in `localStorage` and `Authorization: Bearer <token>`.
- All writes go through REST; the backend broadcasts Socket.io events to keep collaborators in sync.

## Tests (backend)

Requires MongoDB running locally (via `docker compose up -d`).

```bash
pnpm run test
```
