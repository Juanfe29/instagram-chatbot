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
          type: 'instagram',
          messages: [{ type: 'text', text }],
        },
      },
    }),
  });

  const responseBody = await response.text();
  if (!response.ok) {
    console.error(`[ManyChat] Send failed: ${response.status} — ${responseBody}`);
  } else {
    console.log(`[ManyChat] Sent to ${userId}: ${response.status} — ${responseBody}`);
  }
}
