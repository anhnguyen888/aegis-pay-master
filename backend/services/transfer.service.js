import { query, getClient } from '../db/connection.js';
import crypto from 'crypto';

const MIN_TRANSFER_AMOUNT = 1000;       // 1,000 VND
const MAX_TRANSFER_AMOUNT = 50000000;   // 50,000,000 VND

/**
 * Generate a unique reference code (e.g., "AP-20240405-A1B2C3")
 */
function generateReferenceCode() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const random = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `AP-${date}-${random}`;
}

/**
 * Lookup a recipient by email or phone
 */
export async function lookupRecipient(identifier) {
  const result = await query(
    `SELECT u.user_id, u.first_name, u.last_name, u.phone, u.email,
            w.wallet_id, w.status as wallet_status
     FROM users u
     JOIN wallets w ON w.user_id = u.user_id
     WHERE u.email = $1 OR u.phone = $1`,
    [identifier]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const user = result.rows[0];
  return {
    userId: user.user_id,
    firstName: user.first_name,
    lastName: user.last_name,
    maskedPhone: maskPhone(user.phone),
    maskedEmail: maskEmail(user.email),
    walletId: user.wallet_id,
    walletStatus: user.wallet_status,
  };
}

/**
 * Initiate a transfer — create a pending transaction
 */
export async function initiateTransfer(senderUserId, senderWalletId, receiverIdentifier, amount, description) {
  // Validate amount
  if (amount < MIN_TRANSFER_AMOUNT) {
    throw new TransferError(`Minimum transfer amount is ${MIN_TRANSFER_AMOUNT.toLocaleString()} VND`);
  }
  if (amount > MAX_TRANSFER_AMOUNT) {
    throw new TransferError(`Maximum transfer amount is ${MAX_TRANSFER_AMOUNT.toLocaleString()} VND`);
  }

  // Lookup receiver
  const receiver = await lookupRecipient(receiverIdentifier);
  if (!receiver) {
    throw new TransferError('Recipient not found');
  }
  if (receiver.walletStatus !== 'active') {
    throw new TransferError('Recipient wallet is not active');
  }
  if (receiver.userId === senderUserId) {
    throw new TransferError('Cannot transfer to yourself');
  }

  // Check sender balance
  const senderWallet = await query(
    `SELECT balance, status FROM wallets WHERE wallet_id = $1`,
    [senderWalletId]
  );

  if (senderWallet.rows.length === 0 || senderWallet.rows[0].status !== 'active') {
    throw new TransferError('Your wallet is not active');
  }

  const balance = parseFloat(senderWallet.rows[0].balance);
  if (balance < amount) {
    throw new TransferError('Insufficient balance');
  }

  // Create pending transaction
  const referenceCode = generateReferenceCode();
  const result = await query(
    `INSERT INTO transactions (sender_wallet_id, receiver_wallet_id, amount, transaction_type, status, reference_code, description)
     VALUES ($1, $2, $3, 'transfer', 'pending', $4, $5)
     RETURNING transaction_id, reference_code, created_at`,
    [senderWalletId, receiver.walletId, amount, referenceCode, description || null]
  );

  return {
    transactionId: result.rows[0].transaction_id,
    referenceCode: result.rows[0].reference_code,
    amount,
    receiver: {
      name: `${receiver.firstName} ${receiver.lastName}`,
      maskedPhone: receiver.maskedPhone,
    },
    createdAt: result.rows[0].created_at,
  };
}

/**
 * Execute a verified transfer — debit sender, credit receiver atomically
 */
export async function executeTransfer(transactionId, senderUserId) {
  const client = await getClient();

  try {
    await client.query('BEGIN');

    // Lock the transaction row
    const txResult = await client.query(
      `SELECT t.*, sw.user_id as sender_user_id
       FROM transactions t
       JOIN wallets sw ON sw.wallet_id = t.sender_wallet_id
       WHERE t.transaction_id = $1
       FOR UPDATE`,
      [transactionId]
    );

    if (txResult.rows.length === 0) {
      throw new TransferError('Transaction not found');
    }

    const tx = txResult.rows[0];

    if (tx.sender_user_id !== senderUserId) {
      throw new TransferError('Unauthorized');
    }

    if (tx.status !== 'pending') {
      throw new TransferError(`Transaction is already ${tx.status}`);
    }

    const amount = parseFloat(tx.amount);

    // Re-check sender balance with lock
    const senderResult = await client.query(
      `SELECT balance FROM wallets WHERE wallet_id = $1 FOR UPDATE`,
      [tx.sender_wallet_id]
    );

    if (parseFloat(senderResult.rows[0].balance) < amount) {
      await client.query(
        `UPDATE transactions SET status = 'failed', completed_at = NOW() WHERE transaction_id = $1`,
        [transactionId]
      );
      await client.query('COMMIT');
      throw new TransferError('Insufficient balance');
    }

    // Debit sender
    await client.query(
      `UPDATE wallets SET balance = balance - $1, updated_at = NOW() WHERE wallet_id = $2`,
      [amount, tx.sender_wallet_id]
    );

    // Credit receiver
    await client.query(
      `UPDATE wallets SET balance = balance + $1, updated_at = NOW() WHERE wallet_id = $2`,
      [amount, tx.receiver_wallet_id]
    );

    // Mark transaction as completed
    const completedTx = await client.query(
      `UPDATE transactions SET status = 'completed', completed_at = NOW()
       WHERE transaction_id = $1
       RETURNING *`,
      [transactionId]
    );

    await client.query('COMMIT');

    // Build result with user info
    const transactionDetails = await getTransactionDetails(transactionId);
    return transactionDetails;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Get full transaction details
 */
export async function getTransactionDetails(transactionId) {
  const result = await query(
    `SELECT t.*,
            su.first_name as sender_first_name, su.last_name as sender_last_name, su.phone as sender_phone,
            ru.first_name as receiver_first_name, ru.last_name as receiver_last_name, ru.phone as receiver_phone
     FROM transactions t
     JOIN wallets sw ON sw.wallet_id = t.sender_wallet_id
     JOIN users su ON su.user_id = sw.user_id
     JOIN wallets rw ON rw.wallet_id = t.receiver_wallet_id
     JOIN users ru ON ru.user_id = rw.user_id
     WHERE t.transaction_id = $1`,
    [transactionId]
  );

  if (result.rows.length === 0) return null;
  return formatTransaction(result.rows[0]);
}

/**
 * Get transaction history for a user's wallet
 */
export async function getTransactionHistory(walletId, limit = 20, offset = 0) {
  const result = await query(
    `SELECT t.*,
            su.first_name as sender_first_name, su.last_name as sender_last_name, su.phone as sender_phone,
            ru.first_name as receiver_first_name, ru.last_name as receiver_last_name, ru.phone as receiver_phone
     FROM transactions t
     JOIN wallets sw ON sw.wallet_id = t.sender_wallet_id
     JOIN users su ON su.user_id = sw.user_id
     JOIN wallets rw ON rw.wallet_id = t.receiver_wallet_id
     JOIN users ru ON ru.user_id = rw.user_id
     WHERE t.sender_wallet_id = $1 OR t.receiver_wallet_id = $1
     ORDER BY t.created_at DESC
     LIMIT $2 OFFSET $3`,
    [walletId, limit, offset]
  );

  return result.rows.map((row) => ({
    ...formatTransaction(row),
    direction: row.sender_wallet_id === walletId ? 'sent' : 'received',
  }));
}

/**
 * Get receiver wallet user_id for Socket.IO notification
 */
export async function getReceiverUserId(transactionId) {
  const result = await query(
    `SELECT u.user_id
     FROM transactions t
     JOIN wallets w ON w.wallet_id = t.receiver_wallet_id
     JOIN users u ON u.user_id = w.user_id
     WHERE t.transaction_id = $1`,
    [transactionId]
  );
  return result.rows[0]?.user_id || null;
}

// ─── Helpers ───────────────────────────────────────────────

function formatTransaction(row) {
  return {
    transactionId: row.transaction_id,
    amount: parseFloat(row.amount),
    type: row.transaction_type,
    status: row.status,
    referenceCode: row.reference_code,
    description: row.description,
    sender: {
      name: `${row.sender_first_name} ${row.sender_last_name}`,
      phone: maskPhone(row.sender_phone),
    },
    receiver: {
      name: `${row.receiver_first_name} ${row.receiver_last_name}`,
      phone: maskPhone(row.receiver_phone),
    },
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

function maskPhone(phone) {
  if (!phone || phone.length < 4) return '****';
  return phone.slice(0, -4).replace(/./g, '*') + phone.slice(-4);
}

function maskEmail(email) {
  if (!email) return '****';
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0]}***@${domain}`;
  return `${local[0]}${'*'.repeat(local.length - 2)}${local[local.length - 1]}@${domain}`;
}

/**
 * Custom error class for transfer-related errors
 */
export class TransferError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'TransferError';
    this.statusCode = statusCode;
  }
}
