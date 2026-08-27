# Support Ticket System (Helpdesk)

A multi-tenant customer support platform — the kind of internal helpdesk a SaaS
company runs to triage, assign, and resolve customer issues. Built as a
production-shaped full-stack application: a **Django REST Framework** API with
JWT auth, background workers, and a **React** single-page frontend, all wired
together so the whole thing comes up with **one command**.

<p align="left">
  <img alt="Python" src="https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white">
  <img alt="Django" src="https://img.shields.io/badge/Django-5.0-092E20?logo=django&logoColor=white">
  <img alt="DRF" src="https://img.shields.io/badge/DRF-3.15-A30000">
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black">
  <img alt="Postgres" src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white">
  <img alt="Celery" src="https://img.shields.io/badge/Celery-5-37814A?logo=celery&logoColor=white">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white">
  <img alt="License" src="https://img.shields.io/badge/License-MIT-green">
</p>

---

## Run it

You only need Docker installed.

```bash
docker compose up --build
```

Give it a minute on the first run (it builds images, waits for Postgres, applies
the schema, and seeds demo data), then open:

| URL | What |
| --- | --- |
| http://localhost:3000 | The app — React SPA |
| http://localhost:8000/api/docs/ | Interactive API docs (Swagger UI) |
| http://localhost:8000/admin/ | Django admin |
| http://localhost:8025 | Mailhog — watch notification emails arrive |

### Demo logins

The database is seeded with an "Acme Inc" organization and three roles. Password
for all of them is **`demo12345`**.

| Email | Role | Can do |
| --- | --- | --- |
| `admin@acme.test` | Admin | Everything: manage users, categories, all tickets |
| `agent@acme.test` | Agent | Work the whole queue, assign, comment, change status |
| `customer@acme.test` | Customer | Open tickets and see only their own |

---

## What it does

- **Role-based access** — Admins, Agents, and Customers each see a different
  slice of the system. Customers only ever see the tickets they opened; staff
  work the full organization queue.
- **Multi-tenancy** — Every user, ticket, and category belongs to an
  organization. Two companies can share one deployment and never see each
  other's data (enforced at the queryset level, with tests to prove it).
- **Full ticket lifecycle** — `OPEN → IN_PROGRESS → PENDING → RESOLVED → CLOSED`,
  four priority levels, categories, assignment, and a threaded comment log with
  internal (staff-only) notes.
- **Dashboard** — Live counts by status and priority, average resolution time,
  and "assigned to me", rendered with Recharts.
- **Smart list** — Server-side pagination, full-text search, filtering by
  status/priority/category/assignee, and *logical* ordering (sorting by priority
  puts URGENT first, not alphabetical order).
- **Background automation (Celery + Redis)** — Email notifications on ticket
  create / assign / status change, a scheduled job that auto-escalates tickets
  that breach their SLA window, and a daily digest to admins. Emails land in
  Mailhog so you can actually see them.
- **Self-documenting API** — OpenAPI 3 schema and Swagger UI via drf-spectacular.

---

## Architecture

```
                    ┌──────────────────────────────────────────────┐
   Browser  ─────▶  │  frontend (nginx)  :3000                      │
                    │  • serves the React build                     │
                    │  • reverse-proxies /api, /admin, /static      │
                    └───────────────┬──────────────────────────────┘
                                    │  /api → backend:8000
                    ┌───────────────▼──────────────────────────────┐
                    │  backend (Django + DRF, gunicorn)  :8000      │
                    │  apps: accounts · tickets · notifications      │
                    └───────┬───────────────┬───────────────┬───────┘
                            │               │               │
                   ┌────────▼──────┐ ┌──────▼──────┐ ┌──────▼────────┐
                   │ Postgres :5432│ │ Redis :6379 │ │ Mailhog :8025 │
                   └───────────────┘ └──────┬──────┘ └───────────────┘
                                            │ broker
                              ┌─────────────▼─────────────┐
                              │ Celery worker  +  beat     │
                              │ emails · SLA escalation    │
                              └────────────────────────────┘
```

