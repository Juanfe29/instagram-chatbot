# Guía de Deployment para Nuevo Cliente

Guía completa para instalar el chatbot de Instagram en la cuenta de un cliente nuevo.

**Tiempo estimado:** 30-45 minutos

---

## Cuentas Necesarias

| Servicio | Qué necesitas | Costo |
|----------|---------------|-------|
| **Vercel** | Cuenta nueva (email del cliente o tuyo) | Gratis (Hobby plan) |
| **Neon** | Base de datos Postgres (se crea desde Vercel) | Gratis (incluido con Vercel) |
| **ManyChat** | Cuenta Pro conectada al Instagram del cliente | ~$15/mes |
| **Google AI Studio** | API key de Gemini | Gratis |

---

## Paso 1: Obtener las API Keys

### 1.1 — API Key de Gemini

1. Ve a https://aistudio.google.com/apikey
2. Inicia sesión con una cuenta de Google
3. Haz clic en **"Create API Key"**
4. Copia la key (empieza con `AIza...`)
5. Guárdala como: `GEMINI_API_KEY`

### 1.2 — Cuenta y API Key de ManyChat

1. Ve a https://manychat.com y crea una cuenta
2. Conecta la cuenta de Instagram del cliente:
   - El cliente debe tener una cuenta de Instagram **Business** o **Creator**
   - La cuenta de Instagram debe estar conectada a una **página de Facebook**
   - En ManyChat: **Settings → Channels → Instagram** → conectar
3. Activa el **Plan Pro** ($15/mes — necesario para External Requests)
4. Obtén la API Key:
   - **Settings → API → Get API Key**
   - Copia la key (formato: `1234567:abcdef123456...`)
5. Guárdala como: `MANYCHAT_API_KEY`

### 1.3 — Elige una contraseña para el dashboard

- Esta es la contraseña que el cliente usará para entrar al panel de administración
- Ejemplo: `katlyn-lovecookies-2026`
- Guárdala como: `AUTH_PASSWORD`

---

## Paso 2: Crear proyecto en Vercel

### 2.1 — Cuenta de Vercel

1. Ve a https://vercel.com y crea una cuenta (o usa la tuya)
2. Inicia sesión

### 2.2 — Importar el proyecto

1. Ve a https://vercel.com/new
2. Selecciona **"Import Git Repository"**
3. Si el repo es privado, conecta tu cuenta de GitHub primero
4. Busca y selecciona el repositorio `instagram-chatbot`
5. Configura:
   - **Framework Preset:** Other
   - **Root Directory:** `./ ` (raíz)
   - **Build Command:** se toma del `vercel.json` automáticamente
   - **Output Directory:** se toma del `vercel.json` automáticamente
6. **NO hagas deploy todavía** — primero configura las variables de entorno

### 2.3 — Variables de entorno

En la misma pantalla de import (o en **Settings → Environment Variables** si ya creaste el proyecto):

| Variable | Valor |
|----------|-------|
| `GEMINI_API_KEY` | La key de Google AI Studio |
| `MANYCHAT_API_KEY` | La key de ManyChat |
| `AUTH_PASSWORD` | La contraseña del dashboard |
| `POSTGRES_URL` | ⚠️ Se configura después (Paso 3) |

Agrega las primeras 3 y deja `POSTGRES_URL` para después.

---

## Paso 3: Crear la base de datos

### 3.1 — Crear Neon Postgres desde Vercel

1. En el dashboard de Vercel, ve a tu proyecto
2. Ve a **Storage** (pestaña superior)
3. Haz clic en **"Create Database"**
4. Selecciona **"Neon Serverless Postgres"**
5. Nombre: `lovecookies-db` (o el nombre del cliente)
6. Región: **US East 1** (o la más cercana al cliente)
7. Haz clic en **"Create"**
8. Vercel automáticamente agrega la variable `POSTGRES_URL` al proyecto

### 3.2 — Verificar la variable POSTGRES_URL

1. Ve a **Settings → Environment Variables**
2. Confirma que `POSTGRES_URL` existe y tiene un valor (empieza con `postgresql://...`)

