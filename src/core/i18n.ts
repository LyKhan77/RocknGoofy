export type Locale = 'en' | 'id';

export const I18N_DICT = {
  en: {
    'judge.perfect': 'SHRED!',
    'judge.great': "ROCKIN'",
    'judge.ok': 'MEH-K',
    'judge.miss': 'OOPS',
    'judge.holdBroken': 'SLIPPED!',
    'judge.held': 'NAILED IT!',
    'callout.overdrive': 'TURNED TO 11!!!',
    'callout.ampBlown': 'AMP BLOWN!',
    'sub.overdrive': 'KIKI: "LIGHTNING! DON\'T BE SHY — TURN IT TO ELEVEN!"',
    'sub.miss': 'KIKI: "THAT WASN\'T A MISS, THAT\'S ARTISTIC FLAIR!"',
    'sub.ampBlown': 'KIKI: "THE AMP BLEW A FUSE — DEFINITELY NOT MY FAULT!"',
    'sub.encore': 'ANNOUNCER: "THE CROWD LOST THEIR MINDS — ENCORE EARNED!"',
    'sub.complete': 'ANNOUNCER: "SOLID SET! THE FESTIVAL STILL STANDS!"',
    'crowd.1': '1 · BORED',
    'crowd.2': '2 · NODDING',
    'crowd.3': '3 · JUMPING',
    'crowd.4': '4 · CROWD-SURF',
    'crowd.5': '5 · STAGE INVASION',
    'dial.zone.cold': 'COLD',
    'dial.zone.warm': 'WARM',
    'dial.zone.hot': 'HOT',
    'dial.zone.overdrive': 'OVERDRIVE',
    'result.failedTitle': 'AMP BLOWN!',
    'result.failedSub': 'Fuse Popped · The Crowd Boos',
    'result.encoreTitle': 'ENCORE EARNED',
    'result.completeTitle': 'SONG COMPLETE',
    'photo.title': 'PHOTOSENSITIVITY WARNING',
    'photo.body':
      'Rock & Goofy features stage spotlights, overdrive lightning, and reactive visual effects. A small percentage of players may experience discomfort or seizures when exposed to flashing lights.',
    'photo.note':
      'Strobe effects are capped at 3 flashes/sec (WCAG 2.3.1). You can enable "Reduce Flashing" or "Reduce Shake" right now or anytime in Menu Settings.',
    'photo.btnRock': 'I UNDERSTAND — HIT THE STAGE',
    'photo.btnSafe': 'ENABLE REDUCE FLASHING & ENTER',
  },
  id: {
    'judge.perfect': 'SHRED!',
    'judge.great': "ROCKIN'",
    'judge.ok': 'MEH-K',
    'judge.miss': 'OOPS',
    'judge.holdBroken': 'LEPAS!',
    'judge.held': 'MANTAP!',
    'callout.overdrive': 'GAS MENTOK 11!!!',
    'callout.ampBlown': 'AMP MELEDAK!',
    'sub.overdrive': 'KIKI: "PETIR, JANGAN MALU-MALU — GAS KE SEBELAS!"',
    'sub.miss': 'KIKI: "ITU BUKAN MISS, ITU GAYA!"',
    'sub.ampBlown': 'KIKI: "AMP-NYA YANG SALAH, BUKAN AKU!"',
    'sub.encore': 'ANNOUNCER: "PENONTON PECAH TOTAL — ENCORE DIRAIH!"',
    'sub.complete': 'ANNOUNCER: "AKSI MANTAP! PANGGUNG FESTIVAL BERGETAR!"',
    'crowd.1': '1 · BOSAN',
    'crowd.2': '2 · GOYANG',
    'crowd.3': '3 · LOMPAT',
    'crowd.4': '4 · CROWD-SURF',
    'crowd.5': '5 · SERBU PANGGUNG',
    'dial.zone.cold': 'DINGIN',
    'dial.zone.warm': 'HANGAT',
    'dial.zone.hot': 'PANAS',
    'dial.zone.overdrive': 'OVERDRIVE',
    'result.failedTitle': 'AMP MELEDAK!',
    'result.failedSub': 'Sekring Putus · Penonton Meneriaki',
    'result.encoreTitle': 'ENCORE DIRAIH',
    'result.completeTitle': 'LAGU SELESAI',
    'photo.title': 'PERINGATAN FOTOSENSITIVITAS',
    'photo.body':
      'Rock & Goofy menampilkan sorotan lampu panggung, petir Overdrive, dan efek visual reaktif. Sebagian kecil pemain dapat mengalami ketidaknyamanan terhadap cahaya berkedip.',
    'photo.note':
      'Strobo dibatasi maksimal 3 kedipan/detik (WCAG 2.3.1). Kamu bisa mengaktifkan "Kurangi Kedipan" atau "Kurangi Guncangan" sekarang atau kapan saja di Pengaturan.',
    'photo.btnRock': 'SAYA MENGERTI — NAIK PANGGUNG',
    'photo.btnSafe': 'AKTIFKAN KURANGI KEDIPAN & MASUK',
  },
} as const;

export type I18nKey = keyof typeof I18N_DICT.en;

let currentLocale: Locale = 'en';

export function setLocale(locale: Locale): void {
  currentLocale = locale === 'id' ? 'id' : 'en';
}

export function getLocale(): Locale {
  return currentLocale;
}

export function t(key: I18nKey): string {
  return I18N_DICT[currentLocale][key] ?? I18N_DICT.en[key];
}
