-- Aegis Pay Database Schema
-- PostgreSQL

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- USERS
-- ============================================
CREATE TABLE users (
  user_id       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email         VARCHAR(255) UNIQUE NOT NULL,
  phone         VARCHAR(20)  UNIQUE NOT NULL,
  first_name    VARCHAR(100) NOT NULL,
  last_name     VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  status        VARCHAR(20)  NOT NULL DEFAULT 'active'
                CHECK (status IN ('active', 'inactive', 'suspended')),
  last_login    TIMESTAMP,
  created_at    TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ============================================
-- WALLETS
-- ============================================
CREATE TABLE wallets (
  wallet_id   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE,
  balance     DECIMAL(18, 2) NOT NULL DEFAULT 0.00
              CHECK (balance >= 0),
  currency    VARCHAR(3) NOT NULL DEFAULT 'VND',
  status      VARCHAR(20) NOT NULL DEFAULT 'active'
              CHECK (status IN ('active', 'frozen', 'closed')),
  created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ============================================
-- TRANSACTIONS
-- ============================================
CREATE TYPE transaction_type_enum AS ENUM ('transfer', 'qr_payment', 'deposit', 'withdrawal');
CREATE TYPE transaction_status_enum AS ENUM ('pending', 'completed', 'failed', 'cancelled');

CREATE TABLE transactions (
  transaction_id    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sender_wallet_id  UUID NOT NULL REFERENCES wallets(wallet_id),
  receiver_wallet_id UUID NOT NULL REFERENCES wallets(wallet_id),
  amount            DECIMAL(18, 2) NOT NULL CHECK (amount > 0),
  transaction_type  transaction_type_enum NOT NULL DEFAULT 'transfer',
  status            transaction_status_enum NOT NULL DEFAULT 'pending',
  reference_code    VARCHAR(20) UNIQUE NOT NULL,
  description       TEXT,
  created_at        TIMESTAMP NOT NULL DEFAULT NOW(),
  completed_at      TIMESTAMP,

  CONSTRAINT different_wallets CHECK (sender_wallet_id <> receiver_wallet_id)
);

CREATE INDEX idx_transactions_sender ON transactions(sender_wallet_id);
CREATE INDEX idx_transactions_receiver ON transactions(receiver_wallet_id);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_created ON transactions(created_at DESC);

-- ============================================
-- OTP (One-Time Password)
-- ============================================
CREATE TABLE otps (
  otp_id        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  otp_code      VARCHAR(6) NOT NULL,
  attempt_count INT NOT NULL DEFAULT 0,
  is_verified   BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at    TIMESTAMP NOT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_otps_user ON otps(user_id);
CREATE INDEX idx_otps_expires ON otps(expires_at);

-- ============================================
-- QR_PAYMENTS
-- ============================================
CREATE TABLE qr_payments (
  qr_id       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  wallet_id   UUID NOT NULL REFERENCES wallets(wallet_id),
  qr_data     TEXT NOT NULL,
  amount      DECIMAL(18, 2),
  status      VARCHAR(20) NOT NULL DEFAULT 'active'
              CHECK (status IN ('active', 'used', 'expired')),
  created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ============================================
-- AUTH SESSIONS
-- ============================================
CREATE TABLE auth_sessions (
  session_id  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  jwt_token   TEXT NOT NULL,
  ip_address  VARCHAR(45),
  device_info TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  issued_at   TIMESTAMP NOT NULL DEFAULT NOW(),
  expires_at  TIMESTAMP NOT NULL
);

CREATE INDEX idx_sessions_user ON auth_sessions(user_id);
CREATE INDEX idx_sessions_active ON auth_sessions(is_active);

-- ============================================
-- ADMIN
-- ============================================
CREATE TABLE admins (
  admin_id      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email         VARCHAR(255) UNIQUE NOT NULL,
  first_name    VARCHAR(100) NOT NULL,
  last_name     VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(20) NOT NULL DEFAULT 'admin'
                CHECK (role IN ('admin', 'super_admin')),
  status        VARCHAR(20) NOT NULL DEFAULT 'active'
                CHECK (status IN ('active', 'inactive')),
  created_at    TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ============================================
-- Seed data for development
-- ============================================
INSERT INTO users (user_id, email, phone, first_name, last_name, password_hash) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'alice@example.com', '0901000001', 'Alice', 'Nguyen', '$2b$10$placeholder_hash_alice'),
  ('a0000000-0000-0000-0000-000000000002', 'bob@example.com',   '0901000002', 'Bob',   'Tran',   '$2b$10$placeholder_hash_bob');

INSERT INTO wallets (wallet_id, user_id, balance) VALUES
  ('w0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 1000000.00),
  ('w0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', 1000000.00);
