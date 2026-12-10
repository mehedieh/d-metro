import { View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useStore } from '@/state/store';
import { radius, spacing } from '@/theme/tokens';
import { num, passportProgress, toBnDigits } from '@/core';
import { Screen } from '@/ui/layout';
import { Card, Icon, Notice, Text } from '@/ui/primitives';

export default function PassportScreen() {
  const { t, loc, lang, colors } = useApp();
  const net = useNetwork();
  const stamps = useStore((s) => s.stamps);
  const p = passportProgress(net, stamps);
  const date = (iso: string) => (lang === 'bn' ? toBnDigits(iso.slice(0, 10)) : iso.slice(0, 10));
  return (
    <Screen back title={t('passport.title')}>
      <Card>
        <Text tone="muted">{t('passport.subtitle')}</Text>
        <Text variant="headline">{t('passport.progress', { a: num(p.stamped, lang), b: num(p.total, lang) })}</Text>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
          <View style={{ width: `${Math.round((p.stamped / p.total) * 100)}%`, height: 10, backgroundColor: colors.accent }} />
        </View>
        {p.complete ? <Notice tone="success">{t('passport.complete')}</Notice> : null}
      </Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md }}>
        {net.stations.map((s) => {
          const at = stamps[s.id];
          return (
            <View
              key={s.id}
              accessible
              accessibilityLabel={`${loc(s.name)}, ${at ? t('passport.firstVisit', { date: date(at) }) : t('passport.locked')}`}
              style={{ width: '47%', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: at ? colors.accent : colors.border, padding: spacing.md, alignItems: 'center', gap: 6 }}
            >
              <View
                style={{
                  width: 70,
                  height: 70,
                  borderRadius: 35,
                  borderWidth: 3,
                  borderStyle: at ? 'solid' : 'dashed',
                  borderColor: at ? colors.accent : colors.textFaint,
                  backgroundColor: at ? colors.accentSoft : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: [{ rotate: at ? '-8deg' : '0deg' }],
                }}
              >
                <Icon name={at ? 'train' : 'lock-closed-outline'} size={20} color={at ? colors.accent : colors.textFaint} />
                <Text variant="micro" style={{ color: at ? colors.accent : colors.textFaint }}>
                  {s.code}
                </Text>
              </View>
              <Text variant="bodyStrong" center numberOfLines={1}>
                {loc(s.name)}
              </Text>
              <Text variant="micro" tone="faint" center>
                {at ? t('passport.firstVisit', { date: date(at) }) : t('passport.locked')}
              </Text>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
