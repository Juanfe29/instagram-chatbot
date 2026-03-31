import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuth } from '../../../lib/auth';
import { addDocuments, resetCollection, getDocumentCount } from '../../../lib/vectors';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!verifyAuth(req, res)) return;

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const { content, reset } = req.body;

    if (!content) {
      res.status(400).json({ error: 'Content is required' });
      return;
    }

    if (reset) {
      await resetCollection();
    }

    const chunks = content
      .split(/\n\n+/)
      .map((c: string) => c.trim())
      .filter((c: string) => c.length > 20);

    if (chunks.length === 0) {
      res.status(400).json({ error: 'Content too short to vectorize' });
      return;
    }

    await addDocuments(chunks);
    const count = await getDocumentCount();

    res.json({ status: 'ok', chunks_added: chunks.length, total_documents: count });
  } catch (error) {
    console.error('[Knowledge] Error:', error);
    res.status(500).json({ error: 'Failed to update knowledge base' });
  }
}
