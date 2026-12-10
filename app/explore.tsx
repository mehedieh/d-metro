import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, TextInput, View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useCurrentLocation } from '@/services/location';
import { instantPlaces, livePlaces } from '@/services/geo-providers';
import { radius, spacing } from '@/theme/tokens';
import { distanceLabel, filterPlaces, minutesLabel, PLACE_CATEGORIES, relativeAge, type LatLon, type Place, type PlaceCategory, type PlaceSort } from '@/core';
import { Screen, Sheet, useOnline } from '@/ui/layout';
import { StationPickerField } from '@/ui/metro';
import { Button, Card, Chip, Divider, EmptyState, Icon, InfoBadge, Notice, Row, Segmented, Text, type IconName } from '@/ui/primitives';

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
const RADII = [500, 1000, 2000, 5000];
/** Live OpenStreetMap queries above this radius are too heavy for the shared servers. */
const LIVE_MAX_RADIUS = 2000;
type Origin = 'me' | 'station';

/** Merge live results into the instant list (live wins on duplicates). */
function merge(instant: Place[], live: Place[] | undefined): Place[] {
  if (!live?.length) return instant;
  const byId = new Map(instant.map((p) => [p.id, p]));
  for (const p of live) byId.set(p.id, p);
  return [...byId.values()].sort((a, b) => a.meters - b.meters);
}

