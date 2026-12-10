import { Linking, Pressable } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { hasBackend } from '@/services/config';
import { spacing } from '@/theme/tokens';
import { toBnDigits } from '@/core';
import { useAlerts } from '@/ui/hooks';
import { Screen } from '@/ui/layout';
import { Card, EmptyState, InfoBadge, Notice, Skeleton, Text } from '@/ui/primitives';

export default function AlertsScreen() {
  const { t, loc, lang } = useApp();
  const net = useNetwork();
  const alerts = useAlerts();
  const fmt = (iso: string) => {
    const s = iso.slice(0, 16).replace('T', ' ');
    return lang === 'bn' ? toBnDigits(s) : s;
  };

  return (
    <Screen back title={t('alerts.title')} refreshing={alerts.isRefetching} onRefresh={() => alerts.refetch()}>
      {!hasBackend() ? (
        <Notice tone="info">{t('alerts.notConfigured')}</Notice>
      ) : alerts.isLoading ? (
        <Skeleton height={90} />
      ) : alerts.isError ? (
        <EmptyState icon="cloud-offline-outline" title={t('explore.error')} action={t('common.retry')} onAction={() => alerts.refetch()} />
      ) : !alerts.data?.length ? (
        <EmptyState icon="checkmark-circle-outline" title={t('alerts.empty')} />
      ) : (
        alerts.data.map((a) => (
          <Card key={a.id} style={{ marginBottom: spacing.md }}>
            <InfoBadge state={a.is_official ? 'official-live' : 'cached'} label={`${t(`alerts.severity.${a.severity}`)}${a.is_official ? ` · ${t('alerts.official')}` : ''}`} />
            <Text variant="headline">{loc(a.title)}</Text>
            <Text>{loc(a.body)}</Text>
            {a.station_ids.length ? (
              <Text variant="caption" tone="muted">
                {a.station_ids.map((id) => loc(net.byId.get(id)?.name) || id).join(', ')}
              </Text>
            ) : null}
            <Text variant="micro" tone="faint">
              {t('alerts.published', { date: fmt(a.published_at) })} · {t('common.source')}: {a.source_name}
            </Text>
            {a.source_url ? (
              <Pressable onPress={() => Linking.openURL(a.source_url!)} accessibilityRole="link">
                <Text variant="caption" tone="primary">
                  {a.source_url}
                </Text>
              </Pressable>
            ) : null}
          </Card>
        ))
      )}
      <Pressable onPress={() => Linking.openURL(net.dataset.official.dmtcl)} accessibilityRole="link" style={{ marginTop: spacing.lg }}>
        <Text variant="caption" tone="primary">
          DMTCL · {net.dataset.official.dmtcl}
        </Text>
      </Pressable>
    </Screen>
  );
}
