import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, withTransaction, getQueryRunner } from '../db/index.js';
import { authenticateToken } from '../middleware/auth.js';
import { createOtpChallenge, verifyOtpChallenge } from '../services/otpService.js';
import { sendOtpEmail } from '../services/emailOtpSender.js';
import {
  uploadProfileImage,
  getProfileImageUrl
} from '../services/storageService.js';

const router = express.Router();

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function createPlaceholderUsername(email) {
  const emailBase = email
    .split('@')[0]
    ?.replace(/[^a-zA-Z0-9_]/g, '')
    ?.toLowerCase()
    ?.slice(0, 20);
  const base = emailBase && emailBase.length >= 3 ? emailBase : 'player';
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return `pending_${base}_${randomSuffix}`;
}

async function usernameExists(username, emailToIgnore) {
  const loginConflict = await query(
    `
      SELECT email_id AS "emailId"
      FROM login
      WHERE username = $1
      LIMIT 1
    `,
    [username]
  );

  if (
    loginConflict.rowCount > 0 &&
    (!emailToIgnore || loginConflict.rows[0].emailId !== emailToIgnore)
  ) {
    return true;
  }

  const registerConflict = await query(
    `
      SELECT email_id AS "emailId"
      FROM register
      WHERE username = $1
        AND username IS NOT NULL
        AND email_id <> $2
      LIMIT 1
    `,
    [username, emailToIgnore ?? '']
  );

  return registerConflict.rowCount > 0;
}

async function ensureUsernameAvailability(username, client, emailToIgnore) {
  const runner = getQueryRunner(client);

  const loginConflict = await runner.query(
    `
      SELECT email_id AS "emailId"
      FROM login
      WHERE username = $1
      LIMIT 1
    `,
    [username]
  );

  if (
    loginConflict.rowCount > 0 &&
    (!emailToIgnore || loginConflict.rows[0].emailId !== emailToIgnore)
  ) {
    throw httpError(409, 'Username already in use. Please choose another.');
  }

  const registerConflict = await runner.query(
    `
      SELECT email_id AS "emailId"
      FROM register
      WHERE username = $1
        AND username IS NOT NULL
        AND email_id <> $2
      LIMIT 1
    `,
    [username, emailToIgnore ?? '']
  );

  if (registerConflict.rowCount > 0) {
    throw httpError(409, 'Username already in use. Please choose another.');
  }
}

async function generateUsernameSuggestion(baseUsername, emailToIgnore) {
  const sanitized =
    baseUsername
      ?.toLowerCase()
      ?.replace(/[^a-z0-9_]/g, '')
      ?.slice(0, 20) || 'player';

  let candidate = sanitized.length >= 3 ? sanitized : `player_${sanitized}`;
  let attempt = 1;

  while (attempt < 25) {
    // eslint-disable-next-line no-await-in-loop
    const exists = await usernameExists(candidate, emailToIgnore);
    if (!exists) {
      return candidate;
    }
    candidate = `${sanitized}${attempt}`;
    attempt += 1;
  }

  return `${sanitized}_${Math.random().toString(36).slice(2, 6)}`;
}

router.post('/register/check-username', async (req, res, next) => {
  try {
    const { username, email } = req.body;

    if (!username || username.trim().length < 3) {
      return res
        .status(400)
        .json({ error: 'Username must be at least 3 characters.' });
    }

    const normalizedUsername = username.trim();
    const emailToIgnore = email?.trim()?.toLowerCase() || undefined;

    const exists = await usernameExists(normalizedUsername, emailToIgnore);

    if (!exists) {
      return res.json({ available: true });
    }

    const suggestion = await generateUsernameSuggestion(
      normalizedUsername,
      emailToIgnore
    );

    res.json({ available: false, suggestion });
  } catch (error) {
    next(error);
  }
});

