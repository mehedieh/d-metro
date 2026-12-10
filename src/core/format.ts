import type { Lang, Localized } from './types.ts';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBnDigits(s: string | number): string {
  return String(s).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

export function num(n: number | string, lang: Lang): string {
  return lang === 'bn' ? toBnDigits(n) : String(n);
}

export function taka(amount: number, lang: Lang): string {
  const v = Number.isInteger(amount) ? String(amount) : amount.toFixed(2).replace(/0$/, '');
  return `৳${num(v, lang)}`;
}

export function loc(text: Localized | undefined | null, lang: Lang): string {
  if (!text) return '';
  return text[lang] || text.en;
}

export function minutesLabel(m: number, lang: Lang): string {
  if (lang === 'bn') return `${toBnDigits(m)} মিনিট`;
  return m === 1 ? '1 min' : `${m} min`;
}

export function distanceLabel(meters: number, lang: Lang): string {
  if (meters < 1000) {
    const v = Math.round(meters / 10) * 10;
    return lang === 'bn' ? `${toBnDigits(v)} মি.` : `${v} m`;
  }
  const km = (meters / 1000).toFixed(1);
  return lang === 'bn' ? `${toBnDigits(km)} কি.মি.` : `${km} km`;
}

/** Converts HH:MM (24h) to a 12-hour label. */
export function timeLabel(hm: string, lang: Lang): string {
  const [h, m] = hm.split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const s = `${h12}:${String(m).padStart(2, '0')}`;
  if (lang === 'bn') return `${toBnDigits(s)} ${h < 12 ? 'পূর্বাহ্ণ' : 'অপরাহ্ণ'}`;
  return `${s} ${h < 12 ? 'AM' : 'PM'}`;
}

export function relativeAge(iso: string, now: Date, lang: Lang): string {
  const mins = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (lang === 'bn') {
    if (mins < 1) return 'এইমাত্র';
    if (mins < 60) return `${toBnDigits(mins)} মিনিট আগে`;
    if (mins < 1440) return `${toBnDigits(Math.round(mins / 60))} ঘণ্টা আগে`;
    return `${toBnDigits(Math.round(mins / 1440))} দিন আগে`;
  }
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
  return `${Math.round(mins / 1440)} d ago`;
}
