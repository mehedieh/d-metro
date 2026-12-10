import { requireOptionalNativeModule } from 'expo';

/** 'not-in-build': the native reader is missing from this APK (a build problem, not the phone). */
export type NfcStatus = 'ready' | 'disabled' | 'unsupported' | 'not-in-build';

export interface CardReadEvent {
  idm: string;
  systemCode: string;
  blocks: string[];
  readAtMillis: number;
}

export interface CardErrorEvent {
  code: 'UNSUPPORTED_CARD' | 'READ_FAILED' | 'TAG_LOST' | 'IO_ERROR';
  message: string;
}

interface Subscription {
  remove(): void;
}

interface DMetroNfcNative {
  getStatus(): NfcStatus;
  startScan(): boolean;
  stopScan(): boolean;
  addListener(event: 'onCardRead', listener: (e: CardReadEvent) => void): Subscription;
  addListener(event: 'onCardError', listener: (e: CardErrorEvent) => void): Subscription;
}

// Optional: absent in Expo Go / iOS / web, where the UI falls back to manual balance entry.
const native = requireOptionalNativeModule<DMetroNfcNative>('DMetroNfc');

export const DMetroNfc = {
  isAvailable: native != null,
  getStatus(): NfcStatus {
    return native ? native.getStatus() : 'not-in-build';
  },
  startScan(): boolean {
    return native ? native.startScan() : false;
  },
  stopScan(): void {
    native?.stopScan();
  },
  onCardRead(listener: (e: CardReadEvent) => void): Subscription {
    return native ? native.addListener('onCardRead', listener) : { remove() {} };
  },
  onCardError(listener: (e: CardErrorEvent) => void): Subscription {
    return native ? native.addListener('onCardError', listener) : { remove() {} };
  },
};
