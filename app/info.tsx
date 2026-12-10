import { Linking } from 'react-native';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import { Screen } from '@/ui/layout';
import { Card, Row, SectionHeader, Text } from '@/ui/primitives';

const FAQ: { q: { en: string; bn: string }; a: { en: string; bn: string } }[] = [
  {
    q: { en: 'Is D-Metro official?', bn: 'ডি-মেট্রো কি অফিশিয়াল অ্যাপ?' },
    a: { en: 'No. D-Metro is an independent companion. Always follow station staff and official notices.', bn: 'না। ডি-মেট্রো একটি স্বাধীন সহায়ক অ্যাপ। সবসময় স্টেশনের কর্মী ও অফিশিয়াল বিজ্ঞপ্তি অনুসরণ করুন।' },
  },
  {
    q: { en: 'Why does my online recharge not show on the card?', bn: 'অনলাইনে রিচার্জ করলাম, কার্ডে দেখাচ্ছে না কেন?' },
    a: { en: 'Online top-ups are loaded onto the card only when you tap it on an Add Value Machine (AVM) at a station.', bn: 'স্টেশনের অ্যাড ভ্যালু মেশিনে (এভিএম) কার্ড ছোঁয়ালেই কেবল অনলাইন রিচার্জের টাকা কার্ডে যোগ হয়।' },
  },
  {
    q: { en: 'Are the train times live?', bn: 'ট্রেনের সময়গুলো কি লাইভ?' },
    a: { en: 'No. They are estimates from the published first/last train times and typical frequency. D-Metro labels them “Estimated”.', bn: 'না। প্রকাশিত প্রথম/শেষ ট্রেনের সময় ও সাধারণ ব্যবধান থেকে এগুলো অনুমান করা। ডি-মেট্রো এগুলোকে “আনুমানিক” হিসেবে দেখায়।' },
  },
  {
    q: { en: 'Can every phone read my card?', bn: 'সব ফোন দিয়ে কি কার্ড পড়া যায়?' },
    a: { en: 'Only Android phones with NFC that support FeliCa (NFC-F). Most modern NFC phones do.', bn: 'শুধু এনএফসি-সমৃদ্ধ এবং ফেলিকা (NFC-F) সমর্থন করে এমন অ্যান্ড্রয়েড ফোন দিয়ে। বেশিরভাগ আধুনিক এনএফসি ফোনেই এটি আছে।' },
  },
];

export default function InfoScreen() {
  const { t, loc, lang } = useApp();
  const ds = useNetwork().dataset;
  return (
    <Screen back title={t('info.title')}>
      <SectionHeader title={t('info.tickets')} />
      <Card>
        <Text variant="bodyStrong">{t('fare.singleJourney')}</Text>
        <Text tone="muted">{t('info.sjtBody')}</Text>
        <Text variant="bodyStrong">
          {t('fare.mrtPass')} / {t('fare.rapidPass')}
        </Text>
        <Text tone="muted">{t('info.passBody')}</Text>
        {ds.fares.concessions
          .filter((c) => c.active)
          .map((c) => (
            <Text key={c.id} variant="callout">
              • {loc(c.name)} — {c.discountPercent === 100 ? (lang === 'bn' ? 'বিনামূল্যে' : 'free') : `${c.discountPercent}%`}. {loc(c.requirement)}
            </Text>
          ))}
      </Card>

      <SectionHeader title={t('info.rules')} />
      <Card>
        {ds.fares.rules.map((r) => (
          <Text key={r.id}>• {loc(r.text)}</Text>
        ))}
        {ds.schedule.exceptions.map((e) => (
          <Text key={e.date}>• {loc(e.note)}</Text>
        ))}
        <Row icon="document-text-outline" title="rapidpass.com.bd" subtitle={ds.official.usageGuidelines} onPress={() => Linking.openURL(ds.official.usageGuidelines)} />
      </Card>

      <SectionHeader title={t('info.emergency')} />
      <Card>
        {ds.official.emergency.map((e) => (
          <Row key={e.number} icon="call-outline" title={`${loc(e.label)} · ${e.number}`} onPress={() => Linking.openURL(`tel:${e.number}`)} />
        ))}
        {ds.official.dtcaHotlines.map((n) => (
          <Row key={n} icon="call-outline" title={`DTCA · ${n}`} onPress={() => Linking.openURL(`tel:${n}`)} />
        ))}
      </Card>

      <SectionHeader title={t('info.lostFound')} />
      <Card>
        <Text>{t('info.lostFoundBody')}</Text>
      </Card>

      <SectionHeader title={t('info.faq')} />
      <Card>
        {FAQ.map((f) => (
          <Text key={f.q.en}>
            <Text variant="bodyStrong">{loc(f.q)}</Text>
            {'\n'}
            <Text tone="muted">{loc(f.a)}</Text>
          </Text>
        ))}
      </Card>
    </Screen>
  );
}
