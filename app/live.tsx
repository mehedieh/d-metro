import { useState } from 'react';
import { View } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { spacing } from '@/theme/tokens';
import { minutesLabel, nextDepartures, serviceStatus, timeLabel, type Direction } from '@/core';
import { useNow } from '@/ui/hooks';
import { Screen } from '@/ui/layout';
import { LineSchematic } from '@/ui/metro';
import { Card, InfoBadge, Notice, SectionHeader, Segmented, Text } from '@/ui/primitives';

export default function LiveScreen() {
  const { t, lang, loc, colors } = useApp();
  const net = useNetwork();
  const now = useNow(20_000);
  const [dir, setDir] = useState<Direction>('southbound');
  const status = serviceStatus(net, now);
  const sched = net.dataset.schedule;

  return (
    <Screen back title={t('live.title')} subtitle={loc(net.line.name)}>
      {/* Three explicit information states — this build only ever reaches "estimated" or "unavailable". */}
      <Card>
        <InfoBadge state={status.kind === 'running' ? 'estimated' : 'unavailable'} label={status.kind === 'running' ? t('live.stateEstimated') : t('live.stateUnavailable')} />
        <Text variant="callout" tone="muted">
          {t('live.noLiveFeed')}
        </Text>
      </Card>

      <View style={{ marginTop: spacing.lg }}>
        <Segmented<Direction>
          value={dir}
          onChange={setDir}
          options={[
            { value: 'southbound', label: t('live.southbound') },
            { value: 'northbound', label: t('live.northbound') },
          ]}
        />
      </View>
      <Card style={{ marginTop: spacing.md }}>
        <LineSchematic
          showPlanned={false}
          rowHeight={50}
          rightContent={(s) => {
            const d = nextDepartures(net, s.id, dir, now, 1)[0];
            return (
              <Text variant="callout" style={{ color: d ? colors.text : colors.textFaint, minWidth: 92, textAlign: 'right' }}>
                {d ? `${timeLabel(d.time, lang)}` : '—'}
                {d ? (
                  <Text variant="micro" tone="muted">
                    {`\n${minutesLabel(d.inMinutes, lang)}`}
                  </Text>
                ) : null}
              </Text>
            );
          }}
        />
      </Card>

      <SectionHeader title={t('live.firstLast')} />
      <Card>
        {Object.entries(sched.dayTypes).map(([id, day]) => (
          <View key={id} style={{ gap: 4 }}>
            <Text variant="bodyStrong">{id === 'friday' ? t('live.friday') : t('live.regular')}</Text>
            <Text variant="callout" tone="muted">
              {t('live.southbound')}: {timeLabel(day.southbound.first, lang)} – {timeLabel(day.southbound.last, lang)}
            </Text>
            <Text variant="callout" tone="muted">
              {t('live.northbound')}: {timeLabel(day.northbound.first, lang)} – {timeLabel(day.northbound.last, lang)}
            </Text>
          </View>
        ))}
        <Notice tone="warning">{`${loc(sched.note)} ${t('live.headwayNote')}`}</Notice>
        {sched.exceptions.map((e) => (
          <Text key={e.date} variant="micro" tone="faint">
            • {loc(e.note)}
          </Text>
        ))}
      </Card>
    </Screen>
  );
}
