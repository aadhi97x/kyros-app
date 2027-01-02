import { Text, View } from 'react-native';
import { useGet } from '@/api/use';
import type { PaymentsResponse } from '@/api/types';
import { Card, Empty, LinkText, Load, Screen, Tag } from '@/ui/components';
import { openPage } from '@/ui/device';
import { s, spacing, type Tone } from '@/ui/theme';
import { date, inr, METHODS, PAYMENT_TYPES, say } from '@/ui/words';

const STATUS: Record<string, [string, Tone]> = {
  SUCCEEDED: ['Paid', 'good'],
  PENDING: ['Being checked', 'warn'],
  CREATED: ['Not finished', 'plain'],
  FAILED: ['Not paid', 'bad'],
  REFUNDED: ['Refunded', 'plain'],
  PARTIALLY_REFUNDED: ['Partly refunded', 'plain'],
};

export default function PaymentsScreen() {
  const money = useGet<PaymentsResponse>('/api/v1/payments', { keep: true });
  return (
    <Screen title="Payments">
      <Load of={money}>
        {({ payments, walletBalancePaise, walletEntries }) => (
          <>
            {(walletBalancePaise > 0 || walletEntries.length > 0) && (
              <Card title={`Wallet: ${inr(walletBalancePaise)}`}>
                <Text style={s.muted}>Taken off your next fee by itself.</Text>
                {walletEntries.map((entry) => (
                  <View key={entry.id} style={[s.rowBetween, { paddingVertical: spacing.xs }]}>
                    <View style={s.grow}>
                      <Text style={s.body}>{entry.description}</Text>
                      <Text style={s.muted}>{date(entry.createdAt)}</Text>
                    </View>
                    <Text style={s.h3}>{entry.amountPaise > 0 ? `+${inr(entry.amountPaise)}` : `−${inr(-entry.amountPaise)}`}</Text>
                  </View>
                ))}
              </Card>
            )}
            {payments.length === 0 && <Empty>No payments yet.</Empty>}
            {payments.map((payment) => {
              const refund = payment.type === 'REFUND' && { PENDING: 'On its way', SUCCEEDED: 'Sent' }[payment.status];
              const [label, tone] = refund ? [refund, 'plain' as const] : (STATUS[payment.status] ?? [say({}, payment.status), 'plain' as const]);
              return (
                <Card key={payment.id}>
                  <View style={s.rowBetween}>
                    <Text style={[s.h3, s.grow]}>{say(PAYMENT_TYPES, payment.type)}</Text>
                    <Text style={s.h3}>{inr(payment.amountPaise)}</Text>
                  </View>
                  <View style={s.rowBetween}>
                    <Text style={[s.muted, s.grow]}>
                      {[
                        payment.payeeName,
                        payment.playerName,
                        date(payment.paidAt ?? payment.createdAt),
                        say(METHODS, payment.method),
                        payment.reference,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </Text>
                    <Tag label={label} tone={tone} />
                  </View>
                  {payment.failureReason && payment.status === 'FAILED' && <Text style={s.muted}>{payment.failureReason}</Text>}
                  {payment.receiptUrl && <LinkText onPress={() => void openPage(payment.receiptUrl!)}>Receipt</LinkText>}
                </Card>
              );
            })}
          </>
        )}
      </Load>
    </Screen>
  );
}
