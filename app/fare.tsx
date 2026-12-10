import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useStore } from '@/state/store';
import { spacing } from '@/theme/tokens';
import { Screen } from '@/ui/layout';
import { LineSchematic, StationPickerField } from '@/ui/metro';
import { FareResult } from '@/ui/fare-result';
import { Button, Card, Icon, Notice, SectionHeader, Text } from '@/ui/primitives';

export default function FareScreen() {
  const { t, loc } = useApp();
  const net = useNetwork();
  const from = useStore((s) => s.fareFrom);
  const to = useStore((s) => s.fareTo);
  const setFare = useStore((s) => s.setFareStations);
  const favourites = useStore((s) => s.favouriteRoutes);
  const toggleFav = useStore((s) => s.toggleFavouriteRoute);
  const params = useLocalSearchParams<{ from?: string }>();
  useEffect(() => {
    if (params.from && net.byId.get(params.from)) setFare(params.from, to === params.from ? null : to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.from]);
  const fares = net.dataset.fares;
  const ready = !!from && !!to && from !== to;
  const isFav = ready && favourites.some((r) => r.fromId === from && r.toId === to);

  return (
    <Screen back title={t('fare.title')} subtitle={loc(net.line.name)}>
      <Card>
        <StationPickerField label={t('common.from')} stationId={from} exclude={to} onChange={(id) => setFare(id, to)} />
        <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.swap')} onPress={() => setFare(to, from)} hitSlop={10} style={{ padding: 6 }}>
            <Icon name="swap-vertical" size={22} />
          </Pressable>
        </View>
        <StationPickerField label={t('common.to')} stationId={to} exclude={from} onChange={(id) => setFare(from, id)} />
      </Card>

      {ready ? (
        <>
          <SectionHeader title={t('fare.title')} action={isFav ? '★' : '☆'} onAction={() => toggleFav(from!, to!)} />
          <Card>
            <FareResult fromId={from!} toId={to!} />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button style={{ flex: 1 }} label={t('route.title')} icon="list-outline" variant="secondary" onPress={() => router.push({ pathname: '/route', params: { from: from!, to: to! } })} />
            </View>
          </Card>
          <SectionHeader title={t('tabs.map')} />
          <Card>
            <LineSchematic fromId={from} toId={to} showPlanned={false} rowHeight={44} />
          </Card>
        </>
      ) : (
        <View style={{ marginTop: spacing.lg }}>
          <Notice>{t('fare.pickBoth')}</Notice>
        </View>
      )}

      {favourites.length ? (
        <>
          <SectionHeader title="★" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {favourites.map((r) => {
              const a = net.byId.get(r.fromId), b = net.byId.get(r.toId);
              if (!a || !b) return null;
              return <Button key={`${r.fromId}-${r.toId}`} compact variant="secondary" label={`${loc(a.name)} → ${loc(b.name)}`} onPress={() => setFare(r.fromId, r.toId)} />;
            })}
          </View>
        </>
      ) : null}

      <SectionHeader title={t('fare.rules')} />
      <Card>
        {fares.rules.map((r) => (
          <Text key={r.id} variant="callout">
            • {loc(r.text)}
          </Text>
        ))}
        <Text variant="caption" tone="muted">
          {t('fare.verificationNote')}
        </Text>
        {fares.sources.map((sid) => {
          const s = net.dataset.sources[sid];
          if (!s) return null;
          return (
            <Pressable key={sid} disabled={!s.url} onPress={() => s.url && Linking.openURL(s.url)} accessibilityRole="link">
              <Text variant="micro" tone="primary">
                {s.title} · {t('common.lastVerified', { date: s.lastVerified })}
              </Text>
            </Pressable>
          );
        })}
      </Card>
    </Screen>
  );
}
