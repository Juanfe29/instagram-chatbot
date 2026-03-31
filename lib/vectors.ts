import { GoogleGenerativeAI } from '@google/generative-ai';
import { neon } from '@neondatabase/serverless';
import { toSql } from 'pgvector';

function getSql() {
  return neon(process.env.POSTGRES_URL!);
}

async function generateEmbedding(text: string): Promise<number[]> {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  const model = genAI.getGenerativeModel({ model: 'text-embedding-004' });
  const result = await model.embedContent(text);
  return result.embedding.values;
}

export async function addDocuments(texts: string[]): Promise<void> {
  const sql = getSql();
  for (const text of texts) {
    const embedding = await generateEmbedding(text);
    const embeddingSql = toSql(embedding);
    await sql`
      INSERT INTO knowledge_chunks (content, embedding)
      VALUES (${text}, ${embeddingSql}::vector)
    `;
  }
}

export async function query(queryText: string, nResults = 3): Promise<string[]> {
  const sql = getSql();
  const queryEmbedding = await generateEmbedding(queryText);
  const embeddingSql = toSql(queryEmbedding);

  const rows = await sql`
    SELECT content FROM knowledge_chunks
    ORDER BY embedding <=> ${embeddingSql}::vector
    LIMIT ${nResults}
  `;

  return rows.map((r: any) => r.content);
}

export async function resetCollection(): Promise<void> {
  const sql = getSql();
  await sql`DELETE FROM knowledge_chunks`;
}

export async function getDocumentCount(): Promise<number> {
  const sql = getSql();
  const rows = await sql`SELECT COUNT(*) as count FROM knowledge_chunks`;
  return parseInt(rows[0].count as string, 10);
}
