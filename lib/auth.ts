import type { VercelRequest, VercelResponse } from '@vercel/node';

export function verifyAuth(req: VercelRequest, res: VercelResponse): boolean {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    res.status(401).json({ error: 'Authorization required' });
    return false;
  }

  const token = authHeader.replace('Bearer ', '');
  if (token !== process.env.AUTH_PASSWORD) {
    res.status(403).json({ error: 'Invalid credentials' });
    return false;
  }

  return true;
}
