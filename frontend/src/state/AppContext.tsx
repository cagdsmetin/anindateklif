import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { usePathname } from 'expo-router';
import { api, CampaignT, CatalogItemT, CompanyT, CustomerT, KasaEntryT, ManualReminderT, QuoteT, QuoteEditRequestT, QuoteEkstraMaliyetT, ServiceT, TahsilatEntryT } from '@/src/lib/api';
import type { CizimModeli } from '@/src/components/albert/Cizim';
import type { AttachmentT } from '@/src/lib/pdf-merge';
import { storage } from '@/src/utils/storage';
import { useAuth } from './AuthContext';
import type { AssistantQuoteDraftT } from '@/src/lib/api';
import { getLang } from '@/src/lib/i18n';
import { tx } from '@/src/lib/metin';
import { yerelTarih } from '@/src/lib/quote-utils';

const ACTIVE_COMPANY_KEY = 'active_company_id_v2';

// Albert Genau hesaplayıcısından "Teklife Ekle" ile gelen, henüz Teklif
// ekranına aktarılmamış kalem -- maliyet kırılımı alanları (kar HARİÇ)
// Geçmiş'teki "Maliyet Ekle" alanını otomatik doldurmak için taşınır
// (bkz. teklif.tsx tüketici efekti ve history.tsx).
export type PendingAlbertGenauItemT = {
  urunAdi: string;
  aciklama: string;
  birimFiyat: number;
  /** birimFiyat ve maliyetlerin birimi; yoksa TRY. */
  paraBirimi?: 'TRY' | 'USD' | 'EUR';
  agMaliyet?: number;
  agMontajBedeli?: number;
  agImalatBedeli?: number;
  agOdemeTipi?: 'nakit' | 'kredi_karti' | null;
  /** Albert ekranındaki tüm seçimler -- "Albert'te Düzenle" ile geri yüklenir. */
  agGirdi?: Record<string, unknown> | null;
  /** Doluysa yeni kalem eklenmez, teklifteki bu kalem yerinde güncellenir. */
  yerineItemId?: string;
  /** Kalemin çizim modeli -- teklif PDF'indeki teknik çizim sayfası bundan
   *  üretilir (bkz. src/lib/cizim-html.ts). Çizimi olmayan ailelerde yok. */
  agCizim?: CizimModeli | null;
  /** Zip Perde gibi döviz bazlı tablolardan gelen kalemler: birim fiyatın
   *  ve kâr hariç maliyetin her para birimindeki karşılığı. Teklif ekranı
   *  kendi para birimini seçer; yoksa birimFiyat/agMaliyet kullanılır. */
  fiyatlar?: Record<string, number>;
  maliyetler?: Record<string, number>;
  adet?: number;
  zipEkler?: Record<string, string>;
  zipMontajTl?: number;
  montajlar?: Record<string, number>;
};

export type AlbertDuzenleT = {
  itemId: string;
  girdi: Record<string, unknown> | null;
  /** Seçimleri saklanmamış eski kalemler için tahmin kaynağı. */
  urunAdi: string;
  aciklama: string;
  agCizim?: CizimModeli | null;
  birimFiyat: number;
  agMaliyet?: number | null;
  agMontajBedeli?: number | null;
  agImalatBedeli?: number | null;
  agOdemeTipi?: 'nakit' | 'kredi_karti' | null;
};

