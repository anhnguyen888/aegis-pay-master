import React, { useEffect, useState, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  StatusBar,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useWallet } from '@/store/wallet';
import { Ionicons } from '@expo/vector-icons';

const SEED_ALICE = 'a0000000-0000-0000-0000-000000000001';
const SEED_BOB = 'a0000000-0000-0000-0000-000000000002';

export default function HomeScreen() {
  const router = useRouter();
  const {
    isAuthenticated,
    user,
    balance,
    currency,
    transactions,
    isLoading,
    isSocketConnected,
    lastNotification,
    clearNotification,
    devLogin,
    logout,
    refreshBalance,
    refreshTransactions,
  } = useWallet();

  const [refreshing, setRefreshing] = useState(false);
  const [showBalance, setShowBalance] = useState(true);

  // ─── Notification Banner Animation ──────────────────────
  const bannerAnim = useRef(new Animated.Value(-100)).current;
  const [visibleNotif, setVisibleNotif] = useState<typeof lastNotification>(null);

  useEffect(() => {
    if (lastNotification) {
      setVisibleNotif(lastNotification);
      // Slide in
      Animated.spring(bannerAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 80,
        friction: 12,
      }).start();

      // Auto-dismiss after 5 seconds
      const timer = setTimeout(() => {
        Animated.timing(bannerAnim, {
          toValue: -100,
          duration: 300,
          useNativeDriver: true,
        }).start(() => {
          setVisibleNotif(null);
          clearNotification();
        });
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [lastNotification]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshBalance(), refreshTransactions()]);
    setRefreshing(false);
  };

  // ─── Not logged in ───────────────────────────────────────

  if (!isAuthenticated) {
    return (
      <View style={styles.loginContainer}>
        <StatusBar barStyle="light-content" />
        <View style={styles.loginHeader}>
          <View style={styles.logoContainer}>
            <Ionicons name="shield-checkmark" size={48} color="#fff" />
          </View>
          <Text style={styles.loginTitle}>Aegis Pay</Text>
          <Text style={styles.loginSubtitle}>Secure Digital Wallet</Text>
        </View>

        <View style={styles.loginCard}>
          <Text style={styles.devModeLabel}>⚡ Dev Mode — Quick Login</Text>

          <TouchableOpacity
            style={styles.devLoginBtn}
            onPress={() => devLogin(SEED_ALICE)}
            disabled={isLoading}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>A</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.devLoginName}>Alice Nguyen</Text>
              <Text style={styles.devLoginEmail}>alice@example.com</Text>
            </View>
            <Ionicons name="arrow-forward" size={20} color="#6366f1" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.devLoginBtn}
            onPress={() => devLogin(SEED_BOB)}
            disabled={isLoading}>
            <View style={[styles.avatarCircle, { backgroundColor: '#f59e0b' }]}>
              <Text style={styles.avatarText}>B</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.devLoginName}>Bob Tran</Text>
              <Text style={styles.devLoginEmail}>bob@example.com</Text>
            </View>
            <Ionicons name="arrow-forward" size={20} color="#6366f1" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ─── Dashboard ───────────────────────────────────────────

  const formatCurrency = (amount: number) => {
    return amount.toLocaleString('vi-VN') + ' ₫';
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* ── Real-time Notification Banner ── */}
      {visibleNotif && (
        <Animated.View
          style={[
            styles.notifBanner,
            { transform: [{ translateY: bannerAnim }] },
          ]}>
          <View style={styles.notifIconWrap}>
            <Ionicons name="arrow-down" size={18} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.notifTitle}>Tiền đã nhận! 🎉</Text>
            <Text style={styles.notifBody}>
              {visibleNotif.sender.name} đã chuyển{' '}
              {visibleNotif.amount.toLocaleString('vi-VN')} ₫
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              Animated.timing(bannerAnim, {
                toValue: -100,
                duration: 200,
                useNativeDriver: true,
              }).start(() => {
                setVisibleNotif(null);
                clearNotification();
              });
            }}>
            <Ionicons name="close" size={20} color="rgba(255,255,255,0.7)" />
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Header + Balance Card */}
      <View style={styles.headerGradient}>
        <View style={styles.headerRow}>
          <View>
            <View style={styles.greetingRow}>
              <Text style={styles.greeting}>Hello, {user?.firstName} 👋</Text>
              <View
                style={[
                  styles.connectionDot,
                  { backgroundColor: isSocketConnected ? '#22c55e' : '#ef4444' },
                ]}
              />
            </View>
            <Text style={styles.subGreeting}>Welcome back</Text>
          </View>
          <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
            <Ionicons name="log-out-outline" size={22} color="rgba(255,255,255,0.8)" />
          </TouchableOpacity>
        </View>

        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Total Balance</Text>
          <TouchableOpacity onPress={() => setShowBalance(!showBalance)} style={styles.balanceRow}>
            <Text style={styles.balanceAmount}>
              {showBalance ? formatCurrency(balance) : '••••••••'}
            </Text>
            <Ionicons
              name={showBalance ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color="rgba(255,255,255,0.7)"
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => router.push('/(tabs)/transfer')}>
          <View style={[styles.actionIcon, { backgroundColor: '#ede9fe' }]}>
            <Ionicons name="send" size={22} color="#6366f1" />
          </View>
          <Text style={styles.actionLabel}>Send</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionBtn}>
          <View style={[styles.actionIcon, { backgroundColor: '#dcfce7' }]}>
            <Ionicons name="download" size={22} color="#16a34a" />
          </View>
          <Text style={styles.actionLabel}>Receive</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionBtn}>
          <View style={[styles.actionIcon, { backgroundColor: '#fff7ed' }]}>
            <Ionicons name="qr-code" size={22} color="#ea580c" />
          </View>
          <Text style={styles.actionLabel}>QR Pay</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionBtn} onPress={onRefresh}>
          <View style={[styles.actionIcon, { backgroundColor: '#f0f9ff' }]}>
            <Ionicons name="refresh" size={22} color="#0284c7" />
          </View>
          <Text style={styles.actionLabel}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {/* Recent Transactions */}
      <View style={styles.transactionsSection}>
        <Text style={styles.sectionTitle}>Recent Transactions</Text>

        {transactions.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={48} color="#d1d5db" />
            <Text style={styles.emptyText}>No transactions yet</Text>
            <Text style={styles.emptySubtext}>
              Send money to get started
            </Text>
          </View>
        ) : (
          <FlatList
            data={transactions}
            keyExtractor={(item) => item.transactionId}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366f1" />
            }
            renderItem={({ item }) => {
              const isSent = item.direction === 'sent';
              return (
                <View style={styles.txRow}>
                  <View
                    style={[
                      styles.txIcon,
                      { backgroundColor: isSent ? '#fef2f2' : '#f0fdf4' },
                    ]}>
                    <Ionicons
                      name={isSent ? 'arrow-up' : 'arrow-down'}
                      size={18}
                      color={isSent ? '#ef4444' : '#22c55e'}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.txName}>
                      {isSent ? item.receiver.name : item.sender.name}
                    </Text>
                    <Text style={styles.txDate}>
                      {new Date(item.createdAt).toLocaleDateString('vi-VN')}{' '}
                      {item.description ? `• ${item.description}` : ''}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.txAmount,
                      { color: isSent ? '#ef4444' : '#22c55e' },
                    ]}>
                    {isSent ? '-' : '+'}
                    {formatCurrency(item.amount)}
                  </Text>
                </View>
              );
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // ─── Notification Banner ─────────────────────────────────
  notifBanner: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    backgroundColor: '#16a34a',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10,
  },
  notifIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
  notifBody: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },

  // ─── Connection Dot ─────────────────────────────────────
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  connectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  // ─── Login ─────────────────────────────────────────────
  loginContainer: {
    flex: 1,
    backgroundColor: '#1e1b4b',
  },
  loginHeader: {
    alignItems: 'center',
    paddingTop: 80,
    paddingBottom: 40,
  },
  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  loginTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -0.5,
  },
  loginSubtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
  },
  loginCard: {
    backgroundColor: '#fff',
    margin: 20,
    borderRadius: 20,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 8,
  },
  devModeLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6366f1',
    textAlign: 'center',
    marginBottom: 20,
    backgroundColor: '#eef2ff',
    padding: 8,
    borderRadius: 8,
    overflow: 'hidden',
  },
  devLoginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    marginBottom: 12,
    gap: 14,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#6366f1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  devLoginName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
  },
  devLoginEmail: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 2,
  },

  // ─── Dashboard ─────────────────────────────────────────
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  headerGradient: {
    backgroundColor: '#1e1b4b',
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 30,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  greeting: {
    fontSize: 22,
    fontWeight: '700',
    color: '#fff',
  },
  subGreeting: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 2,
  },
  logoutBtn: {
    padding: 8,
  },
  balanceCard: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    padding: 20,
    borderRadius: 18,
  },
  balanceLabel: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.65)',
    fontWeight: '500',
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  balanceAmount: {
    fontSize: 32,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -1,
  },

  // ─── Actions ───────────────────────────────────────────
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  actionBtn: {
    alignItems: 'center',
    gap: 8,
  },
  actionIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },

  // ─── Transactions ─────────────────────────────────────
  transactionsSection: {
    flex: 1,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 12,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#94a3b8',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 13,
    color: '#cbd5e1',
    marginTop: 4,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: '#fff',
    borderRadius: 14,
    marginBottom: 8,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  txName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1e293b',
  },
  txDate: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '700',
  },
});
