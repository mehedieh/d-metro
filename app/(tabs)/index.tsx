import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useStore } from '@/state/store';
import { useCurrentLocation } from '@/services/location';
import { hasBackend } from '@/services/config';
import { radius, spacing } from '@/theme/tokens';
import { dhakaClock, distanceLabel, estimateWalk, maskIdm, minutesLabel, nextDepartures, relativeAge, serviceStatus, taka, timeLabel } from '@/core';
import { Screen } from '@/ui/layout';
import { StationCode, StationPickerField } from '@/ui/metro';
import { Button, Card, Icon, InfoBadge, Notice, Row, SectionHeader, Text, type IconName } from '@/ui/primitives';
import { FareResult } from '@/ui/fare-result';
import { cardBalance, useAlerts, useNow, usePrimaryCard } from '@/ui/hooks';

function Greeting() {
  const { t } = useApp();
  const now = useNow(60_000);
  const m = dhakaClock(now).minutes;
  const key = m < 12 * 60 ? 'morning' : m < 17 * 60 ? 'afternoon' : 'evening';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing.md }}>
      <View style={{ flex: 1 }}>
        <Text variant="title">{t(`home.greeting.${key}`)} 👋</Text>
        <Text tone="muted">{t('home.whereTo')}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.settings')}
        onPress={() => router.push('/settings')}
        hitSlop={10}
        style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name="settings-outline" size={24} />
      </Pressable>
    </View>
  );
}

