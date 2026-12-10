import { router } from 'expo-router';
import { Alert, Switch, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '@/state/app';
import { useDataset } from '@/state/dataset';
import { useStore, type NotificationPrefs, type ThemePref } from '@/state/store';
import { ensureNotifications } from '@/services/notifications';
import { spacing } from '@/theme/tokens';
import { relativeAge, type Lang } from '@/core';
import { Screen } from '@/ui/layout';
import { Button, Card, Divider, Row, SectionHeader, Segmented, Text } from '@/ui/primitives';

export default function SettingsScreen() {
  const { t, lang, colors } = useApp();
  const ds = useDataset();
  const s = useStore();

  const toggle = (k: keyof NotificationPrefs) => async (v: boolean) => {
    if (v && !(await ensureNotifications())) return;
    s.setNotification(k, v);
  };

  const wipe = () =>
    Alert.alert(t('settings.deleteData'), t('settings.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          s.wipeAll();
          const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('dmetro-places:'));
          await AsyncStorage.multiRemove(keys);
          Alert.alert(t('settings.deleted'));
        },
      },
    ]);

  const sw = (value: boolean, onChange: (v: boolean) => void, label: string) => (
    <Switch value={value} onValueChange={onChange} accessibilityLabel={label} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
  );

  return (
    <Screen back title={t('settings.title')}>
      <SectionHeader title={t('settings.language')} />
      <Segmented<Lang>
        value={lang}
        onChange={s.setLang}
        options={[
          { value: 'bn', label: 'বাংলা' },
          { value: 'en', label: 'English' },
        ]}
      />
      <SectionHeader title={t('settings.theme')} />
      <Segmented<ThemePref>
        value={s.theme}
        onChange={s.setTheme}
        options={[
          { value: 'system', label: t('settings.themeSystem') },
          { value: 'light', label: t('settings.themeLight') },
          { value: 'dark', label: t('settings.themeDark') },
        ]}
      />

      <SectionHeader title={t('settings.notifications')} />
      <Card>
        {(
          [
            ['alerts', t('settings.notifyAlerts')],
            ['lowBalance', t('settings.notifyLowBalance')],
            ['arrival', t('settings.notifyArrival')],
            ['commute', t('settings.notifyCommute')],
          ] as const
        ).map(([k, label]) => (
          <Row key={k} title={label} right={sw(s.notifications[k], toggle(k), label)} />
        ))}
      </Card>

      <SectionHeader title={t('settings.privacy')} />
      <Card>
        <Row title={t('settings.historyOptIn')} subtitle={t('settings.historyOptInBody')} right={sw(s.historyOptIn, s.setHistoryOptIn, t('settings.historyOptIn'))} />
        <Divider />
        <Row icon="stats-chart-outline" title={t('settings.stats')} onPress={() => router.push('/stats')} />
        <Row icon="shield-checkmark-outline" title={t('settings.privacyPolicy')} onPress={() => router.push('/privacy')} />
        <Button label={t('settings.deleteData')} variant="danger" icon="trash-outline" onPress={wipe} />
      </Card>

      <SectionHeader title={t('settings.data')} />
      <Card>
        <Text>{t('settings.dataVersion', { v: ds.net.dataset.dataVersion })}</Text>
        <Text variant="caption" tone="muted">
          {t(`settings.syncSource.${ds.source}`)}
          {ds.lastSync ? ` · ${t('common.lastSync', { age: relativeAge(ds.lastSync, new Date(), lang) })}` : ''}
        </Text>
        {ds.syncError ? (
          <Text variant="caption" tone="danger">
            {ds.syncError}
          </Text>
        ) : null}
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {ds.backendConfigured ? <Button compact label={t('settings.syncNow')} icon="refresh" variant="secondary" loading={ds.syncing} onPress={ds.sync} /> : null}
          <Button compact label={t('common.sources')} icon="library-outline" variant="secondary" onPress={() => router.push('/sources')} />
        </View>
      </Card>

      <SectionHeader title={t('settings.accessibility')} />
      <Card>
        <Text tone="muted">{t('settings.largeText')}</Text>
      </Card>

      <SectionHeader title={t('settings.about')} />
      <Card>
        <Row icon="cafe-outline" iconColor="#E2136E" iconBg="#FCE4EF" title={t('support.entry')} subtitle={t('support.entryBody')} onPress={() => router.push('/support')} />
        <Row icon="information-circle-outline" title={t('about.title')} onPress={() => router.push('/about')} />
        <Row icon="book-outline" title={t('info.title')} onPress={() => router.push('/info')} />
      </Card>
    </Screen>
  );
}
