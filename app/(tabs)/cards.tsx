import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { useStore, type SavedCard } from '@/state/store';
import { openNfcSettings, useCardScanner, useNfcStatus } from '@/services/nfc';
import { notifyNow } from '@/services/notifications';
import { radius, spacing } from '@/theme/tokens';
import { maskIdm, num, relativeAge, taka, toBnDigits, type CardReport } from '@/core';
import { cardBalance, useNow } from '@/ui/hooks';
import { Screen, Sheet } from '@/ui/layout';
import { Button, Card, Divider, EmptyState, Icon, InfoBadge, Notice, Row, SectionHeader, Text, type IconName } from '@/ui/primitives';

const TX_ICON: Record<string, IconName> = { 'metro-trip': 'train-outline', 'top-up': 'add-circle-outline', 'bus-trip-start': 'bus-outline', 'bus-trip-end': 'bus-outline', unknown: 'ellipse-outline' };

function History({ report }: { report: CardReport }) {
  const { t, loc, lang, colors } = useApp();
  const net = useNetwork();
  const stationName = (code: number) => {
    const s = net.stationByCardCode(code);
    if (s) return loc(s.name);
    const id = net.dataset.cardStationCodes[String(code)];
    return id?.startsWith('hj:') ? id.slice(3) : t('cards.unknownStation');
  };
  return (
    <View>
      {report.transactions.map((tx, i) => {
        const title =
          tx.kind === 'metro-trip'
            ? `${stationName(tx.fromCode)} → ${stationName(tx.toCode)}`
            : tx.kind === 'top-up'
              ? t('cards.topUp')
              : tx.kind.startsWith('bus')
                ? `${t('cards.busTrip')} · ${stationName(tx.fromCode)}`
                : t('cards.unknownTx');
        const date = `${tx.isoLocal.slice(0, 10)} · ${tx.isoLocal.slice(11, 16)}`;
        return (
          <View key={`${tx.raw}-${i}`}>
            {i > 0 ? <Divider /> : null}
            <Row
              icon={TX_ICON[tx.kind]}
              iconColor={tx.kind === 'top-up' ? colors.success : colors.primary}
              iconBg={tx.kind === 'top-up' ? colors.successSoft : colors.primarySoft}
              title={title}
              subtitle={lang === 'bn' ? toBnDigits(date) : date}
              right={
                <View style={{ alignItems: 'flex-end' }}>
                  {tx.amountBdt !== null ? (
                    <Text variant="bodyStrong" style={{ color: tx.amountBdt > 0 ? colors.success : colors.text }}>
                      {tx.amountBdt > 0 ? '+' : '−'}
                      {taka(Math.abs(tx.amountBdt), lang)}
                    </Text>
                  ) : null}
                  <Text variant="micro" tone="faint">
                    {taka(tx.balanceBdt, lang)}
                  </Text>
                </View>
              }
            />
          </View>
        );
      })}
    </View>
  );
}