type Ctx = {
  loading: boolean;
  companies: CompanyT[];
  activeCompany: CompanyT | null;
  setActiveCompanyId: (id: string) => Promise<void>;
  reloadCompanies: () => Promise<CompanyT[]>;
  createCompany: (data: Partial<CompanyT>) => Promise<CompanyT>;
  updateCompany: (id: string, data: Partial<CompanyT>) => Promise<void>;
  deleteCompany: (id: string) => Promise<void>;
  catalog: CatalogItemT[];
  reloadCatalog: () => Promise<void>;
  addCatalogItem: (data: Partial<CatalogItemT>) => Promise<void>;
  updateCatalogItem: (id: string, data: Partial<CatalogItemT>) => Promise<void>;
  deleteCatalogItem: (id: string) => Promise<void>;
  bulkAddCatalog: (items: Partial<CatalogItemT>[]) => Promise<{ createdCount: number; updatedCount: number }>;
  kasa: KasaEntryT[];
  reloadKasa: () => Promise<void>;
  addKasaEntry: (data: Partial<KasaEntryT>) => Promise<void>;
  deleteKasaEntry: (id: string) => Promise<void>;
  tahsilat: TahsilatEntryT[];
  reloadTahsilat: () => Promise<void>;
  addTahsilatEntry: (data: Partial<TahsilatEntryT>) => Promise<void>;
  deleteTahsilatEntry: (id: string) => Promise<void>;
  customers: CustomerT[];
  reloadCustomers: () => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  services: ServiceT[];
  reloadServices: () => Promise<void>;
  createService: (data: Partial<ServiceT>) => Promise<void>;
  updateService: (id: string, data: Partial<ServiceT>) => Promise<void>;
  updateServiceStatus: (id: string, durum: string) => Promise<void>;
  assignService: (id: string, atananId: string) => Promise<void>;
  deleteService: (id: string) => Promise<void>;
  campaigns: CampaignT[];
  reloadCampaigns: () => Promise<void>;
  createCampaign: (data: { baslik: string; mesaj: string }) => Promise<CampaignT>;
  deleteCampaign: (id: string) => Promise<void>;
  markCampaignSent: (id: string, customerId: string) => Promise<void>;
  reminders: ManualReminderT[];
  reloadReminders: () => Promise<void>;
  createReminder: (data: { baslik: string; notu?: string; tarih: string }) => Promise<ManualReminderT>;
  updateReminder: (id: string, data: Partial<{ baslik: string; notu: string; tarih: string; tamamlandi: boolean }>) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
  quotes: QuoteT[];
  reloadQuotes: () => Promise<void>;
  saveQuote: (quote: Partial<QuoteT>, existingId?: string) => Promise<QuoteT>;
  deleteQuote: (id: string) => Promise<void>;
  updateQuoteStatus: (id: string, durum: string) => Promise<void>;
  updateQuoteMaliyet: (id: string, maliyet: number | null) => Promise<void>;
  updateQuoteItemMaliyet: (id: string, itemId: string, maliyet: number | null) => Promise<void>;
  updateQuoteEkstraMaliyet: (id: string, ekstraMaliyetler: QuoteEkstraMaliyetT[]) => Promise<void>;
  // Teklif sahiplik/onay sistemi: başkasının oluşturduğu teklifi düzenlemek
  // için sahibinden onay istenir (bkz. history.tsx banner'ı, teklif.tsx kilidi).
  editRequests: QuoteEditRequestT[];
  reloadEditRequests: () => Promise<void>;
  requestQuoteEditApproval: (quoteId: string) => Promise<QuoteEditRequestT>;
  respondQuoteEditRequest: (requestId: string, approve: boolean) => Promise<void>;
  toast: string | null;
  toastIsError: boolean;
  showToast: (msg: string, type?: 'error') => void;
  // Session-only registry of local (unsaved-to-backend) file attachments per quote,
  // shared between the editor, preview, and history screens so PDF merging is consistent.
  getQuoteAttachments: (quoteId: string) => AttachmentT[];
  setQuoteAttachments: (quoteId: string, atts: AttachmentT[]) => void;
  // Henüz kaydedilmemiş (yeni oluşturulmakta olan) bir teklife, başka bir
  // ekrandan (örn. Albert Genau otomatik teknik çizim) eklenmek istenen ek
  // dosya için tek seferlik, session-only bekleme alanı -- teklif.tsx kendi
  // yerel `attachments` state'ine alıp burayı temizler.
  pendingNewQuoteAttachments: AttachmentT[];
  addPendingNewQuoteAttachment: (att: AttachmentT) => void;
  clearPendingNewQuoteAttachments: () => void;
  // Albert Genau hesaplama ekranından "Teklife Ekle" ile dönüldüğünde eklenecek
  // kalem(ler) için aynı bekleme-alanı deseni -- route param yerine bunun
  // kullanılmasının sebebi: route param'la dönüş router.push() gerektiriyordu,
  // bu da Teklif ekranının YENİ (boş) bir kopyasını açıp üzerine tek kalemi
  // ekliyor, kullanıcının o ana kadar doldurduğu her şeyi (müşteri bilgisi,
  // diğer kalemler) arkada, ayrı bir ekran kopyasında bırakıyordu -- geri tuşu
  // da o yüzden beklenmedik şekilde Panel'e çıkıyordu. Bekleme alanı + router.back()
  // ile artık aynı, tek Teklif ekranı örneğine geri dönülüyor.
  // Asistanın hazırladığı, Teklif ekranına aktarılmayı bekleyen taslak.
  pendingAssistantQuote: AssistantQuoteDraftT | null;
  setPendingAssistantQuote: (v: AssistantQuoteDraftT | null) => void;
  pendingAlbertGenauItems: PendingAlbertGenauItemT[];
  addPendingAlbertGenauItem: (item: PendingAlbertGenauItemT) => void;
  clearPendingAlbertGenauItems: () => void;
  // Teklifteki bir Albert kalemini "Albert'te Düzenle" ile açma isteği:
  // Albert ekranı seçimleri buradan yükler, Teklife Ekle o kalemi günceller.
  albertDuzenle: AlbertDuzenleT | null;
  setAlbertDuzenle: (v: AlbertDuzenleT | null) => void;
  // Ekip Sohbeti: kaç okunmamış mesaj olduğu (WhatsApp Web tarzı yanıp sönen
  // menü göstergesi + tarayıcı bildirimi için) — bkz. aşağıdaki polling useEffect.
  teamUnreadTotal: number;
};

const AppContext = createContext<Ctx | null>(null);

const DEFAULT_SYSTEM_TYPES: any[] = [
  {
    id: 'sys-pergola',
    name: 'Pistonlu Bioklimatik Sistem',
    fields: [
      { id: 'f-w', label: 'Genişlik (mm)', type: 'number', options: [] },
      { id: 'f-l', label: 'Uzunluk (mm)', type: 'number', options: [] },
      { id: 'f-h', label: 'Yükseklik (mm)', type: 'number', options: [] },
      { id: 'f-motor', label: 'Motor', type: 'select', options: ['Mosel', 'Somfy', 'Becker'] },
      { id: 'f-led', label: 'Aydınlatma', type: 'select', options: ['Günışığı', 'Beyaz LED', 'RGB LED', 'Yok'] },
      { id: 'f-kopuk', label: 'Köpük Dolgu', type: 'checkbox', options: [] },
      { id: 'f-ral', label: 'Ral Rengi', type: 'text', options: [] },
    ],
  },
  {
    id: 'sys-cam',
    name: 'Cam Balkon',
    fields: [
      { id: 'f-w', label: 'Genişlik (mm)', type: 'number', options: [] },
      { id: 'f-h', label: 'Yükseklik (mm)', type: 'number', options: [] },
      { id: 'f-cam', label: 'Cam Tipi', type: 'select', options: ['Isıcam', '8mm Temperli', '6mm Temperli', 'Lamine'] },
      { id: 'f-profil', label: 'Profil Rengi', type: 'select', options: ['Beyaz', 'Antrasit', 'Siyah', 'Ahşap Kaplama'] },
      { id: 'f-surgu', label: 'Sürgü Tipi', type: 'select', options: ['Alt Ray', 'Üst Ray', 'Katlanır'] },
    ],
  },
];

