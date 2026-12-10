import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useStore } from '@/state/store';
import { useCurrentLocation } from '@/services/location';
import { radius, spacing } from '@/theme/tokens';
import {
  currentHeadway,
  dhakaClock,
  distanceLabel,
  estimateWalk,
  maskIdm,
  minutesLabel,
  nextDepartures,
  num,
  quoteFare,
  relativeAge,
  serviceStatus,
  taka,
  timeLabel,
  type Departure,
} from '@/core';
import { OfflineBanner } from '@/ui/layout';
import { StationCode } from '@/ui/metro';
import { Button, Card, Icon, InfoBadge, Notice, SectionHeader, Text, type IconName } from '@/ui/primitives';
import { cardBalance, useAlerts, useNow, usePrimaryCard } from '@/ui/hooks';

const AT_STATION_M = 200;
const MONTHS_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
const DAYS_BN = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহস্পতি', 'শুক্র', 'শনি'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function useDepartureLabel() {
  const { t, lang } = useApp();
  return (d?: Departure) => (!d ? '—' : d.inMinutes <= 0 ? t('hub.departingNow') : t('hub.inMin', { m: num(d.inMinutes, lang) }));
}

function Hero() {
  const { t, lang, colors } = useApp();
  const setLang = useStore((s) => s.setLang);
  const insets = useSafeAreaInsets();
  const now = useNow(20_000);
  const c = dhakaClock(now);
  const greetingKey = c.minutes < 12 * 60 ? 'morning' : c.minutes < 17 * 60 ? 'afternoon' : 'evening';
  const hm = `${String(Math.floor(c.minutes / 60)).padStart(2, '0')}:${String(c.minutes % 60).padStart(2, '0')}`;
  const [time, ampm] = timeLabel(hm, lang).split(' ');
  const [y, m, d] = c.isoDate.split('-').map(Number);
  const date = lang === 'bn' ? `${DAYS_BN[c.dayOfWeek]}, ${num(d, lang)} ${MONTHS_BN[m - 1]} ${num(y, lang)}` : `${DAYS_EN[c.dayOfWeek]}, ${d} ${MONTHS_EN[m - 1]} ${y}`;
  return (
    <View style={{ paddingTop: insets.top + spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden' }}>
      <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%">
        <Defs>
          <LinearGradient id="hero" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.cardGradient[0]} />
            <Stop offset="1" stopColor={colors.cardGradient[1]} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#hero)" />
        {/* the MRT-6 line, faintly, as a background motif */}
        <Path d="M300 -20 C 260 80, 360 140, 330 260 S 380 380, 420 420" stroke="rgba(255,255,255,0.08)" strokeWidth={22} fill="none" />
        <Circle cx={318} cy={70} r={12} stroke="rgba(255,255,255,0.12)" strokeWidth={4} fill="none" />
        <Circle cx={340} cy={225} r={12} stroke="rgba(255,255,255,0.12)" strokeWidth={4} fill="none" />
      </Svg>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="train" size={20} color={colors.accent} />
        </View>
        <Text variant="headline" style={{ color: '#fff', flex: 1 }}>
          {t('appName')}
        </Text>
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: radius.pill, padding: 3 }}>
          {(['en', 'bn'] as const).map((l) => (
            <Pressable
              key={l}
              accessibilityRole="tab"
              accessibilityState={{ selected: lang === l }}
              accessibilityLabel={l === 'en' ? 'English' : 'বাংলা'}
              onPress={() => setLang(l)}
              style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: lang === l ? '#fff' : 'transparent' }}
            >
              <Text variant="micro" style={{ color: lang === l ? colors.primary : '#fff' }}>
                {l === 'en' ? 'EN' : 'বাং'}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.settings')} onPress={() => router.push('/settings')} hitSlop={10} style={{ padding: 4 }}>
          <Icon name="options-outline" size={22} color="#fff" />
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: spacing.xl }}>
        <View style={{ flex: 1 }}>
          <Text variant="callout" style={{ color: 'rgba(255,255,255,0.85)' }}>
            ☀ {t(`home.greeting.${greetingKey}`)}
          </Text>
          <Text variant="title" style={{ color: '#fff', fontSize: 25, lineHeight: lang === 'bn' ? 36 : 31 }}>
            {t('hub.whereTo')}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text variant="title" style={{ color: '#fff' }}>
            {time} <Text variant="micro" style={{ color: 'rgba(255,255,255,0.85)' }}>{ampm}</Text>
          </Text>
          <Text variant="micro" style={{ color: 'rgba(255,255,255,0.85)' }}>
            {date}
          </Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="search"
        accessibilityLabel={t('hub.searchHint')}
        onPress={() => router.push('/journey')}
        style={({ pressed }) => ({
          marginTop: spacing.lg,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          backgroundColor: '#fff',
          borderRadius: radius.lg,
          paddingHorizontal: spacing.lg,
          minHeight: 54,
          opacity: pressed ? 0.9 : 1,
        })}
      >
        <Icon name="search" size={20} color="#00704A" />
        <Text style={{ flex: 1, color: '#55635E' }} numberOfLines={1}>
          {t('hub.searchHint')}
        </Text>
        <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: '#FCE8EB', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="arrow-forward" size={16} color="#D7263D" />
        </View>
      </Pressable>
    </View>
  );
}

