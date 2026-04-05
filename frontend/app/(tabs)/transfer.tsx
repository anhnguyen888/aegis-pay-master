import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useWallet } from '@/store/wallet';
import * as api from '@/services/api';

export default function TransferScreen() {
  const router = useRouter();
  const { balance, user } = useWallet();

  const [identifier, setIdentifier] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [recipient, setRecipient] = useState<{ name: string; maskedPhone: string } | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [error, setError] = useState('');

  const formatCurrency = (val: number) => val.toLocaleString('vi-VN') + ' ₫';

  const quickAmounts = [50000, 100000, 500000, 1000000, 2000000, 5000000];

  // ─── Lookup recipient ──────────────────────────────────

  const handleLookup = async () => {
    if (!identifier.trim()) return;
    setLookupLoading(true);
    setError('');
    setRecipient(null);

    try {
      const result = await api.lookupRecipient(identifier.trim());
      setRecipient({
        name: result.user.name,
        maskedPhone: result.user.maskedPhone,
      });
    } catch (err: any) {
      setError(err.message || 'Recipient not found');
    } finally {
      setLookupLoading(false);
    }
  };

  // ─── Submit transfer ──────────────────────────────────

  const handleContinue = async () => {
    const numAmount = parseFloat(amount.replace(/[^0-9]/g, ''));
    if (!numAmount || numAmount <= 0) {
      setError('Please enter a valid amount');
      return;
    }
    if (numAmount < 1000) {
      setError('Minimum transfer is 1,000 ₫');
      return;
    }
    if (numAmount > balance) {
      setError('Insufficient balance');
      return;
    }
    if (!recipient) {
      setError('Please look up a valid recipient');
      return;
    }

    setError('');
    try {
      const result = await api.initiateTransfer(
        identifier.trim(),
        numAmount,
        description.trim() || undefined
      );

      // Navigate to confirm screen with transfer details
      router.push({
        pathname: '/transfer-confirm',
        params: {
          transactionId: result.transactionId,
          referenceCode: result.referenceCode,
          amount: numAmount.toString(),
          receiverName: result.receiver.name,
          receiverPhone: result.receiver.maskedPhone,
          description: description.trim(),
          devOtp: result._dev_otp || '',
        },
      });
    } catch (err: any) {
      setError(err.message || 'Failed to initiate transfer');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Send Money</Text>
        <Text style={styles.headerBalance}>
          Balance: {formatCurrency(balance)}
        </Text>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Recipient Input */}
        <View style={styles.section}>
          <Text style={styles.label}>Recipient</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Phone or email"
              placeholderTextColor="#94a3b8"
              value={identifier}
              onChangeText={(t) => {
                setIdentifier(t);
                setRecipient(null);
                setError('');
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              onSubmitEditing={handleLookup}
            />
            <TouchableOpacity
              style={styles.lookupBtn}
              onPress={handleLookup}
              disabled={lookupLoading || !identifier.trim()}>
              {lookupLoading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Ionicons name="search" size={20} color="#fff" />
              )}
            </TouchableOpacity>
          </View>

          {recipient && (
            <View style={styles.recipientCard}>
              <View style={styles.recipientAvatar}>
                <Ionicons name="person" size={20} color="#6366f1" />
              </View>
              <View>
                <Text style={styles.recipientName}>{recipient.name}</Text>
                <Text style={styles.recipientPhone}>{recipient.maskedPhone}</Text>
              </View>
              <Ionicons name="checkmark-circle" size={22} color="#22c55e" />
            </View>
          )}
        </View>

        {/* Amount Input */}
        <View style={styles.section}>
          <Text style={styles.label}>Amount</Text>
          <View style={styles.amountInputContainer}>
            <TextInput
              style={styles.amountInput}
              placeholder="0"
              placeholderTextColor="#cbd5e1"
              value={amount}
              onChangeText={(t) => {
                setAmount(t.replace(/[^0-9]/g, ''));
                setError('');
              }}
              keyboardType="numeric"
            />
            <Text style={styles.currencyLabel}>₫</Text>
          </View>

          {/* Quick amount buttons */}
          <View style={styles.quickAmounts}>
            {quickAmounts.map((qa) => (
              <TouchableOpacity
                key={qa}
                style={[
                  styles.quickAmountBtn,
                  amount === qa.toString() && styles.quickAmountActive,
                ]}
                onPress={() => setAmount(qa.toString())}>
                <Text
                  style={[
                    styles.quickAmountText,
                    amount === qa.toString() && styles.quickAmountTextActive,
                  ]}>
                  {qa >= 1000000 ? `${qa / 1000000}M` : `${qa / 1000}K`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Description */}
        <View style={styles.section}>
          <Text style={styles.label}>Note (optional)</Text>
          <TextInput
            style={[styles.input, { height: 48 }]}
            placeholder="e.g. Lunch money"
            placeholderTextColor="#94a3b8"
            value={description}
            onChangeText={setDescription}
          />
        </View>

        {/* Error */}
        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color="#ef4444" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Bottom CTA */}
      <View style={styles.bottomCta}>
        <TouchableOpacity
          style={[
            styles.continueBtn,
            (!recipient || !amount) && styles.continueBtnDisabled,
          ]}
          onPress={handleContinue}
          disabled={!recipient || !amount}>
          <Text style={styles.continueBtnText}>Continue</Text>
          <Ionicons name="arrow-forward" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    backgroundColor: '#1e1b4b',
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#fff',
  },
  headerBalance: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
  },
  body: { flex: 1, padding: 20 },
  section: { marginBottom: 24 },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#1e293b',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  lookupBtn: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#6366f1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  recipientCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#f0fdf4',
    padding: 14,
    borderRadius: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  recipientAvatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#ede9fe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  recipientName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1e293b',
  },
  recipientPhone: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 1,
  },
  amountInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  amountInput: {
    flex: 1,
    fontSize: 28,
    fontWeight: '700',
    color: '#1e293b',
    paddingVertical: 16,
  },
  currencyLabel: {
    fontSize: 22,
    fontWeight: '600',
    color: '#94a3b8',
  },
  quickAmounts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  quickAmountBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  quickAmountActive: {
    backgroundColor: '#6366f1',
    borderColor: '#6366f1',
  },
  quickAmountText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  quickAmountTextActive: {
    color: '#fff',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  errorText: {
    fontSize: 14,
    color: '#ef4444',
    flex: 1,
  },
  bottomCta: {
    padding: 20,
    paddingBottom: 36,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  continueBtn: {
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
  continueBtnDisabled: {
    backgroundColor: '#c7d2fe',
    shadowOpacity: 0,
  },
  continueBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#fff',
  },
});
