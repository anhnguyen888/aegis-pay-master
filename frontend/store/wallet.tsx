import React, { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import * as api from '../services/api';
import * as socketService from '../services/socket';

interface WalletState {
  // Auth
  isAuthenticated: boolean;
  user: api.UserInfo | null;
  token: string | null;

  // Wallet
  balance: number;
  currency: string;
  walletId: string | null;

  // Transactions
  transactions: api.TransactionInfo[];
  isLoading: boolean;

  // Real-time
  isSocketConnected: boolean;
  lastNotification: socketService.TransferEventData | null;
  clearNotification: () => void;

  // Actions
  devLogin: (userId: string) => Promise<void>;
  logout: () => void;
  refreshBalance: () => Promise<void>;
  refreshTransactions: () => Promise<void>;
}

const WalletContext = createContext<WalletState | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<api.UserInfo | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [balance, setBalance] = useState(0);
  const [currency, setCurrency] = useState('VND');
  const [walletId, setWalletId] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<api.TransactionInfo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSocketConnectedState, setIsSocketConnectedState] = useState(false);
  const [lastNotification, setLastNotification] = useState<socketService.TransferEventData | null>(null);

  // Ref to track unsubscribe functions
  const unsubscribeRef = useRef<(() => void)[]>([]);

  const refreshBalance = useCallback(async () => {
    try {
      const data = await api.getBalance();
      setBalance(data.balance);
    } catch (err) {
      console.error('Refresh balance failed:', err);
    }
  }, []);

  const refreshTransactions = useCallback(async () => {
    try {
      const history = await api.getTransactionHistory(20);
      setTransactions(history.transactions);
    } catch (err) {
      console.error('Refresh transactions failed:', err);
    }
  }, []);

  const clearNotification = useCallback(() => {
    setLastNotification(null);
  }, []);

  // ─── Socket.IO Integration ────────────────────────────────

  const connectRealtime = useCallback((userId: string) => {
    // Clean up any existing listeners
    unsubscribeRef.current.forEach((unsub) => unsub());
    unsubscribeRef.current = [];

    // Connect socket and join user room
    socketService.connectSocket(userId);

    // Listen for connection state changes
    const unsubConnection = socketService.onConnectionChange((connected) => {
      setIsSocketConnectedState(connected);
    });

    // Listen for transfer events → auto-refresh balance & transactions
    const unsubTransfer = socketService.onTransferEvent((data) => {
      console.log('🔔 Real-time transfer event:', data.referenceCode, data.status);

      // Store notification for UI toast/banner
      setLastNotification(data);

      // Auto-refresh data
      refreshBalance();
      refreshTransactions();
    });

    unsubscribeRef.current = [unsubConnection, unsubTransfer];
  }, [refreshBalance, refreshTransactions]);

  const disconnectRealtime = useCallback(() => {
    unsubscribeRef.current.forEach((unsub) => unsub());
    unsubscribeRef.current = [];
    socketService.disconnectSocket();
    setIsSocketConnectedState(false);
  }, []);

  // ─── Auth Actions ─────────────────────────────────────────

  const devLogin = useCallback(async (userId: string) => {
    setIsLoading(true);
    try {
      const data = await api.devLogin(userId);
      setUser(data.user);
      setToken(data.token);
      setIsAuthenticated(true);

      // Fetch profile + balance
      const profile = await api.getProfile();
      setBalance(profile.wallet.balance);
      setCurrency(profile.wallet.currency);
      setWalletId(profile.wallet.walletId);

      // Fetch recent transactions
      const history = await api.getTransactionHistory(10);
      setTransactions(history.transactions);

      // Connect real-time after successful login
      connectRealtime(data.user.userId);
    } catch (err) {
      console.error('Dev login failed:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [connectRealtime]);

  const logout = useCallback(() => {
    // Disconnect socket first
    disconnectRealtime();

    api.setAuthToken(null);
    setIsAuthenticated(false);
    setUser(null);
    setToken(null);
    setBalance(0);
    setWalletId(null);
    setTransactions([]);
    setLastNotification(null);
  }, [disconnectRealtime]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnectRealtime();
    };
  }, [disconnectRealtime]);

  return (
    <WalletContext.Provider
      value={{
        isAuthenticated,
        user,
        token,
        balance,
        currency,
        walletId,
        transactions,
        isLoading,
        isSocketConnected: isSocketConnectedState,
        lastNotification,
        clearNotification,
        devLogin,
        logout,
        refreshBalance,
        refreshTransactions,
      }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
}