function StatusCard() {
  const { t, lang, colors, loc } = useApp();
  const net = useNetwork();
  const now = useNow();
  const status = serviceStatus(net, now);
  const headway = currentHeadway(net, now);
  const alerts = useAlerts();
  const first = alerts.data?.[0];
  const title =
    status.kind === 'running'
      ? t('hub.trainsRunning')
      : status.kind === 'not-started'
        ? t('home.serviceNotStarted', { time: timeLabel(status.firstTrain, lang) })
        : status.kind === 'ended'
          ? t('home.serviceEnded')
          : t('home.noService');
  return (
    <Card onPress={() => router.push('/live')} accessibilityLabel={title}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: status.kind === 'running' ? colors.success : colors.warning }} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">{title}</Text>
          {status.kind === 'running' && headway ? (
            <Text variant="caption" tone="muted">
              {t('hub.every', { m: num(headway, lang) })} · {t('common.estimated')}
            </Text>
          ) : null}
        </View>
        <Text variant="callout" tone="primary">
          {t('hub.timetable')} ›
        </Text>
      </View>
      {first ? (
        <Notice tone={first.severity === 'info' ? 'info' : first.severity === 'minor' ? 'warning' : 'danger'}>
          <Text variant="callout">{loc(first.title)}</Text>
        </Notice>
      ) : null}
    </Card>
  );
}

