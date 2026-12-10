import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useStore, type SavedPlace } from '@/state/store';
import { providers, type GeocodeResult } from '@/services/geo-providers';
import { useCurrentLocation, useWatchPosition } from '@/services/location';
import { notifyNow } from '@/services/notifications';
import { radius, spacing } from '@/theme/tokens';
import { distanceLabel, minutesLabel, num, planJourney, taka, trackPosition, type JourneyPlan, type LatLon, type Leg } from '@/core';
import { CityMap } from '@/ui/city-map';
import { Screen } from '@/ui/layout';
import { StationCode, StationPickerSheet } from '@/ui/metro';
import { Button, Card, Chip, Icon, InfoBadge, Notice, SectionHeader, Text, type IconName } from '@/ui/primitives';

interface Endpoint extends LatLon {
  label: string;
}

const MODE_ICON: Record<Leg['mode'], IconName> = { walk: 'walk-outline', rickshaw: 'bicycle-outline', cng: 'car-outline', bus: 'bus-outline' };

function LegLine({ leg, title }: { leg: Leg; title: string }) {
  const { t, lang, colors } = useApp();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
      <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={MODE_ICON[leg.mode]} size={18} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="callout">{title}</Text>
        <Text variant="caption" tone="muted">
          {t(`common.${leg.mode}`)} · {distanceLabel(leg.meters, lang)} · ≈ {minutesLabel(leg.minutes, lang)} ·{' '}
          {leg.price ? `${taka(leg.price.minBdt, lang)}–${taka(leg.price.maxBdt, lang)}` : t('common.priceNotAvailable')}
        </Text>
      </View>
    </View>
  );
}

