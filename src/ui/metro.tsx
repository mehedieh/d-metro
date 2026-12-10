import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import Svg, { Circle, Line as SvgLine } from 'react-native-svg';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { radius, spacing } from '@/theme/tokens';
import { num, type Station } from '@/core';
import { Icon, Text } from './primitives';
import { Sheet } from './layout';

/** Small station badge showing the official code (G1…G16) with the line colour. */
export function StationCode({ code, muted }: { code: string; muted?: boolean }) {
  const { colors } = useApp();
  return (
    <View style={{ minWidth: 34, height: 22, borderRadius: 6, paddingHorizontal: 5, backgroundColor: muted ? colors.surfaceAlt : colors.line6, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant="micro" style={{ color: muted ? colors.textMuted : '#FFFFFF' }}>
        {code}
      </Text>
    </View>
  );
}

export function StationPickerField({ label, stationId, onChange, exclude }: { label: string; stationId: string | null; onChange: (id: string) => void; exclude?: string | null }) {
  const { colors, loc, t } = useApp();
  const net = useNetwork();
  const [open, setOpen] = useState(false);
  const station = stationId ? net.byId.get(stationId) : undefined;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${station ? loc(station.name) : t('common.selectStation')}`}
        onPress={() => setOpen(true)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}
      >
        <View style={{ flex: 1 }}>
          <Text variant="caption" tone="muted">
            {label}
          </Text>
          <Text variant="bodyStrong" tone={station ? 'default' : 'faint'}>
            {station ? loc(station.name) : t('common.selectStation')}
          </Text>
        </View>
        {station ? <StationCode code={station.code} /> : <Icon name="chevron-down" size={18} color={colors.textFaint} />}
      </Pressable>
      <StationPickerSheet
        visible={open}
        title={label}
        exclude={exclude}
        onClose={() => setOpen(false)}
        onPick={(id) => {
          onChange(id);
          setOpen(false);
        }}
      />
    </>
  );
}

export function StationPickerSheet({ visible, title, onClose, onPick, exclude }: { visible: boolean; title: string; onClose: () => void; onPick: (id: string) => void; exclude?: string | null }) {
  const { colors, loc, t, lang } = useApp();
  const net = useNetwork();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return net.stations.filter(
      (s) => s.id !== exclude && (!query || s.name.en.toLowerCase().includes(query) || s.name.bn.includes(q.trim()) || s.code.toLowerCase() === query || s.areas.some((a) => a.toLowerCase().includes(query))),
    );
  }, [q, net, exclude]);
  return (
    <Sheet visible={visible} onClose={onClose} title={title} tall>
      <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: spacing.md }}>
          <Icon name="search" size={18} color={colors.textFaint} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t('common.searchStations')}
            placeholderTextColor={colors.textFaint}
            accessibilityLabel={t('common.searchStations')}
            style={{ flex: 1, minHeight: 46, color: colors.text, fontSize: 15 }}
            autoCorrect={false}
          />
        </View>
      </View>
      <FlatList
        data={list}
        keyExtractor={(s) => s.id}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${loc(item.name)}, ${item.code}`}
            onPress={() => onPick(item.id)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, opacity: pressed ? 0.6 : 1 })}
          >
            <StationCode code={item.code} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{loc(item.name)}</Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {lang === 'bn' ? item.name.en : item.name.bn} · {item.areas.slice(0, 2).join(', ')}
              </Text>
            </View>
            <Text variant="caption" tone="faint">
              {num(item.seq, lang)}
            </Text>
          </Pressable>
        )}
      />
    </Sheet>
  );
}

/**
 * Vertical schematic of MRT-6. Highlights a selected journey and marks planned stations
 * with a dashed segment so they are never mistaken for operational ones.
 */