// Save step 1 data (contact info) - independent save
router.post('/register/save-step1', async (req, res, next) => {
  try {
    const { name, phoneNumber, email } = req.body;

    if (!name || !email) {
      return res
        .status(400)
        .json({ error: 'Full name and email are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();
    const sanitizedPhone = phoneNumber?.trim() || null;

    await withTransaction(async (client) => {
      const runner = getQueryRunner(client);

      const existingLoginResult = await runner.query(
        `
          SELECT id
          FROM login
          WHERE email_id = $1
          FOR UPDATE
        `,
        [normalizedEmail]
      );

      if (existingLoginResult.rowCount > 0) {
        throw httpError(409, 'Email already registered.');
      }

      const registerResult = await runner.query(
        `
          SELECT id
          FROM register
          WHERE email_id = $1
          FOR UPDATE
        `,
        [normalizedEmail]
      );

      const registerRow = registerResult.rows[0];

      if (registerRow) {
        await runner.query(
          `
            UPDATE register
            SET name = $1,
                phone_number = $2,
                updated_at = NOW()
            WHERE id = $3
          `,
          [trimmedName, sanitizedPhone, registerRow.id]
        );
      } else {
        await runner.query(
          `
            INSERT INTO register (
              name,
              phone_number,
              email_id,
              is_email_verified
            )
            VALUES ($1, $2, $3, FALSE)
          `,
          [trimmedName, sanitizedPhone, normalizedEmail]
        );
      }
    });

    res.json({
      success: true,
      message: 'Contact information saved successfully.',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/register/request-otp', async (req, res, next) => {
  try {
    const { name, phoneNumber, email } = req.body;

    if (!name || !email) {
      return res
        .status(400)
        .json({ error: 'Full name and email are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();
    const sanitizedPhone = phoneNumber?.trim() || null;

    const { otpPayload, skipOtp } = await withTransaction(async (client) => {
      const runner = getQueryRunner(client);

      const existingLoginResult = await runner.query(
        `
          SELECT id
          FROM login
          WHERE email_id = $1
          FOR UPDATE
        `,
        [normalizedEmail]
      );

      const existingLogin = existingLoginResult.rows[0];

      if (existingLogin) {
        throw httpError(409, 'Email already registered.');
      }

      const registerResult = await runner.query(
        `
          SELECT id,
                 is_email_verified AS "isEmailVerified"
          FROM register
          WHERE email_id = $1
          FOR UPDATE
        `,
        [normalizedEmail]
      );

      const registerRow = registerResult.rows[0];

      if (registerRow?.isEmailVerified) {
        return { skipOtp: true };
      }

      if (registerRow) {
        await runner.query(
          `
            UPDATE register
            SET name = $1,
                phone_number = $2,
                updated_at = NOW()
            WHERE id = $3
          `,
          [trimmedName, sanitizedPhone, registerRow.id]
        );
      } else {
        await runner.query(
          `
            INSERT INTO register (
              name,
              phone_number,
              email_id,
              is_email_verified
            )
            VALUES ($1, $2, $3, FALSE)
          `,
          [trimmedName, sanitizedPhone, normalizedEmail]
        );
      }

      const otpPayload = await createOtpChallenge(
        {
          email: normalizedEmail,
          purpose: 'REGISTER',
        },
        { client }
      );

      return { otpPayload, skipOtp: false };
    });

    if (skipOtp) {
      return res.json({
        alreadyVerified: true,
        message: 'Email already verified. Continue with your registration.',
      });
    }

    try {
      await sendOtpEmail(normalizedEmail, otpPayload.otp);
    } catch (error) {
      await query(
        `
          DELETE FROM otp_requests
          WHERE id = $1
        `,
        [otpPayload.requestId]
      ).catch(() => {});
      throw error;
    }

    res.json({
      requestId: otpPayload.requestId,
      expiresAt: otpPayload.expiresAt,
      message: 'OTP sent. Please check your email to continue registration.',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/register/confirm-email', async (req, res, next) => {
  try {
    const { requestId, otp } = req.body;

    if (!requestId || !otp) {
      return res
        .status(400)
        .json({ error: 'Request ID and OTP are required for verification.' });
    }

    const verification = await verifyOtpChallenge({
      requestId,
      otp,
      expectedPurpose: 'REGISTER',
    });

    if (verification.loginId) {
      throw httpError(
        409,
        'This verification link has already been used. Please log in.'
      );
    }

    const { email } = verification;

    const { alreadyVerified } = await withTransaction(async (client) => {
      const runner = getQueryRunner(client);

      const registerResult = await runner.query(
        `
          SELECT id,
                 is_email_verified AS "isEmailVerified"
          FROM register
          WHERE email_id = $1
          FOR UPDATE
        `,
        [email]
      );

      const registerRow = registerResult.rows[0];

      if (!registerRow) {
        throw httpError(
          404,
          'We could not find your registration details. Please start over.'
        );
      }

      if (registerRow.isEmailVerified) {
        return { alreadyVerified: true };
      }

      await runner.query(
        `
          UPDATE register
          SET is_email_verified = TRUE,
              updated_at = NOW()
          WHERE id = $1
        `,
        [registerRow.id]
      );

      return { alreadyVerified: false };
    });

    res.json({
      emailVerified: true,
      alreadyVerified,
      email,
      message: alreadyVerified
        ? 'Email was already verified. Continue your registration.'
        : 'Email verified successfully. Continue your registration.',
    });
  } catch (error) {
    next(error);
  }
});

// Save step 2 data (credentials) - independent save
router.post('/register/save-step2', async (req, res, next) => {
  try {
    const { email, username, password, profileImage } = req.body;

    if (!email || !username || !password) {
      return res.status(400).json({
        error: 'Email, username, and password are required.',
      });
    }

    if (username.trim().length < 3) {
      return res
        .status(400)
        .json({ error: 'Username must be at least 3 characters.' });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim();
    const normalizedProfileImage =
      profileImage && typeof profileImage === 'object' ? profileImage : null;

    await withTransaction(async (client) => {
      const runner = getQueryRunner(client);

      const registerResult = await runner.query(
        `
          SELECT id,
                 is_email_verified AS "isEmailVerified"
          FROM register
          WHERE email_id = $1
          FOR UPDATE
        `,
        [normalizedEmail]
      );

      const registerRow = registerResult.rows[0];

      if (!registerRow) {
        throw httpError(
          404,
          'We could not find your registration details. Please complete step 1 first.'
        );
      }

      if (!registerRow.isEmailVerified) {
        throw httpError(
          400,
          'Email must be verified before setting credentials. Please complete step 1.'
        );
      }

      await ensureUsernameAvailability(
        normalizedUsername,
        client,
        registerRow.emailId
      );

      // Hash password for storage (will be used in step 3)
      // Note: Currently password is passed through frontend state to step 3
      // In production, consider adding a password_hash field to register table
      const hashedPassword = await bcrypt.hash(password, 10);

      let storedProfileImageReference = null;

      if (normalizedProfileImage?.dataUrl) {
        // For step 2, we'll store it temporarily or skip upload until final step
        // For now, we'll just update the username
        storedProfileImageReference = null;
      }

      await runner.query(
        `
          UPDATE register
          SET username = $1,
              updated_at = NOW()
          WHERE id = $2
        `,
        [normalizedUsername, registerRow.id]
      );

      // Password hash is computed but not stored in register table
      // It will be passed through frontend state and used in step 3
      // The hashedPassword variable is available if needed for future enhancement
    });

    res.json({
      success: true,
      message: 'Credentials saved successfully.',
    });
  } catch (error) {
    next(error);
  }
});

// Save step 3 data (profile) - independent save
router.post('/register/save-step3', async (req, res, next) => {
  try {
    const { email, chessComId, profileImage, acceptTerms } = req.body;

    if (!email || !chessComId) {
      return res.status(400).json({
        error: 'Email and chess.com ID are required.',
      });
    }

    if (!acceptTerms) {
      return res
        .status(400)
        .json({ error: 'You must accept the terms and conditions.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedChessId = chessComId.trim();
    const normalizedProfileImage =
      profileImage && typeof profileImage === 'object' ? profileImage : null;

    await withTransaction(async (client) => {
      const runner = getQueryRunner(client);

      const registerResult = await runner.query(
        `
          SELECT id,
                 username,
                 is_email_verified AS "isEmailVerified"
          FROM register
          WHERE email_id = $1
          FOR UPDATE
        `,
        [normalizedEmail]
      );

      const registerRow = registerResult.rows[0];

      if (!registerRow) {
        throw httpError(
          404,
          'We could not find your registration details. Please complete previous steps first.'
        );
      }

      if (!registerRow.isEmailVerified) {
        throw httpError(
          400,
          'Email must be verified. Please complete step 1.'
        );
      }

      let storedProfileImageReference = null;

      if (normalizedProfileImage?.dataUrl) {
        // We'll upload the image when creating the final account
        storedProfileImageReference = null;
      }

      await runner.query(
        `
          UPDATE register
          SET chess_com_id = $1,
              profile_image_url = $2,
              updated_at = NOW()
          WHERE id = $3
        `,
        [normalizedChessId, storedProfileImageReference, registerRow.id]
      );
    });

    res.json({
      success: true,
      message: 'Profile information saved successfully.',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/register/verify-otp', async (req, res, next) => {
  try {
    const {
      requestId,
      otp,
      username,
      password,
      chessComId,
      profileImageUrl,
      profileImage,
      acceptTerms,
      skipOtp,
      email,
    } = req.body;

    const skipOtpFlow = Boolean(skipOtp);

    if (
      (!skipOtpFlow && (!requestId || !otp)) ||
      !username ||
      !password ||
      !chessComId
    ) {
      return res.status(400).json({
        error:
          'Required registration details are missing. Please provide the OTP or mark skipOtp with verified email.',
      });
    }

    if (!acceptTerms) {
      return res
        .status(400)
        .json({ error: 'You must accept the terms and conditions.' });
    }

    if (username.trim().length < 3) {
      return res
        .status(400)
        .json({ error: 'Username must be at least 3 characters.' });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 6 characters.' });
    }

    const normalizedUsername = username.trim();
    const normalizedChessId = chessComId.trim();
    const sanitizedProfileUrl = profileImageUrl?.trim() || null;
    const normalizedProfileImage =
      profileImage && typeof profileImage === 'object' ? profileImage : null;

    let emailToProcess = email?.trim()?.toLowerCase() || null;

    if (!skipOtpFlow) {
      const verification = await verifyOtpChallenge({
        requestId,
        otp,
        expectedPurpose: 'REGISTER',
      });

      if (verification.loginId) {
        throw httpError(
          409,
          'This verification link has already been used. Please log in.'
        );
      }

      emailToProcess = verification.email;
    } else if (!emailToProcess) {
      return res.status(400).json({
        error: 'Email address is required when skipping OTP verification.',
      });
    }

    const { loginRecord, profile } = await withTransaction(async (client) => {
      const runner = getQueryRunner(client);

      const registerResult = await runner.query(
        `
          SELECT id,
                 username,
                 name,
                 phone_number AS "phoneNumber",
                 email_id AS "emailId",
                 chess_com_id AS "chessComId",
                 profile_image_url AS "profileImageUrl",
                 is_email_verified AS "isEmailVerified"
          FROM register
          WHERE email_id = $1
          FOR UPDATE
        `,
        [emailToProcess]
      );

      const registerRow = registerResult.rows[0];

      if (!registerRow) {
        throw httpError(
          404,
          'We could not find your registration details. Please start over.'
        );
      }

      if (skipOtpFlow && !registerRow.isEmailVerified) {
        throw httpError(
          400,
          'Email has not been verified yet. Please request a new OTP.'
        );
      }

      await ensureUsernameAvailability(
        normalizedUsername,
        client,
        registerRow.emailId
      );

      const existingLoginResult = await runner.query(
        `
          SELECT id
          FROM login
          WHERE email_id = $1
          FOR UPDATE
        `,
        [registerRow.emailId]
      );

      if (existingLoginResult.rowCount > 0) {
        throw httpError(409, 'Email already registered. Please log in.');
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const insertResult = await runner.query(
        `
          INSERT INTO login (username, email_id, password, role)
          VALUES ($1, $2, $3, $4)
          RETURNING id,
                    email_id AS "emailId",
                    username,
                    role,
                    created_at AS "createdAt",
                    updated_at AS "updatedAt"
        `,
        [normalizedUsername, registerRow.emailId, hashedPassword, 'user']
      );

      const loginRow = insertResult.rows[0];

      let storedProfileImageReference = sanitizedProfileUrl;

      if (normalizedProfileImage?.dataUrl) {
        const uploadedImage = await uploadProfileImage({
          dataUrl: normalizedProfileImage.dataUrl,
          fileName: normalizedProfileImage.fileName,
          userId: loginRow.id,
        });
        storedProfileImageReference =
          uploadedImage.path ?? storedProfileImageReference;
      }

      const updatedRegisterResult = await runner.query(
        `
          UPDATE register
          SET username = $1,
              chess_com_id = $2,
              profile_image_url = $3,
              is_email_verified = TRUE,
              updated_at = NOW()
          WHERE id = $4
          RETURNING name,
                    phone_number AS "phoneNumber",
                    chess_com_id AS "chessComId",
                    profile_image_url AS "profileImageUrl"
        `,
        [
          normalizedUsername,
          normalizedChessId,
          storedProfileImageReference,
          registerRow.id,
        ]
      );

      if (!skipOtpFlow) {
        await runner.query(
          `
            UPDATE otp_requests
            SET login_id = $1
            WHERE id = $2
          `,
          [loginRow.id, requestId]
        );
      }

      return {
        loginRecord: loginRow,
        profile: updatedRegisterResult.rows[0],
      };
    });

    const resolvedProfileImageUrl = await getProfileImageUrl(
      profile.profileImageUrl
    );

    const accessToken = generateAccessToken(loginRecord);
    const refreshToken = await generateRefreshToken(loginRecord.id);

    res.status(201).json({
      user: {
        id: loginRecord.id,
        email: loginRecord.emailId,
        username: loginRecord.username,
        name: profile.name,
        phoneNumber: profile.phoneNumber,
        chessComId: profile.chessComId,
        profileImageUrl: resolvedProfileImageUrl,
        profileImagePath: profile.profileImageUrl,
        role: loginRecord.role,
        createdAt: loginRecord.createdAt,
      },
      token: accessToken,
      refreshToken,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return res
        .status(400)
        .json({ error: 'Username or email and password are required.' });
    }

    const trimmedIdentifier = identifier.trim();
    const isEmail = trimmedIdentifier.includes('@');
    const lookupValue = trimmedIdentifier.toLowerCase();

    const loginResult = await query(
      `
        SELECT l.id,
               l.email_id AS "emailId",
               l.username,
               l.role,
               l.password,
               l.created_at AS "createdAt",
               r.name,
               r.phone_number AS "phoneNumber",
               r.chess_com_id AS "chessComId",
               r.profile_image_url AS "profileImageUrl"
        FROM login l
        LEFT JOIN register r ON r.email_id = l.email_id
        WHERE ${isEmail ? 'LOWER(l.email_id) = $1' : 'LOWER(l.username) = $1'}
      `,
      [lookupValue]
    );

    const loginRecord = loginResult.rows[0];

    if (!loginRecord || loginRecord.role !== 'user') {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const isValidPassword = await bcrypt.compare(password, loginRecord.password);

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const resolvedProfileImageUrl = await getProfileImageUrl(
      loginRecord.profileImageUrl
    );

    const accessToken = generateAccessToken(loginRecord);
    const refreshToken = await generateRefreshToken(loginRecord.id);

    res.json({
      user: {
        id: loginRecord.id,
        email: loginRecord.emailId,
        username: loginRecord.username,
        name: loginRecord.name,
        phoneNumber: loginRecord.phoneNumber,
        chessComId: loginRecord.chessComId,
        profileImageUrl: resolvedProfileImageUrl,
        profileImagePath: loginRecord.profileImageUrl,
        role: loginRecord.role,
        createdAt: loginRecord.createdAt,
      },
      token: accessToken,
      refreshToken,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/login/request-otp', (_req, res) => {
  res.status(410).json({
    error:
      'One-time-password login has been removed. Please use POST /login with username/email and password.',
  });
});

router.post('/login/verify-otp', (_req, res) => {
  res.status(410).json({
    error:
      'One-time-password login has been removed. Please use POST /login with username/email and password.',
  });
});

router.post('/password/request-otp', async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    const normalizedEmail = email.toLowerCase();

    const loginResult = await query(
      `
        SELECT id,
               email_id AS "emailId",
               role
        FROM login
        WHERE email_id = $1
      `,
      [normalizedEmail]
    );

    const loginRecord = loginResult.rows[0];

    if (!loginRecord || loginRecord.role !== 'user') {
      return res
        .status(404)
        .json({ error: 'No account found with that email address.' });
    }

    const { requestId, otp, expiresAt } = await createOtpChallenge(
      {
        email: normalizedEmail,
        purpose: 'RESET_PASSWORD',
        loginId: loginRecord.id,
      }
    );

    try {
      await sendOtpEmail(normalizedEmail, otp);
    } catch (error) {
      await query(
        `
          DELETE FROM otp_requests
          WHERE id = $1
        `,
        [requestId]
      ).catch(() => {});
      throw error;
    }

    res.json({
      requestId,
      expiresAt,
      message: 'OTP sent. Please check your email to reset your password.',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/password/reset', async (req, res, next) => {
  try {
    const { requestId, otp, newPassword } = req.body;

    if (!requestId || !otp || !newPassword) {
      return res
        .status(400)
        .json({ error: 'Request ID, OTP, and new password are required.' });
    }

    if (newPassword.length < 6) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 6 characters.' });
    }

    const verification = await verifyOtpChallenge({
      requestId,
      otp,
      expectedPurpose: 'RESET_PASSWORD',
    });

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await withTransaction(async (client) => {
      const runner = getQueryRunner(client);
      const identifier = verification.loginId ?? verification.email;
      const identifierColumn = verification.loginId ? 'id' : 'email_id';

      const lookupResult = await runner.query(
        `
          SELECT id
          FROM login
          WHERE ${identifierColumn} = $1
          FOR UPDATE
        `,
        [identifier]
      );

      const loginRecord = lookupResult.rows[0];

      if (!loginRecord) {
        throw httpError(404, 'User not found.');
      }

      await runner.query(
        `
          UPDATE login
          SET password = $1,
              updated_at = NOW()
          WHERE id = $2
        `,
        [hashedPassword, loginRecord.id]
      );

      await runner.query(
        `
          DELETE FROM refresh_tokens
          WHERE login_id = $1
        `,
        [loginRecord.id]
      );
    });

    res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    next(error);
  }
});

// Delete incomplete registration by email (when user restarts)
router.post('/register/delete-incomplete', async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const result = await query(
      `
        DELETE FROM register
        WHERE email_id = $1
          AND id NOT IN (
            SELECT DISTINCT r.id
            FROM register r
            INNER JOIN login l ON l.email_id = r.email_id
            WHERE r.email_id = $1
          )
      `,
      [normalizedEmail]
    );

    res.json({
      success: true,
      deletedCount: result.rowCount,
      message: `Deleted ${result.rowCount} incomplete registration(s).`,
    });
  } catch (error) {
    next(error);
  }
});

// Cleanup incomplete registrations older than 10 minutes
router.post('/register/cleanup', async (req, res, next) => {
  try {
    const result = await query(
      `
        DELETE FROM register
        WHERE id IN (
          SELECT r.id
          FROM register r
          LEFT JOIN login l ON l.email_id = r.email_id
          WHERE l.id IS NULL
            AND r.updated_at < NOW() - INTERVAL '10 minutes'
        )
      `
    );

    res.json({
      success: true,
      deletedCount: result.rowCount,
      message: `Cleaned up ${result.rowCount} incomplete registration(s).`,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/register', (_req, res) => {
  res.status(410).json({
    error:
      'This endpoint has been replaced. Please use /register/request-otp and /register/verify-otp.',
  });
});

// Refresh token
router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({ error: 'Refresh token is required.' });
    }

    const tokenResult = await query(
      `
        SELECT rt.id            AS "tokenId",
               rt.token         AS "token",
               rt.expires_at    AS "expiresAt",
               rt.login_id      AS "loginId",
               l.id             AS "userId",
               l.email_id       AS "emailId",
               l.username       AS "username",
               l.role           AS "role",
               l.created_at     AS "createdAt"
        FROM refresh_tokens rt
        JOIN login l ON l.id = rt.login_id
        WHERE rt.token = $1
      `,
      [refreshToken]
    );

    const tokenRecord = tokenResult.rows[0];

    if (!tokenRecord) {
      return res.status(403).json({ error: 'Invalid refresh token.' });
    }

    if (tokenRecord.expiresAt < new Date()) {
      await query(
        `
          DELETE FROM refresh_tokens
          WHERE id = $1
        `,
        [tokenRecord.tokenId]
      );
      return res.status(403).json({ error: 'Refresh token expired.' });
    }

    const accessToken = generateAccessToken({
      id: tokenRecord.userId,
      emailId: tokenRecord.emailId,
      username: tokenRecord.username,
    });

    res.json({ token: accessToken });
  } catch (error) {
    next(error);
  }
});

// Logout
router.post('/logout', authenticateToken, async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      await query(
        `
          DELETE FROM refresh_tokens
          WHERE token = $1
        `,
        [refreshToken]
      );
    }

    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
});

// Get current user
router.get('/me', authenticateToken, async (req, res, next) => {
  try {
    const userResult = await query(
      `
        SELECT l.id,
               l.email_id AS "emailId",
               l.username,
               l.role,
               l.created_at AS "createdAt",
               l.updated_at AS "updatedAt",
               r.name,
               r.phone_number AS "phoneNumber",
               r.chess_com_id AS "chessComId",
               r.profile_image_url AS "profileImageUrl"
        FROM login l
        LEFT JOIN register r ON r.email_id = l.email_id
        WHERE l.id = $1
      `,
      [req.user.id]
    );

    const user = userResult.rows[0];

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const resolvedProfileImageUrl = await getProfileImageUrl(
      user.profileImageUrl
    );

    res.json({
      user: {
        id: user.id,
        email: user.emailId,
        username: user.username,
        name: user.name,
        phoneNumber: user.phoneNumber,
        chessComId: user.chessComId,
        profileImageUrl: resolvedProfileImageUrl,
        profileImagePath: user.profileImageUrl,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Helper functions
function generateAccessToken(user) {
  return jwt.sign(
    { id: user.id, email: user.emailId, username: user.username },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || '15m' }
  );
}

async function generateRefreshToken(loginId, options = {}) {
  const refreshTokenDays = parseInt(process.env.REFRESH_TOKEN_EXPIRES_IN_DAYS || '30', 10);
  const refreshTokenExpiresIn = `${refreshTokenDays}d`;

  const token = jwt.sign(
    { userId: loginId },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: refreshTokenExpiresIn }
  );

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + refreshTokenDays);

  const runner = getQueryRunner(options.client);

  await runner.query(
    `
      INSERT INTO refresh_tokens (token, login_id, expires_at)
      VALUES ($1, $2, $3)
    `,
    [token, loginId, expiresAt]
  );

  return token;
}

export default router;

