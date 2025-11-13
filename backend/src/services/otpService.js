import { getQueryRunner, withTransaction } from '../db/index.js';

const OTP_TTL_MINUTES = parseInt(process.env.OTP_TTL_MINUTES ?? '10', 10);

function generateNumericOtp(length = 6) {
  const min = 10 ** (length - 1);
  const max = 10 ** length - 1;
  return String(Math.floor(Math.random() * (max - min + 1)) + min);
}

export async function createOtpChallenge({ email, purpose, loginId }, options = {}) {
  const normalizedPurpose = purpose.toUpperCase();
  const otpValue = generateNumericOtp();
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  const executor = async (client) => {
    const runner = getQueryRunner(client);

    await runner.query(
      `
        DELETE FROM otp_requests
        WHERE email_id = $1
          AND purpose = $2
          AND consumed_at IS NULL
      `,
      [email, normalizedPurpose]
    );

    const insertResult = await runner.query(
      `
        INSERT INTO otp_requests (email_id, purpose, otp_code, login_id, expires_at)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id
      `,
      [email, normalizedPurpose, otpValue, loginId ?? null, expiresAt]
    );

    return { requestId: insertResult.rows[0].id, otp: otpValue, expiresAt };
  };

  if (options.client) {
    return executor(options.client);
  }

  return withTransaction(executor);
}

export async function verifyOtpChallenge(
  { requestId, otp, expectedPurpose },
  options = {}
) {
  const normalizedPurpose = expectedPurpose.toUpperCase();
  const executor = async (client) => {
    const runner = getQueryRunner(client);
    const result = await runner.query(
      `
        SELECT id,
               email_id   AS "emailId",
               purpose,
               otp_code   AS "otpCode",
               login_id   AS "loginId",
               expires_at AS "expiresAt",
               consumed_at AS "consumedAt"
        FROM otp_requests
        WHERE id = $1
      `,
      [requestId]
    );

    const record = result.rows[0];

    if (!record) {
      throw new Error('OTP request not found. Please request a new code.');
    }

    if (record.purpose !== normalizedPurpose) {
      throw new Error('OTP purpose mismatch.');
    }

    if (record.consumedAt) {
      throw new Error('OTP has already been used. Please request a new code.');
    }

    if (record.expiresAt < new Date()) {
      throw new Error('OTP has expired. Please request a new code.');
    }

    const isMatch =
      typeof record.otpCode === 'string' && record.otpCode.trim() === otp.trim();

    if (!isMatch) {
      throw new Error('Invalid OTP. Please try again.');
    }

    const updateResult = await runner.query(
      `
        UPDATE otp_requests
        SET consumed_at = NOW()
        WHERE id = $1
        RETURNING email_id AS "emailId", login_id AS "loginId"
      `,
      [record.id]
    );

    const updated = updateResult.rows[0];

    return {
      email: updated.emailId,
      loginId: updated.loginId ?? undefined,
    };
  };

  if (options.client) {
    return executor(options.client);
  }

  return withTransaction(executor);
}