function NearestCard() {
  const { t, loc, lang, colors } = useApp();
  const net = useNetwork();
  const stamps = useStore((s) => s.stamps);
  const { status, position, refresh } = useCurrentLocation({ auto: true });
  const now = useNow();
  const depLabel = useDepartureLabel();
  if (status !== 'granted' || !position) {
    return (
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="navigate" size={16} color={colors.accent} />
          <Text variant="caption" tone="muted">
            {t('home.nearestStation')}
          </Text>
        </View>
        <Text tone="muted">{t('home.locationOff')}</Text>
        <Button label={t('home.enableLocation')} icon="locate" variant="secondary" onPress={() => refresh(true)} />
      </Card>
    );
  }
  const [{ station, meters }] = net.nearest(position, 1);
  const walk = estimateWalk(position, station);
  const atStation = meters <= AT_STATION_M;
  const south = nextDepartures(net, station.id, 'southbound', now, 1)[0];
  const north = nextDepartures(net, station.id, 'northbound', now, 1)[0];
  const southEnd = net.stations[net.stations.length - 1];
  const northEnd = net.stations[0];
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="navigate" size={16} color={colors.accent} />
        <Text variant="caption" tone="muted" style={{ flex: 1 }}>
          {t('home.nearestStation')}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.retry')} onPress={() => refresh(true)} hitSlop={10}>
          <Icon name="refresh" size={18} color={colors.textMuted} />
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={() => router.push(`/station/${station.id}`)} style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <StationCode code={station.code} />
          <Text variant="title">{loc(station.name)}</Text>
        </View>
        <Text variant="callout" style={{ color: atStation ? colors.success : colors.textMuted }}>
          {atStation ? t('hub.atStation') : `${distanceLabel(walk.meters, lang)} · ${t('home.walkTo', { m: minutesLabel(walk.minutes, lang) })}`}
        </Text>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {station.id !== southEnd.id ? (
          <View style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md }}>
            <Text variant="caption" tone="muted">
              ↓ {loc(southEnd.name)}
            </Text>
            <Text variant="bodyStrong" style={{ color: colors.success }}>
              {depLabel(south)}
            </Text>
          </View>
        ) : null}
        {station.id !== northEnd.id ? (
          <View style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md }}>
            <Text variant="caption" tone="muted">
              ↑ {loc(northEnd.name)}
            </Text>
            <Text variant="bodyStrong" style={{ color: colors.success }}>
              {depLabel(north)}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Button label={t('hub.whereTo')} icon="git-branch-outline" variant="ghost" compact onPress={() => router.push({ pathname: '/fare', params: { from: station.id } })} style={{ borderWidth: 1, borderColor: colors.border, flex: 1 }} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          {stamps[station.id] ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accentSoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 }}>
              <Icon name="checkmark-circle" size={14} color={colors.accent} />
              <Text variant="micro" tone="accent">
                {t('hub.stamped')}
              </Text>
            </View>
          ) : (
            <Text variant="micro" tone="faint">
              {t('hub.notStamped')}
            </Text>
          )}
        </View>
      </View>
      {south || north ? <InfoBadge state="estimated" /> : null}
    </Card>
  );
}

function CommuteCard() {
  const { t, loc, lang, colors } = useApp();
  const net = useNetwork();
  const commute = useStore((s) => s.commute);
  const favourites = useStore((s) => s.favouriteRoutes);
  const product = useStore((s) => s.defaultProduct);
  const startTrip = useStore((s) => s.startTrip);
  const now = useNow();
  const depLabel = useDepartureLabel();
  const route = commute ?? (favourites[0] ? { ...favourites[0], label: 'other' as const } : null);
  if (!route || !net.byId.get(route.fromId) || !net.byId.get(route.toId)) {
    return (
      <Card onPress={() => router.push('/fare')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Icon name="briefcase-outline" size={18} color={colors.primary} />
          <Text style={{ flex: 1 }} tone="muted">
            {t('hub.noCommute')}
          </Text>
          <Icon name="chevron-forward" size={18} color={colors.textFaint} />
        </View>
      </Card>
    );
  }
  const from = net.byId.get(route.fromId)!;
  const to = net.byId.get(route.toId)!;
  const q = quoteFare(net, from.id, to.id);
  const fare = q.products.find((p) => p.product.id === product)?.fareBdt ?? q.baseFareBdt;
  const dir = net.direction(from.id, to.id);
  const next = nextDepartures(net, from.id, dir, now, 1)[0];
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Icon name="briefcase" size={12} color={colors.primary} />
          <Text variant="micro" tone="primary">
            {t(`hub.commute.${route.label}`)}
          </Text>
        </View>
        <View style={{ flex: 1 }} />
        <Text variant="bodyStrong" tone="primary">
          {taka(fare, lang)}
        </Text>
      </View>
      <Text variant="headline">
        {loc(from.name)} → {loc(to.name)}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <Text variant="caption" tone="muted">
            {t('hub.nextTrain')}
          </Text>
          <Text variant="title">{next ? timeLabel(next.time, lang) : '—'}</Text>
          <Text variant="caption" style={{ color: colors.success }}>
            {depLabel(next)}
          </Text>
        </View>
        <Button
          label={t('hub.startTrip')}
          icon="play"
          disabled={!next}
          onPress={() => {
            startTrip({ fromId: from.id, toId: to.id, startedAt: new Date().toISOString(), departureMinutes: next ? next.minutes : dhakaClock(new Date()).minutes, product });
            router.push('/trip');
          }}
        />
      </View>
    </Card>
  );
}

