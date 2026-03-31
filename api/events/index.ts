import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../lib/auth';
import { listEvents, createEvent } from '../../lib/db';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method === 'GET') {
    const events = await listEvents();
    res.json(events);
    return;
  }

  if (req.method === 'POST') {
    const { title, date, location, description } = req.body;
    if (!title || !date) {
      res.status(400).json({ error: 'Title and date are required' });
      return;
    }
    const event = await createEvent({
      title,
      date,
      location: location || '',
      description: description || '',
    });
    res.status(201).json(event);
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
