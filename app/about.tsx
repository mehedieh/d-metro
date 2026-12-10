import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Linking, View } from 'react-native';
import { useApp } from '@/state/app';
import { spacing } from '@/theme/tokens';
import { Screen } from '@/ui/layout';
import { Button, Card, Icon, Notice, Row, Text } from '@/ui/primitives';

export default function AboutScreen() {
  const { t, colors } = useApp();
  const version = Constants.expoConfig?.version ?? '1.0.0';
  return (
    <Screen back title={t('about.title')}>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl }}>
        <View style={{ width: 84, height: 84, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="train" size={42} color={colors.onPrimary} />
        </View>
        <Text variant="title">{t('appName')}</Text>
        <Text tone="muted" center>
          {t('tagline')}
        </Text>
        <Text variant="caption" tone="faint">
          {t('about.version', { v: version })}
        </Text>
      </View>
      <Notice tone="warning">{t('about.independent')}</Notice>
      <Card style={{ marginTop: spacing.lg }}>
        <Text variant="caption" tone="muted">
          {t('about.designedBy')}
        </Text>
        <Text variant="headline">Mehedi Ackerman</Text>
        <Row icon="logo-github" title="GitHub" subtitle="github.com/mehedieh" onPress={() => Linking.openURL('https://github.com/mehedieh')} />
        <Row icon="logo-instagram" title="Instagram" subtitle="instagram.com/mehedhk" onPress={() => Linking.openURL('https://instagram.com/mehedhk')} />
      </Card>
      <View style={{ marginTop: spacing.md }}>
        <Button label={t('support.entry')} icon="cafe-outline" onPress={() => router.push('/support')} style={{ backgroundColor: '#E2136E' }} />
      </View>
      <Text variant="micro" tone="faint" style={{ marginTop: spacing.lg }}>
        {t('about.openSource')}
      </Text>
    </Screen>
  );
}
