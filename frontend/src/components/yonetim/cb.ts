import { Platform } from 'react-native';
import { getThemeMode } from '@/src/lib/theme';
import { applyBrandFontMap } from '@/src/lib/brand-font';

// Yönetim Paneli'nin kendi renkleri. Demonte Zip Perde mağazasının yönetim panosuyla aynı tasarım dili
// (Corbel panosundan uyarlandı): cam kartlar, dolu renkli özet kutuları, tek renk ya da pastel palet.
// Açık/koyu uygulamanın temasını izler; palet panele özeldir ve cihazda saklanır.

export type Palet = 'mono' | 'pastel' | 'ocean' | 'sage';
export const PALETLER: [Palet, string, string][] = [['mono', 'Siyah beyaz', '#121212'], ['pastel', 'Pastel', '#a9d2f1'], ['ocean', 'Okyanus', '#173f5f'], ['sage', 'Adaçayı', '#2f6b4f']];
export const PALET_ANAHTARI = 'yonetim_palet';

const ACIK = {
  bg: '#e6ecef', meshA: '#bcd9f2', meshB: '#bfe6d6', meshC: '#f6cfc7',
  glass: 'rgba(255,255,255,0.5)', glass2: 'rgba(255,255,255,0.66)', glass3: 'rgba(255,255,255,0.86)', rim: 'rgba(255,255,255,0.82)',
  float: '#fbfcfd', surface: '#fbfcfd', surface2: 'rgba(255,255,255,0.55)',
  well: 'rgba(20,32,42,0.06)', line: 'rgba(20,32,42,0.09)', line2: 'rgba(20,32,42,0.16)',
  golge: 'rgba(28,60,82,0.3)', golgePop: 'rgba(20,40,56,0.34)',
  text: '#14202a', muted: '#4c5a65', faint: '#5f6d78',
  primary: '#2a6f9a', primary2: '#8ec3ea', primaryInk: '#1d5578', primarySoft: '#d6e8f5',
  pill: '#14202a', onPill: '#f3f7f8', dock: '#14202a', onDock: '#f3f7f8',
  sky: '#a9d2f1', mint: '#a7e1ca', coral: '#f6b4a3', lemon: '#f1e08f',
  ocean: '#1f4d6a', oc1: '#a9d2f1', oc2: '#a7e1ca', oc3: '#f1e08f', sat: 1,
  c1: '#2a6f9a', c2: '#8ec3ea', c3: '#2f9a7e', c4: '#df7659', c5: '#cf9426',
  hatch: 'rgba(42,111,154,0.22)', hatchBg: 'rgba(42,111,154,0.05)',
  heat0: '#e3ebef', heat1: '#cbe1f0', heat2: '#98c5e5', heat3: '#5a9bc8', heat4: '#2a6f9a',
  up: '#22735c', upSoft: '#d5eee4', down: '#b1412a', downSoft: '#f8e1da',
  warn: '#85580a', warnSoft: '#f5ead2', sea: '#1b6e78', seaSoft: '#d3ecee',
  koyuSky: false, // tek renk açık palette "sky" kutusu koyu zeminlidir
};
export type Renkler = typeof ACIK;

