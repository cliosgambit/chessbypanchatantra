import express from 'express';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// All routes in this file require authentication
router.use(authenticateToken);

// Example protected route
router.get('/example', (req, res) => {
  res.json({
    message: 'This is a protected route',
    user: req.user,
    timestamp: new Date().toISOString()
  });
});

// Get user profile (example)
router.get('/profile', (req, res) => {
  res.json({
    message: 'User profile endpoint',
    user: req.user
  });
});

export default router;

