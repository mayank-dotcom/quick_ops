# Ops Queue

A request triage and deterministic assignment queue built with Next.js, TypeScript, and PostgreSQL.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create a `.env` file in the project root with your PostgreSQL connection string:

```env
DATABASE_URL="postgresql://user:password@host:5432/dbname"
```

Tables and initial seed data (`seed.json`) are created automatically on the first run.

3. Start the development server:

```bash
npm run dev
```

4. Run the test suite:

```bash
npm test
```

## Routes

- `GET /api/queue` - Fetch agents and requests
- `GET /api/agents` - Fetch agents with current capacity usage
- `GET /api/requests` - List requests (supports `priority` and `assignment` query params)
- `POST /api/requests` - Create a new request
- `POST /api/assign` - Run deterministic assignment on unassigned requests

## Note

No generative AI tools or AI coding assistants were used to plan, write, test, or document this solution.