const KOYU: Partial<Renkler> = {
  bg: '#0c1216', meshA: 'rgba(70,140,200,0.32)', meshB: 'rgba(46,160,128,0.24)', meshC: 'rgba(230,120,95,0.15)',
  glass: 'rgba(255,255,255,0.05)', glass2: 'rgba(255,255,255,0.085)', glass3: '#1d272e', rim: 'rgba(255,255,255,0.075)',
  float: '#1a242b', surface: '#172129', surface2: 'rgba(255,255,255,0.06)',
  well: 'rgba(255,255,255,0.065)', line: 'rgba(255,255,255,0.085)', line2: 'rgba(255,255,255,0.16)',
  golge: 'rgba(0,0,0,0.7)', golgePop: 'rgba(0,0,0,0.7)',
  text: '#e8eef1', muted: '#a7b3bb', faint: '#8d9aa3',
  primary: '#79b6e3', primary2: '#a9d2f1', primaryInk: '#a9d2f1', primarySoft: 'rgba(121,182,227,0.15)',
  pill: '#e8eef1', onPill: '#0f171c', dock: '#1f1f1f', onDock: '#e8eef1', ocean: '#24597a',
  c1: '#79b6e3', c2: '#b8daf3', c3: '#5fcaa8', c4: '#f09a82', c5: '#e7b552',
  hatch: 'rgba(140,195,235,0.26)', hatchBg: 'rgba(140,195,235,0.06)',
  heat0: '#172128', heat1: '#1d3a50', heat2: '#27597b', heat3: '#3e83b4', heat4: '#8ec3ea',
  up: '#6fd3b0', upSoft: 'rgba(111,211,176,0.13)', down: '#f2937c', downSoft: 'rgba(242,147,124,0.13)',
  warn: '#e8bd62', warnSoft: 'rgba(232,189,98,0.13)', sea: '#6ccbd3', seaSoft: 'rgba(108,203,211,0.13)',
};

