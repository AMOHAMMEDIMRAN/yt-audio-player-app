# Immufy server

Turns YouTube into audio for the Immufy app. Only phones the owner
has approved can use it: the app asks for approval, and the owner approves or
blocks phones in the app under Settings → Admin (`ADMIN_KEY` in `.env`). Each
phone has its own library, identified by its Android ID.

## Setup

Needs Python 3 (for yt-dlp) and PostgreSQL. `.env` (never committed):

```
DATABASE_URL=postgresql://ytaudio:<password>@127.0.0.1:5433/ytaudio
PORT=6767
ADMIN_KEY=<a long password>
```

The database is on `imran-server`, reached through an SSH tunnel:

```bash
bun install
bun run db:emit          # after every schema change
bun run db:tunnel        # again after a restart or dropped connection
bun run db:migrate
bun run dev
```

## Tests

```bash
TEST_DATABASE_URL=postgresql://user@localhost:5432/immufy_test bun test
```

Use a throwaway database, set up with
`DATABASE_URL=<that url> bun run db:migrate`.

To change the database: edit `prisma/schema.prisma`, then `bun run db:emit`,
`bun run db:plan --name <change>` and `bun run db:migrate`.

## Deploy

Put `.env` next to `compose.yaml` on the server, with `DATABASE_URL` pointing at
`host.docker.internal:5432`, then run `docker compose up -d --build`. It listens
on `127.0.0.1:6767`; publish it through a reverse proxy with HTTPS.
