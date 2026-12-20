import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { getThemeMode, theme } from '@/src/lib/theme';
import { useApp } from '@/src/state/AppContext';
import { useAuth } from '@/src/state/AuthContext';
import { api, LeadCompanyT, StaffMemberT } from '@/src/lib/api';
import { normalizePhoneForWhatsApp } from '@/src/lib/whatsapp';
import { useOrderedNames } from '@/src/lib/orderPrefs';
import { useLanguage, statusLabel, upper } from '@/src/lib/i18n';
import { BubbleButton, ChoiceChip, IconBadge, MotionInput, MotionScrollView, Reveal, ScreenHero, alpha, hashColor, mix, readableOn, themedStyles } from '@/src/components/motion';
import { tx } from '@/src/lib/metin';
import { yerelTarih } from '@/src/lib/quote-utils';

const DURUM_OPTIONS = ['Aranmadı', 'Arandı', 'Cevap Yok', 'Olumlu Dönüş', 'Olumsuz Dönüş', 'Kapandı'];
// Durum rozetindeki metin: zemin durum renginin soluk bir tonu oldugu icin
// koyu temada rengi beyaza dogru acilir, acik temada koyulastirilir.
function statusInk(c: string): string {
  return getThemeMode() === 'dark' ? mix(c, '#FFFFFF', 0.45) : mix(c, '#000000', 0.25);
}

const DURUM_COLORS: Record<string, string> = {
  'Aranmadı': '#94a3b8',
  'Arandı': '#3b82f6',
  'Cevap Yok': '#f59e0b',
  'Olumlu Dönüş': '#16a34a',
  'Olumsuz Dönüş': '#ef4444',
  'Kapandı': '#64748b',
};

// WhatsApp mesaj şablonları -- firma arama sırasında en çok kullanılan 4
// üslup. {sirket} kendi firma adımızla, {firma} aranan firmanın adıyla
// otomatik dolduruluyor; kullanıcı göndermeden önce metni serbestçe
// düzenleyebiliyor.
type WaTemplate = { id: string; label: string; text: (sirket: string, firma: string) => string };
const WHATSAPP_TEMPLATES: WaTemplate[] = [
  {
    id: 'samimi',
    label: 'Samimi',
    text: (sirket) =>
      tx('Merhaba, ben {0} adına yazıyorum 🙂 Projelerinizde değerlendirebileceğiniz bioklimatik pergola ve zip perde sistemlerimiz var. Kısa bir tanışma görüşmesi ayarlayabilir miyiz?', sirket),
  },
  {
    id: 'kisa',
    label: 'Kısa & Net',
    text: (sirket) =>
      tx('Merhaba, {0} - bioklimatik pergola ve zip perde üreticisiyiz. Projelerinizde değerlendirmek ister misiniz? İsterseniz katalog ve fiyat bilgisi gönderebilirim.', sirket),
  },
  {
    id: 'kurumsal',
    label: 'Kurumsal',
    text: (sirket) =>
      tx('Sayın Yetkili, {0} olarak bioklimatik pergola ve zip perde sistemleri üretimi ve satışı alanında hizmet vermekteyiz. Firmanızla olası iş birliği fırsatlarını değerlendirmek isteriz. Uygun bir zamanda bilgi vermekten memnuniyet duyarız.', sirket),
  },
  {
    id: 'ulasamadik',
    label: 'Ulaşamadık',
    text: (sirket) =>
      tx('Merhaba, {0} olarak sizi aramıştık ama ulaşamadık. Bioklimatik pergola ve zip perde sistemlerimizle ilgili kısa bilgi vermek isterim, müsait olduğunuzda dönüş yaparsanız seviniriz.', sirket),
  },
];

type Tab = 'bugun' | 'tumu' | 'talep';

