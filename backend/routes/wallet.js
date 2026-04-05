import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { query } from '../db/connection.js';

const router = Router();

// All wallet routes require authentication
router.use(authMiddleware);

/**
 * GET /api/wallet/balance
 * Get current wallet balance
 */
router.get('/balance', async (req, res) => {
  try {
    const result = await query(
      `SELECT wallet_id, balance, currency, status FROM wallets WHERE user_id = $1`,
      [req.user.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Wallet not found' });
    }

    const wallet = result.rows[0];
    res.json({
      walletId: wallet.wallet_id,
      balance: parseFloat(wallet.balance),
      currency: wallet.currency,
      status: wallet.status,
    });
  } catch (err) {
    console.error('Balance error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/wallet/profile
 * Get user profile and wallet info
 */
router.get('/profile', async (req, res) => {
  try {
    res.json({
      userId: req.user.userId,
      email: req.user.email,
      phone: req.user.phone,
      firstName: req.user.firstName,
      lastName: req.user.lastName,
      wallet: {
        walletId: req.user.walletId,
        balance: req.user.balance,
        currency: req.user.currency,
        status: req.user.walletStatus,
      },
    });
  } catch (err) {
    console.error('Profile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
