-- ============================================================
-- Aegis Pay — Seed Data for Development
-- 
-- Test accounts (use dev-login to authenticate):
--   Alice: phone 0901000001 | Balance: 1,000,000 VND
--   Bob:   phone 0901000002 | Balance: 1,000,000 VND
--   Carol: phone 0901000003 | Balance: 1,000,000 VND
-- ============================================================

-- Password: "password123" (bcrypt hash)

INSERT INTO users (user_id, email, phone, first_name, last_name, password_hash) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'alice@example.com', '0901000001', 'Alice', 'Nguyen',
   '$2b$10$EIXbLJHqKZfGqK3z0gXzS.Yw8yjKj1YqF8dMfKzQv9aH5SjZOq.Ky'),
  ('a0000000-0000-0000-0000-000000000002', 'bob@example.com', '0901000002', 'Bob', 'Tran',
   '$2b$10$EIXbLJHqKZfGqK3z0gXzS.Yw8yjKj1YqF8dMfKzQv9aH5SjZOq.Ky'),
  ('a0000000-0000-0000-0000-000000000003', 'carol@example.com', '0901000003', 'Carol', 'Le',
   '$2b$10$EIXbLJHqKZfGqK3z0gXzS.Yw8yjKj1YqF8dMfKzQv9aH5SjZOq.Ky')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO wallets (wallet_id, user_id, balance) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 1000000.00),
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', 1000000.00),
  ('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000003', 1000000.00)
ON CONFLICT (wallet_id) DO NOTHING;

-- Sample transaction history
INSERT INTO transactions (sender_wallet_id, receiver_wallet_id, amount, transaction_type, status, reference_code, description, completed_at) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 200000.00,
   'transfer', 'completed', 'TXN-SEED-000001', 'Trả tiền ăn trưa', NOW() - INTERVAL '2 days'),
  ('b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 500000.00,
   'transfer', 'completed', 'TXN-SEED-000002', 'Chia tiền phòng', NOW() - INTERVAL '1 day'),
  ('b0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001', 100000.00,
   'transfer', 'completed', 'TXN-SEED-000003', 'Cà phê sáng', NOW() - INTERVAL '6 hours')
ON CONFLICT DO NOTHING;
