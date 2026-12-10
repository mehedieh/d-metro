import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useStore } from '@/state/store';
import { spacing } from '@/theme/tokens';
import { lastTrainFrom, minutesLabel, nextDepartures, quoteFare, taka, timeLabel, type Direction } from '@/core';
import { useNow } from '@/ui/hooks';
import { Screen } from '@/ui/layout';
import { StationCode } from '@/ui/metro';
import { Button, Card, Chip, EmptyState, InfoBadge, Notice, Row, SectionHeader, Text } from '@/ui/primitives';

const FACILITY_ICON: Record<string, 'ticket-outline' | 'people-outline' | 'arrow-up-outline' | 'trending-up-outline'> = {
  'ticket-machine': 'ticket-outline',
  'customer-service': 'people-outline',
  lift: 'arrow-up-outline',
  escalator: 'trending-up-outline',
};
const FACILITY_LABEL: Record<string, { en: string; bn: string }> = {
  'ticket-machine': { en: 'Ticket machines', bn: 'টিকিট মেশিন' },
  'customer-service': { en: 'Customer service', bn: 'কাস্টমার সার্ভিস' },
  lift: { en: 'Lift', bn: 'লিফট' },
  escalator: { en: 'Escalator', bn: 'এস্কেলেটর' },
};

export default function StationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, loc, lang, colors } = useApp();
  const net = useNetwork();
  const now = useNow();
  const setFare = useStore((s) => s.setFareStations);
  const station = id ? net.byId.get(id) : undefined;

  if (!station) {
    return (
      <Screen back title={t('station.details')}>
        <EmptyState icon="alert-circle-outline" title={t('common.unavailable')} />
      </Screen>
    );
  }
  if (station.status !== 'operational') {
    return (
      <Screen back title={loc(station.name)} subtitle={t('map.planned')}>
        <Notice tone="warning">{`${t('map.planned')}${station.expectedOpening ? ` · ${t('map.expected', { date: station.expectedOpening })}` : ''}`}</Notice>
      </Screen>
    );
  }

  const landmarks = net.dataset.landmarks.items.filter((l) => l.stationId === station.id);
  const directions: { d: Direction; label: string }[] = [
    { d: 'southbound', label: t('station.towards', { name: loc(net.stations[net.stations.length - 1].name) }) },
    { d: 'northbound', label: t('station.towards', { name: loc(net.stations[0].name) }) },
  ];
  const others = net.stations.filter((s) => s.id !== station.id);

  return (
    <Screen back title={loc(station.name)} subtitle={`${t('station.code', { code: station.code })} · ${lang === 'bn' ? station.name.en : station.name.bn}`} right={<StationCode code={station.code} />}>
      <SectionHeader title={t('station.departures')} />
      <Card>
        <InfoBadge state="estimated" label={t('live.stateEstimated')} />
        {directions.map(({ d, label }) => {
          const deps = nextDepartures(net, station.id, d, now, 3);
          const last = lastTrainFrom(net, station.id, d, now);
          if (!deps.length && (d === 'southbound' ? station.id === net.stations[net.stations.length - 1].id : station.id === net.stations[0].id)) return null;
          return (
            <View key={d} style={{ gap: 6 }}>
              <Text variant="bodyStrong">{label}</Text>
              <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
                {deps.length ? (
                  deps.map((dep) => <Chip key={dep.minutes} label={`${timeLabel(dep.time, lang)} · ${minutesLabel(dep.inMinutes, lang)}`} />)
                ) : (
                  <Text tone="muted">{t('station.noMoreTrains')}</Text>
                )}
              </View>
              {last ? (
                <Text variant="caption" tone="muted">
                  {t('station.lastTrain', { time: timeLabel(last, lang) })}
                </Text>
              ) : null}
            </View>
          );
        })}
      </Card>

      <SectionHeader title={t('station.areas')} />
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {station.areas.map((a) => (
            <Chip key={a} label={a} icon="location-outline" />
          ))}
        </View>
        {landmarks.length ? (
          <View>
            <Text variant="bodyStrong">{t('station.landmarks')}</Text>
            {landmarks.map((l) => (
              <Row key={l.name.en} icon="flag-outline" title={loc(l.name)} />
            ))}
            <Text variant="micro" tone="faint">
              {t('explore.curatedNote')}
            </Text>
          </View>
        ) : null}
        <Button label={t('station.explore', { name: loc(station.name) })} icon="compass-outline" variant="secondary" onPress={() => router.push({ pathname: '/explore', params: { station: station.id } })} />
      </Card>

      <SectionHeader title={t('station.facilities')} />
      <Card>
        {station.facilities.map((f) => (
          <Row key={f} icon={FACILITY_ICON[f] ?? 'checkmark-circle-outline'} title={FACILITY_LABEL[f]?.[lang] ?? f} />
        ))}
        {!station.facilitiesVerified ? <Notice tone="warning">{t('station.facilitiesUnverified')}</Notice> : null}
        {!station.exits?.length ? <Notice>{t('station.exitsUnknown')}</Notice> : null}
      </Card>

      <SectionHeader title={t('station.fareFromHere')} />
      <Card padded={false}>
        <View style={{ paddingHorizontal: spacing.lg }}>
          {others.map((o) => {
            const q = quoteFare(net, station.id, o.id);
            const card = q.products.find((p) => p.product.id === 'rapid-pass');
            return (
              <Row
                key={o.id}
                title={loc(o.name)}
                subtitle={q.stops === 1 ? t('common.stop') : t('common.stops', { n: q.stops })}
                onPress={() => {
                  setFare(station.id, o.id);
                  router.push('/fare');
                }}
                right={
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text variant="bodyStrong">{taka(q.baseFareBdt, lang)}</Text>
                    {card ? (
                      <Text variant="micro" style={{ color: colors.success }}>
                        {taka(card.fareBdt, lang)}
                      </Text>
                    ) : null}
                  </View>
                }
              />
            );
          })}
        </View>
      </Card>
    </Screen>
  );
}
