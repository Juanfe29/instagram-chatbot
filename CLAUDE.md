# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview
Cloud-hosted chatbot for managing Instagram DMs for LoveCookies bakery (@lovecookies.nyc).
Deployed on Vercel — Katlyn accesses the dashboard from her browser.

## Tech Stack
- **API**: Vercel Serverless Functions (TypeScript)
- **Frontend**: React + Vite + Tailwind CSS
- **AI**: LangChain.js + Google Gemini (`gemini-2.0-flash`, temp=0.7, max_tokens=300)
- **Vector DB**: pgvector (768-dim embeddings via Google Gemini API)
- **Database**: Neon Postgres (via `@neondatabase/serverless`)
- **Hosting**: Vercel

## Key Commands
- `npm run dev:frontend` — frontend dev server (port 5173, proxies `/api` to port 3000)
- `vercel dev` — full local dev with serverless functions
- `vercel deploy` — deploy to Vercel
- `npm run build` — build frontend for production

## Environment Variables (set in Vercel dashboard)
- `POSTGRES_URL` — Neon Postgres connection string
- `GEMINI_API_KEY` — Google AI API key (used for both LLM and embeddings)
- `MANYCHAT_API_KEY` — ManyChat API key
- `AUTH_PASSWORD` — dashboard login password (used as Bearer token)

## Architecture

### Message Flow
Instagram DM → ManyChat webhook → `api/webhooks/manychat/inbound.ts` → `lib/agent.ts` (generates reply) → `lib/manychat.ts` → ManyChat → Instagram

### Key lib/ modules
- **agent.ts** — Builds LLM context (system_prompt + tone from DB + recent messages + RAG knowledge chunks + upcoming events), generates response, detects handoff triggers
- **db.ts** — All Neon Postgres queries; typed interface for conversations, messages, events, settings
- **vectors.ts** — Generates/stores 768-dim embeddings, semantic search via cosine distance (`<=>` operator)
- **handoff.ts** — `triggerHandoff()` sets `requires_human=true, ai_muted=true`; `reactivateAI()` resets both
- **auth.ts** — Bearer token validation against `AUTH_PASSWORD` env var
- **manychat.ts** — Sends messages back to Instagram via ManyChat API

### API Authentication
All endpoints except `POST /api/webhooks/manychat/inbound` require `Authorization: Bearer <AUTH_PASSWORD>`.

### Frontend
React SPA in `frontend/src/`. Auth token stored in `localStorage`. All pages poll the API every 5s for updates. API calls go through `frontend/src/api/client.ts` which injects the auth header and handles 401/403.

### Database Schema (lib/schema.sql)
5 tables: `conversations` (with `requires_human`, `ai_muted` flags), `messages` (sender: `user|ai|human`), `events`, `settings` (key-value: `system_prompt`, `tone`), `knowledge_chunks` (with pgvector embedding column).

## Handoff Logic
Three triggers in `lib/agent.ts` cause AI to hand off to Katlyn:
1. AI response contains "katlyn will follow up"
2. Message contains collaboration keywords AND `follower_count > 3,700`
3. AI response contains both "katlyn" and "help"

## Business Rules
- Collaboration filter: >3,700 followers → handoff to Katlyn
- Orders: Monday drops 12PM, pickup Fri-Sun 11AM-8PM
- Menu: Pre-assorted boxes only; custom single-flavor minimum 6 cookies
- Catering: 3–4 days notice required
- Tone: Short, casual, no emojis, no long paragraphs
