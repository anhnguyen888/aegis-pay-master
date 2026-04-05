import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, StatusBar } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function TransferResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    status: string;
    amount: string;
    receiverName: string;
    referenceCode: string;
    completedAt: string;
    errorMessage?: string;
  }>();

  const isSuccess = params.status === 'success';
  const formatCurrency = (val: number) => val.toLocaleString('vi-VN') + ' ₫';

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.content}>
        {/* Result Icon */}
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: isSuccess ? '#f0fdf4' : '#fef2f2' },
          ]}>
          <View
            style={[
              styles.iconInner,
              { backgroundColor: isSuccess ? '#22c55e' : '#ef4444' },
            ]}>
            <Ionicons
              name={isSuccess ? 'checkmark' : 'close'}
              size={40}
              color="#fff"
            />
          </View>
        </View>

        {/* Status Text */}
        <Text style={styles.statusText}>
          {isSuccess ? 'Transfer Successful!' : 'Transfer Failed'}
        </Text>

        {isSuccess ? (
          <Text style={styles.statusSubtext}>
            Your money has been sent successfully
          </Text>
        ) : (
          <Text style={styles.statusSubtext}>
            {params.errorMessage || 'Something went wrong. Please try again.'}
          </Text>
        )}

        {/* Amount */}
        <Text style={styles.amount}>
          {formatCurrency(parseFloat(params.amount || '0'))}
        </Text>

        {/* Details Card */}
        {isSuccess && (
          <View style={styles.detailsCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>To</Text>
              <Text style={styles.detailValue}>{params.receiverName}</Text>
            </View>
            <View style={styles.detailRowDivider} />
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Reference</Text>
              <Text style={[styles.detailValue, { fontFamily: 'monospace', fontSize: 13 }]}>
                {params.referenceCode}
              </Text>
            </View>
            <View style={styles.detailRowDivider} />
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Date</Text>
              <Text style={styles.detailValue}>
                {params.completedAt ? formatDate(params.completedAt) : '-'}
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Bottom Actions */}
      <View style={styles.bottomActions}>
        {isSuccess && (
          <TouchableOpacity
            style={styles.newTransferBtn}
            onPress={() => router.replace('/(tabs)/transfer')}>
            <Ionicons name="repeat" size={20} color="#6366f1" />
            <Text style={styles.newTransferText}>New Transfer</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.homeBtn}
          onPress={() => router.replace('/(tabs)')}>
          <Text style={styles.homeBtnText}>Back to Home</Text>
          <Ionicons name="arrow-forward" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  iconInner: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1e293b',
    textAlign: 'center',
  },
  statusSubtext: {
    fontSize: 15,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 22,
  },
  amount: {
    fontSize: 38,
    fontWeight: '800',
    color: '#1e293b',
    marginTop: 24,
    letterSpacing: -1,
  },
  detailsCard: {
    width: '100%',
    backgroundColor: '#f8fafc',
    borderRadius: 18,
    padding: 20,
    marginTop: 28,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  detailRowDivider: {
    height: 1,
    backgroundColor: '#e2e8f0',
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
  bottomActions: {
    padding: 20,
    paddingBottom: 40,
    gap: 12,
  },
  newTransferBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#6366f1',
    backgroundColor: '#fff',
  },
  newTransferText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#6366f1',
  },
  homeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: '#6366f1',
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  homeBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
});