function CardTile({ card, onEdit }: { card: SavedCard; onEdit: () => void }) {
  const { t, lang, colors } = useApp();
  const now = useNow(60_000);
  const bal = cardBalance(card);
  const low = bal.amount !== null && bal.amount < card.lowBalanceThresholdBdt;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View style={{ width: 46, height: 32, borderRadius: 6, backgroundColor: card.kind === 'rapid-pass' ? colors.info : colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="card" size={18} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">{card.nickname || t(`cards.cardKind.${card.kind}`)}</Text>
          <Text variant="caption" tone="muted">
            {t(`cards.cardKind.${card.kind}`)} · {maskIdm(card.idm)}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.settings')} onPress={onEdit} hitSlop={12} style={{ padding: 6 }}>
          <Icon name="ellipsis-horizontal" size={22} color={colors.textMuted} />
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text variant="caption" tone="muted">
            {t('cards.balance')}
          </Text>
          <Text variant="display" style={{ color: low ? colors.danger : colors.text }}>
            {bal.amount !== null ? taka(bal.amount, lang) : '—'}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <InfoBadge state={bal.state} label={bal.state === 'cached' ? t('cards.balanceCached') : bal.state === 'manual' ? t('cards.balanceManual') : undefined} />
          {bal.at ? (
            <Text variant="micro" tone="faint">
              {t('cards.readAt', { age: relativeAge(bal.at, now, lang) })}
            </Text>
          ) : null}
        </View>
      </View>
      {low ? <Notice tone="danger">{`${t('cards.lowBalance')} · ${t('cards.lowBalanceThreshold')} ${taka(card.lowBalanceThresholdBdt, lang)}`}</Notice> : null}
      {card.lastReport?.transactions.length ? (
        <>
          <Text variant="bodyStrong">{t('cards.history')}</Text>
          <History report={card.lastReport} />
        </>
      ) : null}
    </Card>
  );
}

export default function CardsScreen() {
  const { t, lang, colors } = useApp();
  const cards = useStore((s) => s.cards);
  const upsert = useStore((s) => s.upsertCardFromScan);
  const updateCard = useStore((s) => s.updateCard);
  const removeCard = useStore((s) => s.removeCard);
  const notifyLow = useStore((s) => s.notifications.lowBalance);
  const nfc = useNfcStatus();
  const [editing, setEditing] = useState<SavedCard | null>(null);
  const [nickname, setNickname] = useState('');
  const [manual, setManual] = useState('');
  const [threshold, setThreshold] = useState('');

  const onReport = useCallback(
    (r: CardReport) => {
      const saved = upsert(r);
      if (notifyLow && r.balanceBdt !== null && r.balanceBdt < saved.lowBalanceThresholdBdt) {
        notifyNow('card', t('cards.lowBalance'), `${t(`cards.cardKind.${saved.kind}`)} · ${taka(r.balanceBdt, lang)}`).catch(() => undefined);
      }
    },
    [upsert, notifyLow, t, lang],
  );
  const scanner = useCardScanner(onReport);

  const openEditor = (c: SavedCard) => {
    setEditing(c);
    setNickname(c.nickname);
    setManual(c.manualBalance ? String(c.manualBalance.amountBdt) : '');
    setThreshold(String(c.lowBalanceThresholdBdt));
  };

  const parseAmount = (s: string) => {
    const western = s.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
    const n = Number(western.replace(/[^0-9.]/g, ''));
    return Number.isFinite(n) && western.trim() !== '' ? n : null;
  };

  return (
    <Screen title={t('cards.title')} right={<Button compact variant="secondary" icon="wallet-outline" label={t('home.recharge')} onPress={() => router.push('/recharge')} />}>
      <Card>
        {nfc === 'not-in-build' ? (
          <Notice tone="warning">{t('cards.nfcNotInBuild')}</Notice>
        ) : nfc === 'unsupported' ? (
          <Notice tone="warning">{t('cards.nfcUnsupported')}</Notice>
        ) : nfc === 'disabled' ? (
          <>
            <Notice tone="warning">{t('cards.nfcDisabled')}</Notice>
            <Button label={t('cards.openNfcSettings')} icon="settings-outline" variant="secondary" onPress={openNfcSettings} />
          </>
        ) : scanner.state.kind === 'scanning' ? (
          <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg }}>
            <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="phone-portrait-outline" size={44} color={colors.primary} />
            </View>
            <Text center variant="bodyStrong" accessibilityLiveRegion="polite">
              {t('cards.scanning')}
            </Text>
            <Button label={t('common.cancel')} variant="ghost" onPress={scanner.stop} />
          </View>
        ) : (
          <>
            <Button label={t('cards.scan')} icon="scan-outline" onPress={scanner.start} />
            {scanner.state.kind === 'error' ? <Notice tone="danger">{scanner.state.error.message}</Notice> : null}
            {scanner.state.kind === 'success' ? (
              <Notice tone="success">{`${t(`cards.cardKind.${scanner.state.report.cardKind}`)} · ${t('cards.balance')} ${scanner.state.report.balanceBdt !== null ? taka(scanner.state.report.balanceBdt, lang) : '—'}`}</Notice>
            ) : null}
          </>
        )}
        <Button
          label={t('cards.manualBalance')}
          icon="create-outline"
          variant="ghost"
          onPress={() => {
            // Phones without NFC can still keep a clearly-labelled manual balance note.
            const idm = `MANUAL${Date.now().toString(16).toUpperCase()}`;
            const card: SavedCard = { idm, nickname: '', kind: 'unknown', lastReport: null, manualBalance: null, lowBalanceThresholdBdt: 100 };
            useStore.setState((st) => ({ cards: [...st.cards, card] }));
            openEditor(card);
          }}
        />
        <Text variant="micro" tone="faint">
          {t('cards.privacy')}
        </Text>
      </Card>

      <View style={{ marginTop: spacing.md }}>
        <Notice icon="information-circle-outline">{t('cards.pendingTopUp')}</Notice>
      </View>

      {cards.length ? (
        <>
          <SectionHeader title={`${t('cards.title')} · ${num(cards.length, lang)}`} />
          <View style={{ gap: spacing.md }}>
            {cards.map((c) => (
              <CardTile key={c.idm} card={c} onEdit={() => openEditor(c)} />
            ))}
          </View>
        </>
      ) : (
        <EmptyState icon="card-outline" title={t('cards.noCards')} body={t('cards.noCardsBody')} />
      )}

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing ? maskIdm(editing.idm) : ''}>
        {editing ? (
          <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
            {[
              { label: t('cards.nickname'), value: nickname, set: setNickname, numeric: false },
              { label: t('cards.manualBalance'), value: manual, set: setManual, numeric: true },
              { label: t('cards.lowBalanceThreshold'), value: threshold, set: setThreshold, numeric: true },
            ].map((f) => (
              <View key={f.label} style={{ gap: 4 }}>
                <Text variant="caption" tone="muted">
                  {f.label}
                </Text>
                <TextInput
                  value={f.value}
                  onChangeText={f.set}
                  keyboardType={f.numeric ? 'numeric' : 'default'}
                  accessibilityLabel={f.label}
                  style={{ minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, color: colors.text, backgroundColor: colors.surfaceAlt, fontSize: 15 }}
                />
              </View>
            ))}
            <Text variant="micro" tone="faint">
              {t('cards.manualNote')}
            </Text>
            <Button
              label={t('common.save')}
              onPress={() => {
                const m = parseAmount(manual);
                const th = parseAmount(threshold);
                updateCard(editing.idm, {
                  nickname: nickname.trim().slice(0, 30),
                  manualBalance: m !== null ? { amountBdt: m, at: new Date().toISOString() } : null,
                  lowBalanceThresholdBdt: th ?? editing.lowBalanceThresholdBdt,
                });
                setEditing(null);
              }}
            />
            <Button
              label={t('common.delete')}
              variant="danger"
              icon="trash-outline"
              onPress={() =>
                Alert.alert(t('common.delete'), maskIdm(editing.idm), [
                  { text: t('common.cancel'), style: 'cancel' },
                  {
                    text: t('common.delete'),
                    style: 'destructive',
                    onPress: () => {
                      removeCard(editing.idm);
                      setEditing(null);
                    },
                  },
                ])
              }
            />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
