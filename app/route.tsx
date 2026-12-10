import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useStore } from '@/state/store';
import { radius, spacing } from '@/theme/tokens';
import { dhakaClock, distanceLabel, minutesLabel, nextDepartures, num, quoteFare, taka, timeLabel, tripTimeline } from '@/core';
import { useNow } from '@/ui/hooks';
import { Screen } from '@/ui/layout';
import { StationCode } from '@/ui/metro';
import { Button, Card, EmptyState, Icon, InfoBadge, Text } from '@/ui/primitives';

export default function RouteScreen() {
  const { from, to } = useLocalSearchParams<{ from: string; to: string }>();
  const { t, loc, lang, colors } = useApp();
  const net = useNetwork();
  const now = useNow();
  const product = useStore((s) => s.defaultProduct);
  const startTrip = useStore((s) => s.startTrip);
  const favourites = useStore((s) => s.favouriteRoutes);
  const toggleFav = useStore((s) => s.toggleFavouriteRoute);
  const setCommute = useStore((s) => s.setCommute);
  const a = from ? net.byId.get(from) : undefined;
  const b = to ? net.byId.get(to) : undefined;
  if (!a || !b || a.id === b.id || a.status !== 'operational' || b.status !== 'operational') {
    return (
      <Screen back title={t('route.title')}>
        <EmptyState icon="alert-circle-outline" title={t('fare.pickBoth')} />
      </Screen>
    );
  }
  const q = quoteFare(net, a.id, b.id);
  const cardFare = q.products.find((p) => p.product.id === product) ?? q.products[1];
  const dir = net.direction(a.id, b.id);
  const terminus = dir === 'southbound' ? net.stations[net.stations.length - 1] : net.stations[0];
  const next = nextDepartures(net, a.id, dir, now, 1)[0];
  const depart = next ? next.minutes : dhakaClock(now).minutes;
  const stops = tripTimeline(net, a.id, b.id, depart);
  const isFav = favourites.some((r) => r.fromId === a.id && r.toId === b.id);

  return (
    <Screen
      back
      title={t('route.title')}
      right={<Button compact variant="ghost" icon={isFav ? 'star' : 'star-outline'} label="" onPress={() => toggleFav(a.id, b.id)} />}
    >
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {[
            { icon: 'alarm-outline' as const, v: num(q.estimatedMinutes, lang), l: t('route.min'), c: colors.accent },
            { icon: 'train-outline' as const, v: num(q.stops + 1, lang), l: t('route.stations'), c: colors.text },
            { icon: 'cash-outline' as const, v: taka(q.baseFareBdt, lang), l: t('route.fare'), c: colors.warning },
          ].map((s) => (
            <View key={s.l} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name={s.icon} size={22} color={s.c} />
              <View>
                <Text variant="headline">{s.v}</Text>
                <Text variant="micro" tone="faint">
                  {s.l}
                </Text>
              </View>
            </View>
          ))}
        </View>
        <Svg width="100%" height={22}>
          <Line x1="4%" y1={11} x2="96%" y2={11} stroke={colors.accent} strokeWidth={4} />
          {stops.map((s, i) => (
            <Circle key={s.station.id} cx={`${4 + (92 * i) / Math.max(1, stops.length - 1)}%`} cy={11} r={i === 0 || i === stops.length - 1 ? 7 : 4} fill={i === stops.length - 1 ? '#fff' : colors.accent} stroke={colors.accent} strokeWidth={3} />
          ))}
        </Svg>
        <View style={{ height: 1, backgroundColor: colors.border }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="callout">
            <Icon name="card-outline" size={14} /> {loc(cardFare.product.name)}: <Text variant="bodyStrong">{taka(cardFare.fareBdt, lang)}</Text>
          </Text>
          <Text variant="callout" tone="muted">
            {t('route.distance', { d: `≈ ${distanceLabel(q.distanceKm * 1000, lang)}` })}
          </Text>
        </View>
        <InfoBadge state="estimated" />
      </Card>

      <View style={{ marginTop: spacing.md, borderWidth: 1.5, borderColor: colors.accent, borderRadius: radius.lg, padding: spacing.lg, backgroundColor: colors.surface, gap: spacing.sm }}>
        <View style={{ alignSelf: 'flex-start', backgroundColor: colors.accent, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
          <Text variant="micro" style={{ color: '#fff' }}>
            {t('route.boardHere').toUpperCase()}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Text variant="title" style={{ flex: 1 }}>
            {loc(a.name)}
          </Text>
          <StationCode code={a.code} />
        </View>
        <Text variant="callout" tone="muted">
          {loc(net.line.name)} → {t('route.towards', { name: loc(terminus.name) })}
          {next ? ` · ${timeLabel(next.time, lang)} (${minutesLabel(Math.max(0, next.inMinutes), lang)})` : ''}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.accentSoft, borderRadius: radius.sm, padding: spacing.sm }}>
          <Icon name="woman-outline" size={16} color={colors.accent} />
          <Text variant="caption" style={{ flex: 1, color: colors.accent }}>
            {t('route.womenCoach')}
          </Text>
        </View>
      </View>

      <Card style={{ marginTop: spacing.md }}>
        {stops.map((s, i) => (
          <View key={s.station.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 40 }}>
            <View style={{ width: 18, alignItems: 'center' }}>
              <View style={{ width: s.isOrigin || s.isDestination ? 16 : 10, height: s.isOrigin || s.isDestination ? 16 : 10, borderRadius: 8, borderWidth: 3, borderColor: colors.accent, backgroundColor: s.isOrigin ? colors.accent : '#fff' }} />
              {i < stops.length - 1 ? <View style={{ position: 'absolute', top: 22, width: 3, height: 26, backgroundColor: colors.accent }} /> : null}
            </View>
            <Text variant={s.isOrigin || s.isDestination ? 'bodyStrong' : 'body'} style={{ flex: 1, color: s.isDestination ? colors.accent : colors.text }}>
              {loc(s.station.name)}
              {s.isDestination ? `  · ${t('route.getOffHere')}` : ''}
            </Text>
            <Text variant="caption" tone="muted">
              {timeLabel(s.time, lang)}
            </Text>
          </View>
        ))}
        <Text variant="micro" tone="faint">
          {t('trip.timesNote')}
        </Text>
      </Card>

      <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
        <Button
          label={t('route.startTrip')}
          icon="play"
          onPress={() => {
            startTrip({ fromId: a.id, toId: b.id, startedAt: new Date().toISOString(), departureMinutes: depart, product });
            router.replace('/trip');
          }}
        />
        <Button label={t('route.viewOnMap')} icon="map-outline" variant="secondary" onPress={() => router.push({ pathname: '/map', params: { from: a.id, to: b.id } })} />
        <Button label={t('hub.setCommute')} icon="briefcase-outline" variant="ghost" onPress={() => setCommute({ fromId: a.id, toId: b.id, label: 'office' })} />
      </View>
    </Screen>
  );
}
