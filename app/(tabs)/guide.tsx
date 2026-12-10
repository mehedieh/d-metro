import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useStore } from '@/state/store';
import { radius, spacing } from '@/theme/tokens';
import { num, passportProgress, type PlaceCategory } from '@/core';
import { Screen } from '@/ui/layout';
import { Card, Icon, Row, SectionHeader, Text, type IconName } from '@/ui/primitives';

const CATS: { key: PlaceCategory; icon: IconName; color: string }[] = [
  { key: 'tourism', icon: 'images', color: '#E0499B' },
  { key: 'food', icon: 'restaurant', color: '#EA7A17' },
  { key: 'shopping', icon: 'bag-handle', color: '#7C5CFC' },
  { key: 'healthcare', icon: 'medkit', color: '#E5484D' },
  { key: 'education', icon: 'school', color: '#2B5FD9' },
  { key: 'government', icon: 'business', color: '#0EA5C6' },
];

export default function GuideScreen() {
  const { t, lang, colors } = useApp();
  const net = useNetwork();
  const stamps = useStore((s) => s.stamps);
  const p = passportProgress(net, stamps);
  return (
    <Screen title={t('guide.title')}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/explore')}
        style={({ pressed }) => ({ backgroundColor: colors.cardGradient[0], borderRadius: radius.xl, padding: spacing.xl, gap: 6, opacity: pressed ? 0.9 : 1 })}
      >
        <Icon name="compass" size={28} color="#fff" />
        <Text variant="title" style={{ color: '#fff' }}>
          {t('guide.explore')}
        </Text>
        <Text variant="callout" style={{ color: 'rgba(255,255,255,0.85)' }}>
          {t('guide.exploreBody')}
        </Text>
      </Pressable>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md }}>
        {CATS.map((c) => (
          <Pressable
            key={c.key}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/explore', params: { category: c.key } })}
            style={({ pressed }) => ({ width: '31.5%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md, alignItems: 'center', gap: 6, opacity: pressed ? 0.7 : 1 })}
          >
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.color, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={c.icon} size={20} color="#fff" />
            </View>
            <Text variant="caption" center numberOfLines={2}>
              {t(`explore.categories.${c.key}`)}
            </Text>
          </Pressable>
        ))}
      </View>

      <Card onPress={() => router.push('/support')} style={{ marginTop: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: '#E2136E', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="cafe" size={22} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{t('support.entry')}</Text>
            <Text variant="caption" tone="muted">
              {t('support.entryBody')} · bKash
            </Text>
          </View>
          <Icon name="chevron-forward" size={18} color={colors.textFaint} />
        </View>
      </Card>

      <SectionHeader title={t('guide.passport')} />
      <Card onPress={() => router.push('/passport')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 3, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft }}>
            <Icon name="ribbon" size={22} color={colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{t('passport.progress', { a: num(p.stamped, lang), b: num(p.total, lang) })}</Text>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt, marginTop: 6, overflow: 'hidden' }}>
              <View style={{ width: `${Math.round((p.stamped / p.total) * 100)}%`, height: 6, backgroundColor: colors.accent }} />
            </View>
          </View>
          <Icon name="chevron-forward" size={18} color={colors.textFaint} />
        </View>
      </Card>

      <SectionHeader title={t('guide.safety')} />
      <Card padded={false}>
        <View style={{ paddingHorizontal: spacing.lg }}>
          <Row icon="shield-checkmark" iconColor="#D7263D" iconBg="#FCE8EB" title={t('guide.safety')} subtitle={t('safety.call999')} onPress={() => router.push('/safety')} />
        </View>
      </Card>

      <SectionHeader title={t('info.title')} />
      <Card padded={false}>
        <View style={{ paddingHorizontal: spacing.lg }}>
          <Row icon="time-outline" title={t('guide.live')} onPress={() => router.push('/live')} />
          <Row icon="megaphone-outline" title={t('guide.alerts')} onPress={() => router.push('/alerts')} />
          <Row icon="book-outline" title={t('guide.info')} onPress={() => router.push('/info')} />
          <Row icon="wallet-outline" title={t('recharge.title')} onPress={() => router.push('/recharge')} />
          <Row icon="settings-outline" title={t('guide.settings')} onPress={() => router.push('/settings')} />
        </View>
      </Card>
    </Screen>
  );
}
