import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { Pool } from 'pg';

const supabaseUrl = process.env.SUPABASE_URL?.trim();
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ??
  process.env.SUPABASE_ANON_KEY?.trim() ??
  '';
const supabaseDbUrl =
  process.env.SUPABASE_DB_URL?.trim() ?? process.env.DATABASE_URL?.trim();
const profileBucket =
  process.env.SUPABASE_PROFILE_BUCKET?.trim() || 'Profile';

let supabase = null;
let pgPool = null;

const looksLikeHttpUrl =
  typeof supabaseUrl === 'string' &&
  /^(http|https):\/\/[a-z0-9.-]+/i.test(supabaseUrl ?? '');

if (!supabaseUrl || !supabaseKey) {
  console.warn(
    '[Supabase] Missing SUPABASE_URL or service/anon key; skipping REST client initialization.'
  );
} else if (!looksLikeHttpUrl) {
  console.warn(
    `[Supabase] SUPABASE_URL appears invalid ("${supabaseUrl}"). Expected an http(s) URL. Skipping REST client initialization.`
  );
} else {
  try {
    supabase = createClient(supabaseUrl, supabaseKey);
  } catch (err) {
    console.error('[Supabase] Failed to create REST client:', err.message);
  }
}

if (supabaseDbUrl) {
  const looksLikePostgres =
    typeof supabaseDbUrl === 'string' &&
    /^postgres(ql)?:\/\/.+/i.test(supabaseDbUrl ?? '');

  if (!looksLikePostgres) {
    console.warn(
      `[Supabase] SUPABASE_DB_URL appears invalid ("${supabaseDbUrl}"). Expected a postgres connection string.`
    );
  } else {
    try {
      pgPool = new Pool({
        connectionString: supabaseDbUrl,
        ssl: supabaseDbUrl.includes('supabase.co')
          ? { rejectUnauthorized: false }
          : undefined
      });
      pgPool.on('error', (err) => {
        console.error(
          '[Supabase] Postgres pool error:',
          err?.message || 'Unknown error'
        );
      });
    } catch (err) {
      console.error('[Supabase] Failed to initialize Postgres pool:', err.message);
    }
  }
} else {
  console.warn(
    '[Supabase] Missing SUPABASE_DB_URL (or DATABASE_URL); Postgres connection pool not initialized.'
  );
}

export const hasSupabaseRestClient = Boolean(supabase);
export const hasSupabaseDbClient = Boolean(pgPool);
export {
  supabase,
  supabaseUrl,
  supabaseKey,
  pgPool,
  supabaseDbUrl,
  profileBucket
};

