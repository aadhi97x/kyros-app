import { useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api, ApiError } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { PaymentOptions, PaymentStarted, PayMethod } from '@/api/types';
import { Button, Card, Field, Fold, LinkText, Load, Notice, Problem, Screen } from '@/ui/components';
import { openPage } from '@/ui/device';
import { s } from '@/ui/theme';
import { date, inr, METHODS, say } from '@/ui/words';

/** Paying for a fee, a turf or a demo, in whichever ways the club or turf takes. */
export default function PayScreen() {
  const { instalmentId, bookingId, demoBookingId } = useLocalSearchParams<{
    instalmentId?: string;
    bookingId?: string;
    demoBookingId?: string;
  }>();
  const target = { instalmentId, bookingId, demoBookingId };
  // Asked again while open, so that an online payment or a confirmation shows by itself.
  const options = useGet<PaymentOptions>('/api/v1/payments/options', { query: target, every: 10_000 });
  const [reference, setReference] = useState('');
  const [noApp, setNoApp] = useState(false);
  const [sent, setSent] = useState<PayMethod | null>(null);
  const pay = useAction(
    (method: PayMethod) => api.post<PaymentStarted>('/api/v1/payments', { ...target, method, reference: reference.trim() || undefined }),
    ({ checkoutUrl }, method) => {
      if (checkoutUrl) void openPage(checkoutUrl);
      else setSent(method);
    },
  );

  // Once it is settled there is nothing left to pay for, which the server says as a conflict.
  const over = options.error instanceof ApiError && options.error.code === 'CONFLICT' ? options.error.message : null;
  const paid = over !== null;

  return (
    <Screen title="Pay">
      {paid && options.data === undefined ? (
        <Card>
          <Text style={s.body}>{over}</Text>
          <Button label="Payments and receipts" variant="secondary" onPress={() => router.replace('/payments')} />
        </Card>
      ) : (
        <Load of={options}>
          {(how) => {
            const { upi } = how;
            return (
              <>
                <View>
                  <Text style={s.muted}>{how.payeeName}</Text>
                  <Text style={s.h1}>{inr(how.amountPaise)}</Text>
                  <Text style={s.body}>{how.label}</Text>
                </View>

                {over ? (
                  <Notice tone={over.includes('paid') ? 'good' : 'warn'}>{over}</Notice>
                ) : how.waiting ? (
                  <Notice tone="good">
                    {how.waiting.method === 'CASH'
                      ? `Pay ${inr(how.amountPaise)} in cash at the ground. ${how.payeeName} marks it as paid when they have it.`
                      : `You told ${how.payeeName} that you paid by ${say(METHODS, how.waiting.method)}${how.waiting.claimedAt ? ` on ${date(how.waiting.claimedAt)}` : ''}. They check it and then send you a receipt.`}
                  </Notice>
                ) : (
                  how.refusedReason && (
                    <Notice tone="bad">{`${how.payeeName} could not find your last payment: ${how.refusedReason}`}</Notice>
                  )
                )}

                {!paid && !how.waiting && (
                  <>
                    {how.online && (
                      <Card title="Pay online">
                        <Text style={s.body}>UPI, card or netbanking. Confirmed at once.</Text>
                        <Button label={`Pay ${inr(how.amountPaise)}`} onPress={() => pay.run('ONLINE')} loading={pay.input === 'ONLINE'} disabled={pay.busy} />
                      </Card>
                    )}
                    {upi && (
                      <Card title="Pay by UPI">
                        <Text style={s.body}>
                          Send {inr(how.amountPaise)} to <Text selectable style={s.h3}>{upi.id}</Text> ({upi.name}).
                        </Text>
                        <Button
                          label="Open your UPI app"
                          variant={how.online ? 'secondary' : 'primary'}
                          onPress={() => void Linking.openURL(upi.link).catch(() => setNoApp(true))}
                        />
                        {(noApp || Platform.OS === 'web') && (
                          <Text style={s.muted}>If no app opens, send it to the UPI ID above from your usual UPI app.</Text>
                        )}
                        <Field
                          label="UPI reference number"
                          value={reference}
                          onChangeText={setReference}
                          placeholder="12 digits, from your UPI app"
                          keyboardType="number-pad"
                          hint={`Helps ${how.payeeName} find your payment.`}
                        />
                        <Button
                          label="I have paid"
                          variant="secondary"
                          onPress={() => pay.run('UPI')}
                          loading={pay.input === 'UPI'}
                          disabled={pay.busy || reference.trim().length < 6}
                        />
                      </Card>
                    )}
                    {how.cash && (
                      <Card title="Pay in cash">
                        <Text style={s.body}>Bring {inr(how.amountPaise)} to the ground.</Text>
                        <Button label="I will pay in cash" variant="secondary" onPress={() => pay.run('CASH')} loading={pay.input === 'CASH'} disabled={pay.busy} />
                      </Card>
                    )}
                    {upi && (
                      <Fold label="Paid by bank transfer?">
                        <Field label="Transfer reference" value={reference} onChangeText={setReference} />
                        <Button
                          label="I have paid by bank transfer"
                          variant="secondary"
                          onPress={() => pay.run('BANK_TRANSFER')}
                          loading={pay.input === 'BANK_TRANSFER'}
                          disabled={pay.busy || reference.trim().length < 4}
                        />
                      </Fold>
                    )}
                    {!how.online && !upi && !how.cash && (
                      <Text style={s.body}>{how.payeeName} has not said how to pay yet. Ask them directly.</Text>
                    )}
                    <Problem>{pay.error}</Problem>
                  </>
                )}
                {(paid || how.waiting || sent) && (
                  <Button label="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
                )}
                <LinkText onPress={() => router.push('/payments')}>Payments and receipts</LinkText>
              </>
            );
          }}
        </Load>
      )}
    </Screen>
  );
}