export function LineSchematic({
  fromId,
  toId,
  highlightId,
  onPressStation,
  rowHeight = 56,
  showPlanned = true,
  rightContent,
}: {
  fromId?: string | null;
  toId?: string | null;
  highlightId?: string | null;
  onPressStation?: (s: Station) => void;
  rowHeight?: number;
  showPlanned?: boolean;
  rightContent?: (s: Station) => ReactNode;
}) {
  const { colors, loc, t } = useApp();
  const net = useNetwork();
  const stations = net.stations;
  const planned = showPlanned ? net.plannedStations : [];
  const fromIdx = fromId ? stations.findIndex((s) => s.id === fromId) : -1;
  const toIdx = toId ? stations.findIndex((s) => s.id === toId) : -1;
  const [lo, hi] = fromIdx >= 0 && toIdx >= 0 ? [Math.min(fromIdx, toIdx), Math.max(fromIdx, toIdx)] : [-1, -1];
  const railX = 22;
  const all = [...stations, ...planned];
  return (
    <View>
      {all.map((s, i) => {
        const isPlanned = s.status !== 'operational';
        const inRange = i >= lo && i <= hi && lo >= 0;
        const isEnd = i === fromIdx || i === toIdx;
        const segColor = isPlanned ? colors.textFaint : inRange && i < hi ? colors.accent : colors.line6;
        const dimmed = lo >= 0 && !inRange && !isPlanned;
        return (
          <Pressable
            key={s.id}
            disabled={isPlanned || !onPressStation}
            onPress={() => onPressStation?.(s)}
            accessibilityRole={isPlanned ? 'text' : 'button'}
            accessibilityLabel={`${loc(s.name)}, ${s.code}${isPlanned ? `, ${t('map.planned')}` : ''}`}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', height: rowHeight, opacity: pressed ? 0.6 : 1 })}
          >
            <Svg width={railX * 2} height={rowHeight}>
              {i > 0 ? (
                <SvgLine
                  x1={railX}
                  y1={0}
                  x2={railX}
                  y2={rowHeight / 2}
                  stroke={isPlanned ? colors.textFaint : inRange && i > lo ? colors.accent : colors.line6}
                  strokeWidth={6}
                  strokeDasharray={isPlanned ? '4 4' : undefined}
                  opacity={dimmed && !(i > lo && i <= hi) ? 0.35 : 1}
                />
              ) : null}
              {i < all.length - 1 ? (
                <SvgLine
                  x1={railX}
                  y1={rowHeight / 2}
                  x2={railX}
                  y2={rowHeight}
                  stroke={all[i + 1].status !== 'operational' ? colors.textFaint : segColor}
                  strokeWidth={6}
                  strokeDasharray={all[i + 1].status !== 'operational' ? '4 4' : undefined}
                  opacity={dimmed ? 0.35 : 1}
                />
              ) : null}
              <Circle
                cx={railX}
                cy={rowHeight / 2}
                r={isEnd || s.id === highlightId ? 10 : 7}
                fill={isPlanned ? colors.surface : isEnd ? colors.accent : colors.surface}
                stroke={isPlanned ? colors.textFaint : isEnd ? colors.accent : s.id === highlightId ? colors.primary : colors.line6}
                strokeWidth={isEnd ? 3 : 3}
                strokeDasharray={isPlanned ? '3 3' : undefined}
              />
            </Svg>
            <View style={{ flex: 1, marginLeft: spacing.xs, opacity: dimmed ? 0.5 : 1 }}>
              <Text variant={isEnd ? 'bodyStrong' : 'body'} tone={isPlanned ? 'faint' : 'default'}>
                {loc(s.name)}
              </Text>
              {isPlanned ? (
                <Text variant="micro" tone="faint">
                  {t('map.planned')}
                  {s.expectedOpening ? ` · ${t('map.expected', { date: s.expectedOpening })}` : ''}
                </Text>
              ) : null}
            </View>
            {rightContent ? rightContent(s) : <StationCode code={s.code} muted={isPlanned} />}
          </Pressable>
        );
      })}
    </View>
  );
}