const PALET: Record<Palet, [Partial<Renkler>, Partial<Renkler>]> = {
  pastel: [{}, {}],
  mono: [{
    bg: '#efefed', meshA: '#e1e1de', meshB: '#f9f9f7', meshC: '#e6e6e3',
    glass: 'rgba(255,255,255,0.64)', glass2: 'rgba(255,255,255,0.78)', glass3: 'rgba(255,255,255,0.94)', rim: 'rgba(255,255,255,0.92)',
    float: '#fcfcfb', surface: '#fcfcfb', well: 'rgba(17,17,17,0.06)', line: 'rgba(17,17,17,0.09)', line2: 'rgba(17,17,17,0.17)', golge: 'rgba(0,0,0,0.22)',
    text: '#121212', muted: '#4f4f4c', faint: '#636360',
    primary: '#121212', primary2: '#a3a39e', primaryInk: '#121212', primarySoft: '#e4e4e1',
    pill: '#121212', onPill: '#f6f6f4', dock: '#121212', onDock: '#f6f6f4',
    sky: '#121212', mint: '#ffffff', lemon: '#e2e2de', coral: '#d2d2cd',
    ocean: '#121212', oc1: '#ffffff', oc2: '#8e8e89', oc3: '#cfcfca',
    c1: '#121212', c2: '#b4b4af', c3: '#6a6a66', c4: '#8e8e89', c5: '#c8c8c3',
    hatch: 'rgba(0,0,0,0.16)', hatchBg: 'rgba(0,0,0,0.035)',
    heat0: '#e8e8e5', heat1: '#d0d0cc', heat2: '#a6a6a1', heat3: '#696965', heat4: '#121212',
    sea: '#3f3f3c', seaSoft: '#e4e4e1', sat: 0, koyuSky: true,
  }, {
    bg: '#0b0b0b', meshA: 'rgba(255,255,255,0.05)', meshB: 'rgba(255,255,255,0.025)', meshC: 'rgba(255,255,255,0.035)',
    glass: 'rgba(255,255,255,0.045)', glass2: 'rgba(255,255,255,0.08)', glass3: '#202020', rim: 'rgba(255,255,255,0.075)',
    float: '#1a1a1a', surface: '#161616', well: 'rgba(255,255,255,0.065)', line: 'rgba(255,255,255,0.085)', line2: 'rgba(255,255,255,0.16)', golge: 'rgba(0,0,0,0.8)',
    text: '#ededeb', muted: '#a9a9a5', faint: '#8e8e8a',
    primary: '#ededeb', primary2: '#6c6c68', primaryInk: '#ffffff', primarySoft: 'rgba(255,255,255,0.1)',
    pill: '#ededeb', onPill: '#111111', dock: '#1f1f1f', onDock: '#ededeb',
    sky: '#f0f0ee', mint: '#d6d6d2', lemon: '#c2c2bd', coral: '#ababa6', ocean: '#222222',
    c1: '#ededeb', c2: '#6c6c68', c3: '#a9a9a5', c4: '#8e8e8a', c5: '#c4c4bf',
    hatch: 'rgba(255,255,255,0.2)', hatchBg: 'rgba(255,255,255,0.04)',
    heat0: '#1a1a1a', heat1: '#2e2e2e', heat2: '#4c4c4a', heat3: '#8a8a86', heat4: '#ededeb',
    sea: '#c4c4bf', seaSoft: 'rgba(255,255,255,0.1)', koyuSky: false,
  }],
  ocean: [{
    bg: '#e4ebf0', meshA: '#b4d3ef', meshB: '#b6e2e6', meshC: '#cfe0f3',
    sky: '#9fcbef', mint: '#9fdce0', lemon: '#cfe3f5', coral: '#8fc6d6', ocean: '#173f5f', oc1: '#9fcbef', oc2: '#9fdce0', oc3: '#ffffff',
  }, { bg: '#0a1118', meshA: 'rgba(60,130,200,0.34)', meshB: 'rgba(40,160,170,0.24)', meshC: 'rgba(90,140,210,0.16)', ocean: '#1e4c70' }],
  sage: [{
    bg: '#e9ebe4', meshA: '#cfe3c8', meshB: '#e6e2c6', meshC: '#c9e2d6',
    primary: '#2f6b4f', primary2: '#9ccdb2', primaryInk: '#245640', primarySoft: '#dcede3',
    sky: '#bfe0c4', mint: '#a9dcc6', lemon: '#ece2a8', coral: '#e9c9a7', ocean: '#234a3a', oc1: '#bfe0c4', oc2: '#ece2a8', oc3: '#ffffff',
    c1: '#2f6b4f', c2: '#9ccdb2', c3: '#5c9a3e', c4: '#d0864f', c5: '#c79a2a',
    hatch: 'rgba(47,107,79,0.22)', hatchBg: 'rgba(47,107,79,0.05)',
    heat0: '#e5ebe3', heat1: '#cfe5d6', heat2: '#9fcbb0', heat3: '#5f9e7c', heat4: '#2f6b4f',
  }, {
    bg: '#0c120f', meshA: 'rgba(80,160,110,0.28)', meshB: 'rgba(200,180,90,0.14)', meshC: 'rgba(60,150,130,0.2)',
    primary: '#8fd1ad', primary2: '#b9e3c8', primaryInk: '#b9e3c8', primarySoft: 'rgba(143,209,173,0.15)', ocean: '#2a5845',
    c1: '#8fd1ad', c2: '#c9e8d3', c3: '#a6d36f', c4: '#f0a576', c5: '#e7c159',
    hatch: 'rgba(150,215,175,0.26)', hatchBg: 'rgba(150,215,175,0.06)',
    heat0: '#151d18', heat1: '#1d3a2b', heat2: '#295c43', heat3: '#3f8d64', heat4: '#8fd1ad',
  }],
};

let palet: Palet = 'mono';
export const paletAl = () => palet;
export const paletKoy = (p: string) => { if (p in PALET) palet = p as Palet; };
export const koyuMu = () => getThemeMode() === 'dark';
const anahtar = () => `${getThemeMode()}:${palet}`;

const onbellek: Record<string, Renkler> = {};
/** Etkin tema ve paletin renkleri. Her render'da okunur; değişince panel yeniden çizilir. */
export function cb(): Renkler {
  const k = anahtar();
  return onbellek[k] || (onbellek[k] = { ...ACIK, ...(koyuMu() ? KOYU : {}), ...PALET[palet][0], ...(koyuMu() ? PALET[palet][1] : {}) });
}