Seven services orchestrated by Docker Compose: `db`, `redis`, `mailhog`,
`backend` (API), `worker` (Celery), `beat` (scheduler), and `frontend` (nginx).

---

## Tech stack

**Backend** — Django 5, Django REST Framework, SimpleJWT (access/refresh
tokens), django-filter, drf-spectacular (OpenAPI), Celery 5, Redis, PostgreSQL,
gunicorn, WhiteNoise.

**Frontend** — React 18, Vite, React Router 6, Axios (with a token-refresh
interceptor), Recharts.

**Infra** — Docker multi-stage builds, Docker Compose, nginx (SPA + reverse
proxy), Mailhog for email capture.

---

## API at a glance

All routes live under `/api/`. Full, interactive docs at `/api/docs/`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register/` | Self-service signup (creates a tenant) |
| `POST` | `/api/auth/login/` | Email + password → JWT pair + user |
| `POST` | `/api/auth/refresh/` | Exchange a refresh token for a new access token |
| `GET`  | `/api/auth/me/` | The current user |
| `GET/POST` | `/api/tickets/` | List (paginated, filtered) / create tickets |
| `GET/PATCH/DELETE` | `/api/tickets/{id}/` | Retrieve / update / delete a ticket |
| `GET/POST` | `/api/tickets/{id}/comments/` | Read or add comments |
| `GET/POST` | `/api/categories/` | Categories (array) |
| `GET/POST` | `/api/users/` | Manage teammates (staff only) |
| `GET`  | `/api/stats/` | Dashboard aggregates |
| `GET`  | `/api/health/` | Liveness + DB check |

---

## Running the tests

The backend ships with a `pytest` suite that runs **fully offline** — no
Postgres, Redis, or network needed. It flips the project into a test profile
(in-memory SQLite, schema built straight from the models, eager Celery, in-memory
email):

```bash
cd backend
pip install -r requirements.txt
pytest
```

The suite covers auth flows, ticket CRUD, pagination, filtering, logical
ordering, tenant isolation, role scoping, the `resolved_at` lifecycle, comment
visibility, categories, user management, and stats.

---

## Project layout

```
support-ticket-system/
├── docker-compose.yml         # one-command orchestration of all 7 services
├── .env.example               # copy to .env to override defaults
├── backend/
│   ├── config/                # Django project: settings, urls, celery, wsgi
│   ├── core/                  # pagination, permissions, health, wait_for_db
│   ├── accounts/              # Organization + custom User, auth, users API
│   ├── tickets/               # tickets, categories, comments, stats, filters
│   ├── notifications/         # Celery tasks: emails, SLA escalation, digest
│   ├── tests/                 # offline pytest suite
│   ├── entrypoint.sh          # wait for DB → migrate → seed → gunicorn
│   └── Dockerfile
└── frontend/
    ├── src/                   # React app: pages, components, api client, auth
    ├── nginx.conf             # SPA fallback + reverse proxy to the API
    └── Dockerfile             # multi-stage: Vite build → nginx
```

---

## Notes on design decisions

- **Migration-free repo.** The schema is generated at container start
  (`makemigrations` in the entrypoint) and, under tests, built directly from the
  models. This keeps the repository clean while staying reproducible — a
  pragmatic choice for a demo/portfolio project.
- **Email as identity.** There's no separate username; users log in with email,
  and a `role` field drives all permissions.
- **Business logic in a service layer.** Ticket actions (create, update, assign,
  comment) live in `tickets/services.py` so side effects — audit-trail entries
  and Celery notifications — happen in exactly one place.
- **Notifications never block a request.** They're dispatched to Celery and fail
  silently if the broker hiccups, so a user action never 500s because email was
  slow.

---

## License

MIT © 2025 Puttam Lokesh
