import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { createOTP, verifyOTP } from '../services/otp.service.js';
import {
  lookupRecipient,
  initiateTransfer,
  executeTransfer,
  getTransactionHistory,
  getReceiverUserId,
  TransferError,
} from '../services/transfer.service.js';

const router = Router();

// All transfer routes require authentication
router.use(authMiddleware);

/**
 * POST /api/transfer/lookup
 * Look up a recipient by phone or email
 */
router.post('/lookup', async (req, res) => {
  try {
    const { identifier } = req.body;
    if (!identifier) {
      return res.status(400).json({ error: 'identifier (phone or email) is required' });
    }

    const recipient = await lookupRecipient(identifier);
    if (!recipient) {
      return res.status(404).json({ error: 'Recipient not found' });
    }

    if (recipient.userId === req.user.userId) {
      return res.status(400).json({ error: 'Cannot transfer to yourself' });
    }

    res.json({
      user: {
        name: `${recipient.firstName} ${recipient.lastName}`,
        maskedPhone: recipient.maskedPhone,
        maskedEmail: recipient.maskedEmail,
      },
    });
  } catch (err) {
    console.error('Lookup error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/transfer/initiate
 * Create a pending transfer and generate OTP
 */
router.post('/initiate', async (req, res) => {
  try {
    const { receiverIdentifier, amount, description } = req.body;

    if (!receiverIdentifier) {
      return res.status(400).json({ error: 'receiverIdentifier is required' });
    }
    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return res.status(400).json({ error: 'Valid amount is required' });
    }

    const transaction = await initiateTransfer(
      req.user.userId,
      req.user.walletId,
      receiverIdentifier,
      amount,
      description
    );

    // Generate OTP for verification
    const otp = await createOTP(req.user.userId);

    res.json({
      transactionId: transaction.transactionId,
      referenceCode: transaction.referenceCode,
      amount: transaction.amount,
      receiver: transaction.receiver,
      otpSent: true,
      // DEV MODE: return OTP code in response (remove in production)
      _dev_otp: otp.otpCode,
      _dev_otp_expires: otp.expiresAt,
    });
  } catch (err) {
    if (err instanceof TransferError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('Initiate transfer error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/transfer/verify-otp
 * Verify OTP and execute the transfer
 */
router.post('/verify-otp', async (req, res) => {
  try {
    const { transactionId, otpCode } = req.body;

    if (!transactionId) {
      return res.status(400).json({ error: 'transactionId is required' });
    }
    if (!otpCode) {
      return res.status(400).json({ error: 'otpCode is required' });
    }

    // Verify OTP first
    const otpResult = await verifyOTP(req.user.userId, otpCode);
    if (!otpResult.valid) {
      return res.status(400).json({ error: otpResult.error });
    }

    // Execute the transfer
    const transaction = await executeTransfer(transactionId, req.user.userId);

    // Emit Socket.IO event for real-time notification
    const io = req.app.get('io');
    if (io) {
      const receiverUserId = await getReceiverUserId(transactionId);
      if (receiverUserId) {
        io.to(`user:${receiverUserId}`).emit('transfer:received', {
          transaction,
          message: `You received ${transaction.amount.toLocaleString()} VND from ${transaction.sender.name}`,
        });
      }
      // Notify sender too
      io.to(`user:${req.user.userId}`).emit('transfer:completed', {
        transaction,
        message: `Transfer of ${transaction.amount.toLocaleString()} VND completed`,
      });
    }

    res.json({
      status: 'completed',
      transaction,
    });
  } catch (err) {
    if (err instanceof TransferError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('Verify OTP error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/transfer/history
 * Get transaction history for the authenticated user
 */
router.get('/history', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 50);
    const offset = parseInt(req.query.offset) || 0;

    const transactions = await getTransactionHistory(req.user.walletId, limit, offset);

    res.json({ transactions });
  } catch (err) {
    console.error('History error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
