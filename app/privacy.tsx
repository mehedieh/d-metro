import { useApp } from '@/state/app';
import { Screen } from '@/ui/layout';
import { Card, Text } from '@/ui/primitives';

const POLICY = {
  en: [
    ['What stays on your phone', 'Saved cards (with a masked number on screen), card scans, saved places, favourite routes, settings and — only if you turn it on — journey history. None of it is uploaded.'],
    ['Location', 'Used only while the app is open, to find nearby stations, plan routes and follow your own journey. D-Metro never requests background location.'],
    ['Card reading', 'D-Metro reads the public trip log from MRT Pass / Rapid Pass over NFC. It never writes to the card, never authenticates, and never sends card data anywhere.'],
    ['Payments', 'D-Metro has no payment feature. Recharge opens the official DTCA app or website. We never ask for PINs, OTPs or card details.'],
    ['Online services', 'Place search, nearby places and walking routes are requested from OpenStreetMap-based services (Photon, Overpass, OSRM). Those requests contain the coordinates being searched, not your identity. Optional service updates come from the D-Metro server.'],
    ['Deleting data', 'Settings → Delete all my data removes everything D-Metro stored on this phone. Uninstalling the app does the same.'],
    ['Contact', 'Mehedi Ackerman — github.com/mehedieh'],
  ],
  bn: [
    ['যা আপনার ফোনেই থাকে', 'সংরক্ষিত কার্ড (স্ক্রিনে নম্বর আংশিক লুকানো), কার্ড স্ক্যান, সংরক্ষিত স্থান, প্রিয় রুট, সেটিংস এবং — শুধু আপনি চালু করলে — যাত্রার ইতিহাস। এর কিছুই আপলোড হয় না।'],
    ['লোকেশন', 'শুধু অ্যাপ খোলা থাকা অবস্থায়, কাছের স্টেশন খোঁজা, পথ পরিকল্পনা ও আপনার নিজের যাত্রা অনুসরণে ব্যবহার হয়। ডি-মেট্রো কখনো ব্যাকগ্রাউন্ড লোকেশন চায় না।'],
    ['কার্ড পড়া', 'ডি-মেট্রো এনএফসির মাধ্যমে এমআরটি পাস / র‍্যাপিড পাসের উন্মুক্ত যাত্রা-তালিকা পড়ে। এটি কার্ডে কিছু লেখে না, অথেনটিকেশন করে না এবং কার্ডের তথ্য কোথাও পাঠায় না।'],
    ['পেমেন্ট', 'ডি-মেট্রোতে কোনো পেমেন্ট সুবিধা নেই। রিচার্জের জন্য ডিটিসিএর অফিশিয়াল অ্যাপ বা ওয়েবসাইট খোলে। আমরা কখনো পিন, ওটিপি বা কার্ডের তথ্য চাই না।'],
    ['অনলাইন সেবা', 'স্থান খোঁজা, আশপাশের স্থান ও হাঁটার পথ ওপেনস্ট্রিটম্যাপ-ভিত্তিক সেবা (Photon, Overpass, OSRM) থেকে আনা হয়। এসব অনুরোধে শুধু খোঁজা স্থানের অবস্থান থাকে, আপনার পরিচয় নয়। ঐচ্ছিক সেবা সংক্রান্ত খবর ডি-মেট্রো সার্ভার থেকে আসে।'],
    ['তথ্য মুছে ফেলা', 'সেটিংস → আমার সব তথ্য মুছে ফেলুন — এতে এই ফোনে ডি-মেট্রোর সংরক্ষিত সব তথ্য মুছে যায়। অ্যাপ আনইনস্টল করলেও একই হয়।'],
    ['যোগাযোগ', 'মেহেদী অ্যাকারম্যান — github.com/mehedieh'],
  ],
};

export default function PrivacyScreen() {
  const { t, lang } = useApp();
  return (
    <Screen back title={t('settings.privacyPolicy')}>
      <Card>
        {POLICY[lang].map(([h, b]) => (
          <Text key={h}>
            <Text variant="bodyStrong">{h}</Text>
            {'\n'}
            <Text tone="muted">{b}</Text>
          </Text>
        ))}
      </Card>
    </Screen>
  );
}
