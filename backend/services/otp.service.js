import { query } from '../db/connection.js';

const OTP_EXPIRY_MINUTES = 5;
const MAX_ATTEMPTS = 3;

/**
 * Generate a random 6-digit OTP
 */
function generateOTPCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Create and store a new OTP for a user
 * In dev mode, the OTP code is returned directly (no SMS/email sending)
 */
export async function createOTP(userId) {
  const otpCode = generateOTPCode();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  // Invalidate any existing unused OTPs for this user
  await query(
    `UPDATE otps SET is_verified = TRUE WHERE user_id = $1 AND is_verified = FALSE`,
    [userId]
  );

  const result = await query(
    `INSERT INTO otps (user_id, otp_code, expires_at)
     VALUES ($1, $2, $3)
     RETURNING otp_id, expires_at`,
    [userId, otpCode, expiresAt]
  );

  return {
    otpId: result.rows[0].otp_id,
    otpCode, // DEV MODE: return code directly
    expiresAt: result.rows[0].expires_at,
  };
}

/**
 * Verify an OTP code
 * Checks: exists, not expired, not already verified, attempt count < MAX
 */
export async function verifyOTP(userId, otpCode) {
  // Get the latest unverified OTP for this user
  const result = await query(
    `SELECT otp_id, otp_code, attempt_count, is_verified, expires_at
     FROM otps
     WHERE user_id = $1 AND is_verified = FALSE
     ORDER BY created_at DESC
     LIMIT 1`,
    [userId]
  );

  if (result.rows.length === 0) {
    return { valid: false, error: 'No pending OTP found. Please request a new one.' };
  }

  const otp = result.rows[0];

  // Check expiry
  if (new Date() > new Date(otp.expires_at)) {
    return { valid: false, error: 'OTP has expired. Please request a new one.' };
  }

  // Check max attempts
  if (otp.attempt_count >= MAX_ATTEMPTS) {
    return { valid: false, error: 'Maximum OTP attempts exceeded. Please request a new one.' };
  }

  // Increment attempt count
  await query(
    `UPDATE otps SET attempt_count = attempt_count + 1 WHERE otp_id = $1`,
    [otp.otp_id]
  );

  // Check code match
  if (otp.otp_code !== otpCode) {
    const remainingAttempts = MAX_ATTEMPTS - otp.attempt_count - 1;
    return {
      valid: false,
      error: `Invalid OTP code. ${remainingAttempts} attempt(s) remaining.`,
    };
  }

  // Mark as verified
  await query(
    `UPDATE otps SET is_verified = TRUE WHERE otp_id = $1`,
    [otp.otp_id]
  );

  return { valid: true, otpId: otp.otp_id };
}