function PlanCard({ plan, destination, onTrack }: { plan: JourneyPlan; destination: Endpoint; onTrack: () => void }) {
  const { t, loc, lang, colors } = useApp();
  const net = useNetwork();
  const [egressMode, setEgressMode] = useState<Leg['mode']>(plan.egress.mode);
  const egress = plan.egressOptions.find((l) => l.mode === egressMode) ?? plan.egress;
  // Refine the walking leg with a real routing engine when online.
  const routed = useQuery({
    queryKey: ['walk', plan.alighting.id, destination.lat, destination.lon],
    queryFn: () => providers.walk.walk(plan.alighting, destination),
    enabled: egressMode === 'walk',
    staleTime: Infinity,
  });
  const shownEgress: Leg = egressMode === 'walk' && routed.data ? { ...egress, meters: routed.data.meters, minutes: routed.data.minutes, routed: true } : egress;
  const total = plan.access.minutes + plan.waitMinutes + plan.rideMinutes + shownEgress.minutes;
  return (
    <>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View>
            <Text variant="caption" tone="muted">
              {t('journey.total', { m: '' }).trim()}
            </Text>
            <Text variant="display">≈ {minutesLabel(total, lang)}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text variant="caption" tone="muted">
              {t('journey.metroFare')}
            </Text>
            <Text variant="title" tone="primary">
              {taka(plan.fare.baseFareBdt, lang)}
            </Text>
          </View>
        </View>
        {!plan.costComplete || shownEgress.mode !== 'walk' ? <Text variant="micro" tone="faint">{t('journey.costMetroOnly')}</Text> : null}
        <InfoBadge state="estimated" />

        <LegLine leg={plan.access} title={t('journey.accessTo', { name: loc(plan.boarding.name) })} />
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="train" size={18} color={colors.onPrimary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{t('journey.board', { name: loc(plan.boarding.name) })}</Text>
            <Text variant="caption" tone="muted">
              {loc(net.line.directions[plan.direction])} · {plan.fare.stops === 1 ? t('common.stop') : t('common.stops', { n: num(plan.fare.stops, lang) })} · ≈{' '}
              {minutesLabel(plan.rideMinutes, lang)} · {t('journey.wait', { m: minutesLabel(plan.waitMinutes, lang) })}
            </Text>
          </View>
          <StationCode code={plan.boarding.code} />
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="flag" size={18} color="#fff" />
          </View>
          <Text variant="bodyStrong" style={{ flex: 1 }}>
            {t('journey.alight', { name: loc(plan.alighting.name) })}
          </Text>
          <StationCode code={plan.alighting.code} />
        </View>

        <Text variant="bodyStrong">{t('journey.lastMile')}</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
          {plan.egressOptions.map((l) => (
            <Chip key={l.mode} label={`${t(`common.${l.mode}`)} · ${minutesLabel(l.mode === 'walk' && routed.data ? routed.data.minutes : l.minutes, lang)}`} icon={MODE_ICON[l.mode]} selected={l.mode === egressMode} onPress={() => setEgressMode(l.mode)} />
          ))}
        </View>
        <LegLine leg={shownEgress} title={t('journey.egressFrom', { name: loc(plan.alighting.name) })} />
        {shownEgress.routed ? <Text variant="micro" tone="faint">OSRM · © OpenStreetMap</Text> : null}
        <Notice>{t('station.exitsUnknown')}</Notice>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button style={{ flex: 1 }} label={t('route.title')} icon="list-outline" variant="secondary" onPress={() => router.push({ pathname: '/route', params: { from: plan.boarding.id, to: plan.alighting.id } })} />
          <Button style={{ flex: 1 }} label={t('journey.trackJourney')} icon="locate" onPress={onTrack} />
        </View>
      </Card>
      <View style={{ marginTop: spacing.md }}>
        <CityMap
          height={300}
          points={[{ id: 'dest', label: destination.label, lat: destination.lat, lon: destination.lon, kind: 'destination' }]}
          route={routed.data?.geometry}
        />
      </View>
    </>
  );
}

function Tracker({ plan, onStop }: { plan: JourneyPlan; onStop: () => void }) {
  const { t, loc, lang, colors } = useApp();
  const net = useNetwork();
  const pos = useWatchPosition(true);
  const notifyArrival = useStore((s) => s.notifications.arrival);
  const logTrip = useStore((s) => s.logTrip);
  const notified = useRef<{ approach?: boolean; arrived?: boolean }>({});
  const state = pos ? trackPosition(net, plan.boarding.id, plan.alighting.id, pos) : null;

  useEffect(() => {
    if (!state) return;
    if (state.approaching && !state.arrived && !notified.current.approach && notifyArrival) {
      notified.current.approach = true;
      notifyNow('journey', loc(plan.alighting.name), t('journey.arrivingSoon')).catch(() => undefined);
    }
    if (state.arrived && !notified.current.arrived) {
      notified.current.arrived = true;
      if (notifyArrival) notifyNow('journey', t('journey.arrived', { name: loc(plan.alighting.name) }), '').catch(() => undefined);
      logTrip({ id: String(Date.now()), fromId: plan.boarding.id, toId: plan.alighting.id, at: new Date().toISOString(), paidBdt: null, product: 'unknown' });
    }
  }, [state, notifyArrival, plan, loc, t, logTrip]);

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <ActivityIndicator color={colors.primary} />
        <Text variant="headline" style={{ flex: 1 }}>
          {loc(plan.boarding.name)} → {loc(plan.alighting.name)}
        </Text>
      </View>
      <Notice icon="phone-portrait-outline">{t('journey.trackingNote')}</Notice>
      {state ? (
        <>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(state.progress * 100)}%`, height: 8, backgroundColor: colors.primary }} />
          </View>
          {state.arrived ? (
            <Notice tone="success">{t('journey.arrived', { name: loc(plan.alighting.name) })}</Notice>
          ) : state.approaching ? (
            <Notice tone="warning">{t('journey.arrivingSoon')}</Notice>
          ) : null}
          {!state.onRoute ? <Notice tone="warning">{t('journey.offRoute')}</Notice> : null}
          <Text>
            {t('journey.nextStation')}: <Text variant="bodyStrong">{state.nextStation ? loc(state.nextStation.name) : '—'}</Text>
          </Text>
          <Text tone="muted">
            {t('journey.stopsLeft', { n: num(state.stopsRemaining, lang) })} · {distanceLabel(state.metersToDestination, lang)}
          </Text>
        </>
      ) : (
        <Text tone="muted">{t('common.loading')}</Text>
      )}
      <Button label={t('journey.stopTracking')} variant="danger" icon="stop-circle-outline" onPress={onStop} />
    </Card>
  );
}

export default function JourneyScreen() {
  const { t, colors, loc, lang } = useApp();
  const net = useNetwork();
  const params = useLocalSearchParams<{ lat?: string; lon?: string; label?: string }>();
  const { position, refresh, status } = useCurrentLocation({ auto: true });
  const places = useStore((s) => s.places);
  const recents = useStore((s) => s.recents);
  const addRecent = useStore((s) => s.addRecent);
  const upsertPlace = useStore((s) => s.upsertPlace);
  const [origin, setOrigin] = useState<Endpoint | null>(null);
  const [destination, setDestination] = useState<Endpoint | null>(null);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [pickOrigin, setPickOrigin] = useState(false);
  const [tracking, setTracking] = useState(false);

  useEffect(() => {
    if (params.lat && params.lon) setDestination({ lat: Number(params.lat), lon: Number(params.lon), label: params.label ?? '' });
  }, [params.lat, params.lon, params.label]);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query), 450);
    return () => clearTimeout(id);
  }, [query]);

  const search = useQuery({
    queryKey: ['geocode', debounced],
    queryFn: () => providers.geocoder.search(debounced, position ?? undefined),
    enabled: debounced.trim().length >= 3,
  });

  const effectiveOrigin: Endpoint | null = origin ?? (position ? { ...position, label: t('journey.fromCurrent') } : null);
  const result = useMemo(() => (effectiveOrigin && destination ? planJourney(net, { origin: effectiveOrigin, destination }) : null), [net, effectiveOrigin, destination]);

  const choose = (r: GeocodeResult | SavedPlace | Endpoint) => {
    const label = 'label' in r ? r.label : '';
    setDestination({ lat: r.lat, lon: r.lon, label });
    addRecent({ lat: r.lat, lon: r.lon, label });
    setQuery('');
    setTracking(false);
  };

  const shortcut = (kind: SavedPlace['kind']) => places.find((p) => p.kind === kind);

  return (
    <Screen title={t('journey.title')} keyboardShouldPersistTaps="handled">
      {tracking && result?.best ? <Tracker plan={result.best} onStop={() => setTracking(false)} /> : null}

      <Card>
        <Pressable accessibilityRole="button" onPress={() => setPickOrigin(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 }}>
          <Icon name="radio-button-on" size={18} color={colors.info} />
          <View style={{ flex: 1 }}>
            <Text variant="caption" tone="muted">
              {t('journey.chooseOrigin')}
            </Text>
            <Text variant="bodyStrong">{effectiveOrigin?.label ?? (status === 'denied' ? t('home.locationOff') : t('common.loading'))}</Text>
          </View>
          {origin ? (
            <Pressable onPress={() => setOrigin(null)} hitSlop={10} accessibilityLabel={t('journey.fromCurrent')}>
              <Icon name="locate" size={20} color={colors.primary} />
            </Pressable>
          ) : status !== 'granted' ? (
            <Pressable onPress={() => refresh(true)} hitSlop={10} accessibilityLabel={t('home.enableLocation')}>
              <Icon name="locate-outline" size={20} color={colors.primary} />
            </Pressable>
          ) : null}
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: spacing.md }}>
          <Icon name="flag" size={18} color={colors.accent} />
          <TextInput
            value={query || (destination && !query ? destination.label : '')}
            onChangeText={(v) => {
              setQuery(v);
              if (destination) setDestination(null);
            }}
            placeholder={t('journey.searchPlaceholder')}
            placeholderTextColor={colors.textFaint}
            accessibilityLabel={t('journey.chooseDestination')}
            style={{ flex: 1, minHeight: 50, color: colors.text, fontSize: 15 }}
            returnKeyType="search"
          />
          {search.isFetching ? <ActivityIndicator color={colors.primary} /> : null}
        </View>
        {!destination && !query ? (
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            {(['home', 'work', 'university'] as const).map((k) => {
              const p = shortcut(k);
              return <Chip key={k} icon={k === 'home' ? 'home-outline' : k === 'work' ? 'briefcase-outline' : 'school-outline'} label={p ? t(`journey.${k}`) : t('journey.setShortcut', { name: t(`journey.${k}`) })} onPress={() => (p ? choose(p) : setQuery(''))} selected={!!p} />;
            })}
          </View>
        ) : null}
      </Card>

      {query.trim().length > 0 && !destination ? (
        <Card padded={false} style={{ marginTop: spacing.md }}>
          <View style={{ padding: spacing.md }}>
            {query.trim().length < 3 ? (
              <Text variant="caption" tone="muted">
                {t('journey.searchHint')}
              </Text>
            ) : search.isError ? (
              <Text tone="danger">{t('explore.error')}</Text>
            ) : search.data && search.data.length === 0 ? (
              <Text tone="muted">{t('journey.noResults')}</Text>
            ) : (
              (search.data ?? []).map((r) => (
                <Pressable key={r.id} accessibilityRole="button" onPress={() => choose(r)} style={({ pressed }) => ({ paddingVertical: spacing.sm, opacity: pressed ? 0.6 : 1 })}>
                  <Text variant="bodyStrong">{r.label}</Text>
                  {r.detail ? (
                    <Text variant="caption" tone="muted">
                      {r.detail}
                    </Text>
                  ) : null}
                </Pressable>
              ))
            )}
            <Text variant="micro" tone="faint">
              © OpenStreetMap · Photon
            </Text>
          </View>
        </Card>
      ) : null}

      {!destination && !query && recents.length ? (
        <>
          <SectionHeader title={t('journey.recent')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {recents.map((r) => (
              <Chip key={r.label + r.at} icon="time-outline" label={r.label} onPress={() => choose(r)} />
            ))}
          </View>
        </>
      ) : null}

      {destination && result ? (
        <>
          <SectionHeader title={destination.label} />
          {result.metroNotUseful ? (
            <Notice tone="success">{`${t('journey.metroNotUseful')} (≈ ${minutesLabel(result.metroNotUseful.directLeg.minutes, lang)})`}</Notice>
          ) : null}
          {result.best ? <PlanCard plan={result.best} destination={destination} onTrack={() => setTracking(true)} /> : null}
          {result.alternatives.length ? (
            <>
              <SectionHeader title={t('journey.alternatives')} />
              {result.alternatives.map((p) => (
                <Card key={`${p.boarding.id}-${p.alighting.id}`} style={{ marginBottom: spacing.sm }}>
                  <Text variant="bodyStrong">
                    {loc(p.boarding.name)} → {loc(p.alighting.name)}
                  </Text>
                  <Text variant="caption" tone="muted">
                    ≈ {minutesLabel(p.totalMinutes, lang)} · {taka(p.fare.baseFareBdt, lang)}
                  </Text>
                </Card>
              ))}
            </>
          ) : null}
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', marginTop: spacing.md }}>
            {(['home', 'work', 'university', 'favourite'] as const).map((k) => (
              <Chip
                key={k}
                icon="bookmark-outline"
                label={k === 'favourite' ? '★' : t('journey.setShortcut', { name: t(`journey.${k}`) })}
                onPress={() => upsertPlace({ id: k === 'favourite' ? `fav-${Date.now()}` : k, kind: k, label: destination.label, lat: destination.lat, lon: destination.lon })}
              />
            ))}
          </View>
          <Text variant="micro" tone="faint" style={{ marginTop: spacing.md }}>
            {t('journey.estimatesNote')}
          </Text>
        </>
      ) : null}

      <StationPickerSheet
        visible={pickOrigin}
        title={t('journey.chooseOrigin')}
        onClose={() => setPickOrigin(false)}
        onPick={(id) => {
          const s = net.byId.get(id)!;
          setOrigin({ lat: s.lat, lon: s.lon, label: loc(s.name) });
          setPickOrigin(false);
        }}
      />
    </Screen>
  );
}
