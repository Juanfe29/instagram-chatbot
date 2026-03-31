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
