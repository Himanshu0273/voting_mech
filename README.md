# The Gavel · Toastmasters Awards

A club awards application with a Next.js, TypeScript and Tailwind frontend and a FastAPI, SQLAlchemy, Alembic and PostgreSQL backend.

## Features

- Responsive club dashboard, public winner banners and historical archive
- Member sign-in and separate speaker and evaluator selections on one ballot
- Admin-managed roster, draft rounds, candidate lists and voting lifecycle
- One ballot per member per round, enforced by a database unique constraint
- Results appear only after an admin closes a round
- Admin-only individual ballot review after closure
- Championship rounds and optional suggestions from five recently closed weekly rounds

## Local setup

Requirements include Python 3.11+, Node.js 20+ (which includes npm), pnpm via Corepack, and Docker with Compose or a PostgreSQL server.

Install Node.js if `node --version` and `npm --version` are not recognized. On macOS with Homebrew, run `brew install node`; otherwise use the Node.js installer for your operating system. Then enable pnpm with `corepack enable` and check `node --version`, `npm --version`, and `pnpm --version`. If Corepack is unavailable, install pnpm with `npm install --global pnpm`.

From this project directory, start PostgreSQL.

```sh
docker compose up -d db
```

Set up the API.

```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Replace JWT_SECRET with a long random value.
alembic upgrade head
SEED_PASSWORD='choose-a-long-local-password' python -m app.seed
uvicorn app.main:app --reload
```

The optional seed creates an open weekly round and six local accounts. Sign in as `admin@toast.local` or `maya@toast.local` using the password supplied to the seed command. Seeding refuses to run on a populated database. For a fresh non-demo deployment, run `python -m app.bootstrap_admin` after migrations to provision the first administrator. Do not run the demo seed.

In another terminal, from the project directory, run the frontend.

```sh
cd frontend
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

Open [the dashboard](http://localhost:3000). API documentation is at [the API docs](http://localhost:8000/docs).

## Workflow

1. Sign in as an admin and add or deactivate members in Administration.
2. Create a weekly draft, select at least one candidate per category, then open voting.
3. Members sign in, choose one candidate in each category and submit once.
4. Close voting to publish aggregate results. Closure is permanent. Admins can then open the private ballot audit.
5. After five weekly rounds, create a championship draft. The suggestion button selects active winners from the five most recently closed weekly rounds. Review the choices before opening voting.

## Privacy and enforcement

Ballots contain the voter ID and both candidate IDs. They are **not anonymous to the database operator**. Members cannot retrieve other members’ choices. The application exposes individual ballots only to authenticated admins after closure. Public results contain candidate totals and winners without voter identities. Restrict database access and backups, use TLS, and define a retention policy before live use.

Voting and closing lock the same round row in PostgreSQL. The unique constraint on `(round_id, voter_id)` is the final duplicate-vote safeguard. Candidate IDs are checked against the round and category. Submitted ballots cannot be changed through the API. SQLite unit tests exercise the API behavior, while PostgreSQL is required to verify row-lock concurrency.

## Provisional decisions

- **Ties:** All candidates tied for the highest nonzero count are shown as co-winners. A round with no votes has no winner. The club can decide on a runoff later.
- **Login:** Admins create email/password accounts and can deactivate them. JWT access tokens last eight hours and are kept in browser session storage. There is no self-registration, password recovery or forced password rotation yet.
- **Championship:** Suggestions use the latest five closed weekly rounds, deduplicate winners within each category, include ties and exclude inactive members. Admins can adjust the draft. The system does not automatically schedule rounds or enforce a fixed five-week cycle. The club should decide how to handle overlapping windows and repeat winners.
- **Access:** Any active member, including an admin, can vote. Self-voting is allowed until the club chooses a rule.

## Verification

```sh
cd backend
source .venv/bin/activate
pytest -q
```

```sh
cd frontend
pnpm test
pnpm build
```

For production, set `ENVIRONMENT=production`, a strong random `JWT_SECRET`, a managed PostgreSQL connection and the exact `FRONTEND_ORIGIN`. Set `NEXT_PUBLIC_API_URL` at frontend build time. Apply migrations before starting the API. Use HTTPS, secure secret storage, restricted database credentials, login rate limiting and operational monitoring. The included Compose credentials are for local development only.
# voting_mech
