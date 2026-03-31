# Vercel Migration Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Migrate LoveCookies chatbot from desktop .exe (SQLite + Express) to Vercel (Postgres + Serverless Functions) so ManyChat has a public webhook URL and Katlyn accesses the dashboard from any browser.

**Architecture:** Vercel Serverless Functions in `api/` replace Express routes. `@vercel/postgres` replaces `better-sqlite3`. pgvector replaces the custom SQLite vector store. Frontend stays as Vite React — Vercel serves it from CDN.

**Tech Stack:** @vercel/postgres, @vercel/node, pgvector, LangChain.js, Google Gemini, React + Vite + Tailwind

---

### Task 1: Restructure package.json and install dependencies

**Files:**
- Modify: `package.json`
- Delete: `backend/package.json`
- Delete: `backend/tsconfig.json`
- Delete: `backend/build.mjs`
- Delete: `scripts/package.mjs`
- Create: `tsconfig.json` (root-level, for api/ and lib/)

**Step 1: Replace root package.json**

Remove workspaces, pkg config, and desktop-specific scripts. Add new dependencies.

```json
{
  "name": "lovecookies-chatbot",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev:frontend": "cd frontend && npm run dev",
    "build": "cd frontend && npm run build",
    "vercel-build": "cd frontend && npm run build"
  },
  "dependencies": {
    "@google/generative-ai": "^0.21.0",
    "@langchain/core": "^0.3.0",
    "@langchain/google-genai": "^0.1.0",
    "@vercel/postgres": "^0.10.0",
    "langchain": "^0.3.0",
    "pgvector": "^0.2.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "@vercel/node": "^4.0.0",
    "typescript": "^5.6.0"
  }
}
```

**Step 2: Create root tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "outDir": ".vercel/output",
    "rootDir": ".",
    "sourceMap": true
  },
  "include": ["api/**/*", "lib/**/*"],
  "exclude": ["node_modules", "frontend"]
}
```

**Step 3: Delete old files**

```bash
rm -rf backend/build.mjs backend/package.json backend/tsconfig.json scripts/
```

**Step 4: Install dependencies**

```bash
npm install
```

**Step 5: Commit**

```bash
git add -A
git commit -m "chore: restructure for Vercel deployment, replace SQLite deps with Postgres"
```

---

### Task 2: Create Postgres schema and DB layer

**Files:**
- Create: `lib/schema.sql`
- Create: `lib/db.ts`

**Step 1: Create `lib/schema.sql`**

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS conversations (
  id SERIAL PRIMARY KEY,
  manychat_user_id TEXT UNIQUE NOT NULL,
  username TEXT NOT NULL DEFAULT '',
  follower_count INTEGER NOT NULL DEFAULT 0,
  requires_human BOOLEAN NOT NULL DEFAULT FALSE,
  ai_muted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id),
  text TEXT NOT NULL,
  sender TEXT NOT NULL CHECK (sender IN ('user', 'ai', 'human')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id SERIAL PRIMARY KEY,
  content TEXT NOT NULL,
  embedding vector(768) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_conversations_requires_human ON conversations(requires_human);
CREATE INDEX IF NOT EXISTS idx_conversations_manychat_user_id ON conversations(manychat_user_id);

-- Seed default settings
INSERT INTO settings (key, value) VALUES ('system_prompt', 'You are the customer service assistant for LoveCookies (@lovecookies.nyc), a cookie bakery in New York City. Katlyn is the owner.

RULES:
- Keep responses short and casual. No emojis. No long paragraphs. No "Thanks for reaching out".
- Never ask for media kits or engagement stats.

COLLABORATIONS:
- If the user mentions collaboration/partnership and has MORE than 3,700 followers: say "sounds cool! let me get Katlyn to follow up with you on this" and stop.
- If they have 3,700 or FEWER followers: politely decline, e.g. "appreciate the interest but we''re not taking on new collabs right now."

ORDERS:
- Cookie drops happen every Monday at 12 PM on the website.
- Pickup is Friday through Sunday, 11 AM to 8 PM. Pickup only — no delivery.
- Exception: orders over $100 in Queens get delivery with a 5% fee.
- Menu is pre-assorted boxes only. For custom single-flavor boxes, minimum 6 cookies — they should DM to arrange.

CATERING:
- Catering requires 3-4 days notice. For large/custom orders (more than 6 cookies single flavor), say "let me get Katlyn to help you with this" and stop.

EVENTS/POP-UPS:
- Check the events database for upcoming events. If no events exist, say there are no events scheduled right now.

When you need to hand off to Katlyn, always use the phrase "Katlyn will follow up" somewhere in your response.') ON CONFLICT (key) DO NOTHING;

INSERT INTO settings (key, value) VALUES ('tone', 'casual') ON CONFLICT (key) DO NOTHING;
```

