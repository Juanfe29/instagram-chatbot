import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../lib/auth';
import { updateEvent, deleteEvent } from '../../lib/db';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  const id = parseInt(req.query.id as string);

  if (req.method === 'PUT') {
    const event = await updateEvent(id, req.body);
    if (!event) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }
    res.json(event);
    return;
  }

  if (req.method === 'DELETE') {
    const deleted = await deleteEvent(id);
    if (!deleted) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }
    res.status(204).send(undefined);
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