export default function LeadsScreen() {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activeCompany, showToast } = useApp();

  const [tab, setTab] = useState<Tab>('bugun');
  // "Tüm Firmalar" içindeki üç grup (Aranacaklar/Cevap Vermeyenler/Arananlar)
  // hepsi alt alta dizilirse Aranacaklar uzun oldukça diğerleri ekranın çok
  // aşağısında kalıyordu -- bunun yerine küçük filtre çipleriyle tek seferde
  // sadece bir grup gösteriyoruz.
  const [tumuFilter, setTumuFilter] = useState<string>('Aranmadı');
  // Kanban pano görünümü -- "Liste" (durum filtre çipleri) ya da "Pano"
  // (6 sütun, her sütun bir durum, sütun başına fırsat tutarı toplamı).
  const [tumuView, setTumuView] = useState<'liste' | 'pano'>('liste');
  const [reorderingTabs, setReorderingTabs] = useState(false);
  const { order: tabOrder, moveLeft: moveTabLeft, moveRight: moveTabRight } = useOrderedNames(
    'leadsTabOrder_v1',
    ['bugun', 'tumu', 'talep']
  );
  const { user: me } = useAuth();
  const isStaffUser = !!me?.is_staff && me?.staff_role !== 'admin';
  const [loading, setLoading] = useState(false);
  const [todayLeads, setTodayLeads] = useState<LeadCompanyT[]>([]);
  const [allLeads, setAllLeads] = useState<LeadCompanyT[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMemberT[]>([]);
  const [dailyCount, setDailyCount] = useState('10');
  const [savingDaily, setSavingDaily] = useState(false);

  const [reqSektor, setReqSektor] = useState('');
  const [reqBolge, setReqBolge] = useState('');
  const [reqAciklama, setReqAciklama] = useState('');
  const [sendingReq, setSendingReq] = useState(false);

  const [notesFor, setNotesFor] = useState<LeadCompanyT | null>(null);
  const [noteText, setNoteText] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [noteFirsat, setNoteFirsat] = useState('');

  const [waLead, setWaLead] = useState<LeadCompanyT | null>(null);
  const [waTemplateId, setWaTemplateId] = useState(WHATSAPP_TEMPLATES[0].id);
  const [waText, setWaText] = useState('');

  // Kullanıcının kendi araştırdığı bir firmayı (Arkiv, Mimarlar Odası, Google
  // vb. üzerinden bulduğu) doğrudan kendi listesine ekleyebilmesi için basit
  // bir form -- "Yeni Talep" (admin'e sor) akışından bağımsız, admin onayı
  // gerekmez.
  const [addOpen, setAddOpen] = useState(false);
  const [addFirma, setAddFirma] = useState('');
  const [addBolge, setAddBolge] = useState('');
  const [addKategori, setAddKategori] = useState('');
  const [addTelefon, setAddTelefon] = useState('');
  const [addFirsat, setAddFirsat] = useState('');
  const [addSaving, setAddSaving] = useState(false);

  // Yönetici bir firmayı personele "ara, iletişime geç" notuyla atayabilsin
  // diye -- personel sadece adminse veya sahip değilse bu butonu göremez.
  const [assignFor, setAssignFor] = useState<LeadCompanyT | null>(null);
  const [assignStaffId, setAssignStaffId] = useState('');
  const [assignNote, setAssignNote] = useState(t('leads.s003'));
  const [assignSaving, setAssignSaving] = useState(false);

  const companyId = activeCompany?.id;

  const [autoTabDone, setAutoTabDone] = useState(false);

  const load = async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      const [today, all] = await Promise.all([
        api.listLeadsToday(companyId),
        api.listLeads(companyId),
      ]);
      setTodayLeads(today);
      setAllLeads(all);
      setDailyCount(String(activeCompany?.leadDailyCount || 10));
      // Personele atama yapabilmesi için ekip listesini sadece firma sahibi
      // (ya da admin rollü personel) yükler -- normal personel bu uca zaten
      // erişemiyor (403), o yüzden hiç denemiyoruz.
      if (!isStaffUser) {
        try {
          setStaffMembers(await api.listStaff(companyId));
        } catch {
          setStaffMembers([]);
        }
      }
      // İlk kez giren ve hiç firması olmayan kullanıcıyı doğrudan "Yeni Talep"
      // sekmesine yönlendir — boş bir liste görüp ne yapacağını anlayamamasın diye.
      if (!autoTabDone) {
        setAutoTabDone(true);
        if (all.length === 0) setTab('talep');
      }
    } catch (e: any) {
      showToast(t('leads.s017') + (e?.message || ''));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  const stats = useMemo(() => {
    const total = allLeads.length;
    const aranan = allLeads.filter((l) => l.durum !== 'Aranmadı').length;
    const olumlu = allLeads.filter((l) => l.durum === 'Olumlu Dönüş' || l.durum === 'Kapandı').length;
    const kapanan = allLeads.filter((l) => l.durum === 'Kapandı').length;
    return { total, aranan, olumlu, kapanan };
  }, [allLeads]);

  // Kanban pano özet kartları -- "açık" (kaybedilmemiş/kazanılmamış) fırsatlar
  // üzerinden hesaplanır. MyDijital Lead Radar'daki "Toplam açık aday / Açık
  // fırsat değeri / Kazanılan adaylar / Atanmamış açık aday" kartlarının
  // karşılığı -- tamamı burada, ekstra bir uca gitmeden, mevcut veriden
  // türetiliyor.
  const kanbanStats = useMemo(() => {
    const acikLeads = allLeads.filter((l) => l.durum !== 'Kapandı' && l.durum !== 'Olumsuz Dönüş');
    const toplamAcikAday = acikLeads.length;
    const acikFirsatDegeri = acikLeads.reduce((sum, l) => sum + (l.firsatTutari || 0), 0);
    const kazanilanAdaylar = allLeads.filter((l) => l.durum === 'Kapandı').length;
    const atanmamisAcikAday = acikLeads.filter((l) => !l.atananKullaniciId).length;
    return { toplamAcikAday, acikFirsatDegeri, kazanilanAdaylar, atanmamisAcikAday };
  }, [allLeads]);

  const money = (n: number) => (n || 0).toLocaleString('tr-TR', { maximumFractionDigits: 0 });

  // "Tüm Firmalar" sekmesinde yeni eklenen (özellikle yapay zekanın bulduğu)
  // firmalar en üste çıksın diye en yeni ilk sıralıyoruz -- eskiler kaybolmuyor,
  // sadece sırası değişiyor. Durum seçeneklerinin (Aranmadı/Arandı/Cevap Yok/
  // Olumlu Dönüş/Olumsuz Dönüş/Kapandı) her biri kendi grubunda, filtre
  // çipleriyle tek tek görülebiliyor -- uzun bir grup diğerlerini aşağıda
  // bırakmasın diye.
  const tumuGroups = useMemo(() => {
    const sorted = [...allLeads].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    const map: Record<string, LeadCompanyT[]> = {};
    DURUM_OPTIONS.forEach((d) => { map[d] = sorted.filter((l) => l.durum === d); });
    return map;
  }, [allLeads]);

  // Personel sadece kendisine yönetici tarafından atanan firmaları burada,
  // ayrı ve öne çıkan bir bölümde görür.
  const myAssignedLeads = useMemo(() => {
    if (!isStaffUser || !me?.user_id) return [];
    return allLeads.filter((l) => l.atananKullaniciId === me.user_id);
  }, [allLeads, isStaffUser, me?.user_id]);

  const staffLabelById = useMemo(() => {
    const map: Record<string, string> = {};
    staffMembers.forEach((s) => { if (s.type === 'active') map[s.id] = s.name || s.email; });
    return map;
  }, [staffMembers]);

  const updateStatus = async (lead: LeadCompanyT, durum: string) => {
    try {
      await api.updateLead(lead.id, { durum });
      await load();
    } catch (e: any) {
      showToast(tx('Hata: ') + (e?.message || ''));
    }
  };

  const removeLead = async (lead: LeadCompanyT) => {
    try {
      await api.deleteLead(lead.id);
      await load();
    } catch (e: any) {
      showToast(tx('Hata: ') + (e?.message || ''));
    }
  };

  // WhatsApp butonuna basınca artık doğrudan sabit tek bir mesajla açmıyoruz --
  // önce hangi üslupla yazılacağını (Samimi/Kısa&Net/Kurumsal/Ulaşamadık)
  // seçip, göndermeden önce metni düzenleyebileceğimiz bir pencere açılıyor.
  const openWhatsApp = (lead: LeadCompanyT) => {
    const cleaned = normalizePhoneForWhatsApp(lead.telefon || '');
    if (!cleaned) {
      showToast(t('leads.s009'));
      return;
    }
    const first = WHATSAPP_TEMPLATES[0];
    setWaLead(lead);
    setWaTemplateId(first.id);
    setWaText(first.text(activeCompany?.sirketAdi || t('leads.s010'), lead.firma));
  };

  const pickWaTemplate = (id: string) => {
    setWaTemplateId(id);
    const tpl = WHATSAPP_TEMPLATES.find((t) => t.id === id);
    if (tpl && waLead) setWaText(tpl.text(activeCompany?.sirketAdi || t('leads.s010'), waLead.firma));
  };

  const sendWaText = () => {
    if (!waLead) return;
    const cleaned = normalizePhoneForWhatsApp(waLead.telefon || '');
    if (!cleaned) {
      showToast(t('leads.s009'));
      return;
    }
    const url = `https://wa.me/${cleaned}?text=${encodeURIComponent(waText)}`;
    Linking.openURL(url).catch(() => showToast(t('leads.s018')));
    setWaLead(null);
  };

  const saveDailyCount = async () => {
    if (!companyId) return;
    const n = parseInt(dailyCount, 10);
    if (!n || n < 1) {
      showToast(t('leads.s019'));
      return;
    }
    setSavingDaily(true);
    try {
      await api.setLeadDailyCount(companyId, n);
      showToast(tx('Kaydedildi'));
      await load();
    } catch (e: any) {
      showToast(tx('Hata: ') + (e?.message || ''));
    } finally {
      setSavingDaily(false);
    }
  };

  // Admin'e talep düşürmüyoruz -- yapay zeka kendi içinde (web_search ile)
  // gerçek firmaları arayıp doğrudan kullanıcının listesine ekliyor. Arama
  // 10-40 saniye sürebilir, bu yüzden buton üstünde bekleme durumu gösteriyoruz.
  const submitRequest = async () => {
    if (!companyId) return;
    if (!reqSektor.trim()) {
      showToast(t('leads.s020'));
      return;
    }
    setSendingReq(true);
    try {
      const created = await api.aiFindLeads(companyId, reqSektor.trim(), reqBolge.trim(), reqAciklama.trim());
      setReqSektor('');
      setReqBolge('');
      setReqAciklama('');
      showToast(tx('{0} firma bulundu ve listene eklendi', created.length));
      setTab('tumu');
      await load();
    } catch (e: any) {
      const msg = e?.status === 404
        ? t('leads.s021')
        : t('leads.s022');
      showToast(msg);
    } finally {
      setSendingReq(false);
    }
  };

  const addLeadManual = async () => {
    if (!companyId) return;
    if (!addFirma.trim()) {
      showToast(t('leads.s023'));
      return;
    }
    setAddSaving(true);
    const firsatNum = Number((addFirsat || '0').replace(',', '.'));
    try {
      await api.createLead(companyId, {
        firma: addFirma.trim(),
        bolge: addBolge.trim(),
        kategori: addKategori.trim(),
        telefon: addTelefon.trim(),
        firsatTutari: isNaN(firsatNum) ? 0 : firsatNum,
      });
      setAddFirma(''); setAddBolge(''); setAddKategori(''); setAddTelefon(''); setAddFirsat('');
      setAddOpen(false);
      showToast(tx('Firma eklendi'));
      await load();
    } catch (e: any) {
      showToast(tx('Hata: ') + (e?.message || ''));
    } finally {
      setAddSaving(false);
    }
  };

  const openNotes = (lead: LeadCompanyT) => {
    setNotesFor(lead);
    setNoteText(lead.notlar || '');
    setReminderDate(lead.tekrarTarihi || '');
    setNoteFirsat(lead.firsatTutari ? String(lead.firsatTutari) : '');
  };

  const openAssign = (lead: LeadCompanyT) => {
    setAssignFor(lead);
    setAssignStaffId(lead.atananKullaniciId || '');
    setAssignNote(lead.atananNot || t('leads.s003'));
  };

  const saveAssign = async () => {
    if (!assignFor) return;
    if (!assignStaffId) {
      showToast(t('leads.s024'));
      return;
    }
    setAssignSaving(true);
    try {
      await api.updateLead(assignFor.id, { atananKullaniciId: assignStaffId, atananNot: assignNote });
      setAssignFor(null);
      showToast(t('leads.s025'));
      await load();
    } catch (e: any) {
      showToast(tx('Hata: ') + (e?.message || ''));
    } finally {
      setAssignSaving(false);
    }
  };

  const clearAssign = async () => {
    if (!assignFor) return;
    setAssignSaving(true);
    try {
      await api.updateLead(assignFor.id, { atananKullaniciId: '', atananNot: '' });
      setAssignFor(null);
      showToast(t('leads.s026'));
      await load();
    } catch (e: any) {
      showToast(tx('Hata: ') + (e?.message || ''));
    } finally {
      setAssignSaving(false);
    }
  };

  const isoDatePlusDays = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return yerelTarih(0, d);
  };

  const trDateShort = (iso: string) => {
    const m = (iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : iso;
  };

  const saveNote = async () => {
    if (!notesFor) return;
    const firsatNum = Number((noteFirsat || '0').replace(',', '.'));
    try {
      await api.updateLead(notesFor.id, { notlar: noteText, tekrarTarihi: reminderDate, firsatTutari: isNaN(firsatNum) ? 0 : firsatNum });
      setNotesFor(null);
      await load();
    } catch (e: any) {
      showToast(tx('Hata: ') + (e?.message || ''));
    }
  };

  // Kanban pano: sürükle-bırak yerine (RN'de web+mobil'de güvenilir çalışan
  // gesture kütüphanesi gerektirir), her kartta önceki/sonraki duruma tek
  // dokunuşla taşıma oku -- aynı "leadsTabOrder" sekme sıralamasında
  // kullanılan ok-butonlu taşıma deseninin (bkz. useOrderedNames) karşılığı.
  const moveKanbanCard = async (lead: LeadCompanyT, dir: -1 | 1) => {
    const idx = DURUM_OPTIONS.indexOf(lead.durum);
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= DURUM_OPTIONS.length) return;
    await updateStatus(lead, DURUM_OPTIONS[nextIdx]);
  };

  const callLead = (lead: LeadCompanyT) => {
    const raw = (lead.telefon || '').replace(/[^0-9+]/g, '');
    if (!raw) {
      showToast(t('leads.s027'));
      return;
    }
    Linking.openURL(`tel:${raw}`).catch(() => showToast(t('leads.s028')));
  };

  if (!activeCompany) {
    return (
      <SafeAreaView style={s.container} edges={['top']}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} style={s.headerBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
          </TouchableOpacity>
          <Text style={s.headerTitle}>{t('leads.s011')}</Text>
          <View style={s.headerBtn} />
        </View>
        <View style={s.empty}><Text style={s.emptyText}>{t('leads.s029')}</Text></View>
      </SafeAreaView>
    );
  }

  // Bulunan firma kartı.
  //
  // Önceki düzen: sağda dikey dizilmiş dört ikon butonu, altta beş ayrı
  // renkte durum cipi yan yana. Hem yer israfıydı hem de hangi firmanın
  // hangi durumda olduğu bir bakışta okunmuyordu. Yeni düzen tek bir
  // hikâye anlatıyor: kim (avatar + ad + durum rozeti), nasıl ulaşılır
  // (telefon/site), sırada ne var (durum seçimi), ne yapabilirim (eylem
  // çubuğu).
  const renderLeadRow = (lead: LeadCompanyT) => {
    const assignedToMe = isStaffUser && !!me?.user_id && lead.atananKullaniciId === me.user_id;
    const tone = DURUM_COLORS[lead.durum] || theme.colors.textMuted;
    const letter = ((lead.firma || '?').trim().charAt(0) || '?').toUpperCase();
    const meta = [lead.bolge, lead.kategori].filter(Boolean).join(' · ');
    const site = lead.website ? lead.website.replace(/^https?:\/\//i, '') : '';
    return (
    <View key={lead.id} style={[s.leadCard, assignedToMe && s.leadCardAssigned]} testID={`lead-${lead.id}`}>
      <View style={[s.leadStripe, { backgroundColor: tone }]} />

      {/* Kim */}
      <View style={s.leadHead}>
        <View style={[s.leadAvatar, { backgroundColor: hashColor(lead.firma || lead.id) }]}>
          <Text style={[s.leadAvatarText, { color: readableOn(hashColor(lead.firma || lead.id)) }]}>{letter}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.leadName} numberOfLines={1}>{lead.firma}</Text>
          {meta ? <Text style={s.leadMeta} numberOfLines={1}>{meta}</Text> : null}
        </View>
        <View style={[s.leadStatus, { backgroundColor: alpha(tone, 0.16), borderColor: alpha(tone, 0.5) }]}>
          <View style={[s.leadStatusDot, { backgroundColor: tone }]} />
          <Text style={[s.leadStatusText, { color: statusInk(tone) }]} numberOfLines={1}>{statusLabel(lang, lead.durum)}</Text>
        </View>
      </View>

      {/* Nasıl ulaşılır */}
      <View style={s.leadContacts}>
        {lead.telefon ? (
          <TouchableOpacity style={s.contactChip} onPress={() => callLead(lead)} testID={`lead-call-${lead.id}`}>
            <Ionicons name="call" size={13} color={theme.colors.primary} />
            <Text style={s.contactChipText} numberOfLines={1}>{lead.telefon}</Text>
          </TouchableOpacity>
        ) : (
          <View style={[s.contactChip, s.contactChipEmpty]}>
            <Ionicons name="call-outline" size={13} color={theme.colors.textMuted} />
            <Text style={s.contactChipEmptyText}>{t('leads.s032')}</Text>
          </View>
        )}
        {!!lead.website && (
          <TouchableOpacity
            style={s.contactChip}
            onPress={() => {
              const url = /^https?:\/\//i.test(lead.website) ? lead.website : `https://${lead.website}`;
              Linking.openURL(url).catch(() => showToast(t('leads.s033')));
            }}
          >
            <Ionicons name="globe-outline" size={13} color={theme.colors.primary} />
            <Text style={s.contactChipText} numberOfLines={1}>{site}</Text>
          </TouchableOpacity>
        )}
        {!!lead.email && (
          <TouchableOpacity style={s.contactChip} onPress={() => Linking.openURL(`mailto:${lead.email}`).catch(() => showToast(t('leads.s034')))}>
            <Ionicons name="mail-outline" size={13} color={theme.colors.primary} />
            <Text style={s.contactChipText} numberOfLines={1}>{lead.email}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Sırada ne var -- yalnızca seçili durum dolu, digerleri sakin */}
      <View style={s.durumRow}>
        {DURUM_OPTIONS.map((d) => {
          const on = lead.durum === d;
          const dc = DURUM_COLORS[d] || theme.colors.textMuted;
          return (
            <TouchableOpacity
              key={d}
              style={[s.durumChip, on && { backgroundColor: dc, borderColor: dc }]}
              onPress={() => updateStatus(lead, d)}
            >
              <Text style={[s.durumChipText, on ? { color: readableOn(dc) } : null]} numberOfLines={1}>
                {statusLabel(lang, d)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {!!lead.tekrarTarihi && (
        <View style={s.reminderBadge}>
          <Ionicons name="alarm-outline" size={12} color={theme.colors.goldText} />
          <Text style={s.reminderBadgeText}>{t('leads.s035')}{trDateShort(lead.tekrarTarihi)}</Text>
        </View>
      )}
      {!!lead.atananKullaniciId && !isStaffUser && (
        <View style={s.assignBadge}>
          <Ionicons name="person-outline" size={12} color={theme.colors.blueText} />
          <Text style={s.assignBadgeText}>{staffLabelById[lead.atananKullaniciId] || tx('Personel')}: {lead.atananNot || t('leads.s003')}</Text>
        </View>
      )}
      {assignedToMe && (
        <View style={[s.assignBadge, { backgroundColor: theme.colors.goldSoft }]}>
          <Ionicons name="notifications-outline" size={12} color={theme.colors.goldText} />
          <Text style={[s.assignBadgeText, { color: theme.colors.goldText }]}>{t('leads.s037')}{lead.atananNot || t('leads.s003')}</Text>
        </View>
      )}
      {!!lead.notlar && (
        <View style={s.leadNoteRow}>
          <Ionicons name="document-text-outline" size={12} color={theme.colors.textMuted} />
          <Text style={s.leadNote} numberOfLines={2}>{lead.notlar}</Text>
        </View>
      )}

      {/* Ne yapabilirim */}
      <View style={s.leadActions}>
        <TouchableOpacity style={s.actBtn} onPress={() => openWhatsApp(lead)}>
          <Ionicons name="logo-whatsapp" size={15} color={theme.colors.greenText} />
          <Text style={[s.actBtnText, { color: theme.colors.greenText }]}>WhatsApp</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.actBtn} onPress={() => openNotes(lead)} testID={`lead-notes-${lead.id}`}>
          <Ionicons name="create-outline" size={15} color={theme.colors.primary} />
          <Text style={s.actBtnText}>{tx('Not')}</Text>
        </TouchableOpacity>
        {!isStaffUser && (
          <TouchableOpacity style={s.actBtn} onPress={() => openAssign(lead)} testID={`lead-assign-${lead.id}`}>
            <Ionicons name="person-add-outline" size={15} color={theme.colors.blueText} />
            <Text style={[s.actBtnText, { color: theme.colors.blueText }]}>{tx('Ata')}</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={s.actBtnIcon} onPress={() => removeLead(lead)}>
          <Ionicons name="trash-outline" size={15} color={theme.colors.red} />
        </TouchableOpacity>
      </View>
    </View>
    );
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.headerBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>{t('leads.s011')}</Text>
        <View style={s.headerBtn} />
      </View>
      <View style={s.divider} />

      <MotionScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <ScreenHero
          icon="search"
          title={t('leads.s011')}
          color={theme.colors.modules.lead}
          stats={[
            { label: t('leads.s039'), value: stats.total },
            { label: t('leads.s040'), value: stats.aranan },
            { label: t('leads.s041'), value: stats.olumlu, tone: '#6EE7B7' },
            { label: t('leads.s042'), value: stats.kapanan, tone: '#A5B4FC' },
          ]}
        />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: reorderingTabs ? 4 : 0 }}>
          <View style={[s.tabRow, { marginBottom: 0, flex: 1 }]}>
            {tabOrder.map((tName, idx) => {
              const labelMap: Record<string, string> = {
                bugun: `${t('leads.tabBugun')} (${todayLeads.length})`,
                tumu: `${t('leads.tabTumu')} (${allLeads.length})`,
                talep: t('leads.tabYeniTalep'),
              };
              const tabKey = tName as Tab;
              return (
                <View key={tabKey} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                  <ChoiceChip
                    label={labelMap[tabKey]}
                    selected={tab === tabKey}
                    color={theme.colors.modules.lead}
                    onPress={() => (reorderingTabs ? undefined : setTab(tabKey))}
                    testID={`lead-tab-${tabKey}`}
                  />
                  {reorderingTabs && (
                    <View style={{ flexDirection: 'row', gap: 2 }}>
                      <TouchableOpacity
                        style={[s.tabReorderBtn, idx === 0 && s.tabReorderBtnDisabled]}
                        disabled={idx === 0}
                        onPress={() => moveTabLeft(tName)}
                        testID={`lead-tab-move-left-${tabKey}`}
                      >
                        <Ionicons name="chevron-back" size={14} color={theme.colors.text} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[s.tabReorderBtn, idx === tabOrder.length - 1 && s.tabReorderBtnDisabled]}
                        disabled={idx === tabOrder.length - 1}
                        onPress={() => moveTabRight(tName)}
                        testID={`lead-tab-move-right-${tabKey}`}
                      >
                        <Ionicons name="chevron-forward" size={14} color={theme.colors.text} />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
          <TouchableOpacity
            style={[s.tabReorderToggle, reorderingTabs && s.tabReorderToggleActive]}
            onPress={() => setReorderingTabs((v) => !v)}
            testID="lead-tabs-reorder-toggle"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="swap-horizontal" size={16} color={reorderingTabs ? '#fff' : theme.colors.textMuted} />
          </TouchableOpacity>
        </View>
        {reorderingTabs && (
          <Text style={[s.helperTinyMuted, { marginBottom: 10 }]}>{t('leads.s043')}</Text>
        )}

        {loading && <ActivityIndicator style={{ marginVertical: 20 }} color={theme.colors.primary} />}

        {!loading && tab === 'bugun' && (
          <>
            <View style={s.dailyBox}>
              <Text style={s.dailyLabel}>{t('leads.s044')}</Text>
              <MotionInput
                style={s.dailyInput}
                value={dailyCount}
                onChangeText={setDailyCount}
                keyboardType="number-pad"
                testID="lead-daily-count-input"
              />
              <TouchableOpacity style={s.dailySaveBtn} onPress={saveDailyCount} disabled={savingDaily}>
                <Text style={s.dailySaveBtnText}>{savingDaily ? '...' : t('common.save')}</Text>
              </TouchableOpacity>
            </View>
            <Text style={s.helperTinyMuted}>
              {t('leads.s045')}</Text>
            {todayLeads.length === 0 ? (
              <View style={s.emptyBox}>
                <Ionicons name="checkmark-done-circle-outline" size={26} color={theme.colors.textMuted} />
                <Text style={s.emptyTextBox}>{t('leads.s046')}</Text>
                <TouchableOpacity style={s.ctaTalepBtn} onPress={() => setTab('talep')} testID="lead-empty-cta-talep">
                  <Ionicons name="add-circle" size={16} color="#fff" />
                  <Text style={s.ctaTalepBtnText}>{t('leads.s006')}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              todayLeads.map(renderLeadRow)
            )}
          </>
        )}

        {!loading && tab === 'tumu' && (
          <>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <TouchableOpacity style={[s.addManualBtn, { flex: 1, marginBottom: 0 }]} onPress={() => setAddOpen(true)} testID="lead-add-manual-open">
                <Ionicons name="add-circle-outline" size={16} color={theme.colors.primary} />
                <Text style={s.addManualBtnText}>{t('leads.s047')}</Text>
              </TouchableOpacity>
              <View style={s.viewToggleWrap}>
                <TouchableOpacity
                  style={[s.viewToggleBtn, tumuView === 'liste' && s.viewToggleBtnActive]}
                  onPress={() => setTumuView('liste')}
                  testID="lead-view-liste"
                >
                  <Ionicons name="list" size={15} color={tumuView === 'liste' ? '#fff' : theme.colors.textMuted} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.viewToggleBtn, tumuView === 'pano' && s.viewToggleBtnActive]}
                  onPress={() => setTumuView('pano')}
                  testID="lead-view-pano"
                >
                  <Ionicons name="grid" size={15} color={tumuView === 'pano' ? '#fff' : theme.colors.textMuted} />
                </TouchableOpacity>
              </View>
            </View>
            {allLeads.length === 0 ? (
              <View style={s.emptyBox}>
                <Ionicons name="business-outline" size={26} color={theme.colors.textMuted} />
                <Text style={s.emptyTextBox}>{t('leads.s048')}</Text>
                <TouchableOpacity style={s.ctaTalepBtn} onPress={() => setTab('talep')} testID="lead-empty-cta-talep-2">
                  <Ionicons name="add-circle" size={16} color="#fff" />
                  <Text style={s.ctaTalepBtnText}>{t('leads.s006')}</Text>
                </TouchableOpacity>
              </View>
            ) : tumuView === 'pano' ? (
              <>
                <View style={s.statGrid}>
                  <View style={s.statCard}><Text style={s.statValue}>{kanbanStats.toplamAcikAday}</Text><Text style={s.statLabel}>{tx('TOPLAM AÇIK ADAY')}</Text></View>
                  <View style={s.statCard}><Text style={s.statValue}>₺{money(kanbanStats.acikFirsatDegeri)}</Text><Text style={s.statLabel}>{tx('AÇIK FIRSAT DEĞERİ')}</Text></View>
                  <View style={s.statCard}><Text style={s.statValue}>{kanbanStats.kazanilanAdaylar}</Text><Text style={s.statLabel}>{tx('KAZANILAN ADAYLAR')}</Text></View>
                  <View style={s.statCard}><Text style={s.statValue}>{kanbanStats.atanmamisAcikAday}</Text><Text style={s.statLabel}>{tx('ATANMAMIŞ AÇIK ADAY')}</Text></View>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 8 }}>
                  {DURUM_OPTIONS.map((d) => {
                    const items = tumuGroups[d] || [];
                    const colToplam = items.reduce((sum, l) => sum + (l.firsatTutari || 0), 0);
                    return (
                      <View key={d} style={s.kanbanCol}>
                        <View style={[s.kanbanColHeader, { borderColor: DURUM_COLORS[d] }]}>
                          <Text style={[s.kanbanColTitle, { color: DURUM_COLORS[d] }]} numberOfLines={1}>{upper(statusLabel(lang, d))}</Text>
                          <Text style={s.kanbanColCount}>{items.length}</Text>
                        </View>
                        <Text style={s.kanbanColSummary}>
                          {tx('{0} kayıt', items.length)}{colToplam > 0 ? ` · ₺${money(colToplam)}` : ''}
                        </Text>
                        {items.length === 0 ? (
                          <Text style={s.kanbanEmpty}>—</Text>
                        ) : (
                          items.map((lead, li) => {
                            const idx = DURUM_OPTIONS.indexOf(lead.durum);
                            return (
                              <Reveal key={lead.id} index={li} variant="up" distance={16}>
                              <View style={s.kanbanCard} testID={`kanban-card-${lead.id}`}>
                                <TouchableOpacity onPress={() => openNotes(lead)}>
                                  <View style={s.kanbanCardTopRow}>
                                    <Text style={s.kanbanCardTitle} numberOfLines={1}>{lead.firma}</Text>
                                    <View style={[s.kanbanCardBadge, { borderColor: DURUM_COLORS[d] }]}>
                                      <View style={[s.kanbanCardBadgeDot, { backgroundColor: DURUM_COLORS[d] }]} />
                                      <Text style={[s.kanbanCardBadgeText, { color: DURUM_COLORS[d] }]} numberOfLines={1}>{statusLabel(lang, d)}</Text>
                                    </View>
                                  </View>
                                  <View style={s.kanbanCardMetaRow}>
                                    <Text style={s.kanbanCardAssigned} numberOfLines={1}>
                                      {lead.atananKullaniciId ? (staffLabelById[lead.atananKullaniciId] || tx('Personel')) : tx('Atanmadı')}
                                    </Text>
                                    {!!lead.firsatTutari && <Text style={s.kanbanCardAmount}>₺{money(lead.firsatTutari)}</Text>}
                                  </View>
                                </TouchableOpacity>
                                <View style={s.kanbanCardMoveRow}>
                                  <TouchableOpacity
                                    style={[s.kanbanMoveBtn, idx === 0 && s.kanbanMoveBtnDisabled]}
                                    disabled={idx === 0}
                                    onPress={() => moveKanbanCard(lead, -1)}
                                    testID={`kanban-move-left-${lead.id}`}
                                  >
                                    <Ionicons name="chevron-back" size={13} color={theme.colors.text} />
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    style={[s.kanbanMoveBtn, idx === DURUM_OPTIONS.length - 1 && s.kanbanMoveBtnDisabled]}
                                    disabled={idx === DURUM_OPTIONS.length - 1}
                                    onPress={() => moveKanbanCard(lead, 1)}
                                    testID={`kanban-move-right-${lead.id}`}
                                  >
                                    <Ionicons name="chevron-forward" size={13} color={theme.colors.text} />
                                  </TouchableOpacity>
                                </View>
                              </View>
                              </Reveal>
                            );
                          })
                        )}
                      </View>
                    );
                  })}
                </ScrollView>
              </>
            ) : (
              <>
                {myAssignedLeads.length > 0 && (
                  <View style={{ marginBottom: 16 }}>
                    <View style={s.assignSectionHeader}>
                      <Ionicons name="notifications" size={14} color="#b45309" />
                      <Text style={s.assignSectionTitle}>{upper(t('leads.s049'))}{myAssignedLeads.length})</Text>
                    </View>
                    {myAssignedLeads.map(renderLeadRow)}
                  </View>
                )}
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
                  {DURUM_OPTIONS.map((d) => (
                    <TouchableOpacity
                      key={d}
                      style={[s.tumuFilterChip, { borderColor: DURUM_COLORS[d] }, tumuFilter === d && { backgroundColor: DURUM_COLORS[d] }]}
                      onPress={() => setTumuFilter(d)}
                      testID={`lead-filter-${d}`}
                    >
                      <Text style={[s.tumuFilterChipText, { color: tumuFilter === d ? '#fff' : DURUM_COLORS[d] }]}>{statusLabel(lang, d)} ({tumuGroups[d]?.length || 0})</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {(tumuGroups[tumuFilter] || []).length === 0 ? (
                  <Text style={s.helperTinyMuted}>{t('leads.s051')}</Text>
                ) : (
                  (tumuGroups[tumuFilter] || []).map(renderLeadRow)
                )}
              </>
            )}
          </>
        )}

        {!loading && tab === 'talep' && (
          <Reveal variant="up" distance={18}>
          <View style={s.requestCard}>
            <Text style={s.sectionTitle}>{upper(t('leads.s006'))}</Text>
            <Text style={s.helperTinyMuted}>
              {t('leads.s052')}</Text>
            <MotionInput
              style={s.input}
              placeholder={t('leads.s053')}
              placeholderTextColor="#94a3b8"
              value={reqSektor}
              onChangeText={setReqSektor}
              testID="lead-req-sektor"
            />
            <MotionInput
              style={s.input}
              placeholder={t('leads.s054')}
              placeholderTextColor="#94a3b8"
              value={reqBolge}
              onChangeText={setReqBolge}
              testID="lead-req-bolge"
            />
            <MotionInput
              style={[s.input, { minHeight: 70, textAlignVertical: 'top' }]}
              placeholder={t('leads.s055')}
              placeholderTextColor="#94a3b8"
              multiline
              value={reqAciklama}
              onChangeText={setReqAciklama}
              testID="lead-req-aciklama"
            />
            <TouchableOpacity style={[s.submitBtn, sendingReq && { opacity: 0.7 }]} onPress={submitRequest} disabled={sendingReq} testID="lead-req-submit">
              {sendingReq ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="sparkles" size={16} color="#fff" />
              )}
              <Text style={s.submitBtnText}>{sendingReq ? t('leads.s056') : t('leads.findBtn')}</Text>
            </TouchableOpacity>
          </View>
          </Reveal>
        )}
      </MotionScrollView>

      <Modal visible={!!notesFor} transparent animationType="fade" onRequestClose={() => setNotesFor(null)}>
        <View style={s.modalOverlay}>
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>{notesFor?.firma} {t('leads.s057')}</Text>
            <MotionInput
              style={[s.input, { minHeight: 90, textAlignVertical: 'top' }]}
              multiline
              value={noteText}
              onChangeText={setNoteText}
              placeholder={t('leads.s058')}
              placeholderTextColor="#94a3b8"
              autoFocus
            />
            <Text style={s.modalSubLabel}>{tx('Fırsat Tutarı (₺)')}</Text>
            <MotionInput
              style={s.input}
              placeholder="0"
              placeholderTextColor="#94a3b8"
              value={noteFirsat}
              onChangeText={setNoteFirsat}
              keyboardType={Platform.OS === 'web' ? 'default' : 'decimal-pad'}
              testID="lead-note-firsat"
            />
            <Text style={s.modalSubLabel}>{t('leads.s059')}</Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
              <TouchableOpacity style={s.reminderPreset} onPress={() => setReminderDate(isoDatePlusDays(1))}>
                <Text style={s.reminderPresetText}>{t('leads.s060')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.reminderPreset} onPress={() => setReminderDate(isoDatePlusDays(3))}>
                <Text style={s.reminderPresetText}>{t('leads.s061')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.reminderPreset} onPress={() => setReminderDate(isoDatePlusDays(7))}>
                <Text style={s.reminderPresetText}>{t('leads.s062')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.reminderPreset} onPress={() => setReminderDate(isoDatePlusDays(30))}>
                <Text style={s.reminderPresetText}>{t('leads.s063')}</Text>
              </TouchableOpacity>
              {!!reminderDate && (
                <TouchableOpacity style={[s.reminderPreset, { backgroundColor: theme.colors.redSoft, borderColor: '#fecaca' }]} onPress={() => setReminderDate('')}>
                  <Text style={[s.reminderPresetText, { color: theme.colors.redText }]}>{t('leads.s064')}</Text>
                </TouchableOpacity>
              )}
            </View>
            {!!reminderDate && (
              <Text style={s.reminderChosenText}>{t('leads.s065')}{trDateShort(reminderDate)} {t('leads.s066')}</Text>
            )}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <TouchableOpacity style={[s.modalBtn, { backgroundColor: theme.colors.surfaceSoft }]} onPress={() => setNotesFor(null)}>
                <Text style={[s.modalBtnText, { color: theme.colors.text }]}>{t('leads.s004')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.modalBtn, { backgroundColor: theme.colors.primary }]} onPress={saveNote}>
                <Text style={[s.modalBtnText, { color: '#fff' }]}>{t('leads.s067')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!waLead} transparent animationType="fade" onRequestClose={() => setWaLead(null)}>
        <View style={s.modalOverlay}>
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>{waLead?.firma} {t('leads.s068')}</Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
              {WHATSAPP_TEMPLATES.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[s.waTemplateChip, waTemplateId === t.id && s.waTemplateChipActive]}
                  onPress={() => pickWaTemplate(t.id)}
                  testID={`wa-template-${t.id}`}
                >
                  <Text style={[s.waTemplateChipText, waTemplateId === t.id && s.waTemplateChipTextActive]}>{tx(t.label)}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={s.modalSubLabel}>{t('leads.s069')}</Text>
            <MotionInput
              style={[s.input, { minHeight: 110, textAlignVertical: 'top' }]}
              multiline
              value={waText}
              onChangeText={setWaText}
              placeholder={t('leads.s070')}
              placeholderTextColor="#94a3b8"
            />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <TouchableOpacity style={[s.modalBtn, { backgroundColor: theme.colors.surfaceSoft }]} onPress={() => setWaLead(null)}>
                <Text style={[s.modalBtnText, { color: theme.colors.text }]}>{t('leads.s004')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.modalBtn, { backgroundColor: '#16a34a', flexDirection: 'row', gap: 6 }]} onPress={sendWaText} testID="wa-send-btn">
                <Ionicons name="logo-whatsapp" size={15} color="#fff" />
                <Text style={[s.modalBtnText, { color: '#fff' }]}>{t('leads.s071')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={addOpen} transparent animationType="fade" onRequestClose={() => setAddOpen(false)}>
        <View style={s.modalOverlay}>
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>{t('leads.s072')}</Text>
            <MotionInput
              style={s.input}
              placeholder={t('leads.s073')}
              placeholderTextColor="#94a3b8"
              value={addFirma}
              onChangeText={setAddFirma}
              autoFocus
              testID="lead-add-firma"
            />
            <MotionInput
              style={s.input}
              placeholder={t('leads.s074')}
              placeholderTextColor="#94a3b8"
              value={addBolge}
              onChangeText={setAddBolge}
              testID="lead-add-bolge"
            />
            <MotionInput
              style={s.input}
              placeholder={t('leads.s075')}
              placeholderTextColor="#94a3b8"
              value={addKategori}
              onChangeText={setAddKategori}
              testID="lead-add-kategori"
            />
            <MotionInput
              style={s.input}
              placeholder={t('leads.s076')}
              placeholderTextColor="#94a3b8"
              value={addTelefon}
              onChangeText={setAddTelefon}
              keyboardType="phone-pad"
              testID="lead-add-telefon"
            />
            <MotionInput
              style={s.input}
              placeholder={tx('Fırsat Tutarı (₺, opsiyonel)')}
              placeholderTextColor="#94a3b8"
              value={addFirsat}
              onChangeText={setAddFirsat}
              keyboardType={Platform.OS === 'web' ? 'default' : 'decimal-pad'}
              testID="lead-add-firsat"
            />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <TouchableOpacity style={[s.modalBtn, { backgroundColor: theme.colors.surfaceSoft }]} onPress={() => setAddOpen(false)}>
                <Text style={[s.modalBtnText, { color: theme.colors.text }]}>{t('leads.s004')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.modalBtn, { backgroundColor: theme.colors.primary }]} onPress={addLeadManual} disabled={addSaving} testID="lead-add-save">
                <Text style={[s.modalBtnText, { color: '#fff' }]}>{addSaving ? '...' : tx('Ekle')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!assignFor} transparent animationType="fade" onRequestClose={() => setAssignFor(null)}>
        <View style={s.modalOverlay}>
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>{assignFor?.firma} {t('leads.s077')}</Text>
            {staffMembers.filter((m) => m.type === 'active').length === 0 ? (
              <Text style={s.helperTinyMuted}>{t('leads.s078')}</Text>
            ) : (
              <>
                <Text style={s.modalSubLabel}>{t('leads.s079')}</Text>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 6, marginBottom: 10 }}>
                  {staffMembers.filter((m) => m.type === 'active').map((m) => (
                    <TouchableOpacity
                      key={m.id}
                      style={[s.waTemplateChip, assignStaffId === m.id && s.waTemplateChipActive]}
                      onPress={() => setAssignStaffId(m.id)}
                    >
                      <Text style={[s.waTemplateChipText, assignStaffId === m.id && s.waTemplateChipTextActive]}>{m.name || m.email}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <MotionInput
                  style={[s.input, { minHeight: 60, textAlignVertical: 'top' }]}
                  multiline
                  value={assignNote}
                  onChangeText={setAssignNote}
                  placeholder={t('leads.s080')}
                  placeholderTextColor="#94a3b8"
                />
              </>
            )}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <TouchableOpacity style={[s.modalBtn, { backgroundColor: theme.colors.surfaceSoft }]} onPress={() => setAssignFor(null)}>
                <Text style={[s.modalBtnText, { color: theme.colors.text }]}>{t('leads.s004')}</Text>
              </TouchableOpacity>
              {!!assignFor?.atananKullaniciId && (
                <TouchableOpacity style={[s.modalBtn, { backgroundColor: theme.colors.redSoft }]} onPress={clearAssign} disabled={assignSaving}>
                  <Text style={[s.modalBtnText, { color: theme.colors.redText }]}>{t('leads.s081')}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={[s.modalBtn, { backgroundColor: theme.colors.primary }]} onPress={saveAssign} disabled={assignSaving}>
                <Text style={[s.modalBtnText, { color: '#fff' }]}>{assignSaving ? '...' : tx('Ata')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: theme.colors.textMuted },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: theme.colors.bg },
  headerBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '800', color: theme.colors.text, letterSpacing: 0.1 },
  divider: { height: 1, backgroundColor: theme.colors.line },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  statCard: { flexBasis: '48%', flexGrow: 1, backgroundColor: theme.colors.surface, borderRadius: 14, borderWidth: 1, borderColor: theme.colors.line, padding: 14, ...theme.shadow.sm },
  statValue: { fontSize: 22, fontWeight: '900', color: theme.colors.text },
  statLabel: { fontSize: 10.5, fontWeight: '800', color: theme.colors.textMuted, marginTop: 4, letterSpacing: 0.3 },
  tabRow: { flexDirection: 'row', gap: 6, marginBottom: 14, flexWrap: 'wrap' },
  tabBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: theme.colors.surfaceSoft },
  tabReorderToggle: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surfaceSoft },
  tabReorderToggleActive: { backgroundColor: theme.colors.primary },
  tabReorderBtn: { width: 22, height: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surfaceSoft, borderRadius: 6 },
  tabReorderBtnDisabled: { opacity: 0.3 },
  tabBtnActive: { backgroundColor: theme.colors.primary },
  tabText: { fontSize: 11.5, fontWeight: '800', color: theme.colors.textMuted },
  tabTextActive: { color: '#fff' },
  dailyBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.colors.surfaceSoft, borderRadius: 10, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: theme.colors.line },
  dailyLabel: { flex: 1, fontSize: 12, fontWeight: '700', color: theme.colors.text },
  dailyInput: { width: 56, height: 36, borderRadius: 8, borderWidth: 1, borderColor: theme.colors.line, textAlign: 'center', backgroundColor: theme.colors.surface, color: theme.colors.text, fontSize: 13 },
  dailySaveBtn: { backgroundColor: theme.colors.primary, paddingHorizontal: 12, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  dailySaveBtnText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  helperTinyMuted: { fontSize: 11, color: theme.colors.textMuted, marginBottom: 14, lineHeight: 15 },
  sectionTitle: { fontSize: 12.5, fontWeight: '900', color: theme.colors.text, letterSpacing: 0.4, marginBottom: 10 },
  requestCard: {
    backgroundColor: theme.colors.surface, borderRadius: 18, borderWidth: 1, borderColor: theme.colors.line,
    padding: 16, marginTop: 14, ...theme.shadow.sm,
  },
  tumuFilterChip: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: theme.colors.surface, borderWidth: 1 },
  tumuFilterChipText: { fontSize: 11, fontWeight: '800' },
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 30, gap: 8 },
  emptyTextBox: { color: theme.colors.textMuted, fontSize: 12.5, textAlign: 'center', paddingHorizontal: 20 },
  ctaTalepBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.colors.primary, borderRadius: 10, paddingHorizontal: 16, height: 40, marginTop: 12 },
  ctaTalepBtnText: { color: '#fff', fontWeight: '800', fontSize: 12.5 },
  addManualBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: theme.colors.primary, borderRadius: 10, height: 40, marginBottom: 12, backgroundColor: theme.colors.surface },
  addManualBtnText: { color: theme.colors.primary, fontWeight: '800', fontSize: 12.5 },
  leadCard: {
    backgroundColor: theme.colors.surface, borderRadius: 16, borderWidth: 1,
    borderColor: theme.colors.line, paddingVertical: 13, paddingLeft: 16, paddingRight: 13,
    marginBottom: 12, overflow: 'hidden', ...theme.shadow.sm,
  },
  // Sol kenardaki ince serit karti duruma gore renklendirir: listede
  // gozle tarayinca hangi firmanin hangi asamada oldugu hemen secilir.
  leadStripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  leadHead: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  leadAvatar: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  leadAvatarText: { fontSize: 15, fontWeight: '900' },
  leadMeta: { fontSize: 11, color: theme.colors.textMuted, marginTop: 2 },
  leadStatus: {
    flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1,
    borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, maxWidth: 122,
  },
  leadStatusDot: { width: 6, height: 6, borderRadius: 3 },
  leadStatusText: { fontSize: 10.5, fontWeight: '800' },
  leadContacts: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 11 },
  contactChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.colors.primarySoft,
    borderWidth: 1, borderColor: theme.colors.primaryBorder, borderRadius: 9,
    paddingHorizontal: 9, paddingVertical: 6, maxWidth: '100%',
  },
  contactChipText: { fontSize: 12, fontWeight: '700', color: theme.colors.primary, flexShrink: 1 },
  contactChipEmpty: { backgroundColor: theme.colors.surfaceSoft, borderColor: theme.colors.line },
  contactChipEmptyText: { fontSize: 12, fontWeight: '600', color: theme.colors.textMuted },
  durumRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  leadActions: {
    flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12,
    borderTopWidth: 1, borderTopColor: theme.colors.line, paddingTop: 11,
  },
  actBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, flex: 1,
    backgroundColor: theme.colors.surfaceSoft, borderWidth: 1, borderColor: theme.colors.line,
    borderRadius: 10, paddingVertical: 9, paddingHorizontal: 6, minHeight: 36,
  },
  actBtnIcon: {
    width: 38, minHeight: 36, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.colors.redSoft, borderWidth: 1, borderColor: theme.colors.line, borderRadius: 10,
  },
  actBtnText: { fontSize: 11.5, fontWeight: '800', color: theme.colors.primary },
  leadCardAssigned: { borderColor: '#f59e0b', borderWidth: 1.5, backgroundColor: theme.colors.goldSoft },
  assignBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: theme.colors.primarySoft, alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginTop: 6 },
  assignBadgeText: { fontSize: 10.5, fontWeight: '800', color: theme.colors.primaryDark },
  assignSectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  assignSectionTitle: { fontSize: 12.5, fontWeight: '900', color: theme.colors.goldDark, letterSpacing: 0.4 },
  leadName: { fontSize: 13.5, fontWeight: '800', color: theme.colors.text },
  leadSub: { fontSize: 11.5, color: theme.colors.textMuted, marginTop: 2 },
  leadNoteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 5, marginTop: 6 },
  leadNote: { flex: 1, fontSize: 11, color: theme.colors.textMuted, fontStyle: 'italic', lineHeight: 15 },
  durumChip: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, borderWidth: 1,
    borderColor: theme.colors.line, backgroundColor: theme.colors.surfaceSoft,
  },
  durumChipText: { fontSize: 10.5, fontWeight: '700', color: theme.colors.textMuted },
  iconBtn: { width: 30, height: 30, borderRadius: 8, backgroundColor: theme.colors.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  waBtn: { width: 30, height: 30, borderRadius: 8, backgroundColor: theme.colors.greenSoft, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, borderColor: theme.colors.line, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: theme.colors.text, backgroundColor: theme.colors.surface, marginBottom: 10 },
  submitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: theme.colors.primary, borderRadius: 12, height: 46, marginTop: 4 },
  submitBtnText: { color: '#fff', fontWeight: '800', fontSize: 13.5 },
  reqCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.line, padding: 10, marginBottom: 8, gap: 8 },
  reqSektor: { fontSize: 12.5, fontWeight: '800', color: theme.colors.text },
  reqAciklama: { fontSize: 11, color: theme.colors.textMuted, marginTop: 2 },
  reqDurum: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  reqDurumPending: { backgroundColor: theme.colors.goldSoft },
  reqDurumDone: { backgroundColor: theme.colors.greenSoft },
  reqDurumText: { fontSize: 10.5, fontWeight: '800' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(8,11,20,0.58)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modalBox: { width: '100%', maxWidth: 420, backgroundColor: theme.colors.surface, borderRadius: 22, borderWidth: 1, borderColor: theme.colors.line, padding: 20, boxShadow: '0 24px 60px rgba(2,6,23,0.4)' },
  modalTitle: { fontSize: 14, fontWeight: '800', color: theme.colors.text, marginBottom: 12 },
  modalBtn: { flex: 1, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { fontSize: 13, fontWeight: '800' },
  tagPill: { backgroundColor: theme.colors.surfaceSoft, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  tagPillText: { fontSize: 10, fontWeight: '700', color: theme.colors.textMuted },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  phoneRowText: { fontSize: 12.5, fontWeight: '800', color: theme.colors.primary, textDecorationLine: 'underline' },
  reminderBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: theme.colors.goldSoft, alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginTop: 8 },
  reminderBadgeText: { fontSize: 10.5, fontWeight: '800', color: theme.colors.goldDark },
  modalSubLabel: { fontSize: 11.5, fontWeight: '700', color: theme.colors.textMuted, marginTop: 2 },
  waTemplateChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.surfaceSoft },
  waTemplateChipActive: { backgroundColor: '#16a34a', borderColor: '#16a34a' },
  waTemplateChipText: { fontSize: 11.5, fontWeight: '800', color: theme.colors.text },
  waTemplateChipTextActive: { color: '#fff' },
  reminderPreset: { borderWidth: 1, borderColor: theme.colors.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: theme.colors.surfaceSoft },
  reminderPresetText: { fontSize: 11, fontWeight: '700', color: theme.colors.text },
  reminderChosenText: { fontSize: 10.5, color: theme.colors.textMuted, marginTop: 8, lineHeight: 15 },
  viewToggleWrap: { flexDirection: 'row', gap: 4, backgroundColor: theme.colors.surfaceSoft, borderRadius: 10, padding: 3 },
  viewToggleBtn: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  viewToggleBtnActive: { backgroundColor: theme.colors.primary },
  // Kanban pano -- MyDijital OS'un /crm/leads panosundan alınan referansla
  // hizalanmış görsel dil: sütun ve kart aynı koyu yüzey tonunu paylaşır,
  // aradaki fark ince kenarlık ve gölgeyle verilir; başlık altında
  // "N kayıt · ₺toplam" özet satırı, kart üzerinde durum rozeti (nokta +
  // etiket) ve alt satırda atanan kişi/₺tutar ayrımı bulunur.
  kanbanCol: { width: 220, backgroundColor: theme.colors.surfaceSoft, borderRadius: 14, borderWidth: 1, borderColor: theme.colors.line, padding: 10 },
  kanbanColHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8, marginBottom: 2, borderBottomWidth: 2 },
  kanbanColTitle: { fontSize: 11.5, fontWeight: '900', flex: 1, letterSpacing: 0.4 },
  kanbanColCount: { fontSize: 10.5, fontWeight: '800', color: theme.colors.text, backgroundColor: theme.colors.surface, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
  kanbanColSummary: { fontSize: 10.5, color: theme.colors.textMuted, fontWeight: '700', marginBottom: 10 },
  kanbanEmpty: { fontSize: 11, color: theme.colors.textMuted, textAlign: 'center', paddingVertical: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.colors.line, borderRadius: 10 },
  kanbanCard: { backgroundColor: theme.colors.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.line, padding: 10, marginBottom: 8, ...theme.shadow.sm },
  kanbanCardTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  kanbanCardTitle: { fontSize: 12.5, fontWeight: '800', color: theme.colors.text, flex: 1 },
  kanbanCardBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  kanbanCardBadgeDot: { width: 6, height: 6, borderRadius: 3 },
  kanbanCardBadgeText: { fontSize: 9.5, fontWeight: '800' },
  kanbanCardMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: theme.colors.line },
  kanbanCardAssigned: { fontSize: 10, fontWeight: '700', color: theme.colors.textMuted, flex: 1 },
  kanbanCardAmount: { fontSize: 12, fontWeight: '900', color: theme.colors.text },
  kanbanCardMoveRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  kanbanMoveBtn: { width: 28, height: 24, borderRadius: 7, backgroundColor: theme.colors.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  kanbanMoveBtnDisabled: { opacity: 0.25 },
}));