/** themedStyles ile aynı kalıp; önbellek tema ve palete göre tutulur. */
export function cbStyles<T extends Record<string, any>>(uret: (c: Renkler) => T): T {
  const kasa: Record<string, T> = {};
  const coz = (): T => kasa[anahtar()] || (kasa[anahtar()] = applyBrandFontMap(uret(cb())));
  return new Proxy({} as T, {
    get: (_h, ad: string | symbol) => (coz() as Record<string | symbol, unknown>)[ad],
    has: (_h, ad) => ad in (coz() as object),
    ownKeys: () => Reflect.ownKeys(coz() as object),
    getOwnPropertyDescriptor: (_h, ad) => {
      const d = Object.getOwnPropertyDescriptor(coz() as object, ad);
      return d ? { ...d, configurable: true } : undefined;
    },
  });
}

// Dolu renkli kutular içindekilerin okuduğu renkleri kendi zeminine göre değiştirir.
export type KutuRengi = 'sky' | 'mint' | 'lemon' | 'coral' | 'ocean';
export function kutuRenk(renk: KutuRengi) {
  const c = cb();
  if (renk === 'ocean' || (renk === 'sky' && c.koyuSky)) {
    return {
      bg: c[renk], text: '#f3f7f8', muted: 'rgba(243,247,248,0.78)', faint: 'rgba(243,247,248,0.7)', well: 'rgba(255,255,255,0.12)', line2: 'rgba(255,255,255,0.24)',
      surface: c.ocean, up: '#8fe3c4', upSoft: 'rgba(143,227,196,0.16)', down: '#ffb3a1', downSoft: 'rgba(255,179,161,0.16)', primary: '#f3f7f8', c1: c.oc1, c2: c.oc2, c3: c.oc3,
    };
  }
  return {
    bg: c[renk], text: '#14202a', muted: 'rgba(20,32,42,0.76)', faint: 'rgba(20,32,42,0.7)', well: 'rgba(20,32,42,0.08)', line2: 'rgba(20,32,42,0.2)',
    surface: 'rgba(255,255,255,0.7)', up: '#1b5e4a', upSoft: 'rgba(255,255,255,0.55)', down: '#8f3220', downSoft: 'rgba(255,255,255,0.55)', primary: '#14202a', c1: '#14202a', c2: 'rgba(20,32,42,0.32)', c3: '#14202a',
  };
}
export type KutuRenkleri = ReturnType<typeof kutuRenk>;

// Baş harf yuvarlağı: renk tonu addan türetilir, tek renk palette gri kalır.
export const adTonu = (s: string) => [...s].reduce((t, ch) => (t * 31 + ch.charCodeAt(0)) % 360, 7);
export const basHarf = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toLocaleUpperCase('tr')).join('') || '?';
export function yuzRenk(ad: string): [string, string] {
  const h = adTonu(ad), s = cb().sat;
  return koyuMu() ? [`hsl(${h}, ${32 * s}%, 28%)`, `hsl(${h}, ${80 * s}%, 88%)`] : [`hsl(${h}, ${62 * s}%, 88%)`, `hsl(${h}, ${45 * s}%, 24%)`];
}

export const WEB = Platform.OS === 'web';
/** Yalnız webde geçerli stil (gölge, geçiş, imleç). Telefonda yok sayılır. */
// Dönüş tipi boş nesne: hem View hem Text stiline yayılabilsin.
export const web = (stil: Record<string, unknown>): object => (WEB ? stil : {});
export const golge = () => web({ boxShadow: `inset 0 1px 0 ${cb().rim}, 0 24px 48px -30px ${cb().golge}` });
export const golgePop = () => (WEB ? web({ boxShadow: `0 24px 60px -18px ${cb().golgePop}, 0 2px 6px rgba(20,40,56,0.08)` }) : { shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 });
export const EXPO_EGRI = 'cubic-bezier(.16,1,.3,1)';
