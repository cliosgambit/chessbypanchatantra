import 'dotenv/config';
import crypto from 'crypto';
import {
  supabase,
  hasSupabaseRestClient,
  profileBucket,
  supabaseUrl,
} from '../src/services/supabaseClient.js';

const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABAgEAffwP0gAAAABJRU5ErkJggg==';

async function uploadSampleImage() {
  if (!hasSupabaseRestClient || !supabase) {
    throw new Error(
      'Supabase client is not configured. Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }

  if (!profileBucket) {
    throw new Error(
      'Profile bucket name is missing. Set SUPABASE_PROFILE_BUCKET in your environment.'
    );
  }

  const buffer = Buffer.from(SAMPLE_PNG_BASE64, 'base64');
  const timestampPart = Date.now().toString(36); // base36 keeps it compact
  const randomPartLength = Math.max(0, 16 - timestampPart.length);
  const randomPart = randomPartLength
    ? crypto
        .randomBytes(Math.ceil(randomPartLength / 2))
        .toString('hex')
        .slice(0, randomPartLength)
    : '';
  const objectId = `${timestampPart}${randomPart}`.slice(0, 16);

  const objectName = `test-upload/${objectId}.png`;

  const { error } = await supabase.storage
    .from(profileBucket)
    .upload(objectName, buffer, {
      contentType: 'image/png',
      upsert: false,
    });

  if (error) {
    throw error;
  }

  const { data: signed, error: signedError } = await supabase.storage
    .from(profileBucket)
    .createSignedUrl(objectName, 60 * 60);

  if (signedError) {
    throw signedError;
  }

  console.log('✅ Sample image uploaded successfully!');
  console.log(`Bucket:\t${profileBucket}`);
  console.log(`Object:\t${objectName}`);
  console.log(`Project:\t${supabaseUrl}`);
  console.log(`Signed URL (1h):\n${signed?.signedUrl ?? 'N/A'}`);
}

uploadSampleImage()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Failed to upload sample image:', err.message);
    process.exit(1);
  });


