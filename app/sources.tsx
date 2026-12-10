import { Linking } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { spacing } from '@/theme/tokens';
import { Screen } from '@/ui/layout';
import { Card, InfoBadge, Notice, Row, Text } from '@/ui/primitives';

export default function SourcesScreen() {
  const { t } = useApp();
  const ds = useNetwork().dataset;
  return (
    <Screen back title={t('common.sources')} subtitle={t('settings.dataVersion', { v: ds.dataVersion })}>
      <Notice>{ds.fares.verificationNote}</Notice>
      <Card style={{ marginTop: spacing.md }}>
        {Object.entries(ds.sources).map(([id, s]) => (
          <Row
            key={id}
            title={s.title}
            subtitle={`${s.reliability} · ${t('common.lastVerified', { date: s.lastVerified })}`}
            onPress={s.url ? () => Linking.openURL(s.url!) : undefined}
            right={s.reliability === 'unverified' ? <InfoBadge state="unavailable" label={t('common.notVerified')} /> : undefined}
          />
        ))}
      </Card>
      <Text variant="micro" tone="faint" style={{ marginTop: spacing.md }}>
        {ds.landmarks.note}
      </Text>
    </Screen>
  );
}
