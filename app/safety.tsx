import { router } from 'expo-router';
import { Linking, Pressable, Share, View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useCurrentLocation } from '@/services/location';
import { radius, spacing } from '@/theme/tokens';
import { distanceLabel, estimateWalk, minutesLabel } from '@/core';
import { Screen } from '@/ui/layout';
import { Button, Card, Icon, Notice, Row, Text, type IconName } from '@/ui/primitives';

function CallButton({ number, label, color }: { number: string; label: string; color: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => Linking.openURL(`tel:${number}`)}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: color, borderRadius: radius.lg, padding: spacing.lg, opacity: pressed ? 0.85 : 1 })}
    >
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="call" size={22} color="#fff" />
      </View>
      <Text variant="bodyStrong" style={{ color: '#fff', flex: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}

function InfoCard({ icon, color, title, body }: { icon: IconName; color: string; title: string; body: string }) {
  const { colors } = useApp();
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={22} color={color} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="bodyStrong">{title}</Text>
          <Text variant="callout" tone="muted">
            {body}
          </Text>
        </View>
      </View>
    </Card>
  );
}

export default function SafetyScreen() {
  const { t, loc, lang, colors } = useApp();
  const net = useNetwork();
  const { position, refresh, status } = useCurrentLocation({ auto: true });
  const nearest = position ? net.nearest(position, 1)[0] : null;
  const walk = nearest && position ? estimateWalk(position, nearest.station) : null;

  const share = async () => {
    const p = position ?? (await refresh(true));
    if (!p) return;
    const url = `https://maps.google.com/?q=${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;
    Share.share({ message: t('safety.shareText', { url }) }).catch(() => undefined);
  };

  return (
    <Screen back title={t('safety.title')}>
      <View style={{ backgroundColor: '#0F6E73', borderRadius: radius.lg, padding: spacing.lg, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="shield-checkmark" size={18} color="#fff" />
          <Text variant="micro" style={{ color: '#fff', letterSpacing: 1 }}>
            SOS
          </Text>
        </View>
        <Text variant="callout" style={{ color: 'rgba(255,255,255,0.9)' }}>
          {t('safety.banner')}
        </Text>
      </View>

      <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
        <CallButton number="999" label={t('safety.call999')} color="#D7263D" />
        <CallButton number="109" label={t('safety.call109')} color="#7C3AED" />
        <Button label={t('safety.shareLocation')} icon="share-social-outline" variant="secondary" onPress={share} />
        {status === 'denied' ? <Notice tone="warning">{t('safety.locationNeeded')}</Notice> : null}
      </View>

      <View style={{ gap: spacing.md, marginTop: spacing.lg }}>
        <InfoCard icon="woman" color="#E0499B" title={t('safety.women')} body={t('safety.womenBody')} />
        <InfoCard icon="moon" color={colors.info} title={t('safety.night')} body={t('safety.nightBody')} />
        <InfoCard icon="people" color={colors.primary} title={t('safety.station')} body={t('safety.stationBody')} />
        {nearest && walk ? (
          <Card onPress={() => router.push(`/station/${nearest.station.id}`)}>
            <Row icon="locate" iconColor={colors.accent} iconBg={colors.accentSoft} title={`${t('safety.nearest')}: ${loc(nearest.station.name)}`} subtitle={`${distanceLabel(walk.meters, lang)} · ${t('home.walkTo', { m: minutesLabel(walk.minutes, lang) })}`} />
          </Card>
        ) : null}
      </View>
    </Screen>
  );
}
