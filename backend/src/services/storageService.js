import crypto from 'crypto';
import {
  supabase,
  hasSupabaseRestClient,
  profileBucket,
  supabaseUrl
} from './supabaseClient.js';

const DEFAULT_MAX_PROFILE_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
const DEFAULT_SIGNED_URL_TTL_SECONDS = parseInt(
  process.env.SUPABASE_PROFILE_IMAGE_SIGNED_URL_TTL_SECONDS || '3600',
  10
);
const MAX_PROFILE_IMAGE_BYTES = Number.isFinite(
  Number(process.env.SUPABASE_PROFILE_IMAGE_MAX_BYTES)
)
  ? Number(process.env.SUPABASE_PROFILE_IMAGE_MAX_BYTES)
  : DEFAULT_MAX_PROFILE_IMAGE_BYTES;

const ALLOWED_IMAGE_MIME_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
]);

const DATA_URL_REGEX =
  /^data:(?<mime>[^;]+);base64,(?<data>[a-z0-9+/]+=*)$/i;

function ensureStorageClient() {
  if (!hasSupabaseRestClient || !supabase) {
    const error = new Error(
      'Supabase storage client is not configured. Check SUPABASE_URL and SUPABASE keys.'
    );
    error.status = 500;
    throw error;
  }

  if (!profileBucket) {
    const error = new Error(
      'Profile bucket name is not configured. Set SUPABASE_PROFILE_BUCKET.'
    );
    error.status = 500;
    throw error;
  }
}

function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') {
    return null;
  }

  const trimmed = dataUrl.trim();
  const match = DATA_URL_REGEX.exec(trimmed);

  if (!match?.groups?.mime || !match?.groups?.data) {
    return null;
  }

  const mimeType = match.groups.mime.toLowerCase();
  const buffer = Buffer.from(match.groups.data, 'base64');
  return { mimeType, buffer };
}

function sanitizeUserSegment(userId) {
  const fallback = 'user';
  if (!userId) return fallback;
  const stringified = String(userId);
  const cleaned = stringified.replace(/[^a-z0-9-_]/gi, '').toLowerCase();
  return cleaned.length > 0 ? cleaned : fallback;
}

function inferExtension(mimeType, fileName) {
  if (ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return ALLOWED_IMAGE_MIME_TYPES.get(mimeType);
  }

  if (fileName) {
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (ext && Array.from(ALLOWED_IMAGE_MIME_TYPES.values()).includes(ext)) {
      return ext;
    }
  }

  return 'bin';
}

function randomIdentifier() {
  const timestampPart = Date.now().toString(36);
  const remainingLength = Math.max(0, 16 - timestampPart.length);
  const randomPart = remainingLength
    ? crypto
        .randomBytes(Math.ceil(remainingLength / 2))
        .toString('hex')
        .slice(0, remainingLength)
    : '';
  return `${timestampPart}${randomPart}`.slice(0, 16);
}

export async function uploadProfileImage({ dataUrl, fileName, userId }) {
  ensureStorageClient();

  if (!dataUrl) {
    const error = new Error('Missing profile image data.');
    error.status = 400;
    throw error;
  }

  const parsed = parseDataUrl(dataUrl);

  if (!parsed) {
    const error = new Error(
      'Invalid image format. Expected a data URL (base64-encoded image).'
    );
    error.status = 400;
    throw error;
  }

  const { mimeType, buffer } = parsed;

  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    const error = new Error(
      'Unsupported image type. Please upload PNG, JPEG, GIF, or WebP files.'
    );
    error.status = 415;
    throw error;
  }

  if (buffer.length > MAX_PROFILE_IMAGE_BYTES) {
    const error = new Error(
      `Profile image is too large. Maximum allowed size is ${
        Math.floor(MAX_PROFILE_IMAGE_BYTES / (1024 * 1024)) || 1
      } MB.`
    );
    error.status = 413;
    throw error;
  }

  const extension = inferExtension(mimeType, fileName);
  const ownerSegment = sanitizeUserSegment(userId);
  const objectName = `${ownerSegment}/${randomIdentifier()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from(profileBucket)
    .upload(objectName, buffer, {
      contentType: mimeType,
      upsert: true,
    });

  if (uploadError) {
    uploadError.status = uploadError.status || 502;
    throw uploadError;
  }

  return {
    path: objectName,
    mimeType,
    size: buffer.length,
  };
}

export async function getProfileImageUrl(reference, options = {}) {
  if (!reference) {
    return null;
  }

  if (typeof reference === 'string' && /^https?:\/\//i.test(reference)) {
    return reference;
  }

  if (!hasSupabaseRestClient || !supabase || !profileBucket) {
    return null;
  }

  const normalizedReference = reference.replace(/^\/+/, '');
  const expiresInSeconds = Number.isFinite(options.expiresInSeconds)
    ? options.expiresInSeconds
    : DEFAULT_SIGNED_URL_TTL_SECONDS;

  try {
    const { data, error } = await supabase.storage
      .from(profileBucket)
      .createSignedUrl(normalizedReference, expiresInSeconds);

    if (!error && data?.signedUrl) {
      return data.signedUrl;
    }
  } catch (error) {
    // Fallback to public URL check below.
  }

  const { data: publicData } = supabase.storage
    .from(profileBucket)
    .getPublicUrl(normalizedReference);

  return publicData?.publicUrl ?? null;
}

export async function testProfileBucketAccess() {
  if (!hasSupabaseRestClient || !supabase) {
    return {
      ok: false,
      reason: 'Supabase client not configured for storage access.',
    };
  }

  if (!profileBucket) {
    return {
      ok: false,
      reason: 'No profile bucket name provided.',
    };
  }

  try {
    const { data, error } = await supabase.storage
      .from(profileBucket)
      .list('', { limit: 1 });

    if (error) {
      throw error;
    }

    return {
      ok: true,
      sampleCount: Array.isArray(data) ? data.length : 0,
      bucket: profileBucket,
      projectUrl: supabaseUrl,
    };
  } catch (error) {
    return {
      ok: false,
      reason: error.message,
      bucket: profileBucket,
      projectUrl: supabaseUrl,
    };
  }
}


