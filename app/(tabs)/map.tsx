import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useStore } from '@/state/store';
import { useCurrentLocation } from '@/services/location';
import { spacing } from '@/theme/tokens';
import { distanceLabel, estimateWalk, minutesLabel, type Station } from '@/core';
import { CityMap, type MapMode } from '@/ui/city-map';
import { Screen, Sheet, useOnline } from '@/ui/layout';
import { LineSchematic, StationCode } from '@/ui/metro';
import { Button, Card, Notice, Segmented, Text } from '@/ui/primitives';

type Mode = 'line' | 'city';

export default function MapScreen() {
  const { t, loc, lang } = useApp();
  const net = useNetwork();
  const online = useOnline();
  const [mode, setMode] = useState<Mode>('line');
  const [selected, setSelected] = useState<Station | null>(null);
  const [mapMode, setMapMode] = useState<MapMode>('3d');
  const { position } = useCurrentLocation({ auto: true });
  const fareFrom = useStore((s) => s.fareFrom);
  const fareTo = useStore((s) => s.fareTo);
  const setFare = useStore((s) => s.setFareStations);
  const nearestId = position ? net.nearest(position, 1)[0].station.id : null;
  const params = useLocalSearchParams<{ from?: string; to?: string }>();
  useEffect(() => {
    if (params.from && params.to) {
      setFare(params.from, params.to);
      setMapMode('3d');
      setMode('city');
    }
  }, [params.from, params.to, setFare]);
  const walk = selected && position ? estimateWalk(position, selected) : null;

  return (
    <Screen title={t('tabs.map')} subtitle={`${loc(net.line.name)} · ${t('map.tapStation')}`}>
      <Segmented<Mode>
        value={mode}
        onChange={setMode}
        options={[
          { value: 'line', label: t('map.schematic') },
          { value: 'city', label: t('map.geographic') },
        ]}
      />
      <View style={{ height: spacing.md }} />
      {mode === 'line' ? (
        <Card>
          <LineSchematic fromId={fareFrom} toId={fareTo} highlightId={nearestId} onPressStation={setSelected} />
        </Card>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {!online ? <Notice tone="warning">{t('map.mapNeedsInternet')}</Notice> : null}
          <Segmented<MapMode>
            value={mapMode}
            onChange={setMapMode}
            options={[
              { value: 'standard', label: t('map.standard') },
              { value: '3d', label: t('map.threeD') },
              { value: 'satellite', label: t('map.satellite') },
            ]}
          />
          <CityMap key={mapMode} mode={mapMode} user={position} walkTo={nearestId ? net.byId.get(nearestId) : null} highlight={fareFrom && fareTo ? { fromId: fareFrom, toId: fareTo } : null} onPressStation={(id) => setSelected(net.byId.get(id) ?? null)} height={540} />
          <Text variant="micro" tone="faint">
            {t('map.gestures')}
          </Text>
        </View>
      )}

      <Sheet visible={!!selected} onClose={() => setSelected(null)}>
        {selected ? (
          <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md, paddingTop: spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <Text variant="title">{loc(selected.name)}</Text>
                <Text tone="muted">{lang === 'bn' ? selected.name.en : selected.name.bn}</Text>
              </View>
              <StationCode code={selected.code} />
            </View>
            {walk ? (
              <Text tone="muted">
                {distanceLabel(walk.meters, lang)} · {t('home.walkTo', { m: minutesLabel(walk.minutes, lang) })} ({t('common.estimated')})
              </Text>
            ) : null}
            <Text variant="callout" tone="muted">
              {selected.areas.join(' · ')}
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button
                label={t('map.setFrom')}
                icon="radio-button-on"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => {
                  setFare(selected.id, fareTo === selected.id ? null : fareTo);
                  setSelected(null);
                }}
              />
              <Button
                label={t('map.setTo')}
                icon="flag"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => {
                  setFare(fareFrom === selected.id ? null : fareFrom, selected.id);
                  setSelected(null);
                }}
              />
            </View>
            <Button
              label={t('map.openGoogle')}
              icon="logo-google"
              variant="secondary"
              onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${selected.lat},${selected.lon}`)}
            />
            <Button
              label={t('station.details')}
              icon="information-circle-outline"
              onPress={() => {
                const id = selected.id;
                setSelected(null);
                router.push(`/station/${id}`);
              }}
            />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