### 3.3 — Crear las tablas

Necesitas ejecutar el schema SQL en la base de datos. Hay dos formas:

**Opción A — Desde la consola de Neon (recomendada):**

1. Ve a https://console.neon.tech
2. Inicia sesión (usa la misma cuenta que conectaste con Vercel)
3. Selecciona tu proyecto
4. Ve a **SQL Editor**
5. Copia y pega el contenido de `lib/schema.sql` (ver abajo)
6. Haz clic en **"Run"**

**Opción B — Desde la terminal:**

```bash
psql "TU_POSTGRES_URL_AQUI" -f lib/schema.sql
```

**Contenido de `lib/schema.sql`:**

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS conversations (
  id SERIAL PRIMARY KEY,
  manychat_user_id TEXT UNIQUE NOT NULL,
  username TEXT DEFAULT '',
  follower_count INTEGER DEFAULT 0,
  requires_human BOOLEAN DEFAULT FALSE,
  ai_muted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  conversation_id INTEGER REFERENCES conversations(id),
  text TEXT NOT NULL,
  sender TEXT NOT NULL CHECK (sender IN ('user', 'ai', 'human')),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  date DATE NOT NULL,
  location TEXT DEFAULT '',
  description TEXT DEFAULT '',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id SERIAL PRIMARY KEY,
  content TEXT NOT NULL,
  embedding vector(768)
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(manychat_user_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_embedding ON knowledge_chunks USING ivfflat (embedding vector_cosine_ops);

-- System prompt por defecto (personalizar para cada cliente)
INSERT INTO settings (key, value) VALUES
  ('system_prompt', 'You are a helpful assistant for a bakery Instagram account. Keep responses short and casual. No emojis. No long paragraphs. If someone asks about collaborations and has more than 3700 followers, tell them Katlyn will follow up. Orders drop every Monday at 12PM on the website. Pickup is Friday-Sunday 11AM-8PM. Menu is pre-assorted boxes only. Custom single-flavor boxes minimum 6 cookies.'),
  ('tone', 'casual')
ON CONFLICT (key) DO NOTHING;
```

⚠️ **Importante:** Personaliza el `system_prompt` para cada cliente. Cambia el nombre, los horarios, los productos, las reglas de colaboración, etc.

---

## Paso 4: Deploy

### 4.1 — Hacer el primer deploy

Si importaste desde Git en el Paso 2, el deploy ya se hizo (o se hará automáticamente).

Si necesitas hacer deploy manual:

```bash
# Desde la carpeta del proyecto
npx vercel --prod
```

### 4.2 — Verificar que funciona

1. Abre la URL del proyecto (ejemplo: `https://nombre-proyecto.vercel.app`)
2. Debería cargar la pantalla de login del dashboard
3. Inicia sesión con la `AUTH_PASSWORD` que configuraste
4. Deberías ver el dashboard vacío (sin conversaciones aún)

### 4.3 — Probar el webhook

```bash
curl -X POST https://NOMBRE-PROYECTO.vercel.app/api/webhooks/manychat/inbound \
  -H "Content-Type: application/json" \
  -d '{"user_id":"test1","text":"hi","username":"test","follower_count":100}'
```

Deberías recibir un JSON con `status: "ok"` y una respuesta del AI.

---

## Paso 5: Configurar ManyChat

### 5.1 — Crear el Custom Field

1. En ManyChat: **Settings → Custom Fields**
2. Clic en **"+ New Custom Field"**
3. Name: `ai_response`
4. Type: **Text**
5. Clic en **"Create"**

### 5.2 — Crear el Flow

1. **Automation → + New Flow**
2. Nombre: **"AI Chatbot"**
3. Selecciona **"Start from Scratch"**

### 5.3 — Configurar el Trigger

1. Clic en **"Add Trigger"**
2. Canal: **Instagram**
3. Tipo: **"A person sends a message to your Instagram account"**
4. Selecciona **"All Messages"**
5. Clic en **"Apply"**

### 5.4 — Agregar External Request

1. Clic en **"+"** después del trigger → selecciona **"External Request"**
2. Configurar:

| Campo | Valor |
|-------|-------|
| Request Type | `POST` |
| URL | `https://NOMBRE-PROYECTO.vercel.app/api/webhooks/manychat/inbound` |

**Headers:**

| Key | Value |
|-----|-------|
| `Content-Type` | `application/json` |

**Body (JSON):**

```json
{
  "user_id": "{{user_id}}",
  "text": "{{last_input_text}}",
  "username": "{{username}}",
  "follower_count": {{ig_follower_count}}
}
```

Para insertar las variables, usa el botón **{x}** y busca:
- `user_id` → System Fields → User ID
- `last_input_text` → System Fields → Last Input Text
- `username` → System Fields → Username
- `ig_follower_count` → Instagram → Follower Count

**Response Mapping:**

| JSONPath | Custom Field |
|----------|-------------|
| `$.response` | `ai_response` |

### 5.5 — Agregar Send Message

1. Clic en **"+"** después del External Request
2. Selecciona **"Send Message"**
3. En el contenido del mensaje, inserta la variable `{{ai_response}}` usando el botón {x}

### 5.6 — Publicar

1. Clic en **"Publish"** (botón arriba a la derecha)

---

## Paso 6: Prueba Final

1. Desde una cuenta de Instagram diferente a la del cliente, envía un DM
2. Escribe algo como: "hi, what cookies do you have?"
3. Deberías recibir una respuesta automática en unos segundos
4. Ve al dashboard (`https://NOMBRE-PROYECTO.vercel.app`) y verifica que la conversación aparece

---

## Personalización por Cliente

### Cambiar el System Prompt

En el dashboard: **Settings → System Prompt**

Personaliza con la información del negocio:
- Nombre del negocio
- Productos/servicios
- Horarios
- Reglas de pedidos
- Reglas de colaboraciones (umbral de seguidores)
- Tono de comunicación

### Cambiar el umbral de colaboraciones (código)

El umbral de 3,700 seguidores está hardcodeado en `lib/agent.ts` línea 99:

```typescript
if (collabKeywords.some((kw) => lowerMessage.includes(kw)) && followerCount > 3700) return true;
```

Para cada cliente, cambia `3700` al número que corresponda antes de hacer deploy.

### Agregar Knowledge Base

En el dashboard: **Settings → Knowledge Base**

Sube información específica del negocio (menú completo, políticas, FAQ) para que el AI tenga contexto adicional.

---

## Checklist Rápida

```
[ ] API Key de Gemini obtenida
[ ] Cuenta ManyChat creada y conectada a Instagram
[ ] Plan Pro activado en ManyChat
[ ] API Key de ManyChat obtenida
[ ] Contraseña del dashboard elegida
[ ] Proyecto creado en Vercel
[ ] Variables de entorno configuradas (GEMINI_API_KEY, MANYCHAT_API_KEY, AUTH_PASSWORD, POSTGRES_URL)
[ ] Base de datos Neon creada
[ ] Schema SQL ejecutado
[ ] System prompt personalizado para el cliente
[ ] Umbral de seguidores ajustado en lib/agent.ts (si aplica)
[ ] Deploy realizado
[ ] Dashboard accesible y funcional
[ ] Custom Field "ai_response" creado en ManyChat
[ ] Flow "AI Chatbot" configurado y publicado
[ ] Prueba de DM exitosa
[ ] Cliente informado de la URL del dashboard y contraseña
```

---

## Troubleshooting

| Problema | Solución |
|----------|----------|
| Dashboard no carga | Verifica que el deploy fue exitoso en Vercel |
| Login no funciona | Verifica la variable `AUTH_PASSWORD` en Vercel |
| Webhook devuelve 500 | Revisa logs en Vercel → tu proyecto → Logs |
| AI no responde | Verifica `GEMINI_API_KEY` en Vercel |
| ManyChat no envía al webhook | Verifica que el flow esté Published y la URL sea correcta |
| Mensajes no aparecen en dashboard | Verifica `POSTGRES_URL` y que el schema esté aplicado |
| "Wrong token" en logs | La `MANYCHAT_API_KEY` es incorrecta, regenerar en ManyChat |
