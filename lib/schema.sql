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
