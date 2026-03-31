# Vercel Migration Design

## Decision
Migrate LoveCookies Instagram Chatbot from desktop .exe (SQLite + Express) to Vercel (Postgres + Serverless Functions).

## Architecture

### Before
- Desktop .exe packaged with pkg
- Express monolith serving API + React frontend
- SQLite (better-sqlite3) for data
- SQLite + JSON embeddings for vector store
- `.env` file for config

### After
- Vercel cloud deployment
- Serverless functions in `api/` directory
- Vercel Postgres (Neon) for data
- pgvector extension for vector store
- Vercel environment variables for config
- Vite frontend served by Vercel CDN

## Project Structure

```
instagram-chatbot/
  api/                          # Vercel serverless functions
    webhooks/manychat/inbound.ts
    conversations/index.ts
    conversations/[id]/index.ts
    conversations/[id]/messages.ts
    conversations/[id]/reply.ts
    conversations/[id]/handoff.ts
    events/index.ts
    events/[id].ts
    settings/index.ts
    settings/knowledge/update.ts
    settings/knowledge/count.ts
  lib/                          # Shared backend logic
    db.ts
    schema.sql
    auth.ts
    agent.ts
    vectors.ts
    manychat.ts
    handoff.ts
  frontend/                     # React + Vite (unchanged)
  vercel.json
  package.json
```

## Database Schema (Postgres)

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE conversations (
  id SERIAL PRIMARY KEY,
  manychat_user_id TEXT UNIQUE NOT NULL,
  username TEXT NOT NULL DEFAULT '',
  follower_count INTEGER NOT NULL DEFAULT 0,
  requires_human BOOLEAN NOT NULL DEFAULT FALSE,
  ai_muted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE messages (
  id SERIAL PRIMARY KEY,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id),
  text TEXT NOT NULL,
  sender TEXT NOT NULL CHECK (sender IN ('user', 'ai', 'human')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE events (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE knowledge_chunks (
  id SERIAL PRIMARY KEY,
  content TEXT NOT NULL,
  embedding vector(768) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX idx_conversations_requires_human ON conversations(requires_human);
CREATE INDEX idx_conversations_manychat_user_id ON conversations(manychat_user_id);
```

## Key Changes

1. **DB layer**: `better-sqlite3` (sync) -> `@vercel/postgres` (async). All DB functions become async.
2. **Vector store**: JSON embeddings + JS cosine similarity -> pgvector `<=>` operator.
3. **Auth**: Express middleware -> helper function called per endpoint. Webhooks skip auth.
4. **Serverless functions**: Each Express route becomes a file in `api/` exporting a default handler.
5. **Frontend**: No changes. Vercel auto-detects Vite.
6. **Config**: `.env` file + setup wizard -> Vercel env vars (POSTGRES_URL, GEMINI_API_KEY, MANYCHAT_API_KEY, AUTH_PASSWORD).

## Removed
- `backend/` directory (replaced by `api/` + `lib/`)
- `scripts/package.mjs`, `backend/build.mjs`
- `better-sqlite3`, `@yao-pkg/pkg`, `esbuild` dependencies
- Desktop .exe packaging pipeline
- `setup-wizard.ts`

## New Dependencies
- `@vercel/postgres`
- `@vercel/node` (types)
- `pgvector` (vector type helper)

## Vercel Setup (manual)
1. `vercel login`
2. `vercel link` (connect project)
3. Create Postgres database in Vercel dashboard (Storage -> Postgres)
4. Link DB to project (auto-injects POSTGRES_URL)
5. Add env vars: GEMINI_API_KEY, MANYCHAT_API_KEY, AUTH_PASSWORD
6. Run schema.sql against the database
7. `vercel deploy`

## ManyChat Webhook URL
`https://<project>.vercel.app/api/webhooks/manychat/inbound`
