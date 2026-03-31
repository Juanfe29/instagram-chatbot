import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../../lib/auth';
import { getConversation, deleteConversation } from '../../../lib/db';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  const id = parseInt(req.query.id as string);

  if (req.method === 'GET') {
    const conversation = await getConversation(id);
    if (!conversation) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }
    res.json(conversation);
    return;
  }

  if (req.method === 'DELETE') {
    const deleted = await deleteConversation(id);
    if (!deleted) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }
    res.status(204).end();
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
