import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../../lib/auth';
import { getDocumentCount } from '../../../lib/vectors';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const count = await getDocumentCount();
    res.json({ count });
  } catch {
    res.json({ count: 0 });
  }
}
