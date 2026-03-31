# Instagram AI Chatbot

AI-powered Instagram DM chatbot with a web dashboard for monitoring and human takeover. Built for small businesses that receive high volumes of DMs and need automated responses with the option to jump in manually.

## How It Works

1. Customer sends a DM on Instagram
2. ManyChat receives the message and forwards it to the webhook
3. The AI (Google Gemini) generates a response using the system prompt, conversation history, knowledge base, and event data
4. ManyChat sends the response back to the customer
5. The business owner monitors conversations from the dashboard and can take over at any time

## Tech Stack

- **Frontend:** React + Vite + Tailwind CSS
- **Backend:** Vercel Serverless Functions (TypeScript)
- **Database:** Neon Postgres (via `@neondatabase/serverless`)
- **Vector Search:** pgvector + Google Gemini embeddings
- **AI:** LangChain.js + Google Gemini (`gemini-2.0-flash`)
- **Instagram Gateway:** ManyChat (Pro plan required)

## Project Structure

```
instagram-chatbot/
  api/                          # Vercel Serverless Functions
    webhooks/manychat/inbound.ts  # ManyChat webhook (receives DMs)
    conversations/
      index.ts                    # GET - list conversations
      [id]/
        index.ts                  # GET/DELETE - single conversation
        messages.ts               # GET - conversation messages
        reply.ts                  # POST - send reply as human
        handoff.ts                # PUT - mute/unmute AI
    events/
      index.ts                    # GET/POST - list/create events
      [id].ts                     # PUT/DELETE - update/delete event
    settings/
      index.ts                    # GET/PUT - system settings
      knowledge/
        update.ts                 # POST - upload knowledge base
        count.ts                  # GET - knowledge chunk count
  lib/                          # Shared backend logic
    agent.ts                      # AI response generation + handoff detection
    db.ts                         # Database queries (conversations, messages, events, settings)
    vectors.ts                    # Vector embeddings (pgvector + Gemini)
    manychat.ts                   # ManyChat API client
    auth.ts                       # Dashboard authentication
    handoff.ts                    # Human handoff logic
    schema.sql                    # Database schema
  frontend/                     # React dashboard
    src/
      pages/
        Inbox.tsx                 # Conversation list + chat view
        Events.tsx                # Event management
        Settings.tsx              # System prompt, tone, knowledge base
      components/
        ChatView.tsx              # Message thread + reply input
        ConversationList.tsx      # Sidebar conversation list
        MessageBubble.tsx         # Individual message display
      api/client.ts               # API client for frontend
  vercel.json                   # Vercel configuration
  package.json
```

## Dashboard Features

- **Inbox:** View all conversations, read message history, filter by status
- **Take Over:** Mute the AI and reply manually as a human
- **Reactivate AI:** Re-enable AI responses after manual intervention
- **Delete:** Remove conversations you no longer need
- **Events:** Create/edit/delete events and pop-ups (the AI references these automatically)
- **Settings:** Edit the system prompt, tone, and knowledge base

## AI Features

- Responds based on a configurable system prompt with business rules
- Retrieves relevant knowledge from the vector database (RAG)
- References upcoming events automatically
- Maintains conversation history for context
- **Collaboration filter:** Detects collab requests and checks follower count against a configurable threshold (default: 3,700). High-follower accounts get handed off to the business owner.
- **Handoff detection:** Flags conversations for human attention when needed

## Environment Variables

| Variable | Description |
|----------|-------------|
| `POSTGRES_URL` | Neon Postgres connection string |
| `GEMINI_API_KEY` | Google AI Studio API key |
| `MANYCHAT_API_KEY` | ManyChat API key |
| `AUTH_PASSWORD` | Dashboard login password |

## Setup

Full deployment guide: [`docs/deployment-guide.md`](docs/deployment-guide.md)

### Quick Start

1. Create a Vercel project and import this repo
2. Create a Neon Postgres database from Vercel Storage
3. Run `lib/schema.sql` against the database
4. Set the 4 environment variables in Vercel
5. Deploy
6. Set up ManyChat flow (see [`docs/manychat-setup-guide.md`](docs/manychat-setup-guide.md))

## API Endpoints

All endpoints except the webhook require `Authorization: Bearer <AUTH_PASSWORD>`.

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/webhooks/manychat/inbound` | ManyChat webhook (no auth) |
| `GET` | `/api/conversations?filter=all\|requires_human\|ai_active` | List conversations |
| `GET` | `/api/conversations/:id` | Get conversation |
| `DELETE` | `/api/conversations/:id` | Delete conversation + messages |
| `GET` | `/api/conversations/:id/messages` | Get messages |
| `POST` | `/api/conversations/:id/reply` | Send human reply |
| `PUT` | `/api/conversations/:id/handoff` | Mute/unmute AI |
| `GET` | `/api/events` | List events |
| `POST` | `/api/events` | Create event |
| `PUT` | `/api/events/:id` | Update event |
| `DELETE` | `/api/events/:id` | Delete event |
| `GET` | `/api/settings` | Get settings |
| `PUT` | `/api/settings` | Update settings |
| `POST` | `/api/settings/knowledge/update` | Upload knowledge base |
| `GET` | `/api/settings/knowledge/count` | Get knowledge chunk count |

## Customization

### System Prompt
Edit from the dashboard Settings page, or directly in the `settings` table. This controls the AI's personality, business rules, and response style.

### Collaboration Threshold
The follower count threshold for collaboration handoffs is in `lib/agent.ts` line 99. Change `3700` to the desired number.

### Tone
Configurable from Settings. Injected into the AI prompt as `Tone: <value>`.

## License

Private project.
