import * as Haptics from 'expo-haptics';
import { startActivityAsync, ActivityAction } from 'expo-intent-launcher';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { DMetroNfc, type CardErrorEvent, type NfcStatus } from '../../modules/dmetro-nfc';
import { buildCardReport, hexToBytes, type CardReport } from '@/core';

export type ScanState =
  | { kind: 'idle' }
  | { kind: 'scanning' }
  | { kind: 'success'; report: CardReport }
  | { kind: 'error'; error: CardErrorEvent };

export function useNfcStatus(): NfcStatus {
  const [status, setStatus] = useState<NfcStatus>(() => DMetroNfc.getStatus());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setStatus(DMetroNfc.getStatus());
    });
    return () => sub.remove();
  }, []);
  return status;
}

export function useCardScanner(onReport?: (r: CardReport) => void) {
  const [state, setState] = useState<ScanState>({ kind: 'idle' });

  useEffect(() => {
    const readSub = DMetroNfc.onCardRead((e) => {
      const report = buildCardReport(e.idm, e.blocks.map(hexToBytes), new Date(e.readAtMillis));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setState({ kind: 'success', report });
      onReport?.(report);
      DMetroNfc.stopScan();
    });
    const errSub = DMetroNfc.onCardError((error) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      setState({ kind: 'error', error });
    });
    return () => {
      readSub.remove();
      errSub.remove();
      DMetroNfc.stopScan();
    };
  }, [onReport]);

  const start = useCallback(() => {
    if (DMetroNfc.startScan()) setState({ kind: 'scanning' });
  }, []);
  const stop = useCallback(() => {
    DMetroNfc.stopScan();
    setState({ kind: 'idle' });
  }, []);
  return { state, start, stop, available: DMetroNfc.isAvailable };
}

export function openNfcSettings() {
  startActivityAsync(ActivityAction.NFC_SETTINGS).catch(() => startActivityAsync(ActivityAction.WIRELESS_SETTINGS).catch(() => undefined));
}
