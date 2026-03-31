import { neon, NeonQueryFunction } from '@neondatabase/serverless';

let _sql: NeonQueryFunction<false, false>;

function getSql() {
  if (!_sql) {
    _sql = neon(process.env.POSTGRES_URL!);
  }
  return _sql;
}

async function query<T = Record<string, unknown>>(
  strings: TemplateStringsArray,
  ...values: any[]
): Promise<{ rows: T[]; rowCount: number }> {
  const sql = getSql();
  const rows = (await sql(strings, ...values)) as T[];
  return { rows, rowCount: rows.length };
}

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
  const existing = await query<Conversation>`
    SELECT * FROM conversations WHERE manychat_user_id = ${manychatUserId}
  `;

  if (existing.rows.length > 0) {
    await query`
      UPDATE conversations
      SET username = ${username}, follower_count = ${followerCount}, updated_at = NOW()
      WHERE id = ${existing.rows[0].id}
    `;
    const updated = await query<Conversation>`
      SELECT * FROM conversations WHERE id = ${existing.rows[0].id}
    `;
    return updated.rows[0];
  }

  const result = await query<Conversation>`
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
    result = await query<Conversation>`
      SELECT c.*,
        (SELECT text FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message,
        (SELECT created_at FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message_at
      FROM conversations c
      WHERE c.requires_human = TRUE
      ORDER BY c.updated_at DESC
    `;
  } else if (filter === 'ai_active') {
    result = await query<Conversation>`
      SELECT c.*,
        (SELECT text FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message,
        (SELECT created_at FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message_at
      FROM conversations c
      WHERE c.ai_muted = FALSE
      ORDER BY c.updated_at DESC
    `;
  } else {
    result = await query<Conversation>`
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
  const result = await query<Conversation>`SELECT * FROM conversations WHERE id = ${id}`;
  return result.rows[0];
}

export async function updateConversation(
  id: number,
  updates: { requires_human?: boolean; ai_muted?: boolean }
): Promise<void> {
  if (updates.requires_human !== undefined) {
    await query`UPDATE conversations SET requires_human = ${updates.requires_human}, updated_at = NOW() WHERE id = ${id}`;
  }
  if (updates.ai_muted !== undefined) {
    await query`UPDATE conversations SET ai_muted = ${updates.ai_muted}, updated_at = NOW() WHERE id = ${id}`;
  }
}

export async function deleteConversation(id: number): Promise<boolean> {
  await query`DELETE FROM messages WHERE conversation_id = ${id}`;
  const result = await query`DELETE FROM conversations WHERE id = ${id}`;
  return (result.rowCount ?? 0) > 0;
}

// --- Messages ---

export async function addMessage(
  conversationId: number,
  text: string,
  sender: 'user' | 'ai' | 'human'
): Promise<Message> {
  const result = await query<Message>`
    INSERT INTO messages (conversation_id, text, sender)
    VALUES (${conversationId}, ${text}, ${sender})
    RETURNING *
  `;
  await query`UPDATE conversations SET updated_at = NOW() WHERE id = ${conversationId}`;
  return result.rows[0];
}

export async function getMessages(conversationId: number, limit = 50): Promise<Message[]> {
  const result = await query<Message>`
    SELECT * FROM messages WHERE conversation_id = ${conversationId}
    ORDER BY created_at ASC LIMIT ${limit}
  `;
  return result.rows;
}

export async function getRecentMessages(conversationId: number, limit = 20): Promise<Message[]> {
  const result = await query<Message>`
    SELECT * FROM (
      SELECT * FROM messages WHERE conversation_id = ${conversationId}
      ORDER BY created_at DESC LIMIT ${limit}
    ) sub ORDER BY created_at ASC
  `;
  return result.rows;
}

// --- Events ---

export async function listEvents(): Promise<Event[]> {
  const result = await query<Event>`SELECT * FROM events ORDER BY date ASC`;
  return result.rows;
}

export async function getUpcomingEvents(): Promise<Event[]> {
  const result = await query<Event>`
    SELECT * FROM events WHERE date >= CURRENT_DATE ORDER BY date ASC
  `;
  return result.rows;
}

export async function createEvent(
  event: Omit<Event, 'id' | 'created_at'>
): Promise<Event> {
  const result = await query<Event>`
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
  const existing = await query<Event>`SELECT * FROM events WHERE id = ${id}`;
  if (existing.rows.length === 0) return undefined;

  const e = existing.rows[0];
  const result = await query<Event>`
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
  const result = await query`DELETE FROM events WHERE id = ${id}`;
  return (result.rowCount ?? 0) > 0;
}

// --- Settings ---

export async function getSetting(key: string): Promise<string | undefined> {
  const result = await query<{ value: string }>`SELECT value FROM settings WHERE key = ${key}`;
  return result.rows[0]?.value;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await query`
    INSERT INTO settings (key, value) VALUES (${key}, ${value})
    ON CONFLICT (key) DO UPDATE SET value = ${value}
  `;
}

export async function getAllSettings(): Promise<Record<string, string>> {
  const result = await query<{ key: string; value: string }>`SELECT key, value FROM settings`;
  const settings: Record<string, string> = {};
  for (const row of result.rows) {
    settings[row.key] = row.value;
  }
  return settings;
}
