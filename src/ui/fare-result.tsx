import { View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { radius, spacing } from '@/theme/tokens';
import { distanceLabel, minutesLabel, num, quoteFare, taka } from '@/core';
import { InfoBadge, Stat, Text } from './primitives';

/** Shared fare breakdown used by Home, the Fare screen and the journey planner. */
export function FareResult({ fromId, toId, compact }: { fromId: string; toId: string; compact?: boolean }) {
  const { colors, t, lang, loc } = useApp();
  const net = useNetwork();
  const q = quoteFare(net, fromId, toId);
  const sjt = q.products.find((p) => p.product.kind === 'single-journey')!;
  const cards = q.products.filter((p) => p.product.kind === 'stored-value');
  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 1.3, backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: spacing.md }}>
          <Text variant="caption" tone="primary">
            {loc(sjt.product.name)}
          </Text>
          <Text variant="display" tone="primary" accessibilityLabel={`${loc(sjt.product.name)} ${taka(sjt.fareBdt, lang)}`}>
            {taka(sjt.fareBdt, lang)}
          </Text>
        </View>
        <View style={{ flex: 1, gap: spacing.xs }}>
          {cards.map((c) => (
            <View key={c.product.id} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: spacing.md, justifyContent: 'center' }}>
              <Text variant="micro" tone="muted">
                {loc(c.product.name)}
              </Text>
              <Text variant="bodyStrong">
                {taka(c.fareBdt, lang)}{' '}
                <Text variant="micro" tone="success">
                  −{taka(c.savingBdt, lang)}
                </Text>
              </Text>
            </View>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <Stat label={t('fare.stops')} value={num(q.stops, lang)} />
        <Stat label={t('fare.distance')} value={`≈ ${distanceLabel(q.distanceKm * 1000, lang)}`} />
        <Stat label={t('fare.duration')} value={`≈ ${minutesLabel(q.estimatedMinutes, lang)}`} />
      </View>
      {!compact ? (
        <>
          <InfoBadge state="estimated" label={`${t('fare.distance')} / ${t('fare.duration')}: ${t('common.estimated')}`} />
          {q.concessions.length ? (
            <View style={{ gap: spacing.xs, marginTop: spacing.xs }}>
              <Text variant="bodyStrong">{t('fare.concessions')}</Text>
              {q.concessions.map((c) => (
                <View key={c.concession.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="callout">{loc(c.concession.name)}</Text>
                    <Text variant="micro" tone="faint">
                      {loc(c.concession.requirement)}
                    </Text>
                  </View>
                  <Text variant="bodyStrong">
                    {c.exact ? '' : '≈ '}
                    {taka(c.fareBdt, lang)}
                  </Text>
                </View>
              ))}
              {q.concessions.some((c) => !c.exact) ? (
                <Text variant="micro" tone="faint">
                  {t('fare.roundingNote')}
                </Text>
              ) : null}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
