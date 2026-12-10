import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useStore, type ProductId } from '@/state/store';
import { radius, spacing } from '@/theme/tokens';
import { newStampsForTrip, num, passportProgress, taka, timeLabel, tripImpact, dhakaClock } from '@/core';
import { Button, Card, Icon, Text, type IconName } from '@/ui/primitives';
import { StationCode } from '@/ui/metro';

export default function TripDoneScreen() {
  const p = useLocalSearchParams<{ from: string; to: string; product: ProductId; minutes: string; at: string }>();
  const { t, loc, lang, colors } = useApp();
  const insets = useSafeAreaInsets();
  const net = useNetwork();
  const stamps = useStore((s) => s.stamps);
  const addStamps = useStore((s) => s.addStamps);
  const logTrip = useStore((s) => s.logTrip);
  const recorded = useRef(false);
  const from = p.from ? net.byId.get(p.from) : undefined;
  const to = p.to ? net.byId.get(p.to) : undefined;
  // Compute the new stamps once, before they are added to the passport.
  const fresh = useMemo(() => (from && to ? newStampsForTrip(stamps, from.id, to.id) : []), [from, to]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (recorded.current || !from || !to) return;
    recorded.current = true;
    addStamps([from.id, to.id]);
    const imp = tripImpact(net, from.id, to.id, p.product ?? 'sjt', Number(p.minutes));
    logTrip({ id: String(Date.now()), fromId: from.id, toId: to.id, at: new Date().toISOString(), paidBdt: imp.fareBdt, product: p.product ?? 'sjt', minutes: imp.rideMinutes });
  }, [from, to, net, p.product, p.minutes, addStamps, logTrip]);

  if (!from || !to) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: spacing.lg }}>
        <Button label={t('done.close')} onPress={() => router.replace('/')} />
      </View>
    );
  }
  const imp = tripImpact(net, from.id, to.id, p.product ?? 'sjt', Number(p.minutes));
  const progress = passportProgress(net, { ...stamps, [from.id]: 'x', [to.id]: 'x' });
  const startedMin = p.at ? dhakaClock(new Date(p.at)).minutes : null;
  const hm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const stats: { icon: IconName; color: string; value: string; label: string }[] = [
    { icon: 'git-commit-outline', color: colors.primary, value: `${num(imp.km, lang)} ${t('common.km')}`, label: t('done.travelled') },
    { icon: 'leaf', color: colors.success, value: `${num(imp.co2SavedKg, lang)} kg`, label: t('done.co2') },
    { icon: 'stopwatch', color: colors.warning, value: `${num(imp.minutesSaved, lang)} ${t('common.minutes')}`, label: t('done.timeSaved') },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
        <View style={{ backgroundColor: colors.cardGradient[1], paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, alignItems: 'center', gap: spacing.sm }}>
          <Pressable onPress={() => router.replace('/')} accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={12} style={{ alignSelf: 'flex-start' }}>
            <Icon name="close" size={26} color="#fff" />
          </Pressable>
          <View style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 86, height: 86, borderRadius: 43, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="checkmark" size={48} color={colors.primary} />
            </View>
          </View>
          <Text variant="title" style={{ color: '#fff' }} accessibilityRole="header">
            {t('done.title')}
          </Text>
          <Text variant="headline" style={{ color: '#fff' }}>
            {loc(from.name)} → {loc(to.name)}
          </Text>
          <Text variant="caption" style={{ color: 'rgba(255,255,255,0.8)' }}>
            {startedMin !== null ? `${timeLabel(hm(startedMin), lang)} → ${timeLabel(hm(startedMin + imp.rideMinutes), lang)} · ` : ''}
            {t('done.stations', { n: num(net.stopsBetween(from.id, to.id), lang) })}
          </Text>
          {imp.minutesSaved > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 }}>
              <Icon name="flash" size={14} color="#F5D46B" />
              <Text variant="caption" style={{ color: '#fff' }}>
                {t('done.savedTraffic', { m: num(imp.minutesSaved, lang) })}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={{ padding: spacing.lg, gap: spacing.md }}>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {stats.map((s) => (
              <View key={s.label} style={{ flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: 4 }}>
                <Icon name={s.icon} size={20} color={s.color} />
                <Text variant="headline">{s.value}</Text>
                <Text variant="micro" tone="muted">
                  {s.label}
                </Text>
              </View>
            ))}
          </View>

          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="wifi" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="title">{taka(imp.fareBdt, lang)}</Text>
                <Text variant="caption" tone="muted">
                  {t('done.farePaid')}
                </Text>
              </View>
              {imp.savedWithCardBdt > 0 ? (
                <View style={{ backgroundColor: colors.successSoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
                  <Text variant="micro" tone="success">
                    {t('done.savedPass', { amount: num(imp.savedWithCardBdt, lang) })}
                  </Text>
                </View>
              ) : null}
            </View>
          </Card>

          <Card onPress={() => router.push('/passport')}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Icon name="ribbon-outline" size={20} color={colors.accent} />
              <Text variant="bodyStrong" style={{ flex: 1, marginLeft: 6 }}>
                {t('done.newStamp')}
              </Text>
              <Text variant="headline" tone="accent">
                +{num(fresh.length, lang)}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              {(fresh.length ? fresh : [to.id]).map((id) => {
                const s = net.byId.get(id)!;
                return (
                  <View key={id} style={{ width: 64, height: 64, borderRadius: 32, borderWidth: 3, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft, opacity: fresh.length ? 1 : 0.5 }}>
                    <Icon name="train" size={16} color={colors.accent} />
                    <StationCode code={s.code} />
                  </View>
                );
              })}
            </View>
            <Text variant="caption" tone="muted">
              {t('done.progress', { a: num(progress.stamped, lang), b: num(progress.total, lang) })}
            </Text>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
              <View style={{ width: `${Math.round((progress.stamped / progress.total) * 100)}%`, height: 8, backgroundColor: colors.accent }} />
            </View>
          </Card>

          <Text variant="micro" tone="faint">
            {t('done.method')}: {imp.method}
          </Text>
          <Button label={t('done.close')} onPress={() => router.replace('/')} />
        </View>
      </ScrollView>
    </View>
  );
}
