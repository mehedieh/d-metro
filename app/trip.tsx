import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useStore } from '@/state/store';
import { useWatchPosition } from '@/services/location';
import { notifyNow } from '@/services/notifications';
import { radius, spacing } from '@/theme/tokens';
import { num, timeLabel, trackPosition, tripTimeline } from '@/core';
import { Button, EmptyState, Icon, Text } from '@/ui/primitives';

export default function TripScreen() {
  const { t, loc, lang, colors } = useApp();
  const insets = useSafeAreaInsets();
  const net = useNetwork();
  const trip = useStore((s) => s.activeTrip);
  const endTrip = useStore((s) => s.endTrip);
  const notifyArrival = useStore((s) => s.notifications.arrival);
  const pos = useWatchPosition(!!trip);
  const sent = useRef<Record<string, boolean>>({});

  const valid = trip && net.byId.get(trip.fromId) && net.byId.get(trip.toId);
  const stops = valid ? tripTimeline(net, trip.fromId, trip.toId, trip.departureMinutes) : [];
  const track = valid && pos ? trackPosition(net, trip.fromId, trip.toId, pos) : null;
  const passed = track ? track.passedIndex : 0;
  const next = stops[Math.min(passed + 1, stops.length - 1)];
  const dest = stops[stops.length - 1];

  // "Next station is yours" and "arrived" notifications — each sent once per trip.
  useEffect(() => {
    if (!track || !trip) return;
    const key = `${trip.startedAt}`;
    if (track.stopsRemaining === 1 && !sent.current[`${key}-next`]) {
      sent.current[`${key}-next`] = true;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
      if (notifyArrival) notifyNow('journey', t('trip.nextIsYours', { name: loc(dest.station.name) }), t('trip.getReady')).catch(() => undefined);
    }
    if (track.arrived && !sent.current[`${key}-arrived`]) {
      sent.current[`${key}-arrived`] = true;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      if (notifyArrival) notifyNow('journey', t('done.title'), loc(dest.station.name)).catch(() => undefined);
    }
  }, [track, trip, notifyArrival, t, loc, dest]);

  const finish = () => {
    if (!trip) return;
    const minutes = Math.max(1, Math.round((Date.now() - new Date(trip.startedAt).getTime()) / 60000));
    router.replace({ pathname: '/trip-done', params: { from: trip.fromId, to: trip.toId, product: trip.product, minutes: String(minutes), at: trip.startedAt } });
    endTrip();
  };

  if (!valid) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
        <EmptyState icon="train-outline" title={t('trip.noTrip')} action={t('common.close')} onAction={() => router.back()} />
      </View>
    );
  }

  const progress = track ? track.progress : 0;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
        <View style={{ backgroundColor: colors.cardGradient[0], paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
            <Icon name="train" size={16} color="#fff" />
            <Text variant="caption" style={{ color: '#fff' }}>
              {t('trip.title')}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
              <Icon name="radio-button-on" size={10} color={pos ? '#7CF2B6' : '#fff'} />
              <Text variant="micro" style={{ color: '#fff' }}>
                {t('trip.liveGps')}
              </Text>
            </View>
            <View style={{ flex: 1 }} />
            <Text variant="caption" style={{ color: '#fff' }}>
              {t('trip.arrive', { time: timeLabel(dest.time, lang) })}
            </Text>
          </View>
          <Text variant="title" style={{ color: '#fff' }}>
            {loc(stops[0].station.name)} → {loc(dest.station.name)}
          </Text>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(progress * 100)}%`, height: 8, backgroundColor: '#fff' }} />
          </View>
          <Text variant="caption" style={{ color: 'rgba(255,255,255,0.9)' }}>
            {pos
              ? `${t('trip.nextStation', { name: loc(next.station.name) })} · ${t('trip.stationsLeft', { n: num(track?.stopsRemaining ?? stops.length - 1, lang) })}`
              : t('trip.gpsWaiting')}
          </Text>
        </View>

        <View style={{ margin: spacing.lg, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg }}>
          {stops.map((s, i) => {
            const done = i <= passed;
            const isNext = i === passed + 1;
            return (
              <View key={s.station.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 }} accessible accessibilityLabel={`${loc(s.station.name)} ${timeLabel(s.time, lang)}`}>
                <View style={{ width: 20, alignItems: 'center' }}>
                  {i > 0 ? <View style={{ position: 'absolute', top: -22, width: 3, height: 22, backgroundColor: done ? colors.primary : colors.border }} /> : null}
                  <View
                    style={{
                      width: s.isDestination || isNext ? 16 : 12,
                      height: s.isDestination || isNext ? 16 : 12,
                      borderRadius: 8,
                      borderWidth: 3,
                      borderColor: s.isDestination ? colors.accent : done || isNext ? colors.primary : colors.border,
                      backgroundColor: done ? colors.primary : colors.surface,
                    }}
                  />
                </View>
                <Text variant={isNext || s.isDestination ? 'bodyStrong' : 'body'} style={{ flex: 1, color: s.isDestination ? colors.accent : done ? colors.textMuted : colors.text }}>
                  {loc(s.station.name)}
                </Text>
                <Text variant="caption" tone="muted">
                  {timeLabel(s.time, lang)}
                </Text>
              </View>
            );
          })}
          <Text variant="micro" tone="faint" center style={{ marginTop: spacing.sm }}>
            {t('trip.timesNote')} {t('trip.phoneNotTrain')}
          </Text>
        </View>

        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}>
          <Button label={t('trip.end')} icon="stop-circle-outline" variant={track?.arrived ? 'primary' : 'secondary'} onPress={finish} />
        </View>
      </ScrollView>
    </View>
  );
}
