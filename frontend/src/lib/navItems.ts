import { Platform } from 'react-native';
import { theme } from '@/src/lib/theme';
import { BOLUMLER, aktifBolum, bolumYolu } from '@/src/components/yonetim/bolumler';
import { tx } from '@/src/lib/metin';

export type NavItem = { name: string; title: string; icon: string; color: string; path?: string };

// Single source of truth for the app's primary navigation destinations —
// used by the desktop left sidebar (app/(tabs)/_layout.tsx) and by the
// mobile slide-in drawer (src/components/NavDrawer.tsx) so both stay in
// sync automatically.
// `t`: i18n.tsx'teki useLanguage().t fonksiyonu -- verilmezse (LanguageProvider
// disinda bir cagri) Turkce sabit basliklara geri duser, hicbir cagri yeri kirmaz.
export function buildNavItems(opts?: { restricted?: boolean; isOwner?: boolean; isAdmin?: boolean; tasarim3d?: boolean; modulSatis?: boolean; yurtDisi?: boolean; t?: (key: string) => string }): NavItem[] {
  // Platform yöneticisi bu hesapla teklif hazırlamaz: sol menü doğrudan Yönetim Paneli'nin bölümleridir.
  // Gerçek engel backend'de (403).
  if (opts?.isAdmin) {
    return [
      ...BOLUMLER.map((x) => ({ name: `yonetim-${x.key}`, title: x.ad, icon: x.ikon, color: theme.colors.primary, path: bolumYolu(x) })),
      { name: 'index', title: 'Teklif Ekranları', icon: 'create', color: theme.colors.primary },
    ];
  }
  const m = theme.colors.modules;
  const tt = opts?.t || ((k: string) => {
    const fallback: Record<string, string> = {
      'nav.panel': 'Panel', 'nav.teklif': tx('Teklif'), 'nav.katalog': 'Katalog', 'nav.gecmis': 'Gecmis',
      'nav.musteri': 'Musteri', 'nav.servis': 'Servis ve Garanti', 'nav.kampanya': 'Kampanya', 'nav.musteriAvcisi': 'Musteri Avcisi',
      'nav.hatirlatmalar': 'Hatirlatmalar', 'nav.takvim': 'Takvim', 'nav.kasa': 'Kasa & Cari', 'nav.tahsilat': 'Tahsilat',
      'nav.firma': 'Firma', 'nav.ekipSohbeti': 'Ekip Sohbeti', 'nav.personel': 'Personel', 'nav.hediyeKodu': 'Hediye Kodu',
      'nav.raporlar': 'Raporlar', 'nav.musteriOlarakGir': 'Musteri Olarak Gir', 'nav.personelTeklifleri': 'Personel Teklifleri',
      'nav.reklamIstihbarati': 'Reklam Merkezi', 'nav.eFatura': 'e-Fatura', 'nav.sozlesmeler': 'Sozlesmeler',
      'nav.kuponlar': 'Kuponlar', 'nav.prim': 'Personel Primi', 'nav.tedarikci': 'Tedarikciler', 'nav.yorumlar': 'Yorum Yanitla',
      'nav.tasarim3d': '3B Tasarım', 'nav.aiBaglanti': 'Yapay Zekâ Bağlantısı',
    };
    return fallback[k] || k;
  });
  const hepsi: NavItem[] = [
    { name: 'index', title: tt('nav.panel'), icon: 'grid', color: theme.colors.primary },
    { name: 'teklif', title: tt('nav.teklif'), icon: 'create', color: m.teklif },
    // 3B Tasarım: ücretli ek; yalnız paketi açık firmada, Teklif'in hemen altında.
    ...(opts?.tasarim3d ? [{ name: 'tasarim-3d', title: tt('nav.tasarim3d'), icon: 'cube', color: '#1F7F7C' }] : []),
    { name: 'ai-baglanti', title: tt('nav.aiBaglanti'), icon: 'sparkles', color: '#6D28D9' },
    { name: 'catalog', title: tt('nav.katalog'), icon: 'library', color: m.katalog },
    { name: 'history', title: tt('nav.gecmis'), icon: 'time', color: m.gecmis },
    { name: 'customers', title: tt('nav.musteri'), icon: 'people', color: m.musteri },
    { name: 'services', title: tt('nav.servis'), icon: 'construct', color: m.servis },
    { name: 'campaigns', title: tt('nav.kampanya'), icon: 'megaphone', color: m.kampanya },
    { name: 'kuponlar', title: tt('nav.kuponlar'), icon: 'pricetags', color: m.kupon },
    { name: 'yorumlar', title: tt('nav.yorumlar'), icon: 'star', color: m.yorum },
    { name: 'leads', title: tt('nav.musteriAvcisi'), icon: 'search', color: m.lead },
    { name: 'efatura', title: tt('nav.eFatura'), icon: 'receipt', color: m.efatura },
    { name: 'reminders', title: tt('nav.hatirlatmalar'), icon: 'notifications', color: m.hatirlatma },
    { name: 'calendar', title: tt('nav.takvim'), icon: 'calendar', color: m.hatirlatma },
    { name: 'contracts', title: tt('nav.sozlesmeler'), icon: 'document-lock', color: m.sozlesme },
    { name: 'reports', title: tt('nav.raporlar'), icon: 'bar-chart', color: m.raporlar },
  ];
  // e-Fatura yalnız Türkiye'de geçerlidir.
  const items = opts?.yurtDisi ? hepsi.filter((i) => i.name !== 'efatura') : hepsi;
  // Reklam İstihbaratı sadece yöneticilere (firma sahibi + admin rollü
  // personel) gösterilir; gerçek engel backend'de (403).
  if (!opts?.restricted) {
    items.splice(items.findIndex((i) => i.name === 'reminders') - (opts?.yurtDisi ? 0 : 1), 0, { name: 'ads-intel', title: tt('nav.reklamIstihbarati'), icon: 'megaphone', color: m.reklam });
  }
  // Kasa & Cari (eski Kasa + Tahsilat) tek ekran, herkese açık: kısıtlı personel backend'den yalnız kendi
  // müşterilerinin hareketlerini ve kendi harcamalarını alır, silemez.
  items.push({ name: 'kasa', title: tt('nav.kasa'), icon: 'wallet', color: m.kasa });
  // Tedarikçi carisi firmanın alış maliyetlerini gösterir: yalnız yöneticiler
  // (backend'de de 403). Çekirdek madde, modül listesine bağlı değil.
  if (!opts?.restricted) items.push({ name: 'tedarikciler', title: tt('nav.tedarikci'), icon: 'cube', color: m.tedarikci });
  // Modül satın alma firma sahibinde: webde iyzico, iPhone'da App Store. Android'de gösterilmez.
  if (opts?.modulSatis && opts?.isOwner && Platform.OS !== 'android') items.push({ name: 'moduller', title: tx('Modüller'), icon: 'apps', color: theme.colors.primary });
  items.push({ name: 'company', title: tt('nav.firma'), icon: 'business', color: m.firma });
  // AI Asistan artık sol menüde ayrı bir madde olarak gösterilmiyor (kullanıcı
  // isteğiyle kaldırıldı) — sayfaya route hâlâ var (app/(tabs)/assistant),
  // sadece sol navigasyon listesinden çıkarıldı.
  // Ekip Sohbeti: firma sahibi + personel arasında birebir mesajlaşma —
  // herkese açık (Kasa/Tahsilat gibi kısıtlı değil).
  items.push({ name: 'team-chat', title: tt('nav.ekipSohbeti'), icon: 'chatbubbles', color: theme.colors.modules.mesaj });
  // Personel ekranı sadece firma sahibine gösterilir.
  if (opts?.isOwner) {
    items.push({ name: 'personel', title: tt('nav.personel'), icon: 'person-add', color: theme.colors.gold });
    // Personel Teklifleri: yönetici, atadığı personel/yöneticilerin verdiği
    // teklifleri (durum dağılımı + fiyat detayları) izleyebilsin diye --
    // personel ekranıyla aynı şekilde sadece firma sahibine gösterilir.
    items.push({ name: 'personel-teklifleri', title: tt('nav.personelTeklifleri'), icon: 'pie-chart', color: theme.colors.modules.raporlar });
  }
  // Personel Primi: yöneticiler (firma sahibi + admin rollü personel).
  if (!opts?.restricted) {
    items.push({ name: 'prim', title: tt('nav.prim'), icon: 'trophy', color: theme.colors.modules.prim });
  }
  return items;
}

export function isNavItemActive(item: NavItem, pathname: string, params: { b?: string | string[]; f?: string | string[] } = {}): boolean {
  if (item.name.startsWith('yonetim-')) return pathname === '/yonetim' && item.name === `yonetim-${aktifBolum(params).key}`;
  if (item.name === 'index') return pathname === '/' || pathname === '/index' || pathname === '/(tabs)';
  return pathname === `/${item.name}` || pathname.startsWith(`/${item.name}/`);
}

export function navItemRoute(item: NavItem): string {
  if (item.name === 'index') return '/(tabs)';
  return item.path || `/(tabs)/${item.name}`;
}
