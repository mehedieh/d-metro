import * as IntentLauncher from 'expo-intent-launcher';
import * as WebBrowser from 'expo-web-browser';
import { Linking, View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { spacing } from '@/theme/tokens';
import { num, taka } from '@/core';
import { Screen } from '@/ui/layout';
import { Button, Card, Notice, SectionHeader, Text } from '@/ui/primitives';

/**
 * Recharge never happens inside D-Metro. We hand off to the official DTCA app or website
 * (in a Custom Tab, so the user sees the real address bar) and never touch credentials.
 */
export default function RechargeScreen() {
  const { t, lang, loc, colors } = useApp();
  const official = useNetwork().dataset.official;

  const openOfficialApp = async () => {
    try {
      await IntentLauncher.openApplication(official.rapidPassAndroidPackage);
    } catch {
      // Not installed: open its Play Store listing instead.
      Linking.openURL(`market://details?id=${official.rapidPassAndroidPackage}`).catch(() => Linking.openURL(official.rapidPassPlayStore));
    }
  };
  const openPortal = () => WebBrowser.openBrowserAsync(official.rechargePortal, { toolbarColor: colors.primary, showTitle: true });

  return (
    <Screen back title={t('recharge.title')}>
      <Notice tone="info" icon="shield-checkmark-outline">
        {t('recharge.intro')}
      </Notice>
      <Card style={{ marginTop: spacing.md }}>
        <Button label={t('recharge.openApp')} icon="phone-portrait-outline" onPress={openOfficialApp} />
        <Button label={t('recharge.openPortal')} icon="globe-outline" variant="secondary" onPress={openPortal} />
        <Text variant="micro" tone="faint">
          {t('recharge.limits', { min: taka(official.rechargeLimits.minBdt, lang), max: taka(official.rechargeLimits.maxBdt, lang) })} {loc(official.rechargeLimits.note)}
        </Text>
      </Card>

      <SectionHeader title={t('recharge.steps')} />
      <Card>
        {(['step1', 'step2', 'step3', 'step4'] as const).map((k, i) => (
          <View key={k} style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: k === 'step3' ? colors.accent : colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="caption" style={{ color: '#fff' }}>
                {num(i + 1, lang)}
              </Text>
            </View>
            <Text style={{ flex: 1 }} variant={k === 'step3' ? 'bodyStrong' : 'body'}>
              {t(`recharge.${k}`)}
            </Text>
          </View>
        ))}
      </Card>

      <SectionHeader title={t('recharge.inPerson')} />
      <Card>
        <Text>{t('recharge.inPersonBody')}</Text>
        <Button label={t('recharge.points')} icon="location-outline" variant="secondary" onPress={() => WebBrowser.openBrowserAsync(official.rechargePoints)} />
        <Text variant="micro" tone="faint">
          DTCA: {official.dtcaHotlines.join(' · ')}
        </Text>
      </Card>
    </Screen>
  );
}