function ActiveTripBanner() {
  const { t, loc, colors } = useApp();
  const net = useNetwork();
  const trip = useStore((s) => s.activeTrip);
  if (!trip) return null;
  const from = net.byId.get(trip.fromId);
  const to = net.byId.get(trip.toId);
  if (!from || !to) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/trip')}
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.primary, borderRadius: radius.lg, padding: spacing.lg }}
    >
      <Icon name="train" size={22} color={colors.onPrimary} />
      <View style={{ flex: 1 }}>
        <Text variant="caption" style={{ color: colors.onPrimary, opacity: 0.85 }}>
          {t('trip.title')}
        </Text>
        <Text variant="bodyStrong" style={{ color: colors.onPrimary }}>
          {loc(from.name)} → {loc(to.name)}
        </Text>
      </View>
      <Icon name="chevron-forward" size={20} color={colors.onPrimary} />
    </Pressable>
  );
}

const ACTIONS: { key: keyof typeof ACTION_ROUTES; icon: IconName; color: string }[] = [
  { key: 'plan', icon: 'git-branch', color: '#E5484D' },
  { key: 'map', icon: 'map', color: '#12A150' },
  { key: 'fare', icon: 'calculator', color: '#F59E0B' },
  { key: 'nearest', icon: 'locate', color: '#7C5CFC' },
  { key: 'timings', icon: 'time', color: '#0EA5C6' },
  { key: 'safety', icon: 'shield-checkmark', color: '#2B5FD9' },
  { key: 'places', icon: 'compass', color: '#E0499B' },
  { key: 'passport', icon: 'ribbon', color: '#EA7A17' },
];
const ACTION_ROUTES = {
  plan: '/journey',
  map: '/map',
  fare: '/fare',
  nearest: '/map',
  timings: '/live',
  safety: '/safety',
  places: '/explore',
  passport: '/passport',
} as const;

function QuickActions() {
  const { t } = useApp();
  return (
    <Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.lg }}>
        {ACTIONS.map((a) => (
          <Pressable
            key={a.key}
            accessibilityRole="button"
            accessibilityLabel={t(`hub.actions.${a.key}`)}
            onPress={() => router.push(ACTION_ROUTES[a.key])}
            style={({ pressed }) => ({ width: '25%', alignItems: 'center', gap: 6, opacity: pressed ? 0.6 : 1 })}
          >
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: a.color, alignItems: 'center', justifyContent: 'center', shadowColor: a.color, shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 }}>
              <Icon name={a.icon} size={23} color="#fff" />
            </View>
            <Text variant="micro" center numberOfLines={2} style={{ paddingHorizontal: 2 }}>
              {t(`hub.actions.${a.key}`)}
            </Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

function WalletStrip() {
  const { t, lang, colors } = useApp();
  const card = usePrimaryCard();
  const now = useNow(60_000);
  const bal = card ? cardBalance(card) : null;
  return (
    <Card onPress={() => router.push('/cards')}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="card" size={22} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="caption" tone="muted">
            {card ? `${t(`cards.cardKind.${card.kind}`)} · ${card.nickname || maskIdm(card.idm)}` : t('home.myCard')}
          </Text>
          <Text variant="headline">{card && bal?.amount != null ? taka(bal.amount, lang) : t('cards.scan')}</Text>
          {bal?.at ? (
            <Text variant="micro" tone="faint">
              {bal.state === 'manual' ? t('cards.balanceManual') : t('cards.balanceCached')} · {relativeAge(bal.at, now, lang)}
            </Text>
          ) : null}
        </View>
        <Button compact variant="secondary" icon="wallet-outline" label={t('home.recharge')} onPress={() => router.push('/recharge')} />
      </View>
    </Card>
  );
}

export default function Home() {
  const { t, colors } = useApp();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Hero />
        <OfflineBanner />
        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md, marginTop: spacing.lg }}>
          <ActiveTripBanner />
          <StatusCard />
          <NearestCard />
          <CommuteCard />
          <WalletStrip />
          <SectionHeader title={t('hub.quickActions')} />
          <QuickActions />
        </View>
      </ScrollView>
    </View>
  );
}