export default function ExploreScreen() {
  const { t, loc, lang, colors } = useApp();
  const net = useNetwork();
  const online = useOnline();
  const params = useLocalSearchParams<{ station?: string; category?: PlaceCategory }>();
  const { position, status, refresh } = useCurrentLocation({ auto: true });
  const [origin, setOrigin] = useState<Origin>(params.station ? 'station' : 'me');
  const [stationId, setStationId] = useState<string | null>(params.station ?? null);
  const [category, setCategory] = useState<PlaceCategory | 'all'>(params.category ?? 'all');
  const [sort, setSort] = useState<PlaceSort>('distance');
  const [radiusM, setRadiusM] = useState(1000);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<Place | null>(null);

  useEffect(() => {
    if (params.station) {
      setStationId(params.station);
      setOrigin('station');
    }
  }, [params.station]);
  useEffect(() => {
    if (!stationId && position) setStationId(net.nearest(position, 1)[0].station.id);
  }, [position, stationId, net]);

  const station = stationId ? net.byId.get(stationId) : undefined;
  const center: LatLon | null = origin === 'me' ? (position ? { lat: position.lat, lon: position.lon } : null) : station ? { lat: station.lat, lon: station.lon } : null;
  const centerKey = center ? `${center.lat.toFixed(3)},${center.lon.toFixed(3)}` : null;

  // Instant: computed synchronously from the list bundled in the app.
  const instant = useMemo(() => (center ? instantPlaces(center, radiusM) : null), [centerKey, radiusM]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live: refreshes in the background and merges in when it arrives.
  const live = useQuery({
    queryKey: ['live-places', centerKey, Math.min(radiusM, LIVE_MAX_RADIUS)],
    queryFn: () => livePlaces(center!, Math.min(radiusM, LIVE_MAX_RADIUS)),
    enabled: !!center && online,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });

  const all = useMemo(() => {
    const liveInRange = live.data?.places.filter((p) => p.meters <= radiusM);
    return merge(instant?.places ?? [], liveInRange);
  }, [instant, live.data, radiusM]);
  const list = useMemo(() => filterPlaces(all, { categories: category === 'all' ? undefined : [category], query: filter, sort }), [all, category, filter, sort]);
  const landmarks = origin === 'station' ? net.dataset.landmarks.items.filter((l) => l.stationId === stationId && (category === 'all' || l.category === category)) : [];
  const nearestToPlace = selected ? net.nearest(selected, 1)[0] : null;

  return (
    <Screen back title={t('explore.title')} keyboardShouldPersistTaps="handled" refreshing={live.isRefetching} onRefresh={() => live.refetch()}>
      <Segmented<Origin>
        value={origin}
        onChange={(o) => {
          setOrigin(o);
          if (o === 'me' && status !== 'granted') refresh(true);
        }}
        options={[
          { value: 'me', label: t('explore.nearMe') },
          { value: 'station', label: t('explore.nearStation') },
        ]}
      />
      <View style={{ height: spacing.sm }} />
      {origin === 'station' ? (
        <StationPickerField label={t('explore.pickStation')} stationId={stationId} onChange={setStationId} />
      ) : !position ? (
        <Notice tone="warning">{t('home.locationOff')}</Notice>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingVertical: spacing.md }}>
        {(['all', ...PLACE_CATEGORIES] as const).map((c) => (
          <Chip key={c} icon={CAT_ICON[c]} label={t(`explore.categories.${c}`)} selected={category === c} onPress={() => setCategory(c)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, alignItems: 'center' }}>
        <View style={{ width: 170 }}>
          <Segmented<PlaceSort>
            value={sort}
            onChange={setSort}
            options={[
              { value: 'distance', label: t('explore.sortDistance') },
              { value: 'name', label: t('explore.sortName') },
            ]}
          />
        </View>
        {RADII.map((r) => (
          <Chip key={r} label={distanceLabel(r, lang)} selected={radiusM === r} onPress={() => setRadiusM(r)} />
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.border }}>
        <Icon name="filter-outline" size={18} color={colors.textFaint} />
        <TextInput value={filter} onChangeText={setFilter} placeholder={t('explore.searchPlaces')} placeholderTextColor={colors.textFaint} style={{ flex: 1, minHeight: 46, color: colors.text, fontSize: 15 }} accessibilityLabel={t('explore.searchPlaces')} />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' }}>
        <Text variant="caption" tone="muted">
          {t('explore.count', { n: String(list.length) })}
        </Text>
        {live.isFetching ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text variant="micro" tone="muted">
              {t('explore.updating')}
            </Text>
          </View>
        ) : live.data ? (
          <InfoBadge state="cached" label={t('explore.liveAt', { age: relativeAge(live.data.fetchedAt, new Date(), lang) })} />
        ) : instant?.generatedAt ? (
          <InfoBadge state="cached" label={t('explore.builtInAt', { age: relativeAge(instant.generatedAt, new Date(), lang) })} />
        ) : null}
      </View>
      {radiusM > LIVE_MAX_RADIUS ? (
        <Text variant="micro" tone="faint">
          {t('explore.wideNote')}
        </Text>
      ) : null}
      {instant && !instant.covered && !live.data ? <Notice tone="info">{t('explore.outsideCorridor')}</Notice> : null}

      {landmarks.length ? (
        <Card style={{ marginTop: spacing.md }}>
          <Text variant="bodyStrong">{t('explore.curated')}</Text>
          {landmarks.map((l) => (
            <Row key={l.name.en} icon={CAT_ICON[l.category]} title={loc(l.name)} />
          ))}
        </Card>
      ) : null}

      <Card padded={false} style={{ marginTop: spacing.md }}>
        <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.sm }}>
          {!center ? (
            <EmptyState icon="compass-outline" title={origin === 'me' ? t('home.locationOff') : t('explore.pickStation')} action={origin === 'me' ? t('home.enableLocation') : undefined} onAction={origin === 'me' ? () => refresh(true) : undefined} />
          ) : list.length === 0 && live.isFetching ? (
            <View style={{ paddingVertical: spacing.xl, alignItems: 'center' }}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : list.length === 0 && live.isError ? (
            <EmptyState icon="cloud-offline-outline" title={t('explore.error')} action={t('common.retry')} onAction={() => live.refetch()} />
          ) : list.length === 0 ? (
            <EmptyState icon="search-outline" title={t('explore.empty')} />
          ) : (
            list.slice(0, 150).map((p, i) => (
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
      <Text variant="micro" tone="faint" style={{ marginTop: spacing.sm }}>
        {t('explore.osmAttribution')} · {t('common.estimated')}
      </Text>

      <Sheet visible={!!selected} onClose={() => setSelected(null)} title={selected ? (lang === 'bn' && selected.nameBn ? selected.nameBn : selected.name) : ''}>
        {selected ? (
          <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
            <Text tone="muted">
              {t(`explore.categories.${selected.category}`)} · {selected.subtype.replace(/_/g, ' ')}
            </Text>
            <Text>
              {distanceLabel(selected.meters, lang)} · {t('explore.walkTime', { m: minutesLabel(selected.walkMinutes, lang) })} ({t('common.estimated')})
            </Text>
            {nearestToPlace ? (
              <Text variant="callout" tone="muted">
                {t('explore.nearestMetro', { name: loc(nearestToPlace.station.name), d: distanceLabel(nearestToPlace.meters, lang) })}
              </Text>
            ) : null}
            {selected.openingHours ? <Text variant="callout">{t('explore.openNow', { h: selected.openingHours })}</Text> : null}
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
              onPress={() =>
                Linking.openURL(
                  `https://www.google.com/maps/dir/?api=1${center ? `&origin=${center.lat},${center.lon}` : ''}&destination=${selected.lat},${selected.lon}&travelmode=walking`,
                )
              }
            />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
