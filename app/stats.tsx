import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useStore } from '@/state/store';
import { spacing } from '@/theme/tokens';
import { computeStats, dhakaClock, distanceLabel, minutesLabel, num, quoteFare, taka } from '@/core';
import { Screen } from '@/ui/layout';
import { StationPickerField } from '@/ui/metro';
import { Button, Card, Chip, EmptyState, Notice, Row, SectionHeader, Stat, Text } from '@/ui/primitives';

export default function StatsScreen() {
  const { t, lang, loc } = useApp();
  const net = useNetwork();
  const optIn = useStore((s) => s.historyOptIn);
  const trips = useStore((s) => s.trips);
  const logTrip = useStore((s) => s.logTrip);
  const month = dhakaClock(new Date()).isoDate.slice(0, 7);
  const stats = useMemo(() => computeStats(net, trips, month), [net, trips, month]);
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [product, setProduct] = useState<'sjt' | 'mrt-pass' | 'rapid-pass'>('rapid-pass');

  if (!optIn) {
    return (
      <Screen back title={t('stats.title')}>
        <EmptyState icon="stats-chart-outline" title={t('stats.title')} body={t('stats.optInNeeded')} />
      </Screen>
    );
  }

  const add = () => {
    if (!from || !to || from === to) return;
    const q = quoteFare(net, from, to);
    const paid = q.products.find((p) => p.product.id === product)?.fareBdt ?? q.baseFareBdt;
    logTrip({ id: String(Date.now()), fromId: from, toId: to, at: new Date().toISOString(), paidBdt: paid, product, minutes: q.estimatedMinutes });
    setFrom(null);
    setTo(null);
  };

  return (
    <Screen back title={t('stats.title')} subtitle={lang === 'bn' ? num(month, lang) : month}>
      <Card>
        <View style={{ flexDirection: 'row' }}>
          <Stat label={t('stats.trips')} value={num(stats.trips, lang)} />
          <Stat label={t('stats.spent')} value={taka(stats.spentBdt, lang)} />
          <Stat label={t('stats.saved')} value={taka(stats.savedVsSingleTicketBdt, lang)} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <Stat label={t('stats.distance')} value={distanceLabel(stats.kmTravelled * 1000, lang)} />
          <Stat label={t('stats.avgTime')} value={stats.averageMinutes ? minutesLabel(stats.averageMinutes, lang) : '—'} />
          <Stat label={t('stats.co2')} value={`${num(stats.co2AvoidedKg, lang)} kg`} />
        </View>
      </Card>
      {stats.trips === 0 ? <Notice>{t('stats.empty')}</Notice> : null}

      {stats.topStations.length ? (
        <>
          <SectionHeader title={t('stats.topStations')} />
          <Card>
            {stats.topStations.map((s) => (
              <Row key={s.stationId} icon="train-outline" title={loc(net.byId.get(s.stationId)?.name)} right={<Text variant="bodyStrong">{num(s.visits, lang)}</Text>} />
            ))}
          </Card>
          <SectionHeader title={t('stats.topRoutes')} />
          <Card>
            {stats.topRoutes.map((r) => (
              <Row key={`${r.fromId}-${r.toId}`} icon="swap-horizontal" title={`${loc(net.byId.get(r.fromId)?.name)} → ${loc(net.byId.get(r.toId)?.name)}`} right={<Text variant="bodyStrong">{num(r.count, lang)}</Text>} />
            ))}
          </Card>
        </>
      ) : null}

      <SectionHeader title={t('stats.addTrip')} />
      <Card>
        <StationPickerField label={t('common.from')} stationId={from} exclude={to} onChange={setFrom} />
        <StationPickerField label={t('common.to')} stationId={to} exclude={from} onChange={setTo} />
        <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
          {(['sjt', 'mrt-pass', 'rapid-pass'] as const).map((p) => (
            <Chip key={p} label={loc(net.dataset.fares.products.find((x) => x.id === p)?.name)} selected={product === p} onPress={() => setProduct(p)} />
          ))}
        </View>
        <Button label={t('stats.addTrip')} icon="add" onPress={add} disabled={!from || !to || from === to} />
      </Card>

      <SectionHeader title={t('stats.method')} />
      <Text variant="caption" tone="muted">
        {stats.co2Method}
      </Text>
    </Screen>
  );
}
