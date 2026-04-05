import { Platform } from 'react-native';

// Docker web mode: relative URL (Nginx proxies /api → backend)
// Android emulator: 10.0.2.2 (host loopback)
// iOS simulator: localhost
const getBaseUrl = () => {
  if (Platform.OS === 'web') {
    return ''; // Nginx reverse proxy handles routing
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000';
  }
  // iOS simulator
  return 'http://localhost:3000';
};

const BASE_URL = getBaseUrl();

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken() {
  return authToken;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${BASE_URL}${path}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = await res.json();

  if (!res.ok) {
    throw new ApiError(data.error || 'Request failed', res.status);
  }

  return data as T;
}

// ─── Auth ──────────────────────────────────────────────────

export interface LoginResponse {
  token: string;
  user: UserInfo;
}

export interface UserInfo {
  userId: string;
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
}

export async function devLogin(userId: string): Promise<LoginResponse> {
  const data = await request<LoginResponse>('/api/auth/dev-login', {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
  setAuthToken(data.token);
  return data;
}

export async function login(identifier: string, password: string): Promise<LoginResponse> {
  const data = await request<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
  setAuthToken(data.token);
  return data;
}

// ─── Wallet ────────────────────────────────────────────────

export interface WalletBalance {
  walletId: string;
  balance: number;
  currency: string;
  status: string;
}

export interface ProfileResponse {
  userId: string;
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  wallet: WalletBalance;
}

export async function getBalance(): Promise<WalletBalance> {
  return request<WalletBalance>('/api/wallet/balance');
}

export async function getProfile(): Promise<ProfileResponse> {
  return request<ProfileResponse>('/api/wallet/profile');
}

// ─── Transfer ──────────────────────────────────────────────

export interface RecipientLookup {
  user: {
    name: string;
    maskedPhone: string;
    maskedEmail: string;
  };
}

export interface InitiateTransferResponse {
  transactionId: string;
  referenceCode: string;
  amount: number;
  receiver: {
    name: string;
    maskedPhone: string;
  };
  otpSent: boolean;
  _dev_otp?: string;
  _dev_otp_expires?: string;
}

export interface TransactionInfo {
  transactionId: string;
  amount: number;
  type: string;
  status: string;
  referenceCode: string;
  description: string | null;
  sender: { name: string; phone: string };
  receiver: { name: string; phone: string };
  createdAt: string;
  completedAt: string | null;
  direction?: 'sent' | 'received';
}

export interface VerifyOTPResponse {
  status: string;
  transaction: TransactionInfo;
}

export interface TransactionHistoryResponse {
  transactions: TransactionInfo[];
}

export async function lookupRecipient(identifier: string): Promise<RecipientLookup> {
  return request<RecipientLookup>('/api/transfer/lookup', {
    method: 'POST',
    body: JSON.stringify({ identifier }),
  });
}

export async function initiateTransfer(
  receiverIdentifier: string,
  amount: number,
  description?: string
): Promise<InitiateTransferResponse> {
  return request<InitiateTransferResponse>('/api/transfer/initiate', {
    method: 'POST',
    body: JSON.stringify({ receiverIdentifier, amount, description }),
  });
}

export async function verifyOTP(transactionId: string, otpCode: string): Promise<VerifyOTPResponse> {
  return request<VerifyOTPResponse>('/api/transfer/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ transactionId, otpCode }),
  });
}

export async function getTransactionHistory(
  limit = 20,
  offset = 0
): Promise<TransactionHistoryResponse> {
  return request<TransactionHistoryResponse>(
    `/api/transfer/history?limit=${limit}&offset=${offset}`
  );
}

// ─── Error ─────────────────────────────────────────────────

export class ApiError extends Error {
  statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
  }
}
