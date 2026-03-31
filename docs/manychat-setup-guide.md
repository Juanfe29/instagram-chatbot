# Guía de Configuración: ManyChat + LoveCookies AI Chatbot

## Requisitos Previos

- Cuenta de ManyChat conectada a tu cuenta de Instagram (@lovecookies.nyc)
- Plan Pro de ManyChat (necesario para External Requests)
- El chatbot ya desplegado en: `https://instagram-chatbot.vercel.app`

**URL del Webhook:**
```
https://instagram-chatbot.vercel.app/api/webhooks/manychat/inbound
```

---

## Parte 1: Crear el Custom Field

El Custom Field es una variable donde ManyChat guardará la respuesta del AI.

1. En el panel izquierdo de ManyChat, haz clic en **Settings** (ícono de engranaje ⚙️)
2. En el menú lateral, selecciona **"Custom Fields"**
3. Haz clic en **"+ New Custom Field"**
4. Rellena los campos:
   - **Name:** `ai_response`
   - **Type:** `Text`
5. Haz clic en **"Create"**

> Esto crea la variable `{{ai_response}}` que usaremos más adelante para enviar la respuesta del AI al usuario.

---

## Parte 2: Crear el Flow

### 2.1 — Nuevo Flow

1. En el panel izquierdo, haz clic en **"Automation"**
2. Haz clic en **"+ New Flow"** (botón azul, arriba a la derecha)
3. Nombre: **"AI Chatbot"**
4. Selecciona **"Start from Scratch"** (empezar de cero)

### 2.2 — Configurar el Trigger (disparador)

El trigger define cuándo se activa el flow.

1. En el flow vacío, haz clic en **"Add Trigger"**
2. Selecciona **"Instagram"** como canal
3. Elige: **"A person sends a message to your Instagram account"**
4. En la configuración del trigger:
   - Marca **"All Messages"** para que cualquier DM active el chatbot
   - NO marques "Specific keyword" a menos que quieras filtrar mensajes
5. Haz clic en **"Apply"** o **"Done"**

### 2.3 — Agregar el bloque External Request

Este bloque envía el mensaje del usuario a tu servidor AI y recibe la respuesta.

1. Debajo del trigger, haz clic en el botón **"+"** para agregar una acción
2. Busca y selecciona **"External Request"** (bajo la sección "Actions" o "Advanced")
3. Configura cada campo así:

**Request Type:**
```
POST
```

**URL:**
```
https://instagram-chatbot.vercel.app/api/webhooks/manychat/inbound
```

**Headers:**
| Key            | Value              |
|----------------|--------------------|
| `Content-Type` | `application/json` |

**Body:**

Selecciona formato **"JSON"** y escribe lo siguiente:

```json
{
  "user_id": "{{user_id}}",
  "text": "{{last_input_text}}",
  "username": "{{username}}",
  "follower_count": {{ig_follower_count}}
}
```

**Para insertar las variables:**
- Haz clic en el campo de texto donde quieres insertar la variable
- Busca el botón **{x}** (o "Insert Variable" / "Dynamic Content")
- Selecciona cada variable de la lista:

| Variable en el JSON     | Dónde encontrarla en ManyChat           |
|-------------------------|-----------------------------------------|
| `{{user_id}}`           | System Fields → **User ID**             |
| `{{last_input_text}}`   | System Fields → **Last Input Text**     |
| `{{username}}`          | System Fields → **Username**            |
| `{{ig_follower_count}}` | Instagram Fields → **Follower Count**   |

> **Nota:** Si `ig_follower_count` no aparece, busca algo como "Followers Count" o "Instagram Follower Count". El nombre puede variar según la versión de ManyChat.

> **Nota:** `follower_count` NO lleva comillas en el JSON porque es un número, no texto.

### 2.4 — Mapear la respuesta (Response Mapping)

Aquí le dices a ManyChat dónde guardar la respuesta del AI.

1. En el mismo bloque de External Request, busca la sección **"Response Mapping"**
2. Haz clic en **"+ Add"** (o "Add Response Mapping")
3. Configura:
   - **JSONPath:** `$.response`
   - **Custom Field:** selecciona `ai_response` (el que creaste en la Parte 1)
4. Guarda los cambios

> Esto toma el campo `response` de la respuesta JSON del webhook y lo guarda en la variable `{{ai_response}}`.

### 2.5 — Enviar la respuesta al usuario

1. Debajo del bloque External Request, haz clic en **"+"**
2. Selecciona **"Send Message"**
3. En el mensaje, haz clic en el botón **{x}** e inserta la variable `{{ai_response}}`
4. El contenido del mensaje debe quedar simplemente como: `{{ai_response}}`

> No agregues texto adicional al mensaje. El AI ya genera la respuesta completa con el tono correcto.

### 2.6 — Publicar el Flow

1. Revisa que el flow se vea así:

```
[Trigger: Person sends IG message]
         ↓
[External Request: POST al webhook]
         ↓
[Send Message: {{ai_response}}]
```

2. Haz clic en **"Publish"** (botón arriba a la derecha)
3. El flow ya está activo

---

## Parte 3: Probar la Conexión

### Prueba desde Instagram

1. Desde otra cuenta de Instagram (NO la de @lovecookies.nyc), envía un DM a @lovecookies.nyc
2. Escribe algo como: **"Hi! What cookies do you have?"**
3. Deberías recibir una respuesta automática del AI en unos segundos

### Verificar en el Dashboard

1. Ve a `https://instagram-chatbot.vercel.app`
2. Inicia sesión con la contraseña configurada
3. Deberías ver la conversación con el mensaje del usuario y la respuesta del AI

### Si no funciona

- **No llega respuesta:** Revisa los logs en Vercel (vercel.com → tu proyecto → Logs) para ver si el webhook recibió la petición
- **Error en External Request:** En ManyChat, ve a "Automation" → "AI Chatbot" → haz clic en el bloque External Request → revisa la sección "Test" para ver el error
- **ManyChat dice "401 Unauthorized":** Verifica que la API key de ManyChat esté correctamente configurada en las variables de entorno de Vercel

---

## Parte 4: Configuración Opcional

### Agregar delay antes de responder (más natural)

Si quieres que la respuesta no sea instantánea (se ve más natural):

1. Entre el External Request y el Send Message, agrega una acción **"Smart Delay"**
2. Configura **1-2 segundos** de delay

### Mensaje de fallback (si el AI falla)

1. En el bloque External Request, busca la opción para **"If request fails"** o **"Error handling"**
2. Agrega un bloque Send Message con un texto como:
   - `"Hey! We're having a small issue right now. DM us again in a bit or check our bio for order info!"`

---

## Resumen

| Componente | Valor |
|-----------|-------|
| **Webhook URL** | `https://instagram-chatbot.vercel.app/api/webhooks/manychat/inbound` |
| **Método** | `POST` |
| **Content-Type** | `application/json` |
| **Custom Field** | `ai_response` (tipo Text) |
| **Response JSONPath** | `$.response` |
| **Dashboard** | `https://instagram-chatbot.vercel.app` |
