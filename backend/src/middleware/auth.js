import jwt from 'jsonwebtoken';
import { query } from '../db/index.js';

export const authenticateToken = async (req, res, next) => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({ error: 'Access token required' });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);

    // Optionally verify user still exists
    const userResult = await query(
      `
        SELECT id,
               email_id AS "emailId",
               username,
               role
        FROM login
        WHERE id = $1
      `,
      [decoded.id]
    );

    const user = userResult.rows[0];

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    // Attach user to request object
    req.user = {
      id: user.id,
      email: user.emailId,
      username: user.username,
      role: user.role,
    };
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(403).json({ error: 'Invalid token' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(403).json({ error: 'Token expired' });
    }
    next(error);
  }
};

