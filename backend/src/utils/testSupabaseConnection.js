import {
  supabase,
  supabaseUrl,
  hasSupabaseRestClient,
  pgPool,
  supabaseDbUrl,
  hasSupabaseDbClient,
  profileBucket
} from '../services/supabaseClient.js';
import { testProfileBucketAccess } from '../services/storageService.js';

export async function testSupabaseConnection() {
  let restChecked = false;
  let dbChecked = false;

  if (hasSupabaseRestClient && supabase) {
    restChecked = true;
    try {
      const { error } = await supabase
        .from('login')
        .select('id', { count: 'exact', head: true });

      if (error) {
        throw error;
      }

      console.log(
        `[Supabase] REST connection OK for ${supabaseUrl}. Able to reach "login" table.`
      );
    } catch (err) {
      console.error('[Supabase] REST connection test failed:', err.message);
    }
  }

  if (hasSupabaseDbClient && pgPool) {
    dbChecked = true;
    let client;
    try {
      client = await pgPool.connect();
      await client.query('select 1 as ok');
      const maskedUrl =
        supabaseDbUrl?.replace(
          /(postgres(?:ql)?:\/\/[^:@]+):[^@]+@/i,
          '$1:***@'
        ) ?? 'postgres://***';
      console.log(
        `[Supabase] Postgres connection OK for ${maskedUrl}.`
      );
    } catch (err) {
      console.error('[Supabase] Postgres connection test failed:', err.message);
    } finally {
      client?.release();
    }
  }

  if (hasSupabaseRestClient && supabase) {
    const storageTest = await testProfileBucketAccess();
    if (storageTest.ok) {
      console.log(
        `[Supabase] Storage bucket "${
          storageTest.bucket
        }" reachable. Sample objects listed: ${storageTest.sampleCount ?? 0}.`
      );
    } else {
      console.error(
        `[Supabase] Storage bucket "${profileBucket}" test failed: ${
          storageTest.reason ||
          'Unknown error. Check bucket existence and access policies.'
        }`
      );
    }
  }

  if (!restChecked && !dbChecked) {
    console.warn(
      '[Supabase] No Supabase REST or Postgres connection was tested. Check environment variables.'
    );
  }
}

