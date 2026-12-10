import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, ScrollView, TextInput, View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useCurrentLocation } from '@/services/location';
import { placesAround } from '@/services/geo-providers';
import { radius, spacing } from '@/theme/tokens';
import { distanceLabel, filterPlaces, minutesLabel, PLACE_CATEGORIES, type Place, type PlaceCategory, type PlaceSort } from '@/core';
import { Screen, Sheet } from '@/ui/layout';
import { StationPickerField } from '@/ui/metro';
import { Button, Card, Chip, Divider, EmptyState, Icon, InfoBadge, Notice, Row, Segmented, Skeleton, Text, type IconName } from '@/ui/primitives';

const CAT_ICON: Record<PlaceCategory | 'all', IconName> = {
  all: 'apps-outline',
  education: 'school-outline',
  shopping: 'bag-handle-outline',
  healthcare: 'medkit-outline',
  food: 'restaurant-outline',
  government: 'business-outline',
  tourism: 'images-outline',
  essentials: 'cash-outline',
};
const RADII = [500, 1000, 1500];

export default function ExploreScreen() {
  const { t, loc, lang, colors } = useApp();
  const net = useNetwork();
  const params = useLocalSearchParams<{ station?: string; category?: PlaceCategory }>();
  const { position } = useCurrentLocation({ auto: true });
  const [stationId, setStationId] = useState<string | null>(params.station ?? null);
  const [category, setCategory] = useState<PlaceCategory | 'all'>(params.category ?? 'all');
  const [sort, setSort] = useState<PlaceSort>('distance');
  const [radiusM, setRadiusM] = useState(1000);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<Place | null>(null);

  useEffect(() => {
    if (params.station) setStationId(params.station);
  }, [params.station]);
  useEffect(() => {
    if (!stationId && position) setStationId(net.nearest(position, 1)[0].station.id);
  }, [position, stationId, net]);

  const station = stationId ? net.byId.get(stationId) : undefined;
  const query = useQuery({
    queryKey: ['places', stationId, radiusM],
    queryFn: () => placesAround(station!.id, station!, radiusM),
    enabled: !!station,
    staleTime: 60 * 60 * 1000,
  });
  const list = useMemo(
    () => filterPlaces(query.data?.places ?? [], { categories: category === 'all' ? undefined : [category], query: filter, sort }),
    [query.data, category, filter, sort],
  );
  const landmarks = net.dataset.landmarks.items.filter((l) => l.stationId === stationId && (category === 'all' || l.category === category));

  return (
    <Screen back title={t('explore.title')} keyboardShouldPersistTaps="handled" refreshing={query.isRefetching} onRefresh={() => query.refetch()}>
      <StationPickerField label={t('explore.pickStation')} stationId={stationId} onChange={setStationId} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingVertical: spacing.md }}>
        {(['all', ...PLACE_CATEGORIES] as const).map((c) => (
          <Chip key={c} icon={CAT_ICON[c]} label={t(`explore.categories.${c}`)} selected={category === c} onPress={() => setCategory(c)} />
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Segmented<PlaceSort>
            value={sort}
            onChange={setSort}
            options={[
              { value: 'distance', label: t('explore.sortDistance') },
              { value: 'name', label: t('explore.sortName') },
            ]}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {RADII.map((r) => (
            <Chip key={r} label={distanceLabel(r, lang)} selected={radiusM === r} onPress={() => setRadiusM(r)} />
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.border }}>
        <Icon name="filter-outline" size={18} color={colors.textFaint} />
        <TextInput value={filter} onChangeText={setFilter} placeholder={t('explore.searchPlaces')} placeholderTextColor={colors.textFaint} style={{ flex: 1, minHeight: 46, color: colors.text, fontSize: 15 }} accessibilityLabel={t('explore.searchPlaces')} />
      </View>

      {landmarks.length ? (
        <Card style={{ marginTop: spacing.md }}>
          <Text variant="bodyStrong">{t('explore.curated')}</Text>
          {landmarks.map((l) => (
            <Row key={l.name.en} icon={CAT_ICON[l.category]} title={loc(l.name)} />
          ))}
          <Text variant="micro" tone="faint">
            {t('explore.curatedNote')}
          </Text>
        </Card>
      ) : null}

      <Card padded={false} style={{ marginTop: spacing.md }}>
        <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.sm }}>
          {!station ? (
            <EmptyState icon="compass-outline" title={t('explore.pickStation')} />
          ) : query.isLoading ? (
            <View style={{ gap: spacing.md, paddingVertical: spacing.md }}>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} height={44} />
              ))}
            </View>
          ) : query.isError ? (
            <EmptyState icon="cloud-offline-outline" title={t('explore.error')} action={t('common.retry')} onAction={() => query.refetch()} />
          ) : list.length === 0 ? (
            <EmptyState icon="search-outline" title={t('explore.empty')} />
          ) : (
            list.slice(0, 80).map((p, i) => (
              <View key={p.id}>
                {i > 0 ? <Divider /> : null}
                <Row
                  icon={CAT_ICON[p.category]}
                  title={lang === 'bn' && p.nameBn ? p.nameBn : p.name}
                  subtitle={`${t(`explore.categories.${p.category}`)} · ${distanceLabel(p.meters, lang)} · ${t('explore.walkTime', { m: minutesLabel(p.walkMinutes, lang) })}`}
                  onPress={() => setSelected(p)}
                />
              </View>
            ))
          )}
        </View>
      </Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm, flexWrap: 'wrap' }}>
        {query.data && query.data.source !== 'live' ? (
          <InfoBadge state="cached" label={query.data.source === 'bundled' ? t('explore.sourceBundled') : t('explore.sourceCache')} />
        ) : null}
        <Text variant="micro" tone="faint">
          {t('explore.osmAttribution')} · {t('common.estimated')}
        </Text>
      </View>

      <Sheet visible={!!selected} onClose={() => setSelected(null)} title={selected ? (lang === 'bn' && selected.nameBn ? selected.nameBn : selected.name) : ''}>
        {selected && station ? (
          <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
            <Text tone="muted">
              {t(`explore.categories.${selected.category}`)} · {selected.subtype.replace(/_/g, ' ')}
            </Text>
            <Text>
              {loc(station.name)} → {distanceLabel(selected.meters, lang)} · {t('explore.walkTime', { m: minutesLabel(selected.walkMinutes, lang) })} ({t('common.estimated')})
            </Text>
            {selected.openingHours ? <Text variant="callout">{t('explore.openNow', { h: selected.openingHours })}</Text> : null}
            <Notice>{t('station.exitsUnknown')}</Notice>
            <Button
              label={t('explore.goHere')}
              icon="navigate"
              onPress={() => {
                const p = selected;
                setSelected(null);
                router.push({ pathname: '/journey', params: { lat: String(p.lat), lon: String(p.lon), label: p.name } });
              }}
            />
            <Button
              label={t('common.navigate')}
              icon="walk-outline"
              variant="secondary"
              onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&origin=${station.lat},${station.lon}&destination=${selected.lat},${selected.lon}&travelmode=walking`)}
            />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