// Yeni firmaya verilen örnek sistemler, hesabın dilinde (firma sonra düzenler).
const SISTEM_CEVIRI: Record<string, [string, string]> = {
  'Pistonlu Bioklimatik Sistem': ['Louvered pergola', 'Lamellendach'], 'Cam Balkon': ['Glass enclosure', 'Balkonverglasung'],
  'Genişlik (mm)': ['Width (mm)', 'Breite (mm)'], 'Uzunluk (mm)': ['Depth (mm)', 'Tiefe (mm)'], 'Yükseklik (mm)': ['Height (mm)', 'Höhe (mm)'],
  Motor: ['Motor', 'Motor'], Aydınlatma: ['Lighting', 'Beleuchtung'], 'Köpük Dolgu': ['Foam filling', 'Schaumfüllung'], 'Ral Rengi': ['RAL colour', 'RAL-Farbe'],
  Günışığı: ['Warm white', 'Warmweiß'], 'Beyaz LED': ['White LED', 'Weiße LED'], 'RGB LED': ['RGB LED', 'RGB-LED'], Yok: ['None', 'Ohne'],
  'Cam Tipi': ['Glass type', 'Glasart'], 'Profil Rengi': ['Frame colour', 'Profilfarbe'], 'Sürgü Tipi': ['Sliding type', 'Schiebeart'],
  Isıcam: ['Double glazing', 'Isolierglas'], '8mm Temperli': ['8 mm tempered', '8 mm ESG'], '6mm Temperli': ['6 mm tempered', '6 mm ESG'], Lamine: ['Laminated', 'VSG'],
  Beyaz: ['White', 'Weiß'], Antrasit: ['Anthracite', 'Anthrazit'], Siyah: ['Black', 'Schwarz'], 'Ahşap Kaplama': ['Wood finish', 'Holzoptik'],
  'Alt Ray': ['Bottom rail', 'Untere Schiene'], 'Üst Ray': ['Top rail', 'Obere Schiene'], Katlanır: ['Folding', 'Faltbar'],
};
function varsayilanSistemler(): any[] {
  const dil = getLang();
  if (dil === 'tr') return DEFAULT_SYSTEM_TYPES;
  const c = (x: string) => SISTEM_CEVIRI[x]?.[dil === 'de' ? 1 : 0] ?? x;
  return DEFAULT_SYSTEM_TYPES.map((t) => ({ ...t, name: c(t.name), fields: t.fields.map((f: any) => ({ ...f, label: c(f.label), options: f.options.map(c) })) }));
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [companies, setCompanies] = useState<CompanyT[]>([]);
  const [activeCompanyId, setActiveCompanyIdState] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<CatalogItemT[]>([]);
  const [kasa, setKasa] = useState<KasaEntryT[]>([]);
  const [tahsilat, setTahsilat] = useState<TahsilatEntryT[]>([]);
  const [customers, setCustomers] = useState<CustomerT[]>([]);
  const [services, setServices] = useState<ServiceT[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignT[]>([]);
  const [reminders, setReminders] = useState<ManualReminderT[]>([]);
  const [quotes, setQuotes] = useState<QuoteT[]>([]);
  const [editRequests, setEditRequests] = useState<QuoteEditRequestT[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [toastIsError, setToastIsError] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [attachmentsByQuoteId, setAttachmentsByQuoteId] = useState<Record<string, AttachmentT[]>>({});
  const [pendingNewQuoteAttachments, setPendingNewQuoteAttachments] = useState<AttachmentT[]>([]);
  const [pendingAlbertGenauItems, setPendingAlbertGenauItems] = useState<PendingAlbertGenauItemT[]>([]);
  const [pendingAssistantQuote, setPendingAssistantQuote] = useState<AssistantQuoteDraftT | null>(null);
  const [albertDuzenle, setAlbertDuzenle] = useState<AlbertDuzenleT | null>(null);
  const [teamUnreadTotal, setTeamUnreadTotal] = useState(0);
  const pathname = usePathname();
  const notifiedKeysRef = useRef<Set<string>>(new Set());
  const teamUnreadFirstLoadRef = useRef(true);

  const getQuoteAttachments = useCallback(
    (quoteId: string) => attachmentsByQuoteId[quoteId] || [],
    [attachmentsByQuoteId]
  );
  const setQuoteAttachments = useCallback((quoteId: string, atts: AttachmentT[]) => {
    if (!quoteId) return;
    setAttachmentsByQuoteId((prev) => ({ ...prev, [quoteId]: atts }));
  }, []);
  const addPendingNewQuoteAttachment = useCallback((att: AttachmentT) => {
    setPendingNewQuoteAttachments((prev) => [...prev, att]);
  }, []);
  const clearPendingNewQuoteAttachments = useCallback(() => {
    setPendingNewQuoteAttachments([]);
  }, []);
  const addPendingAlbertGenauItem = useCallback((item: PendingAlbertGenauItemT) => {
    setPendingAlbertGenauItems((prev) => [...prev, item]);
  }, []);
  const clearPendingAlbertGenauItems = useCallback(() => {
    setPendingAlbertGenauItems([]);
  }, []);

  const showToast = useCallback((msg: string, type?: 'error') => {
    // Onceki uyarinin sayaci yenisini erken kapatmasin.
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    setToastIsError(type === 'error');
    toastTimerRef.current = setTimeout(() => setToast(null), type === 'error' ? 4000 : 2500);
  }, []);

  const activeCompany = useMemo(
    () => companies.find((c) => c.id === activeCompanyId) || null,
    [companies, activeCompanyId]
  );

  const reloadCompanies = useCallback(async () => {
    const list: CompanyT[] = await api.listCompanies();
    setCompanies(list);
    return list;
  }, []);

  const reloadCatalog = useCallback(async () => {
    if (!activeCompanyId) {
      setCatalog([]);
      return;
    }
    const list = await api.listCatalog(activeCompanyId);
    setCatalog(list);
  }, [activeCompanyId]);

  const reloadKasa = useCallback(async () => {
    if (!activeCompanyId) {
      setKasa([]);
      return;
    }
    const list = await api.listKasa(activeCompanyId);
    setKasa(list);
  }, [activeCompanyId]);

  const reloadTahsilat = useCallback(async () => {
    if (!activeCompanyId) {
      setTahsilat([]);
      return;
    }
    const list = await api.listTahsilat(activeCompanyId);
    setTahsilat(list);
  }, [activeCompanyId]);

  const reloadCustomers = useCallback(async () => {
    if (!activeCompanyId) {
      setCustomers([]);
      return;
    }
    const list = await api.listCustomers(activeCompanyId);
    setCustomers(list);
  }, [activeCompanyId]);

  const reloadServices = useCallback(async () => {
    if (!activeCompanyId) {
      setServices([]);
      return;
    }
    const list = await api.listServices(activeCompanyId);
    setServices(list);
  }, [activeCompanyId]);

  const reloadCampaigns = useCallback(async () => {
    if (!activeCompanyId) {
      setCampaigns([]);
      return;
    }
    const list = await api.listCampaigns(activeCompanyId);
    setCampaigns(list);
  }, [activeCompanyId]);

  const reloadReminders = useCallback(async () => {
    if (!activeCompanyId) {
      setReminders([]);
      return;
    }
    const list = await api.listReminders(activeCompanyId);
    setReminders(list);
  }, [activeCompanyId]);

  const reloadQuotes = useCallback(async () => {
    if (!activeCompanyId) {
      setQuotes([]);
      return;
    }
    const list = await api.listQuotes(activeCompanyId);
    setQuotes(list);
  }, [activeCompanyId]);

  // Teklif sahiplik/onay sistemi: hem bana gelen (onaylamam gereken) hem de
  // benim gönderdiğim düzenleme istekleri -- bkz. history.tsx (gelen istekler
  // banner'ı) ve teklif.tsx (kilit + "Onay iste" akışı).
  const reloadEditRequests = useCallback(async () => {
    if (!activeCompanyId) {
      setEditRequests([]);
      return;
    }
    try {
      const list = await api.listQuoteEditRequests();
      setEditRequests(list);
    } catch {
      // sessiz geç -- kritik olmayan bir bildirim özelliği
    }
  }, [activeCompanyId]);

  const requestQuoteEditApproval = useCallback(async (quoteId: string) => {
    const r = await api.requestQuoteEdit(quoteId);
    await reloadEditRequests();
    return r;
  }, [reloadEditRequests]);

  const respondQuoteEditRequest = useCallback(async (requestId: string, approve: boolean) => {
    await api.respondQuoteEditRequest(requestId, approve);
    await reloadEditRequests();
  }, [reloadEditRequests]);

  const setActiveCompanyId = useCallback(async (id: string) => {
    setActiveCompanyIdState(id);
    await storage.setItem(ACTIVE_COMPANY_KEY, id);
  }, []);

  const createCompany = useCallback(async (data: Partial<CompanyT>) => {
    const created: CompanyT = await api.createCompany({
      sirketAdi: data.sirketAdi || tx('Yeni Firma'),
      logoBase64: data.logoBase64 || '',
      adres: data.adres || '',
      telefon: data.telefon || '',
      telefon2: data.telefon2 || '',
      email: data.email || '',
      website: data.website || '',
      vergiDairesi: data.vergiDairesi || '',
      vergiNo: data.vergiNo || '',
      ozelNotlar: data.ozelNotlar || '',
      banklar: data.banklar || [],
      hazirlayanEmails: data.hazirlayanEmails || [],
      sistemTipleri: data.sistemTipleri || varsayilanSistemler(),
    });
    await reloadCompanies();
    return created;
  }, [reloadCompanies]);

  const updateCompany = useCallback(async (id: string, data: Partial<CompanyT>) => {
    const existing = companies.find((c) => c.id === id);
    const merged: any = { ...existing, ...data };
    await api.updateCompany(id, {
      sirketAdi: merged.sirketAdi || '',
      logoBase64: merged.logoBase64 || '',
      adres: merged.adres || '',
      telefon: merged.telefon || '',
      telefon2: merged.telefon2 || '',
      email: merged.email || '',
      website: merged.website || '',
      vergiDairesi: merged.vergiDairesi || '',
      vergiNo: merged.vergiNo || '',
      ozelNotlar: merged.ozelNotlar || '',
      banklar: merged.banklar || [],
      hazirlayanEmails: merged.hazirlayanEmails || [],
      sistemTipleri: merged.sistemTipleri || [],
    });
    await reloadCompanies();
  }, [companies, reloadCompanies]);

  const deleteCompany = useCallback(async (id: string) => {
    await api.deleteCompany(id);
    if (activeCompanyId === id) {
      setActiveCompanyIdState(null);
      await storage.removeItem(ACTIVE_COMPANY_KEY);
    }
    await reloadCompanies();
  }, [activeCompanyId, reloadCompanies]);

  const addCatalogItem = useCallback(async (data: Partial<CatalogItemT>) => {
    if (!activeCompanyId) return;
    await api.createCatalogItem({
      companyId: activeCompanyId,
      kategori: data.kategori || 'Genel',
      urunAdi: data.urunAdi || '',
      aciklama: data.aciklama || '',
      birim: data.birim || 'Adet',
      birimFiyat: Number(data.birimFiyat) || 0,
      paraBirimi: data.paraBirimi || 'USD',
    });
    await reloadCatalog();
  }, [activeCompanyId, reloadCatalog]);

  const updateCatalogItem = useCallback(async (id: string, data: Partial<CatalogItemT>) => {
    if (!activeCompanyId) return;
    const existing = catalog.find((c) => c.id === id);
    const merged: any = { ...existing, ...data };
    await api.updateCatalogItem(id, {
      companyId: activeCompanyId,
      kategori: merged.kategori || 'Genel',
      urunAdi: merged.urunAdi || '',
      aciklama: merged.aciklama || '',
      birim: merged.birim || 'Adet',
      birimFiyat: Number(merged.birimFiyat) || 0,
      paraBirimi: merged.paraBirimi || 'USD',
    });
    await reloadCatalog();
  }, [activeCompanyId, catalog, reloadCatalog]);

  const deleteCatalogItem = useCallback(async (id: string) => {
    await api.deleteCatalogItem(id);
    await reloadCatalog();
  }, [reloadCatalog]);

  const addKasaEntry = useCallback(async (data: Partial<KasaEntryT>) => {
    if (!activeCompanyId) return;
    await api.createKasaEntry({
      companyId: activeCompanyId,
      tur: data.tur || 'gelir',
      kategori: data.kategori || '',
      tutar: Number(data.tutar) || 0,
      paraBirimi: data.paraBirimi || 'TRY',
      yontem: data.yontem || 'Nakit',
      notlar: data.notlar || '',
      tarih: data.tarih || yerelTarih(),
      kurTRY: Number(data.kurTRY) || 0,
      hesap: data.hesap || 'Ana Kasa',
      kdvOrani: Number(data.kdvOrani) || 0,
      customerId: data.customerId || '',
      musteriAdi: data.musteriAdi || '',
    });
    await reloadKasa();
  }, [activeCompanyId, reloadKasa]);

  const deleteKasaEntry = useCallback(async (id: string) => {
    await api.deleteKasaEntry(id);
    await reloadKasa();
  }, [reloadKasa]);

  const addTahsilatEntry = useCallback(async (data: Partial<TahsilatEntryT>) => {
    if (!activeCompanyId) return;
    await api.createTahsilatEntry({
      companyId: activeCompanyId,
      customerId: data.customerId || '',
      musteriAdi: data.musteriAdi || '',
      musteriTelefon: data.musteriTelefon || '',
      tur: data.tur || 'tahsilat',
      tutar: Number(data.tutar) || 0,
      paraBirimi: data.paraBirimi || 'TRY',
      yontem: data.yontem || 'Nakit',
      vadeTarihi: data.vadeTarihi || '',
      notlar: data.notlar || '',
      tarih: data.tarih || yerelTarih(),
      kurTRY: Number(data.kurTRY) || 0,
    });
    await reloadTahsilat();
  }, [activeCompanyId, reloadTahsilat]);

  const deleteTahsilatEntry = useCallback(async (id: string) => {
    await api.deleteTahsilatEntry(id);
    await reloadTahsilat();
  }, [reloadTahsilat]);

  const bulkAddCatalog = useCallback(async (items: Partial<CatalogItemT>[]) => {
    if (!activeCompanyId) return { createdCount: 0, updatedCount: 0 };
    const payload = items.map((it) => ({
      companyId: activeCompanyId,
      kategori: it.kategori || 'Genel',
      urunAdi: it.urunAdi || '',
      aciklama: it.aciklama || '',
      birim: it.birim || 'Adet',
      birimFiyat: Number(it.birimFiyat) || 0,
      paraBirimi: it.paraBirimi || 'USD',
    }));
    // Backend artik ayni urunAdi'yla eslesen kalemleri COKALTMAK yerine
    // fiyatini GUNCELLIYOR (ayni Excel/CSV zam sonrasi tekrar yuklendiginde),
    // bu yuzden createdCount/updatedCount donuyor -- catalog.tsx bunu
    // kullaniciya 'X guncellendi, Y yeni eklendi' seklinde gosterir.
    const res = await api.bulkCreateCatalog(activeCompanyId, payload);
    await reloadCatalog();
    return { createdCount: res?.createdCount ?? items.length, updatedCount: res?.updatedCount ?? 0 };
  }, [activeCompanyId, reloadCatalog]);

  const deleteCustomer = useCallback(async (id: string) => {
    await api.deleteCustomer(id);
    await reloadCustomers();
  }, [reloadCustomers]);

  const createService = useCallback(async (data: Partial<ServiceT>) => {
    if (!activeCompanyId) return;
    await api.createService({
      companyId: activeCompanyId,
      musFirma: data.musFirma || '',
      musYetkili: data.musYetkili || '',
      musTelefon: data.musTelefon || '',
      baslik: data.baslik || '',
      aciklama: data.aciklama || '',
      servisTarihi: data.servisTarihi || '',
      garantiBitis: data.garantiBitis || '',
      bakimTarihi: data.bakimTarihi || '',
      durum: data.durum || 'Açık',
      atananId: data.atananId || '',
      urun: data.urun || '',
      tutar: data.tutar || 0,
    });
    await reloadServices();
  }, [activeCompanyId, reloadServices]);

  const updateService = useCallback(async (id: string, data: Partial<ServiceT>) => {
    if (!activeCompanyId) return;
    const existing = services.find((s) => s.id === id);
    const merged: any = { ...existing, ...data };
    await api.updateService(id, {
      companyId: activeCompanyId,
      musFirma: merged.musFirma || '',
      musYetkili: merged.musYetkili || '',
      musTelefon: merged.musTelefon || '',
      baslik: merged.baslik || '',
      aciklama: merged.aciklama || '',
      servisTarihi: merged.servisTarihi || '',
      garantiBitis: merged.garantiBitis || '',
      bakimTarihi: merged.bakimTarihi || '',
      durum: merged.durum || 'Açık',
      atananId: merged.atananId || '',
      urun: merged.urun || '',
      tutar: merged.tutar || 0,
    });
    await reloadServices();
  }, [activeCompanyId, services, reloadServices]);

  const updateServiceStatus = useCallback(async (id: string, durum: string) => {
    await api.updateServiceStatus(id, durum);
    await reloadServices();
  }, [reloadServices]);

  const assignService = useCallback(async (id: string, atananId: string) => {
    await api.assignService(id, atananId);
    await reloadServices();
  }, [reloadServices]);

  const deleteService = useCallback(async (id: string) => {
    await api.deleteService(id);
    await reloadServices();
  }, [reloadServices]);

  const createCampaign = useCallback(async (data: { baslik: string; mesaj: string }) => {
    if (!activeCompanyId) throw new Error('Aktif firma yok');
    const created: CampaignT = await api.createCampaign({
      companyId: activeCompanyId,
      baslik: data.baslik || '',
      mesaj: data.mesaj || '',
    });
    await reloadCampaigns();
    return created;
  }, [activeCompanyId, reloadCampaigns]);

  const deleteCampaign = useCallback(async (id: string) => {
    await api.deleteCampaign(id);
    await reloadCampaigns();
  }, [reloadCampaigns]);

  const markCampaignSent = useCallback(async (id: string, customerId: string) => {
    await api.markCampaignSent(id, customerId);
    await reloadCampaigns();
  }, [reloadCampaigns]);

  const createReminder = useCallback(async (data: { baslik: string; notu?: string; tarih: string }) => {
    if (!activeCompanyId) throw new Error('Aktif firma yok');
    const created: ManualReminderT = await api.createReminder({
      companyId: activeCompanyId,
      baslik: data.baslik || '',
      notu: data.notu || '',
      tarih: data.tarih,
    });
    await reloadReminders();
    return created;
  }, [activeCompanyId, reloadReminders]);

  const updateReminder = useCallback(async (id: string, data: Partial<{ baslik: string; notu: string; tarih: string; tamamlandi: boolean }>) => {
    await api.updateReminder(id, data);
    await reloadReminders();
  }, [reloadReminders]);

  const deleteReminder = useCallback(async (id: string) => {
    await api.deleteReminder(id);
    await reloadReminders();
  }, [reloadReminders]);

  const saveQuote = useCallback(async (quote: Partial<QuoteT>, existingId?: string) => {
    if (!activeCompanyId) throw new Error('Aktif firma yok');
    const payload = {
      companyId: activeCompanyId,
      teklifNo: quote.teklifNo || '',
      tarih: quote.tarih || '',
      gecerlilik: quote.gecerlilik || '',
      hazirlayanEmail: quote.hazirlayanEmail || '',
      musFirma: quote.musFirma || '',
      musYetkili: quote.musYetkili || '',
      musTelefon: quote.musTelefon || '',
      musEmail: quote.musEmail || '',
      musAdres: quote.musAdres || '',
      projeAdi: quote.projeAdi || '',
      nakliye: quote.nakliye || 'EXW',
      paraBirimi: quote.paraBirimi || 'USD',
      odemeSekli: quote.odemeSekli || '',
      mensei: quote.mensei || 'TÜRKİYE',
      teslimGun: quote.teslimGun || '',
      iskonto: Number(quote.iskonto) || 0,
      kdvOrani: Number(quote.kdvOrani ?? 20),
      notlar: quote.notlar || '',
      items: (quote.items || []).map((it) => ({
        id: it.id,
        mode: it.mode || 'general',
        urunAdi: it.urunAdi || '',
        sistemTipiId: it.sistemTipiId || '',
        sistemTipi: it.sistemTipi || '',
        sistemFields: it.sistemFields || [],
        customFields: it.customFields || [],
        aciklama: it.aciklama || '',
        adet: Number(it.adet) || 0,
        birim: it.birim || 'Adet',
        birimFiyat: Number(it.birimFiyat) || 0,
        // Albert Genau maliyet kırılımı (kar HARİÇ) -- Geçmiş'teki "Maliyet
        // Ekle" alanının otomatik doldurulması için (bkz. history.tsx).
        agMaliyet: it.agMaliyet ?? null,
        agMontajBedeli: it.agMontajBedeli ?? null,
        agImalatBedeli: it.agImalatBedeli ?? null,
        agOdemeTipi: it.agOdemeTipi ?? null,
        agGirdi: it.agGirdi ?? null,
        // Teknik çizim modeli ve Zip Perde seçimi -- gönderilmezse sunucu
        // kalemi çizimsiz kaydeder ve PDF'e çizim sayfası hiç eklenmez
        // (PDF sunucudan dönen kayıttan üretiliyor, bkz. teklif.tsx).
        agCizim: it.agCizim ?? null,
        zipEkler: it.zipEkler ?? null,
        // Katalog kaynağı ve alış fiyatı kopyası -- teklif maliyeti/kârı için
        // (personelde alış boş gelir; sunucu katalogdan doldurur).
        catalogItemId: it.catalogItemId || '',
        alisBirimFiyat: it.alisBirimFiyat ?? null,
        tedarikciId: it.tedarikciId || '',
      })),
      durum: quote.durum || 'Beklemede',
      kuponKodu: quote.kuponKodu || '',
    };
    if (existingId) {
      // Ekip üyesi başkasının teklifini SADECE görüntüleyip PDF/WhatsApp ile
      // paylaşmak isteyebilir (paylaşım akışları kaydı otomatik tetikler) --
      // içerikte gerçek bir değişiklik yoksa backend'e hiç PUT göndermeyelim.
      // Böylece sahip olmayan biri sırf paylaşım yaptığı için "onay iste"
      // duvarına çarpmaz; sadece GERÇEKTEN bir alanı değiştirip kaydedince
      // teklif sahiplik kısıtına takılır (bkz. backend update_quote).
      const original = quotes.find((q) => q.id === existingId);
      if (original) {
        const origComparable = {
          teklifNo: original.teklifNo || '',
          tarih: original.tarih || '',
          gecerlilik: original.gecerlilik || '',
          hazirlayanEmail: original.hazirlayanEmail || '',
          musFirma: original.musFirma || '',
          musYetkili: original.musYetkili || '',
          musTelefon: original.musTelefon || '',
          musEmail: original.musEmail || '',
          musAdres: original.musAdres || '',
          projeAdi: original.projeAdi || '',
          nakliye: original.nakliye || 'EXW',
          paraBirimi: original.paraBirimi || 'USD',
          odemeSekli: original.odemeSekli || '',
          mensei: original.mensei || 'TÜRKİYE',
          teslimGun: original.teslimGun || '',
          iskonto: Number(original.iskonto) || 0,
          kdvOrani: Number(original.kdvOrani ?? 20),
          notlar: original.notlar || '',
          items: (original.items || []).map((it) => ({
            id: it.id,
            mode: it.mode || 'general',
            urunAdi: it.urunAdi || '',
            sistemTipiId: it.sistemTipiId || '',
            sistemTipi: it.sistemTipi || '',
            sistemFields: it.sistemFields || [],
            customFields: it.customFields || [],
            aciklama: it.aciklama || '',
            adet: Number(it.adet) || 0,
            birim: it.birim || 'Adet',
            birimFiyat: Number(it.birimFiyat) || 0,
            agMaliyet: it.agMaliyet ?? null,
            agMontajBedeli: it.agMontajBedeli ?? null,
            agImalatBedeli: it.agImalatBedeli ?? null,
            agOdemeTipi: it.agOdemeTipi ?? null,
            agGirdi: it.agGirdi ?? null,
            agCizim: it.agCizim ?? null,
            zipEkler: it.zipEkler ?? null,
          })),
          durum: original.durum || 'Beklemede',
          kuponKodu: original.kuponKodu || '',
        };
        const { companyId: _cid, ...newComparable } = payload;
        if (JSON.stringify(origComparable) === JSON.stringify(newComparable)) {
          return original;
        }
      }
    }
    const saved = existingId
      ? await api.updateQuote(existingId, payload)
      : await api.createQuote(payload);
    await reloadQuotes();
    await reloadCustomers();
    return saved as QuoteT;
  }, [activeCompanyId, quotes, reloadQuotes, reloadCustomers]);

  const deleteQuote = useCallback(async (id: string) => {
    await api.deleteQuote(id);
    await reloadQuotes();
  }, [reloadQuotes]);

  const updateQuoteStatus = useCallback(async (id: string, durum: string) => {
    await api.updateQuoteStatus(id, durum);
    // Teklif onaylanınca (veya reddedilince) backend otomatik olarak Tahsilat
    // ve Kasa kayıtları oluşturuyor/güncelliyor. Sadece teklifleri yeniden
    // yüklemek bu ekranların state'ini bayat bırakıyordu — kullanıcı Tahsilat
    // sekmesine gidince manuel yenilemeden yeni girdiyi göremiyordu. Üçünü de
    // birlikte tazeleyerek her ekranın anında güncel görünmesini sağlıyoruz.
    // Onay/iptal katalog stoğunu da değiştirir (stok takipli ürünler).
    await Promise.all([reloadQuotes(), reloadTahsilat(), reloadKasa(), reloadCatalog().catch(() => {})]);
  }, [reloadQuotes, reloadTahsilat, reloadKasa, reloadCatalog]);

  // Teklif verildikten sonra isteğe bağlı olarak girilen maliyet -- zorunlu
  // değil, girilirse teklif tutarından düşülerek kâr hesaplanır (history.tsx).
  const updateQuoteMaliyet = useCallback(async (id: string, maliyet: number | null) => {
    await api.updateQuoteMaliyet(id, maliyet);
    await reloadQuotes();
  }, [reloadQuotes]);

  // Kalem bazında maliyet -- "hangi kalemden ne kadar maliyet oldu" diye tek
  // tek girilebilsin diye eklendi; backend toplam Quote.maliyet'i kalemlerin
  // toplamından otomatik hesaplıyor.
  const updateQuoteItemMaliyet = useCallback(async (id: string, itemId: string, maliyet: number | null) => {
    await api.updateQuoteItemMaliyet(id, itemId, maliyet);
    await reloadQuotes();
  }, [reloadQuotes]);

  // Kaleme bağlı olmayan, kullanıcının serbestçe "açıklama + fiyat" olarak
  // ekleyip çıkarabildiği ek maliyet satırları (örn. nakliye, ekstra işçilik)
  // -- kalem bazlı maliyetlerin yanına eklenir, yerine geçmez.
  const updateQuoteEkstraMaliyet = useCallback(async (id: string, ekstraMaliyetler: QuoteEkstraMaliyetT[]) => {
    await api.updateQuoteEkstraMaliyet(id, ekstraMaliyetler);
    await reloadQuotes();
  }, [reloadQuotes]);

  // Bootstrap when user changes
  useEffect(() => {
    if (!user) {
      setCompanies([]);
      setActiveCompanyIdState(null);
      setCatalog([]);
      setCustomers([]);
      setServices([]);
      setCampaigns([]);
      setReminders([]);
      setQuotes([]);
      setKasa([]);
      setTahsilat([]);
      setLoading(false);
      return;
    }
    // Skip data bootstrap until the user finishes onboarding.
    // The setup wizard is responsible for creating the first company
    // (avoids creating a duplicate empty "Yeni Firma" default).
    if (!user.onboarding_completed) {
      setCompanies([]);
      setActiveCompanyIdState(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const list: CompanyT[] = await api.listCompanies();
        let activeId = (await storage.getItem<string>(ACTIVE_COMPANY_KEY, '')) as string;
        if (list.length === 0) {
          // seed default empty company for the user
          const created: CompanyT = await api.createCompany({
            sirketAdi: user.name ? (getLang() === 'tr' ? `${user.name} Firma` : user.name) : tx('Yeni Firma'),
            hazirlayanEmails: user.email ? [user.email] : [],
            sistemTipleri: varsayilanSistemler(),
            banklar: [],
          });
          list.push(created);
          activeId = created.id;
          await storage.setItem(ACTIVE_COMPANY_KEY, created.id);
        } else if (!activeId || !list.find((c) => c.id === activeId)) {
          activeId = list[0].id;
          await storage.setItem(ACTIVE_COMPANY_KEY, activeId);
        }
        if (!cancelled) {
          setCompanies(list);
          setActiveCompanyIdState(activeId);
        }
      } catch (e) {
        console.warn('Bootstrap error', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  // Load data for active company
  useEffect(() => {
    if (!user) return;
    if (!activeCompanyId) return;
    reloadCatalog();
    reloadCustomers();
    reloadServices();
    reloadCampaigns();
    reloadReminders();
    reloadQuotes();
    reloadKasa();
    reloadTahsilat();
    reloadEditRequests();
  }, [user, activeCompanyId, reloadCatalog, reloadCustomers, reloadServices, reloadCampaigns, reloadReminders, reloadQuotes, reloadKasa, reloadTahsilat, reloadEditRequests]);

  // Ekip Sohbeti: okunmamis mesaj sayacini periyodik yokla (15sn) -- sidebar/
  // drawer'daki 'Ekip Sohbeti' ogesini yanip sondurmek ve (sadece web'de)
  // WhatsApp Web tarzi bir tarayici bildirimi gostermek icin kullaniliyor.
  // Ekip Sohbeti ekrani zaten acikken bildirim gostermiyoruz (mesaj oradan
  // zaten goruluyor), ve ilk yuklemede eski okunmamislar icin bildirim
  // patlatmiyoruz -- sadece GERCEKTEN yeni gelen mesajlar icin.
  useEffect(() => {
    if (!user || !activeCompany) { setTeamUnreadTotal(0); return; }
    let cancelled = false;
    const companyId = activeCompany.id;

    if (Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    }

    const poll = async () => {
      try {
        const conv = await api.teamConversations(companyId, 'mine');
        if (cancelled) return;
        const total = (conv || []).reduce((sum, c) => sum + (c.unreadCount || 0), 0);
        setTeamUnreadTotal(total);

        const isOnTeamChat = pathname === '/team-chat';
        const canNotify =
          Platform.OS === 'web' &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted';

        for (const c of conv || []) {
          if (!c.otherUserId) continue;
          const key = `${c.otherUserId}:${c.lastAt}`;
          if (notifiedKeysRef.current.has(key)) continue;
          notifiedKeysRef.current.add(key);
          if (teamUnreadFirstLoadRef.current || isOnTeamChat || !c.unreadCount) continue;
          if (canNotify) {
            try {
              const n = new Notification(c.otherUserName || tx('Yeni mesaj'), {
                body: c.lastText,
                tag: 'team-chat-' + c.otherUserId,
              });
              n.onclick = () => { try { window.focus(); } catch {} };
            } catch {}
          }
        }
        teamUnreadFirstLoadRef.current = false;
      } catch {
        // sessizce yut -- bir sonraki pollde tekrar denenir
      }
    };

    poll();
    const t = setInterval(poll, 15000);
    return () => { cancelled = true; clearInterval(t); };
  }, [user, activeCompany, pathname]);

  return (
    <AppContext.Provider
      value={{
        loading,
        companies,
        activeCompany,
        setActiveCompanyId,
        reloadCompanies,
        createCompany,
        updateCompany,
        deleteCompany,
        catalog,
        reloadCatalog,
        addCatalogItem,
        updateCatalogItem,
        deleteCatalogItem,
        bulkAddCatalog,
        kasa,
        reloadKasa,
        addKasaEntry,
        deleteKasaEntry,
        tahsilat,
        reloadTahsilat,
        addTahsilatEntry,
        deleteTahsilatEntry,
        customers,
        reloadCustomers,
        deleteCustomer,
        services,
        reloadServices,
        createService,
        updateService,
        updateServiceStatus,
        assignService,
        deleteService,
        campaigns,
        reloadCampaigns,
        createCampaign,
        deleteCampaign,
        markCampaignSent,
        reminders,
        reloadReminders,
        createReminder,
        updateReminder,
        deleteReminder,
        quotes,
        reloadQuotes,
        saveQuote,
        updateQuoteItemMaliyet,
        updateQuoteEkstraMaliyet,
        deleteQuote,
        updateQuoteStatus,
        updateQuoteMaliyet,
        editRequests,
        reloadEditRequests,
        requestQuoteEditApproval,
        respondQuoteEditRequest,
        toast,
        toastIsError,
        showToast,
        getQuoteAttachments,
        setQuoteAttachments,
        pendingNewQuoteAttachments,
        addPendingNewQuoteAttachment,
        clearPendingNewQuoteAttachments,
        pendingAssistantQuote,
        setPendingAssistantQuote,
        pendingAlbertGenauItems,
        addPendingAlbertGenauItem,
        clearPendingAlbertGenauItems,
        albertDuzenle,
        setAlbertDuzenle,
        teamUnreadTotal,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
