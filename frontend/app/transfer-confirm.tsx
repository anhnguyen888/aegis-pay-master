import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as api from '@/services/api';
import { useWallet } from '@/store/wallet';

export default function TransferConfirmScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    transactionId: string;
    referenceCode: string;
    amount: string;
    receiverName: string;
    receiverPhone: string;
    description: string;
    devOtp: string;
  }>();

  const { refreshBalance, refreshTransactions, user } = useWallet();

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(300); // 5 minutes

  const inputRefs = useRef<(TextInput | null)[]>([]);

  // Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 0) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const formatCurrency = (val: number) => val.toLocaleString('vi-VN') + ' ₫';

  // Handle OTP input
  const handleOtpChange = (text: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = text;
    setOtp(newOtp);
    setError('');

    // Auto-focus next input
    if (text && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  // Verify OTP and complete transfer
  const handleVerify = async () => {
    const otpCode = otp.join('');
    if (otpCode.length !== 6) {
      setError('Please enter the complete 6-digit OTP');
      return;
    }

    setIsVerifying(true);
    setError('');

    try {
      const result = await api.verifyOTP(params.transactionId!, otpCode);

      // Refresh wallet data
      await Promise.all([refreshBalance(), refreshTransactions()]);

      // Navigate to result screen
      router.replace({
        pathname: '/transfer-result',
        params: {
          status: 'success',
          amount: params.amount,
          receiverName: params.receiverName,
          referenceCode: result.transaction.referenceCode,
          completedAt: result.transaction.completedAt || new Date().toISOString(),
        },
      });
    } catch (err: any) {
      setError(err.message || 'Verification failed');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Confirm Transfer</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Transaction Summary */}
      <View style={styles.summaryCard}>
        <View style={styles.amountRow}>
          <Text style={styles.summaryAmountLabel}>Amount</Text>
          <Text style={styles.summaryAmount}>
            {formatCurrency(parseFloat(params.amount || '0'))}
          </Text>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>From</Text>
          <Text style={styles.detailValue}>
            {user?.firstName} {user?.lastName}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>To</Text>
          <Text style={styles.detailValue}>{params.receiverName}</Text>
        </View>
        {params.description ? (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Note</Text>
            <Text style={styles.detailValue}>{params.description}</Text>
          </View>
        ) : null}
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Ref</Text>
          <Text style={[styles.detailValue, { fontFamily: 'monospace' }]}>
            {params.referenceCode}
          </Text>
        </View>
      </View>

      {/* OTP Section */}
      <View style={styles.otpSection}>
        <Text style={styles.otpTitle}>Enter OTP</Text>
        <Text style={styles.otpSubtitle}>
          A 6-digit code has been sent to your phone
        </Text>

        {/* DEV OTP hint */}
        {params.devOtp ? (
          <View style={styles.devOtpHint}>
            <Text style={styles.devOtpText}>
              ⚡ Dev OTP: <Text style={{ fontWeight: '800' }}>{params.devOtp}</Text>
            </Text>
          </View>
        ) : null}

        {/* OTP Input */}
        <View style={styles.otpInputRow}>
          {otp.map((digit, index) => (
            <TextInput
              key={index}
              ref={(ref) => (inputRefs.current[index] = ref)}
              style={[
                styles.otpInput,
                digit ? styles.otpInputFilled : null,
                error ? styles.otpInputError : null,
              ]}
              value={digit}
              onChangeText={(text) => handleOtpChange(text.slice(-1), index)}
              onKeyPress={({ nativeEvent }) => handleOtpKeyPress(nativeEvent.key, index)}
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
            />
          ))}
        </View>

        {/* Countdown */}
        <View style={styles.countdownRow}>
          <Ionicons name="time-outline" size={16} color="#64748b" />
          <Text style={styles.countdownText}>
            {countdown > 0 ? `Expires in ${formatTime(countdown)}` : 'OTP expired'}
          </Text>
        </View>

        {/* Error */}
        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={16} color="#ef4444" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </View>

      {/* Bottom CTA */}
      <View style={styles.bottomCta}>
        <TouchableOpacity
          style={[styles.verifyBtn, isVerifying && styles.verifyBtnLoading]}
          onPress={handleVerify}
          disabled={isVerifying || countdown === 0}>
          {isVerifying ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="shield-checkmark" size={20} color="#fff" />
              <Text style={styles.verifyBtnText}>Confirm Transfer</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 56,
    paddingBottom: 16,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  backBtn: { padding: 8 },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
  },
  summaryCard: {
    margin: 20,
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  amountRow: {
    alignItems: 'center',
    paddingBottom: 16,
  },
  summaryAmountLabel: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '500',
  },
  summaryAmount: {
    fontSize: 36,
    fontWeight: '800',
    color: '#1e293b',
    letterSpacing: -1,
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  detailLabel: {
    fontSize: 14,
    color: '#94a3b8',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '600',
  },
  otpSection: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  otpTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1e293b',
  },
  otpSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 4,
    marginBottom: 16,
  },
  devOtpHint: {
    backgroundColor: '#eef2ff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 16,
  },
  devOtpText: {
    fontSize: 14,
    color: '#6366f1',
    fontWeight: '500',
  },
  otpInputRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  otpInput: {
    width: 48,
    height: 56,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#e2e8f0',
    backgroundColor: '#fff',
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '700',
    color: '#1e293b',
  },
  otpInputFilled: {
    borderColor: '#6366f1',
    backgroundColor: '#f5f3ff',
  },
  otpInputError: {
    borderColor: '#fca5a5',
  },
  countdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countdownText: {
    fontSize: 13,
    color: '#64748b',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    backgroundColor: '#fef2f2',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  errorText: { fontSize: 13, color: '#ef4444' },
  bottomCta: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    paddingBottom: 36,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  verifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#6366f1',
    paddingVertical: 16,
    borderRadius: 16,
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  verifyBtnLoading: {
    backgroundColor: '#818cf8',
  },
  verifyBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#fff',
  },
});
