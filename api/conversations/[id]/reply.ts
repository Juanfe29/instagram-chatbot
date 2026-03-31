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
