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