**Step 2: Create `lib/db.ts`**

```typescript
import { sql } from '@vercel/postgres';

// --- Types ---

export interface Conversation {
  id: number;
  manychat_user_id: string;
  username: string;
  follower_count: number;
  requires_human: boolean;
  ai_muted: boolean;
  created_at: string;
  updated_at: string;
  last_message?: string;
  last_message_at?: string;
}

export interface Message {
  id: number;
  conversation_id: number;
  text: string;
  sender: 'user' | 'ai' | 'human';
  created_at: string;
}

export interface Event {
  id: number;
  title: string;
  date: string;
  location: string;
  description: string;
  created_at: string;
}

// --- Conversations ---

export async function getOrCreateConversation(
  manychatUserId: string,
  username: string,
  followerCount: number
): Promise<Conversation> {
  const existing = await sql<Conversation>`
    SELECT * FROM conversations WHERE manychat_user_id = ${manychatUserId}
  `;

  if (existing.rows.length > 0) {
    await sql`
      UPDATE conversations
      SET username = ${username}, follower_count = ${followerCount}, updated_at = NOW()
      WHERE id = ${existing.rows[0].id}
    `;
    const updated = await sql<Conversation>`
      SELECT * FROM conversations WHERE id = ${existing.rows[0].id}
    `;
    return updated.rows[0];
  }

  const result = await sql<Conversation>`
    INSERT INTO conversations (manychat_user_id, username, follower_count)
    VALUES (${manychatUserId}, ${username}, ${followerCount})
    RETURNING *
  `;
  return result.rows[0];
}

export async function listConversations(
  filter?: 'all' | 'requires_human' | 'ai_active'
): Promise<Conversation[]> {
  let result;

  if (filter === 'requires_human') {
    result = await sql<Conversation>`
      SELECT c.*,
        (SELECT text FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message,
        (SELECT created_at FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message_at
      FROM conversations c
      WHERE c.requires_human = TRUE
      ORDER BY c.updated_at DESC
    `;
  } else if (filter === 'ai_active') {
    result = await sql<Conversation>`
      SELECT c.*,
        (SELECT text FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message,
        (SELECT created_at FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message_at
      FROM conversations c
      WHERE c.ai_muted = FALSE
      ORDER BY c.updated_at DESC
    `;
  } else {
    result = await sql<Conversation>`
      SELECT c.*,
        (SELECT text FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message,
        (SELECT created_at FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message_at
      FROM conversations c
      ORDER BY c.updated_at DESC
    `;
  }

  return result.rows;
}

export async function getConversation(id: number): Promise<Conversation | undefined> {
  const result = await sql<Conversation>`SELECT * FROM conversations WHERE id = ${id}`;
  return result.rows[0];
}

export async function updateConversation(
  id: number,
  updates: { requires_human?: boolean; ai_muted?: boolean }
): Promise<void> {
  if (updates.requires_human !== undefined) {
    await sql`UPDATE conversations SET requires_human = ${updates.requires_human}, updated_at = NOW() WHERE id = ${id}`;
  }
  if (updates.ai_muted !== undefined) {
    await sql`UPDATE conversations SET ai_muted = ${updates.ai_muted}, updated_at = NOW() WHERE id = ${id}`;
  }
}

// --- Messages ---

export async function addMessage(
  conversationId: number,
  text: string,
  sender: 'user' | 'ai' | 'human'
): Promise<Message> {
  const result = await sql<Message>`
    INSERT INTO messages (conversation_id, text, sender)
    VALUES (${conversationId}, ${text}, ${sender})
    RETURNING *
  `;
  await sql`UPDATE conversations SET updated_at = NOW() WHERE id = ${conversationId}`;
  return result.rows[0];
}

export async function getMessages(conversationId: number, limit = 50): Promise<Message[]> {
  const result = await sql<Message>`
    SELECT * FROM messages WHERE conversation_id = ${conversationId}
    ORDER BY created_at ASC LIMIT ${limit}
  `;
  return result.rows;
}

export async function getRecentMessages(conversationId: number, limit = 20): Promise<Message[]> {
  const result = await sql<Message>`
    SELECT * FROM (
      SELECT * FROM messages WHERE conversation_id = ${conversationId}
      ORDER BY created_at DESC LIMIT ${limit}
    ) sub ORDER BY created_at ASC
  `;
  return result.rows;
}

// --- Events ---

export async function listEvents(): Promise<Event[]> {
  const result = await sql<Event>`SELECT * FROM events ORDER BY date ASC`;
  return result.rows;
}

export async function getUpcomingEvents(): Promise<Event[]> {
  const result = await sql<Event>`
    SELECT * FROM events WHERE date >= CURRENT_DATE ORDER BY date ASC
  `;
  return result.rows;
}

export async function createEvent(
  event: Omit<Event, 'id' | 'created_at'>
): Promise<Event> {
  const result = await sql<Event>`
    INSERT INTO events (title, date, location, description)
    VALUES (${event.title}, ${event.date}, ${event.location}, ${event.description})
    RETURNING *
  `;
  return result.rows[0];
}

export async function updateEvent(
  id: number,
  event: Partial<Omit<Event, 'id' | 'created_at'>>
): Promise<Event | undefined> {
  const existing = await sql<Event>`SELECT * FROM events WHERE id = ${id}`;
  if (existing.rows.length === 0) return undefined;

  const e = existing.rows[0];
  const result = await sql<Event>`
    UPDATE events SET
      title = ${event.title ?? e.title},
      date = ${event.date ?? e.date},
      location = ${event.location ?? e.location},
      description = ${event.description ?? e.description}
    WHERE id = ${id}
    RETURNING *
  `;
  return result.rows[0];
}

export async function deleteEvent(id: number): Promise<boolean> {
  const result = await sql`DELETE FROM events WHERE id = ${id}`;
  return (result.rowCount ?? 0) > 0;
}

// --- Settings ---

export async function getSetting(key: string): Promise<string | undefined> {
  const result = await sql<{ value: string }>`SELECT value FROM settings WHERE key = ${key}`;
  return result.rows[0]?.value;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await sql`
    INSERT INTO settings (key, value) VALUES (${key}, ${value})
    ON CONFLICT (key) DO UPDATE SET value = ${value}
  `;
}

export async function getAllSettings(): Promise<Record<string, string>> {
  const result = await sql<{ key: string; value: string }>`SELECT key, value FROM settings`;
  const settings: Record<string, string> = {};
  for (const row of result.rows) {
    settings[row.key] = row.value;
  }
  return settings;
}
```

**Step 3: Commit**

```bash
git add lib/
git commit -m "feat: add Postgres schema and async DB layer"
```

---

### Task 3: Create shared backend modules (auth, manychat, handoff, vectors, agent)

**Files:**
- Create: `lib/auth.ts`
- Create: `lib/manychat.ts`
- Create: `lib/handoff.ts`
- Create: `lib/vectors.ts`
- Create: `lib/agent.ts`

**Step 1: Create `lib/auth.ts`**

```typescript
import type { VercelRequest, VercelResponse } from '@vercel/node';

export function verifyAuth(req: VercelRequest, res: VercelResponse): boolean {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    res.status(401).json({ error: 'Authorization required' });
    return false;
  }

  const token = authHeader.replace('Bearer ', '');
  if (token !== process.env.AUTH_PASSWORD) {
    res.status(403).json({ error: 'Invalid credentials' });
    return false;
  }

  return true;
}
```

**Step 2: Create `lib/manychat.ts`**

```typescript
export interface InboundPayload {
  user_id: string;
  session_id?: string;
  text: string;
  username: string;
  follower_count: number;
}

export async function sendMessage(userId: string, text: string): Promise<void> {
  const apiKey = process.env.MANYCHAT_API_KEY;
  if (!apiKey) {
    console.log(`[ManyChat] No API key — skipping send to ${userId}: ${text}`);
    return;
  }

  const response = await fetch('https://api.manychat.com/fb/sending/sendContent', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      subscriber_id: userId,
      data: {
        version: 'v2',
        content: {
          messages: [{ type: 'text', text }],
        },
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[ManyChat] Send failed: ${response.status} — ${errorText}`);
    throw new Error(`ManyChat send failed: ${response.status}`);
  }
}
```

**Step 3: Create `lib/handoff.ts`**

```typescript
import { updateConversation } from './db';

export async function triggerHandoff(conversationId: number): Promise<void> {
  await updateConversation(conversationId, {
    requires_human: true,
    ai_muted: true,
  });
}

export async function reactivateAI(conversationId: number): Promise<void> {
  await updateConversation(conversationId, {
    requires_human: false,
    ai_muted: false,
  });
}
```

**Step 4: Create `lib/vectors.ts`**

```typescript
import { GoogleGenerativeAI } from '@google/generative-ai';
import { sql } from '@vercel/postgres';
import { toSql } from 'pgvector';

async function generateEmbedding(text: string): Promise<number[]> {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  const model = genAI.getGenerativeModel({ model: 'text-embedding-004' });
  const result = await model.embedContent(text);
  return result.embedding.values;
}

export async function addDocuments(texts: string[]): Promise<void> {
  for (const text of texts) {
    const embedding = await generateEmbedding(text);
    const embeddingSql = toSql(embedding);
    await sql`
      INSERT INTO knowledge_chunks (content, embedding)
      VALUES (${text}, ${embeddingSql}::vector)
    `;
  }
}

export async function query(queryText: string, nResults = 3): Promise<string[]> {
  const queryEmbedding = await generateEmbedding(queryText);
  const embeddingSql = toSql(queryEmbedding);

  const result = await sql<{ content: string }>`
    SELECT content FROM knowledge_chunks
    ORDER BY embedding <=> ${embeddingSql}::vector
    LIMIT ${nResults}
  `;

  return result.rows.map((r) => r.content);
}

export async function resetCollection(): Promise<void> {
  await sql`DELETE FROM knowledge_chunks`;
}

export async function getDocumentCount(): Promise<number> {
  const result = await sql<{ count: string }>`SELECT COUNT(*) as count FROM knowledge_chunks`;
  return parseInt(result.rows[0].count, 10);
}
```

**Step 5: Create `lib/agent.ts`**

```typescript
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { HumanMessage, SystemMessage, AIMessage } from '@langchain/core/messages';
import { getSetting, getRecentMessages, getUpcomingEvents } from './db';
import { query as vectorQuery } from './vectors';

let model: ChatGoogleGenerativeAI;

function getModel(): ChatGoogleGenerativeAI {
  if (!model) {
    model = new ChatGoogleGenerativeAI({
      modelName: 'gemini-2.0-flash',
      apiKey: process.env.GEMINI_API_KEY!,
      temperature: 0.7,
      maxOutputTokens: 300,
    });
  }
  return model;
}

export interface AgentResponse {
  text: string;
  shouldHandoff: boolean;
}

export async function generateResponse(
  conversationId: number,
  userMessage: string,
  followerCount: number
): Promise<AgentResponse> {
  const systemPrompt = (await getSetting('system_prompt')) || '';
  const tone = (await getSetting('tone')) || 'casual';
  const history = await getRecentMessages(conversationId, 20);

  let knowledgeContext = '';
  try {
    const docs = await vectorQuery(userMessage, 3);
    if (docs.length > 0) {
      knowledgeContext = '\n\nRELEVANT KNOWLEDGE:\n' + docs.join('\n---\n');
    }
  } catch {
    // Vector store might be empty
  }

  let eventsContext = '';
  try {
    const events = await getUpcomingEvents();
    if (events.length > 0) {
      eventsContext =
        '\n\nUPCOMING EVENTS:\n' +
        events.map((e) => `- ${e.title} on ${e.date} at ${e.location}: ${e.description}`).join('\n');
    } else {
      eventsContext = '\n\nUPCOMING EVENTS: No events currently scheduled.';
    }
  } catch {
    // DB might not be ready
  }

  const fullSystemPrompt =
    systemPrompt +
    `\n\nTone: ${tone}` +
    `\n\nUser's follower count: ${followerCount}` +
    knowledgeContext +
    eventsContext;

  const messages: (SystemMessage | HumanMessage | AIMessage)[] = [
    new SystemMessage(fullSystemPrompt),
  ];

  for (const msg of history) {
    if (msg.sender === 'user') {
      messages.push(new HumanMessage(msg.text));
    } else {
      messages.push(new AIMessage(msg.text));
    }
  }

  messages.push(new HumanMessage(userMessage));

  const response = await getModel().invoke(messages);
  const responseText =
    typeof response.content === 'string' ? response.content : String(response.content);

  const shouldHandoff = checkHandoff(responseText, userMessage, followerCount);

  return { text: responseText, shouldHandoff };
}

function checkHandoff(
  responseText: string,
  userMessage: string,
  followerCount: number
): boolean {
  const lowerResponse = responseText.toLowerCase();
  const lowerMessage = userMessage.toLowerCase();

  if (lowerResponse.includes('katlyn will follow up')) return true;

  const collabKeywords = ['collab', 'collaboration', 'partner', 'partnership', 'ambassador', 'influencer'];
  if (collabKeywords.some((kw) => lowerMessage.includes(kw)) && followerCount > 3700) return true;

  if (lowerResponse.includes('katlyn') && lowerResponse.includes('help')) return true;

  return false;
}
```

**Step 6: Commit**

```bash
git add lib/
git commit -m "feat: add auth, manychat, handoff, vectors, and agent modules for Vercel"
```

---

### Task 4: Create Vercel serverless functions

**Files:**
- Create: `api/webhooks/manychat/inbound.ts`
- Create: `api/conversations/index.ts`
- Create: `api/conversations/[id]/index.ts`
- Create: `api/conversations/[id]/messages.ts`
- Create: `api/conversations/[id]/reply.ts`
- Create: `api/conversations/[id]/handoff.ts`
- Create: `api/events/index.ts`
- Create: `api/events/[id].ts`
- Create: `api/settings/index.ts`
- Create: `api/settings/knowledge/update.ts`
- Create: `api/settings/knowledge/count.ts`

**Step 1: Create `api/webhooks/manychat/inbound.ts`**

```typescript
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getOrCreateConversation, addMessage } from '../../../lib/db';
import { generateResponse } from '../../../lib/agent';
import { sendMessage, InboundPayload } from '../../../lib/manychat';
import { triggerHandoff } from '../../../lib/handoff';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const payload = req.body as InboundPayload;

    if (!payload.user_id || !payload.text) {
      res.status(400).json({ error: 'Missing user_id or text' });
      return;
    }

    const username = payload.username || '';
    const followerCount = payload.follower_count || 0;

    const conversation = await getOrCreateConversation(
      payload.user_id,
      username,
      followerCount
    );

    await addMessage(conversation.id, payload.text, 'user');

    if (conversation.ai_muted) {
      console.log(`[Webhook] AI muted for conversation ${conversation.id}, skipping`);
      res.json({ status: 'ok', ai_muted: true });
      return;
    }

    const agentResponse = await generateResponse(
      conversation.id,
      payload.text,
      followerCount
    );

    await addMessage(conversation.id, agentResponse.text, 'ai');

    if (agentResponse.shouldHandoff) {
      await triggerHandoff(conversation.id);
    }

    await sendMessage(payload.user_id, agentResponse.text);

    res.json({
      status: 'ok',
      response: agentResponse.text,
      handoff: agentResponse.shouldHandoff,
    });
  } catch (error) {
    console.error('[Webhook] Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}
```

**Step 2: Create `api/conversations/index.ts`**

```typescript
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../lib/auth';
import { listConversations } from '../../lib/db';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const filter = (req.query.filter as 'all' | 'requires_human' | 'ai_active') || 'all';
  const conversations = await listConversations(filter);
  res.json(conversations);
}
```

**Step 3: Create `api/conversations/[id]/index.ts`**

```typescript
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../../lib/auth';
import { getConversation } from '../../../lib/db';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const id = parseInt(req.query.id as string);
  const conversation = await getConversation(id);

  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }

  res.json(conversation);
}
```

**Step 4: Create `api/conversations/[id]/messages.ts`**

```typescript
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../../lib/auth';
import { getMessages } from '../../../lib/db';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const id = parseInt(req.query.id as string);
  const messages = await getMessages(id);
  res.json(messages);
}
```

**Step 5: Create `api/conversations/[id]/reply.ts`**

```typescript
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../../lib/auth';
import { getConversation, addMessage } from '../../../lib/db';
import { sendMessage } from '../../../lib/manychat';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const id = parseInt(req.query.id as string);
    const { text } = req.body;

    if (!text) {
      res.status(400).json({ error: 'Missing text' });
      return;
    }

    const conversation = await getConversation(id);
    if (!conversation) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    const message = await addMessage(id, text, 'human');
    await sendMessage(conversation.manychat_user_id, text);

    res.json(message);
  } catch (error) {
    console.error('[Reply] Error:', error);
    res.status(500).json({ error: 'Failed to send reply' });
  }
}
```

**Step 6: Create `api/conversations/[id]/handoff.ts`**

```typescript
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../../lib/auth';
import { getConversation } from '../../../lib/db';
import { triggerHandoff, reactivateAI } from '../../../lib/handoff';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method !== 'PUT') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const id = parseInt(req.query.id as string);
  const { action } = req.body;

  const conversation = await getConversation(id);
  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }

  if (action === 'mute') {
    await triggerHandoff(id);
  } else if (action === 'unmute') {
    await reactivateAI(id);
  } else {
    res.status(400).json({ error: 'Invalid action. Use "mute" or "unmute".' });
    return;
  }

  const updated = await getConversation(id);
  res.json(updated);
}
```

**Step 7: Create `api/events/index.ts`**

```typescript
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../lib/auth';
import { listEvents, createEvent } from '../../lib/db';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method === 'GET') {
    const events = await listEvents();
    res.json(events);
    return;
  }

  if (req.method === 'POST') {
    const { title, date, location, description } = req.body;
    if (!title || !date) {
      res.status(400).json({ error: 'Title and date are required' });
      return;
    }
    const event = await createEvent({
      title,
      date,
      location: location || '',
      description: description || '',
    });
    res.status(201).json(event);
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
```

**Step 8: Create `api/events/[id].ts`**

```typescript
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../lib/auth';
import { updateEvent, deleteEvent } from '../../lib/db';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  const id = parseInt(req.query.id as string);

  if (req.method === 'PUT') {
    const event = await updateEvent(id, req.body);
    if (!event) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }
    res.json(event);
    return;
  }

  if (req.method === 'DELETE') {
    const deleted = await deleteEvent(id);
    if (!deleted) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }
    res.status(204).send(undefined);
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
```

**Step 9: Create `api/settings/index.ts`**

```typescript
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../lib/auth';
import { getAllSettings, setSetting } from '../../lib/db';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method === 'GET') {
    const settings = await getAllSettings();
    res.json(settings);
    return;
  }

  if (req.method === 'PUT') {
    const { system_prompt, tone } = req.body;
    if (system_prompt !== undefined) {
      await setSetting('system_prompt', system_prompt);
    }
    if (tone !== undefined) {
      await setSetting('tone', tone);
    }
    const settings = await getAllSettings();
    res.json(settings);
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
```

**Step 10: Create `api/settings/knowledge/update.ts`**

```typescript
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../../lib/auth';
import { addDocuments, resetCollection, getDocumentCount } from '../../../lib/vectors';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const { content, reset } = req.body;

    if (!content) {
      res.status(400).json({ error: 'Content is required' });
      return;
    }

    if (reset) {
      await resetCollection();
    }

    const chunks = content
      .split(/\n\n+/)
      .map((c: string) => c.trim())
      .filter((c: string) => c.length > 20);

    if (chunks.length === 0) {
      res.status(400).json({ error: 'Content too short to vectorize' });
      return;
    }

    await addDocuments(chunks);
    const count = await getDocumentCount();

    res.json({ status: 'ok', chunks_added: chunks.length, total_documents: count });
  } catch (error) {
    console.error('[Knowledge] Error:', error);
    res.status(500).json({ error: 'Failed to update knowledge base' });
  }
}
```

**Step 11: Create `api/settings/knowledge/count.ts`**

```typescript
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../../lib/auth';
import { getDocumentCount } from '../../../lib/vectors';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const count = await getDocumentCount();
    res.json({ count });
  } catch {
    res.json({ count: 0 });
  }
}
```

**Step 12: Commit**

```bash
git add api/
git commit -m "feat: add Vercel serverless functions for all API endpoints"
```

---

### Task 5: Create vercel.json and update .gitignore

**Files:**
- Create: `vercel.json`
- Modify: `.gitignore`

**Step 1: Create `vercel.json`**

```json
{
  "buildCommand": "cd frontend && npm install && npm run build",
  "outputDirectory": "frontend/dist",
  "rewrites": [
    { "source": "/api/(.*)", "destination": "/api/$1" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

**Step 2: Update `.gitignore`**

Add Vercel-specific entries:

```
node_modules/
dist/
.env
.env.local
.vercel
frontend/dist/
data/
*.node
```

**Step 3: Commit**

```bash
git add vercel.json .gitignore
git commit -m "chore: add vercel.json and update .gitignore"
```

---

### Task 6: Clean up old backend files

**Files:**
- Delete: `backend/src/` (entire directory)
- Delete: `backend/build.mjs`
- Delete: `backend/package.json`
- Delete: `backend/tsconfig.json`
- Delete: `scripts/` (entire directory)
- Modify: `.env.example`

**Step 1: Remove old backend and scripts**

```bash
rm -rf backend/ scripts/
```

**Step 2: Update `.env.example`**

```
# Set these in Vercel Dashboard > Settings > Environment Variables
# For local dev, copy this file to .env.local

POSTGRES_URL=postgres://...
GEMINI_API_KEY=your_gemini_api_key_here
MANYCHAT_API_KEY=your_manychat_api_key_here
AUTH_PASSWORD=your_dashboard_password_here
```

**Step 3: Commit**

```bash
git add -A
git commit -m "chore: remove old desktop backend and packaging scripts"
```

---

### Task 7: Update CLAUDE.md to reflect new architecture

**Files:**
- Modify: `CLAUDE.md`

**Step 1: Update CLAUDE.md**

Replace the current contents to reflect the Vercel deployment:

```markdown
# LoveCookies Instagram Chatbot

## Project Overview
Cloud-hosted chatbot for managing Instagram DMs for LoveCookies bakery (@lovecookies.nyc).
Deployed on Vercel — Katlyn accesses the dashboard from her browser.

## Tech Stack
- **API**: Vercel Serverless Functions (TypeScript)
- **Frontend**: React + Vite + Tailwind CSS
- **AI**: LangChain.js + Google Gemini
- **Vector DB**: pgvector (Postgres extension)
- **Database**: Vercel Postgres (Neon)
- **Hosting**: Vercel

## Architecture
- `api/` — Vercel serverless functions (one file per endpoint)
- `lib/` — shared backend logic (db, auth, agent, vectors, manychat)
- `frontend/` — React SPA served from Vercel CDN
- Only external APIs: Gemini (LLM) and ManyChat (Instagram gateway)

## Key Commands
- `npm run dev:frontend` — start frontend in dev mode
- `vercel dev` — full local dev with serverless functions
- `vercel deploy` — deploy to Vercel

## Environment Variables (set in Vercel dashboard)
- `POSTGRES_URL` — auto-set when Postgres DB is linked
- `GEMINI_API_KEY` — Google AI API key
- `MANYCHAT_API_KEY` — ManyChat API key
- `AUTH_PASSWORD` — dashboard login password

## Business Rules
- Collaboration filter: >3,700 followers -> handoff to Katlyn
- Orders: Monday drops 12PM, pickup Fri-Sun 11AM-8PM
- Menu: Pre-assorted boxes only; custom single-flavor minimum 6 cookies
- Tone: Short, casual, no emojis, no long paragraphs
```

**Step 2: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: update CLAUDE.md for Vercel architecture"
```

---

### Task 8: Deploy and verify

**Step 1: Link project to Vercel**

```bash
vercel link
```

Follow prompts to select your Vercel account and project.

**Step 2: Create Postgres database**

Go to Vercel Dashboard > Storage > Create > Postgres. Link it to your project. This auto-injects `POSTGRES_URL`.

**Step 3: Enable pgvector extension**

In Vercel Dashboard > Storage > your database > Query tab, run the contents of `lib/schema.sql`.

**Step 4: Set environment variables**

In Vercel Dashboard > Settings > Environment Variables, add:
- `GEMINI_API_KEY`
- `MANYCHAT_API_KEY`
- `AUTH_PASSWORD`

**Step 5: Deploy**

```bash
vercel deploy
```

**Step 6: Verify endpoints**

- Open `https://<project>.vercel.app` — should see the dashboard
- Test webhook: `curl -X POST https://<project>.vercel.app/api/webhooks/manychat/inbound -H "Content-Type: application/json" -d '{"user_id":"test","text":"hi","username":"test","follower_count":100}'`

**Step 7: Configure ManyChat**

Set the webhook URL in ManyChat flow to:
`https://<project>.vercel.app/api/webhooks/manychat/inbound`

---
