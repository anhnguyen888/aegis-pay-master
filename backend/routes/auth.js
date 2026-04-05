import { Router } from 'express';
import bcrypt from 'bcrypt';
import { query } from '../db/connection.js';
import { generateToken } from '../middleware/auth.js';

const router = Router();

/**
 * POST /api/auth/login
 * Login with email/phone and password
 */
router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({ error: 'identifier and password are required' });
    }

    const result = await query(
      `SELECT user_id, email, phone, first_name, last_name, password_hash, status
       FROM users
       WHERE email = $1 OR phone = $1`,
      [identifier]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];
    if (user.status !== 'active') {
      return res.status(403).json({ error: 'Account is not active' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update last_login
    await query(`UPDATE users SET last_login = NOW() WHERE user_id = $1`, [user.user_id]);

    const token = generateToken(user.user_id);

    res.json({
      token,
      user: {
        userId: user.user_id,
        email: user.email,
        phone: user.phone,
        firstName: user.first_name,
        lastName: user.last_name,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/auth/register
 * Register a new user
 */
router.post('/register', async (req, res) => {
  try {
    const { email, phone, firstName, lastName, password } = req.body;

    if (!email || !phone || !firstName || !lastName || !password) {
      return res.status(400).json({ error: 'All fields are required: email, phone, firstName, lastName, password' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    // Check if user exists
    const existing = await query(
      `SELECT user_id FROM users WHERE email = $1 OR phone = $2`,
      [email, phone]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Email or phone already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // Create user
    const userResult = await query(
      `INSERT INTO users (email, phone, first_name, last_name, password_hash)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING user_id, email, phone, first_name, last_name`,
      [email, phone, firstName, lastName, passwordHash]
    );

    const user = userResult.rows[0];

    // Create wallet
    await query(
      `INSERT INTO wallets (user_id, balance, currency) VALUES ($1, 0, 'VND')`,
      [user.user_id]
    );

    const token = generateToken(user.user_id);

    res.status(201).json({
      token,
      user: {
        userId: user.user_id,
        email: user.email,
        phone: user.phone,
        firstName: user.first_name,
        lastName: user.last_name,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/auth/dev-login
 * DEV ONLY: Login as seed user without password
 */
router.post('/dev-login', async (req, res) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      return res.status(404).json({ error: 'Not found' });
    }

    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const result = await query(
      `SELECT user_id, email, phone, first_name, last_name FROM users WHERE user_id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = result.rows[0];
    const token = generateToken(user.user_id);

    res.json({
      token,
      user: {
        userId: user.user_id,
        email: user.email,
        phone: user.phone,
        firstName: user.first_name,
        lastName: user.last_name,
      },
    });
  } catch (err) {
    console.error('Dev login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
