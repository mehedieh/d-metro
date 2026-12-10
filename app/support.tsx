import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as IntentLauncher from 'expo-intent-launcher';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useApp } from '@/state/app';
import { radius, spacing } from '@/theme/tokens';
import { num } from '@/core';
import { Screen } from '@/ui/layout';
import { Button, Card, Icon, Notice, Text } from '@/ui/primitives';

/** Contribution details. Payments happen in the user's own bKash app — D-Metro never handles money. */
export const SUPPORT = {
  bkashNumber: '01799453540',
  bkashPackage: 'com.bKash.customerapp',
  bkashPink: '#E2136E',
};

const pretty = (n: string) => `${n.slice(0, 5)}-${n.slice(5)}`;

export default function SupportScreen() {
  const { t, lang, colors } = useApp();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await Clipboard.setStringAsync(SUPPORT.bkashNumber);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  const openBkash = async () => {
    try {
      await IntentLauncher.openApplication(SUPPORT.bkashPackage);
    } catch {
      Linking.openURL(`market://details?id=${SUPPORT.bkashPackage}`).catch(() => Linking.openURL(`https://play.google.com/store/apps/details?id=${SUPPORT.bkashPackage}`));
    }
  };

  return (
    <Screen back title={t('support.title')}>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg }}>
        <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: colors.warningSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="cafe" size={44} color={colors.warning} />
        </View>
        <Text variant="title" center>
          {t('support.heading')}
        </Text>
        <Text tone="muted" center>
          {t('support.body')}
        </Text>
      </View>

      <View style={{ borderRadius: radius.xl, overflow: 'hidden', backgroundColor: SUPPORT.bkashPink }}>
        <View style={{ padding: spacing.xl, gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <View style={{ backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 5 }}>
              <Text variant="headline" style={{ color: SUPPORT.bkashPink, fontWeight: '800' }}>
                bKash
              </Text>
            </View>
            <Text variant="callout" style={{ color: '#fff' }}>
              {t('support.personal')}
            </Text>
          </View>
          <Text variant="micro" style={{ color: 'rgba(255,255,255,0.85)', marginTop: spacing.sm }}>
            {t('support.number')}
          </Text>
          <Text
            variant="display"
            selectable
            accessibilityLabel={`${t('support.number')} ${SUPPORT.bkashNumber.split('').join(' ')}`}
            style={{ color: '#fff', letterSpacing: 1.5 }}
          >
            {num(pretty(SUPPORT.bkashNumber), lang)}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
            <Button style={{ flex: 1, backgroundColor: '#fff' }} label={copied ? t('support.copied') : t('support.copy')} icon={copied ? 'checkmark' : 'copy-outline'} variant="ghost" onPress={copy} />
            <Button style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.18)' }} label={t('support.open')} icon="open-outline" variant="ghost" onPress={openBkash} />
          </View>
        </View>
      </View>

      <Card style={{ marginTop: spacing.lg }}>
        <Text variant="bodyStrong">{t('support.how')}</Text>
        {(['step1', 'step2', 'step3'] as const).map((k, i) => (
          <View key={k} style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: SUPPORT.bkashPink, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="micro" style={{ color: '#fff' }}>
                {num(i + 1, lang)}
              </Text>
            </View>
            <Text style={{ flex: 1 }}>{t(`support.${k}`)}</Text>
          </View>
        ))}
      </Card>

      <View style={{ marginTop: spacing.md }}>
        <Notice tone="info" icon="shield-checkmark-outline">
          {t('support.safe')}
        </Notice>
      </View>
      <Text variant="micro" tone="faint" style={{ marginTop: spacing.md }}>
        {t('support.trademark')}
      </Text>
    </Screen>
  );
}
