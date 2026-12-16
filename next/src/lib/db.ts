import { neonConfig, Pool, type QueryResultRow } from '@neondatabase/serverless';
import WebSocket from 'ws';

type DbClient = Awaited<ReturnType<Pool['connect']>>;

neonConfig.webSocketConstructor = WebSocket;

const globalForDb = globalThis as typeof globalThis & { chakulaPool?: Pool };

function pool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not configured.');
  if (!globalForDb.chakulaPool) {
    globalForDb.chakulaPool = new Pool({ connectionString, max: 5 });
  }
  return globalForDb.chakulaPool;
}

export async function query<T = QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<T[]> {
  const result = await pool().query(text, values);
  return result.rows as T[];
}

export async function one<T = QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<T | null> {
  return (await query<T>(text, values))[0] ?? null;
}

export async function transaction<T>(fn: (client: DbClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export type { DbClient };
