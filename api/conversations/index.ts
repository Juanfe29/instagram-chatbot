import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../lib/auth';
import { listConversations } from '../../lib/db';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const filter = (req.query.filter as 'all' | 'requires_human' | 'ai_active') || 'all';
  const conversations = await listConversations(filter);
  res.json(conversations);
}
