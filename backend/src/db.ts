import "dotenv/config";
import { Pool } from "pg";

const raw = process.env.DATABASE_URL || "";
let connectionString = raw.replace(/^['"]|['"]$/g, "");
connectionString = connectionString.replace(/^postgresql:/, "postgres:");
export const pool = new Pool({ connectionString, ssl: false });

export async function query<T = any>(text: string, params?: any[]): Promise<{ rows: T[] }> {
  const res = await pool.query(text, params);
  return { rows: res.rows as T[] };
}

export async function migrate() {
  await pool.query(`CREATE EXTENSION IF NOT EXISTS vector;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS documents (
      id UUID PRIMARY KEY,
      type TEXT NOT NULL,
      filename TEXT NOT NULL,
      mimetype TEXT NOT NULL,
      size INT NOT NULL,
      text TEXT NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS document_chunks (
      id UUID PRIMARY KEY,
      document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      idx INT NOT NULL,
      text TEXT NOT NULL,
      embedding vector(768) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_document_chunks_document ON document_chunks(document_id);`);
  try {
    await pool.query(`DROP INDEX IF EXISTS idx_document_chunks_embedding_ivfflat;`);
    await pool.query(`ALTER TABLE document_chunks ALTER COLUMN embedding TYPE vector(768);`);
  } catch {
    try {
      await pool.query(`TRUNCATE TABLE document_chunks;`);
      await pool.query(`ALTER TABLE document_chunks ALTER COLUMN embedding TYPE vector(768);`);
    } catch { }
  }
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding_ivfflat ON document_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS job_analyses (
      id UUID PRIMARY KEY,
      resume_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      jd_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      jd_text TEXT NOT NULL,
      score INT NOT NULL,
      strengths JSONB NOT NULL,
      gaps JSONB NOT NULL,
      key_insights JSONB NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS chat_sessions (
      id UUID PRIMARY KEY,
      analysis_id UUID NOT NULL REFERENCES job_analyses(id) ON DELETE CASCADE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id UUID PRIMARY KEY,
      session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id);`);
}