function WalletCard() {
  const { colors, t, lang } = useApp();
  const card = usePrimaryCard();
  const now = useNow(60_000);
  const bal = card ? cardBalance(card) : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={card && bal?.amount != null ? `${t('cards.balance')} ${taka(bal.amount, lang)}` : t('cards.scan')}
      onPress={() => router.push('/cards')}
      style={({ pressed }) => ({ marginTop: spacing.lg, borderRadius: radius.xl, overflow: 'hidden', opacity: pressed ? 0.92 : 1 })}
    >
      <Svg style={{ position: 'absolute', width: '100%', height: '100%' }}>
        <Defs>
          <LinearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.cardGradient[0]} />
            <Stop offset="1" stopColor={colors.cardGradient[1]} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#g)" />
      </Svg>
      <View style={{ padding: spacing.xl, gap: spacing.sm, minHeight: 178 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ width: 36, height: 26, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.25)' }} />
          <Icon name="wifi" size={20} color="rgba(255,255,255,0.8)" />
        </View>
        {card && bal ? (
          <>
            <Text variant="caption" style={{ color: 'rgba(255,255,255,0.8)' }}>
              {t(`cards.cardKind.${card.kind}`)} · {t('cards.balance')}
            </Text>
            <Text variant="display" style={{ color: '#fff', fontSize: 34, lineHeight: 42 }}>
              {bal.amount != null ? taka(bal.amount, lang) : '—'}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text variant="caption" style={{ color: 'rgba(255,255,255,0.75)' }}>
                {card.nickname || maskIdm(card.idm)}
              </Text>
              <Text variant="micro" style={{ color: 'rgba(255,255,255,0.75)' }}>
                {bal.state === 'manual' ? t('cards.balanceManual') : t('cards.balanceCached')}
                {bal.at ? ` · ${relativeAge(bal.at, now, lang)}` : ''}
              </Text>
            </View>
          </>
        ) : (
          <>
            <Text variant="headline" style={{ color: '#fff' }}>
              {t('cards.noCards')}
            </Text>
            <Text variant="callout" style={{ color: 'rgba(255,255,255,0.8)' }}>
              {t('cards.noCardsBody')}
            </Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

const ACTIONS: { icon: IconName; key: 'quickFare' | 'planJourney' | 'live' | 'explore' | 'recharge' | 'info'; href: string; tint: 'primary' | 'accent' | 'info' | 'warning' }[] = [
  { icon: 'calculator-outline', key: 'quickFare', href: '/fare', tint: 'primary' },
  { icon: 'navigate-outline', key: 'planJourney', href: '/journey', tint: 'info' },
  { icon: 'train-outline', key: 'live', href: '/live', tint: 'accent' },
  { icon: 'compass-outline', key: 'explore', href: '/explore', tint: 'warning' },
  { icon: 'wallet-outline', key: 'recharge', href: '/recharge', tint: 'primary' },
  { icon: 'book-outline', key: 'info', href: '/info', tint: 'info' },
];

function QuickActions() {
  const { colors, t } = useApp();
  const tints = { primary: [colors.primarySoft, colors.primary], accent: [colors.accentSoft, colors.accent], info: [colors.infoSoft, colors.info], warning: [colors.warningSoft, colors.warning] };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.lg, rowGap: spacing.md }}>
      {ACTIONS.map((a) => (
        <Pressable
          key={a.key}
          accessibilityRole="button"
          accessibilityLabel={t(`home.${a.key}`)}
          onPress={() => router.push(a.href as never)}
          style={({ pressed }) => ({ width: '33.33%', alignItems: 'center', gap: 6, opacity: pressed ? 0.6 : 1 })}
        >
          <View style={{ width: 54, height: 54, borderRadius: 18, backgroundColor: tints[a.tint][0], alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={a.icon} size={24} color={tints[a.tint][1]} />
          </View>
          <Text variant="caption" center numberOfLines={1}>
            {t(`home.${a.key}`)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function NearestStation() {
  const { colors, t, loc, lang } = useApp();
  const net = useNetwork();
  const { status, position, refresh, inDhaka } = useCurrentLocation({ auto: true });
  const now = useNow();
  if (status !== 'granted' || !position) {
    return (
      <Card>
        <Row icon="location-outline" title={t('home.nearestStation')} subtitle={t('home.locationOff')} />
        <Button label={t('home.enableLocation')} icon="locate" variant="secondary" onPress={() => refresh(true)} />
      </Card>
    );
  }
  const [nearest] = net.nearest(position, 1);
  const walk = estimateWalk(position, nearest.station);
  const south = nextDepartures(net, nearest.station.id, 'southbound', now, 1)[0];
  const north = nextDepartures(net, nearest.station.id, 'northbound', now, 1)[0];
  return (
    <Card onPress={() => router.push(`/station/${nearest.station.id}`)} accessibilityLabel={`${t('home.nearestStation')}: ${loc(nearest.station.name)}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="train" size={22} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="caption" tone="muted">
            {t('home.nearestStation')}
          </Text>
          <Text variant="headline">{loc(nearest.station.name)}</Text>
          <Text variant="caption" tone="muted">
            {inDhaka === false ? '' : `${distanceLabel(walk.meters, lang)} · ${t('home.walkTo', { m: minutesLabel(walk.minutes, lang) })}`}
          </Text>
        </View>
        <StationCode code={nearest.station.code} />
      </View>
      {south || north ? (
        <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.md }}>
          {[
            { d: south, label: t('live.southbound') },
            { d: north, label: t('live.northbound') },
          ].map(({ d, label }) => (
            <View key={label} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.sm }}>
              <Text variant="micro" tone="muted">
                {label}
              </Text>
              <Text variant="bodyStrong">{d ? `${timeLabel(d.time, lang)} · ${minutesLabel(d.inMinutes, lang)}` : '—'}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {south || north ? (
        <View style={{ marginTop: spacing.sm }}>
          <InfoBadge state="estimated" />
        </View>
      ) : null}
    </Card>
  );
}

function QuickFare() {
  const { t } = useApp();
  const from = useStore((s) => s.fareFrom);
  const to = useStore((s) => s.fareTo);
  const setFare = useStore((s) => s.setFareStations);
  return (
    <Card>
      <View style={{ gap: spacing.sm }}>
        <StationPickerField label={t('common.from')} stationId={from} exclude={to} onChange={(id) => setFare(id, to)} />
        <StationPickerField label={t('common.to')} stationId={to} exclude={from} onChange={(id) => setFare(from, id)} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.swap')}
          onPress={() => setFare(to, from)}
          style={{ alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 }}
        >
          <Icon name="swap-vertical" size={16} />
          <Text variant="caption">{t('common.swap')}</Text>
        </Pressable>
      </View>
      {from && to && from !== to ? <FareResult fromId={from} toId={to} compact /> : <Text tone="muted">{t('fare.pickBoth')}</Text>}
    </Card>
  );
}

function ServiceStatusCard() {
  const { colors, t, loc, lang } = useApp();
  const net = useNetwork();
  const now = useNow();
  const status = serviceStatus(net, now);
  const alerts = useAlerts();
  const text =
    status.kind === 'running'
      ? t('home.serviceRunning')
      : status.kind === 'not-started'
        ? t('home.serviceNotStarted', { time: timeLabel(status.firstTrain, lang) })
        : status.kind === 'ended'
          ? t('home.serviceEnded')
          : t('home.noService');
  const dot = status.kind === 'running' ? colors.success : colors.warning;
  const items = alerts.data ?? [];
  return (
    <Card onPress={() => router.push('/alerts')} accessibilityLabel={`${t('home.line')}: ${text}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot }} />
        <Text variant="bodyStrong" style={{ flex: 1 }}>
          {t('home.line')} · {text}
        </Text>
        <Icon name="chevron-forward" size={18} color={colors.textFaint} />
      </View>
      <View style={{ marginTop: spacing.sm }}>
        {items.length ? (
          items.slice(0, 2).map((a) => (
            <Notice key={a.id} tone={a.severity === 'info' ? 'info' : a.severity === 'minor' ? 'warning' : 'danger'}>
              <Text variant="callout">{loc(a.title)}</Text>
            </Notice>
          ))
        ) : (
          <Text variant="caption" tone="muted">
            {alerts.isFetched || !hasBackend() ? t('home.noAlerts') : t('common.loading')}
          </Text>
        )}
      </View>
    </Card>
  );
}

export default function Home() {
  const { t } = useApp();
  return (
    <Screen>
      <Greeting />
      <WalletCard />
      <QuickActions />
      <SectionHeader title={t('home.nearestStation')} action={t('tabs.map')} onAction={() => router.push('/map')} />
      <NearestStation />
      <SectionHeader title={t('home.quickFare')} action={t('common.seeAll')} onAction={() => router.push('/fare')} />
      <QuickFare />
      <SectionHeader title={t('home.alerts')} />
      <ServiceStatusCard />
    </Screen>
  );
}
