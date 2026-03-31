import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../../lib/auth';
import { getMessages } from '../../../lib/db';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const id = parseInt(req.query.id as string);
  const messages = await getMessages(id);
  res.json(messages);
}
