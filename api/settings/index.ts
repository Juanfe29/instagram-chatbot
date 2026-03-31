import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../lib/auth';
import { getAllSettings, setSetting } from '../../lib/db';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method === 'GET') {
    const settings = await getAllSettings();
    res.json(settings);
    return;
  }

  if (req.method === 'PUT') {
    const { system_prompt, tone } = req.body;
    if (system_prompt !== undefined) {
      await setSetting('system_prompt', system_prompt);
    }
    if (tone !== undefined) {
      await setSetting('tone', tone);
    }
    const settings = await getAllSettings();
    res.json(settings);
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
