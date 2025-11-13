import { pgPool, supabaseDbUrl } from '../services/supabaseClient.js';

function ensurePool() {
  if (!pgPool || typeof pgPool.query !== 'function') {
    const hint = supabaseDbUrl
      ? `Check connectivity for ${supabaseDbUrl}.`
      : 'Ensure SUPABASE_DB_URL or DATABASE_URL is set.';
    throw new Error(
      `[Database] Supabase Postgres pool not initialized. ${hint}`
    );
  }
}

export function getQueryRunner(client) {
  if (client && typeof client.query === 'function') {
    return client;
  }
  ensurePool();
  return pgPool;
}

export async function query(text, params = []) {
  const runner = getQueryRunner();
  return runner.query(text, params);
}

export async function withTransaction(callback) {
  ensurePool();
  const client = await pgPool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}


