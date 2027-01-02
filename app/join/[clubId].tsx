import { useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { ClubDetail, EnrollmentDecision, EnrollmentStep, MembershipsResponse, TrialSession } from '@/api/types';
import { ChoosePlayer } from '@/ui/choose-player';
import { Button, Card, Chips, confirm, Fold, LinkText, Load, ManyChips, Notice, Problem, Ratings, Screen, Tag } from '@/ui/components';
import { callNumber } from '@/ui/device';
import { s, spacing } from '@/ui/theme';
import { BILLING, day, inr, LEVELS, plural, say, span, time, timetable, when } from '@/ui/words';

/**
 * Joining a club, one step at a time. Every club does this in its own way, so
 * the server says which step comes next and this only shows it.
 */
export default function JoinScreen() {
  const params = useLocalSearchParams<{ clubId: string; playerId?: string; batchId?: string; packageId?: string }>();
  const [playerId, setPlayerId] = useState(params.playerId ?? null);
  const [batchId, setBatchId] = useState(params.batchId ?? null);
  const [packageId, setPackageId] = useState(params.packageId ?? null);
  const club = useGet<ClubDetail>(`/api/v1/clubs/${params.clubId}`);
  const state = useGet<EnrollmentDecision>(playerId ? '/api/v1/enrollment' : null, {
    query: { playerProfileId: playerId, clubId: params.clubId, batchId, packageId },
  });

  return (
    <Screen title="Join">
      <Load of={club}>
        {(data) => (
          <>
            <Text style={s.h1}>{data.name}</Text>
            <ChoosePlayer value={playerId} onChange={setPlayerId} question="Who is joining?" />
            {playerId && (
              <Load of={state}>
                {(decision) => (
                  <Step
                    club={data}
                    playerId={playerId}
                    decision={decision}
                    chosenPackage={packageId}
                    pickBatch={(id) => {
                      setBatchId(id);
                      setPackageId(null);
                    }}
                    pickPackage={setPackageId}
                  />
                )}
              </Load>
            )}
          </>
        )}
      </Load>
    </Screen>
  );
}

const NEXT: Partial<Record<EnrollmentStep, string>> = {
  CONSENT_REQUIRED: 'Your permission',
  BOOK_DEMO: 'Book a demo session',
  AWAITING_DEMO: 'Come to the demo',
  AWAITING_DEMO_FEEDBACK: 'The coach writes to you',
  POST_DEMO_REVIEW: 'Read what the coach says',
  AWAITING_BATCH_ASSIGNMENT: 'The club chooses a batch',
  SELECT_BATCH: 'Choose a batch',
  SELECT_PACKAGE: 'Choose a fee',
  TRIAL_AVAILABLE: 'Try a session, if you like',
  PAYMENT: 'Pay',
  AWAITING_APPROVAL: 'The club says yes',
  ACTIVE: 'Start training',
};

interface StepProps {
  club: ClubDetail;
  playerId: string;
  decision: EnrollmentDecision;
  chosenPackage: string | null;
  pickBatch: (id: string | null) => void;
  pickPackage: (id: string | null) => void;
}

function Step(props: StepProps) {
  const { decision } = props;
  return (
    <>
      <StepBody {...props} />
      {decision.remainingSteps.length > 0 && !decision.terminal && !['ACTIVE', 'PAYMENT_INSTALMENTS_PENDING'].includes(decision.step) && (
        <Card title="After this">
          {decision.remainingSteps.map((step, index) => (
            <Text key={step} style={s.muted}>
              {index + 1}. {NEXT[step]}
            </Text>
          ))}
        </Card>
      )}
    </>
  );
}

function StepBody({ club, playerId, decision, chosenPackage, pickBatch, pickPackage }: StepProps) {
  const { step, demo } = decision;
  const batch = club.batches.find(({ id }) => id === decision.batchId);
  const who = { playerProfileId: playerId, clubId: club.id };
  const canPick = club.config.memberPicksBatch;

  const acknowledge = useAction(() => api.patch(`/api/v1/demos/${demo!.id}`));
  const cancelDemo = useAction(() => api.delete(`/api/v1/demos/${demo!.id}`));
  const askPlacement = useAction(() => api.post('/api/v1/enrollment/placement', who));
  const wait = useAction(() => api.post<{ position: number }>('/api/v1/enrollment/waitlist', { ...who, batchId: decision.batchId }));
  const stopWaiting = useAction(() => api.delete('/api/v1/enrollment/waitlist', { playerProfileId: playerId, batchId: decision.batchId }));
  const error = acknowledge.error ?? cancelDemo.error ?? askPlacement.error ?? wait.error ?? stopWaiting.error;

  switch (step) {
    case 'CONSENT_REQUIRED':
      return (
        <Card title="Your permission first">
          <Text style={s.body}>A club may only train a child once a parent has agreed and shown who they are.</Text>
          <Button
            label="Continue"
            onPress={() => router.push({ pathname: '/consent/[playerId]', params: { playerId, clubId: club.id } })}
          />
        </Card>
      );

    case 'BOOK_DEMO':
      return (
        <Card title={demo?.status === 'NO_SHOW' ? 'You missed the demo' : 'Start with a demo'}>
          <Text style={s.body}>The coach watches {demo?.status === 'NO_SHOW' ? 'a demo session' : 'one session'} and suggests the right batch.</Text>
          <Button
            label="Choose a time"
            onPress={() => router.push({ pathname: '/demo/[clubId]', params: { clubId: club.id, playerId } })}
          />
        </Card>
      );

    case 'AWAITING_DEMO':
      return (
        <Card title="Demo booked">
          <Text style={s.body}>{demo && `${when(demo.scheduledAt)}, ${time(demo.scheduledAt)}`}</Text>
          {demo?.feeStatus === 'OWED' && (
            <Button label={`Pay ${inr(demo.feePaise)}`} onPress={() => router.push({ pathname: '/pay', params: { demoBookingId: demo.id } })} />
          )}
          {demo?.feeStatus === 'PENDING' && <Text style={s.muted}>The club is checking your payment.</Text>}
          <Problem>{error}</Problem>
          <Button
            small
            variant="secondary"
            label="Cancel the demo"
            loading={cancelDemo.busy}
            onPress={() => confirm('Cancel the demo?', 'The place goes to somebody else.', 'Cancel demo', () => cancelDemo.run())}
          />
        </Card>
      );

    case 'AWAITING_DEMO_FEEDBACK':
      return (
        <Card title="Thank you for coming">
          <Text style={s.body}>The coach is writing down how it went. You will get a message when it is ready.</Text>
        </Card>
      );

    case 'POST_DEMO_REVIEW': {
      const suggested = club.batches.find(({ id }) => id === demo?.recommendedBatchId);
      const fee = suggested?.packages.find(({ id }) => id === demo?.recommendedPackageId);
      return (
        <Card title="How the demo went">
          {demo?.coachFeedback && <Text style={s.body}>{demo.coachFeedback}</Text>}
          {demo?.coachName && <Text style={s.muted}>Coach {demo.coachName}</Text>}
          {demo?.skillRatings && <Ratings ratings={demo.skillRatings} />}
          {suggested && (
            <Notice tone="good">{`Suggested batch: ${suggested.name}${fee ? `, ${fee.tierName} at ${inr(fee.pricePaise)} ${say(BILLING, fee.billingType)}` : ''}`}</Notice>
          )}
          <Problem>{error}</Problem>
          <Button label="Continue" onPress={() => acknowledge.run()} loading={acknowledge.busy} />
        </Card>
      );
    }

    case 'AWAITING_BATCH_ASSIGNMENT':
      return (
        <Card title="The club chooses the batch">
          {decision.availableActions.includes('REQUEST_PLACEMENT') ? (
            <>
              <Text style={s.body}>Ask the club to place this player. You then see the fee and pay.</Text>
              <Problem>{error}</Problem>
              <Button label="Ask for a place" onPress={() => askPlacement.run()} loading={askPlacement.busy} />
            </>
          ) : (
            <Text style={s.body}>You have asked for a place. You will get a message when the club has chosen one.</Text>
          )}
          <Contact club={club} />
        </Card>
      );

    case 'SELECT_BATCH':
      return <PickBatch club={club} onPick={pickBatch} />;

    case 'AGE_BAND_MISMATCH':
    case 'CAPACITY_BLOCKED':
      return (
        <Card title={step === 'CAPACITY_BLOCKED' ? 'This batch is full' : 'Not the right age'}>
          <Text style={s.body}>{decision.reason}</Text>
          {canPick && <Button label="Choose another batch" onPress={() => pickBatch(null)} />}
          <Contact club={club} />
        </Card>
      );

    case 'OFFER_WAITLIST':
      return (
        <Card title={batch ? `${batch.name} is full` : 'This batch is full'}>
          <Text style={s.body}>Join the waitlist and get a message when a place opens.</Text>
          <Problem>{error}</Problem>
          <Button label="Join the waitlist" onPress={() => wait.run()} loading={wait.busy} />
          {canPick && <Button label="Choose another batch" variant="secondary" onPress={() => pickBatch(null)} />}
        </Card>
      );

    case 'WAITLISTED':
      return (
        <Card title="On the waitlist">
          <Text style={s.body}>
            {batch ? `For ${batch.name}. ` : ''}You will get a message when a place opens.
            {wait.result && ` You are number ${wait.result.position}.`}
          </Text>
          <Problem>{error}</Problem>
          {canPick && <Button label="Choose another batch" variant="secondary" onPress={() => pickBatch(null)} />}
          <Button
            small
            variant="secondary"
            label="Leave the waitlist"
            loading={stopWaiting.busy}
            onPress={() => confirm('Leave the waitlist?', 'You lose your place in the queue.', 'Leave', () => stopWaiting.run())}
          />
        </Card>
      );

    case 'SELECT_PACKAGE':
      return batch ? (
        <PickPackage batch={batch} onPick={pickPackage} onBack={canPick ? () => pickBatch(null) : undefined} />
      ) : (
        <PickBatch club={club} onPick={pickBatch} />
      );

    case 'TRIAL_AVAILABLE':
    case 'PAYMENT':
      return decision.membershipId ? (
        <PayNow membershipId={decision.membershipId} />
      ) : (
        <>
          {step === 'TRIAL_AVAILABLE' && <Trial club={club} playerId={playerId} decision={decision} />}
          <Confirm
            key={decision.packageId}
            club={club}
            playerId={playerId}
            decision={decision}
            onBack={chosenPackage ? () => pickPackage(null) : undefined}
          />
        </>
      );

    case 'AWAITING_APPROVAL':
      return (
        <Card title="The club is looking at this">
          <Text style={s.body}>You have paid. You will get a message as soon as the club says yes.</Text>
          <Contact club={club} />
        </Card>
      );

    case 'REJECTED':
      return (
        <Card title="The club said no">
          <Text style={s.body}>Anything you paid is given back.</Text>
          <Contact club={club} />
          <Button label="Find another club" variant="secondary" onPress={() => router.replace('/clubs')} />
        </Card>
      );

    case 'PAYMENT_INSTALMENTS_PENDING':
    case 'ACTIVE':
      return (
        <Card title="You are in">
          {batch && (
            <Text style={s.body}>
              {batch.name}
              {'\n'}
              {timetable(batch.schedule)}
            </Text>
          )}
          <Button label="See your training" onPress={() => router.replace('/home')} />
          {decision.membershipId && (
            <Button
              label="Membership and fees"
              variant="secondary"
              onPress={() => router.replace({ pathname: '/membership/[membershipId]', params: { membershipId: decision.membershipId! } })}
            />
          )}
        </Card>
      );
  }
}

function Contact({ club }: { club: ClubDetail }) {
  if (!club.contactPhone) return null;
  return <LinkText onPress={() => callNumber(club.contactPhone!)}>{`Call the club, ${club.contactPhone}`}</LinkText>;
}

function PickBatch({ club, onPick }: { club: ClubDetail; onPick: (id: string) => void }) {
  return (
    <>
      <Text style={s.h2}>Choose a batch</Text>
      {club.batches.map((batch) => (
        <Card key={batch.id}>
          <View style={s.rowBetween}>
            <Text style={[s.h3, s.grow]}>{batch.name}</Text>
            <Tag label={batch.spotsLeft > 0 ? `${plural(batch.spotsLeft, 'place')} left` : 'Full'} tone={batch.spotsLeft > 0 ? 'good' : 'warn'} />
          </View>
          <Text style={s.body}>{timetable(batch.schedule)}</Text>
          <Text style={s.muted}>
            Ages {batch.minAge} to {batch.maxAge}, {say(LEVELS, batch.skillLevel).toLowerCase()}, {batch.centre.name}
          </Text>
          <Button small label="Choose" onPress={() => onPick(batch.id)} />
        </Card>
      ))}
    </>
  );
}

type Batch = ClubDetail['batches'][number];

function PickPackage({ batch, onPick, onBack }: { batch: Batch; onPick: (id: string) => void; onBack?: () => void }) {
  return (
    <>
      <Text style={s.h2}>{batch.name}</Text>
      <Text style={s.muted}>{timetable(batch.schedule)}</Text>
      {batch.packages.map((pkg) => (
        <Card key={pkg.id}>
          <View style={s.rowBetween}>
            <Text style={[s.h3, s.grow]}>{pkg.tierName}</Text>
            <Text style={s.h3}>
              {inr(pkg.pricePaise)} {say(BILLING, pkg.billingType)}
            </Text>
          </View>
          {(pkg.description || pkg.inclusions.length > 0) && (
            <Text style={s.muted}>{[pkg.description, ...pkg.inclusions].filter(Boolean).join(', ')}</Text>
          )}
          {pkg.registrationFeePaise > 0 && <Text style={s.muted}>{inr(pkg.registrationFeePaise)} once, to register</Text>}
          <Button small label="Choose" onPress={() => onPick(pkg.id)} />
        </Card>
      ))}
      {onBack && <LinkText onPress={onBack}>Choose another batch</LinkText>}
    </>
  );
}

/** What will be paid, with the extras and whether to split it. */
function Confirm({ club, playerId, decision, onBack }: { club: ClubDetail; playerId: string; decision: EnrollmentDecision; onBack?: () => void }) {
  const batch = club.batches.find(({ id }) => id === decision.batchId);
  const pkg = batch?.packages.find(({ id }) => id === decision.packageId);
  const [extras, setExtras] = useState<string[]>([]);
  const [split, setSplit] = useState<string | null>('FULL');
  const memberships = useGet<MembershipsResponse>('/api/v1/memberships');
  const wallet = memberships.data?.walletBalancePaise ?? 0;
  const maySplit = decision.availableActions.includes('PAY_INSTALMENT') && Boolean(pkg?.partPaymentAllowed);

  const join = useAction(
    () =>
      api.post<{ membershipId: string }>('/api/v1/enrollment', {
        playerProfileId: playerId,
        clubId: club.id,
        batchId: decision.batchId,
        packageId: decision.packageId,
        selectedAddOnNames: extras,
        applyWalletCredit: true,
        usePartPayment: maySplit && split === 'PARTS',
      }),
    async ({ membershipId }) => {
      const { players } = await api.get<MembershipsResponse>('/api/v1/memberships');
      const fee = players
        .flatMap((player) => player.memberships)
        .find(({ id }) => id === membershipId)
        ?.instalments.find((instalment) => !instalment.paidAt);
      if (fee) router.push({ pathname: '/pay', params: { instalmentId: fee.id } });
    },
  );
  if (!batch || !pkg) return null;

  const must = pkg.addOns.filter((extra) => extra.mandatory);
  const may = pkg.addOns.filter((extra) => !extra.mandatory);
  const lines: Array<[string, number]> = [
    [pkg.tierName, pkg.pricePaise],
    ...(pkg.registrationFeePaise ? [['Registration, once', pkg.registrationFeePaise] as [string, number]] : []),
    ...[...must, ...may.filter(({ name }) => extras.includes(name))].map((extra): [string, number] => [extra.name, extra.pricePaise]),
  ];
  const total = lines.reduce((sum, [, amount]) => sum + amount, 0);
  const credit = Math.min(wallet, total);

  return (
    <Card title={batch.name}>
      <Text style={s.muted}>{timetable(batch.schedule)}</Text>
      {may.length > 0 && (
        <ManyChips
          label="Add"
          options={may.map((extra) => ({ value: extra.name, label: `${extra.name}, ${inr(extra.pricePaise)}` }))}
          value={extras}
          onChange={setExtras}
        />
      )}
      <View style={{ gap: spacing.xs, paddingVertical: spacing.sm }}>
        {lines.map(([label, amount]) => (
          <View key={label} style={s.rowBetween}>
            <Text style={[s.body, s.grow]}>{label}</Text>
            <Text style={s.body}>{inr(amount)}</Text>
          </View>
        ))}
        {credit > 0 && (
          <View style={s.rowBetween}>
            <Text style={[s.body, s.grow]}>From your wallet</Text>
            <Text style={s.body}>−{inr(credit)}</Text>
          </View>
        )}
        <View style={s.rowBetween}>
          <Text style={[s.h3, s.grow]}>Total</Text>
          <Text style={s.h3}>{inr(total - credit)}</Text>
        </View>
      </View>
      {maySplit && (
        <Chips
          label="Pay"
          options={[
            { value: 'FULL', label: 'All at once' },
            { value: 'PARTS', label: `In ${club.config.partPaymentSplits} parts` },
          ]}
          value={split}
          onChange={setSplit}
        />
      )}
      <Problem>{join.error}</Problem>
      <Button label="Join and pay" onPress={() => join.run()} loading={join.busy} />
      {onBack && <LinkText onPress={onBack}>Choose another fee</LinkText>}
    </Card>
  );
}

/** Joined, with the first fee still to pay. */
function PayNow({ membershipId }: { membershipId: string }) {
  const memberships = useGet<MembershipsResponse>('/api/v1/memberships');
  return (
    <Load of={memberships}>
      {({ players }) => {
        const fee = players
          .flatMap((player) => player.memberships)
          .find(({ id }) => id === membershipId)
          ?.instalments.find((instalment) => !instalment.paidAt);
        return (
          <Card title={fee?.beingChecked ? 'The club is checking your payment' : 'One last step'}>
            <Text style={s.body}>
              {fee?.beingChecked ? 'You will get a message when it has arrived.' : 'The place is yours once the first fee is paid.'}
            </Text>
            {fee && (
              <Button
                label={fee.beingChecked ? 'See the payment' : `Pay ${inr(fee.amountPaise)}`}
                variant={fee.beingChecked ? 'secondary' : 'primary'}
                onPress={() => router.push({ pathname: '/pay', params: { instalmentId: fee.id } })}
              />
            )}
            <LinkText onPress={() => router.push({ pathname: '/membership/[membershipId]', params: { membershipId } })}>
              See the membership
            </LinkText>
          </Card>
        );
      }}
    </Load>
  );
}

function Trial({ club, playerId, decision }: { club: ClubDetail; playerId: string; decision: EnrollmentDecision }) {
  const sessions = useGet<TrialSession[]>('/api/v1/enrollment/trial', { query: { batchId: decision.batchId } });
  const book = useAction((sessionId: string) =>
    api.post<{ startsAt: string }>('/api/v1/enrollment/trial', {
      playerProfileId: playerId,
      clubId: club.id,
      batchId: decision.batchId,
      packageId: decision.packageId ?? undefined,
      sessionId,
    }),
  );
  return (
    <Card title="Try it first">
      <Text style={s.body}>{decision.reason}</Text>
      <Problem>{book.error}</Problem>
      {book.result ? (
        <Notice tone="good">{`Booked for ${day(book.result.startsAt)}. It is on your home screen.`}</Notice>
      ) : (
        <Fold label="Choose a session to try">
          <Load of={sessions}>
            {(list) => (
              <>
                {list.length === 0 && <Text style={s.muted}>No sessions are planned yet.</Text>}
                {list.map((session) => (
                  <Button
                    key={session.id}
                    small
                    variant="secondary"
                    label={`${day(session.startsAt)}, ${span(session.startsAt, session.endsAt)}`}
                    onPress={() => book.run(session.id)}
                    loading={book.input === session.id}
                    disabled={book.busy}
                  />
                ))}
              </>
            )}
          </Load>
        </Fold>
      )}
    </Card>
  );
}
