import React, { useEffect, useMemo, useState } from 'react';
// redeploy trigger
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useSegments } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import SayfaZemin from '@/src/components/asistan-figur/SayfaZemin';
import { theme } from '@/src/lib/theme';
import { useApp } from '@/src/state/AppContext';
import { CustomerT, ManualReminderT, QuoteT, ServiceT } from '@/src/lib/api';
import { normalizePhoneForWhatsApp, openWhatsAppChat } from '@/src/lib/whatsapp';
import { useLanguage, upper } from '@/src/lib/i18n';
import TopHeader from '@/src/components/TopHeader';
import AutoReminders from '@/src/components/AutoReminders';
import { BeamRow, IconBadge, MotionInput, MotionScrollView, Reveal, ScreenHero, SoftIcon, TracingBeam, themedStyles } from '@/src/components/motion';
import { tx } from '@/src/lib/metin';
import { yerelTarih } from '@/src/lib/quote-utils';

const HIDDEN_KEY = 'hiddenReminders';

// Days remaining until an ISO ("YYYY-MM-DD") date. Negative = already passed.
function daysUntil(iso: string): number | null {
  if (!iso) return null;
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function trDate(iso: string): string {
  const m = (iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : iso || '-';
}

function urgency(t: (k: string) => string, days: number) {
  if (days < 0) return { bg: theme.colors.redSoft, border: theme.colors.red, text: theme.colors.redText, label: tx('{0} gün önce doldu', Math.abs(days)) };
  if (days === 0) return { bg: theme.colors.redSoft, border: theme.colors.red, text: theme.colors.redText, label: t('remindersPage.s001') };
  if (days <= 7) return { bg: theme.colors.goldSoft, border: theme.colors.goldBorder, text: theme.colors.goldDark, label: tx('{0} gün kaldı', days) };
  return { bg: theme.colors.primarySoft, border: theme.colors.primaryBorder, text: theme.colors.primaryDark, label: tx('{0} gün kaldı', days) };
}

export default function RemindersScreen() {
  const sekmede = (useSegments()[0] as string) === '(tabs)';
  const { t } = useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { services, quotes, campaigns, customers, activeCompany, reminders, createReminder, updateReminder, deleteReminder } = useApp();
  const [showAdd, setShowAdd] = useState(false);
  const [editingReminder, setEditingReminder] = useState<ManualReminderT | null>(null);
  const [formBaslik, setFormBaslik] = useState('');
  const [formNotu, setFormNotu] = useState('');
  const [formTarih, setFormTarih] = useState(() => yerelTarih());
  const [savingReminder, setSavingReminder] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(HIDDEN_KEY);
        if (raw) setHidden(new Set(JSON.parse(raw)));
      } catch {}
      setLoaded(true);
    })();
  }, []);

  const hide = (key: string) => {
    setHidden((prev) => {
      const next = new Set(prev);
      next.add(key);
      AsyncStorage.setItem(HIDDEN_KEY, JSON.stringify(Array.from(next))).catch(() => {});
      return next;
    });
  };

  const garantiList = useMemo(() => {
    return services
      .map((s) => ({ s, days: daysUntil(s.garantiBitis) }))
      .filter((x): x is { s: ServiceT; days: number } => x.days !== null && x.days <= 30)
      .filter((x) => !hidden.has(`g-${x.s.id}`))
      .sort((a, b) => a.days - b.days);
  }, [services, hidden]);

  const bakimList = useMemo(() => {
    return services
      .map((s) => ({ s, days: daysUntil(s.bakimTarihi) }))
      .filter((x): x is { s: ServiceT; days: number } => x.days !== null && x.days <= 30)
      .filter((x) => !hidden.has(`b-${x.s.id}`))
      .sort((a, b) => a.days - b.days);
  }, [services, hidden]);

  const teklifList = useMemo(() => {
    return quotes
      .filter((q) => q.durum === 'Beklemede' || q.durum === 'Görüldü')
      .map((q) => ({ q, days: daysUntil(q.gecerlilik) }))
      .filter((x): x is { q: QuoteT; days: number } => x.days !== null && x.days <= 7)
      .filter((x) => !hidden.has(`t-${x.q.id}`))
      .sort((a, b) => a.days - b.days);
  }, [quotes, hidden]);

  const audienceCustomers = useMemo(
    () => customers.filter((c) => (c.telefon || '').trim().length > 0),
    [customers]
  );

  const kampanyaList = useMemo(() => {
    return campaigns
      .map((camp) => {
        const sends = camp.sends || {};
        const sentCount = Object.values(sends).filter((v) => v.sent).length;
        const total = audienceCustomers.length;
        const remaining = Math.max(0, total - sentCount);
        return { camp, sentCount, total, remaining };
      })
      .filter((x) => x.remaining > 0)
      .filter((x) => !hidden.has(`k-${x.camp.id}`))
      .sort((a, b) => (b.camp.createdAt || '').localeCompare(a.camp.createdAt || ''));
  }, [campaigns, audienceCustomers, hidden]);

  const manualList = useMemo(() => {
    return reminders
      .filter((r) => !r.tamamlandi)
      .map((r) => ({ r, days: daysUntil(r.tarih) ?? 9999 }))
      .sort((a, b) => a.days - b.days);
  }, [reminders]);

  const totalCount = garantiList.length + bakimList.length + teklifList.length + kampanyaList.length + manualList.length;

  const openAdd = () => {
    setEditingReminder(null);
    setFormBaslik('');
    setFormNotu('');
    setFormTarih(yerelTarih());
    setShowAdd(true);
  };
  const openEdit = (r: ManualReminderT) => {
    setEditingReminder(r);
    setFormBaslik(r.baslik);
    setFormNotu(r.notu);
    setFormTarih(r.tarih);
    setShowAdd(true);
  };
  const saveManualReminder = async () => {
    if (!formBaslik.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(formTarih.trim())) return;
    setSavingReminder(true);
    try {
      if (editingReminder) {
        await updateReminder(editingReminder.id, { baslik: formBaslik.trim(), notu: formNotu, tarih: formTarih.trim() });
      } else {
        await createReminder({ baslik: formBaslik.trim(), notu: formNotu, tarih: formTarih.trim() });
      }
      setShowAdd(false);
    } finally {
      setSavingReminder(false);
    }
  };
  const removeManualReminder = async (id: string) => {
    await deleteReminder(id);
    setShowAdd(false);
  };

  const sirketAdi = activeCompany?.sirketAdi || '';

  // Sekme olarak açılınca zemini sekme yerleşimi çizer.
  return (
    <SafeAreaView style={s.container} edges={['top']}>
      {!sekmede && <SayfaZemin />}
      {/* Diğer ana tab ekranlarıyla (Panel/Teklif/Geçmiş vb.) tutarlı olsun diye
          burada da TopHeader kullanılıyor -- hamburger menüsü (mobil/dar web'de
          yan açılır-kapanır NavDrawer'ı açar) ve firma seçici/avatar bu sayede
          Hatırlatmalar'da da görünür. Eskiden burası kendi özel geri-tuşlu
          başlığını çiziyordu, bu yüzden hamburger hiç yoktu. */}
      <TopHeader title={t('remindersPage.s003')} />
      <View style={s.actionsRow}>
        <TouchableOpacity onPress={openAdd} style={s.actionBtn} testID="reminders-add-btn">
          <Ionicons name="add-circle-outline" size={18} color={theme.colors.primary} />
          <Text style={s.actionBtnText}>{tx('Hatırlatıcı Ekle')}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push('/(tabs)/calendar' as any)} style={s.actionBtn} testID="reminders-open-calendar">
          <Ionicons name="calendar-outline" size={17} color={theme.colors.primary} />
          <Text style={s.actionBtnText}>{tx('Takvim')}</Text>
        </TouchableOpacity>
      </View>
      <View style={s.divider} />

      <MotionScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
        progressColors={[theme.colors.modules.hatirlatma, theme.colors.gold, '#EC4899']}
      >
        <ScreenHero
          icon="notifications"
          title={t('remindersPage.s003')}
          subtitle={sirketAdi}
          color={theme.colors.modules.hatirlatma}
          stats={[
            { label: t('remindersPage.s005'), value: manualList.length },
            { label: t('remindersPage.s007'), value: garantiList.length },
            { label: t('remindersPage.s009'), value: bakimList.length },
            { label: t('remindersPage.s012'), value: teklifList.length },
          ]}
        />
        <AutoReminders />
        {loaded && totalCount === 0 ? (
          <View style={s.emptyBox}>
            <Ionicons name="checkmark-circle-outline" size={28} color={theme.colors.textMuted} />
            <Text style={s.emptyTextBox}>{t('remindersPage.s004')}</Text>
          </View>
        ) : null}

        {/* Manuel not / hatırlatıcılar -- kullanıcının kendi eklediği */}
        <SectionHeader icon="bookmark-outline" title={t('remindersPage.s005')} count={manualList.length} color={theme.colors.gold} />
        {manualList.length === 0 ? (
          <EmptyLine text={t('remindersPage.s006')} />
        ) : (
          manualList.map(({ r, days }) => (
            <ReminderRow
              key={r.id}
              icon="bookmark"
              category={tx('Not')}
              categoryColor={theme.colors.gold}
              title={r.baslik}
              sub={`${trDate(r.tarih)}${r.notu ? ' · ' + r.notu : ''}`}
              badge={urgency(t, days)}
              label={days === 9999 ? '' : urgency(t, days).label}
              onPress={() => openEdit(r)}
              onHide={() => removeManualReminder(r.id)}
            />
          ))
        )}

        {/* Garanti bitiş tarihleri */}
        <SectionHeader icon="shield-checkmark-outline" title={t('remindersPage.s007')} count={garantiList.length} color={theme.colors.modules.gecmis} />
        {garantiList.length === 0 ? (
          <EmptyLine text={t('remindersPage.s008')} />
        ) : (
          garantiList.map(({ s: svc, days }) => (
            <ReminderRow
              key={svc.id}
              icon="shield-checkmark"
              category="Garanti"
              categoryColor={theme.colors.modules.gecmis}
              title={svc.baslik}
              sub={`${svc.musFirma || svc.musYetkili || '-'} · ${trDate(svc.garantiBitis)}`}
              badge={urgency(t, days)}
              label={urgency(t, days).label}
              onPress={() => router.push({ pathname: '/service-add', params: { id: svc.id } } as any)}
              phone={svc.musTelefon}
              waMessage={tx('Merhaba {0},\n\n{1} için garanti süreniz {2} tarihinde sona eriyor. Bilgi almak isterseniz bize ulaşabilirsiniz.\n\nİyi çalışmalar dileriz,\n{3}', svc.musYetkili || svc.musFirma || '', svc.baslik, trDate(svc.garantiBitis), sirketAdi)}
              onHide={() => hide(`g-${svc.id}`)}
            />
          ))
        )}

        {/* Bakım tarihleri */}
        <SectionHeader icon="build-outline" title={t('remindersPage.s009')} count={bakimList.length} color={theme.colors.modules.servis} />
        {bakimList.length === 0 ? (
          <EmptyLine text={t('remindersPage.s010')} />
        ) : (
          bakimList.map(({ s: svc, days }) => (
            <ReminderRow
              key={svc.id}
              icon="build"
              category={t('remindersPage.s011')}
              categoryColor={theme.colors.modules.servis}
              title={svc.baslik}
              sub={`${svc.musFirma || svc.musYetkili || '-'} · ${trDate(svc.bakimTarihi)}`}
              badge={urgency(t, days)}
              label={urgency(t, days).label}
              onPress={() => router.push({ pathname: '/service-add', params: { id: svc.id } } as any)}
              phone={svc.musTelefon}
              waMessage={tx('Merhaba {0},\n\n{1} için bakım tarihiniz {2}. Randevu oluşturmak isterseniz bize ulaşabilirsiniz.\n\nİyi çalışmalar dileriz,\n{3}', svc.musYetkili || svc.musFirma || '', svc.baslik, trDate(svc.bakimTarihi), sirketAdi)}
              onHide={() => hide(`b-${svc.id}`)}
            />
          ))
        )}

        {/* Teklif geçerlilik süresi dolanlar */}
        <SectionHeader icon="document-text-outline" title={t('remindersPage.s012')} count={teklifList.length} color={theme.colors.modules.teklif} />
        {teklifList.length === 0 ? (
          <EmptyLine text={t('remindersPage.s013')} />
        ) : (
          teklifList.map(({ q, days }) => (
            <ReminderRow
              key={q.id}
              icon="document-text"
              category={tx('Teklif')}
              categoryColor={theme.colors.modules.teklif}
              title={`${q.teklifNo} · ${q.musFirma}`}
              sub={tx('Geçerlilik: {0}', trDate(q.gecerlilik))}
              badge={urgency(t, days)}
              label={urgency(t, days).label}
              onPress={() => router.push({ pathname: '/(tabs)/teklif', params: { quoteId: q.id } } as any)}
              phone={q.musTelefon}
              waMessage={tx('Merhaba {0},\n\n{1} numaralı teklifinizin geçerlilik süresi {2} tarihinde sona eriyor. Teklifi onaylamak veya güncellemek isterseniz bize ulaşabilirsiniz.\n\nİyi çalışmalar dileriz,\n{3}', q.musYetkili || q.musFirma || '', q.teklifNo, trDate(q.gecerlilik), sirketAdi)}
              onHide={() => hide(`t-${q.id}`)}
            />
          ))
        )}

        {/* Kampanya gönderim durumu */}
        <SectionHeader icon="megaphone-outline" title={t('remindersPage.s014')} count={kampanyaList.length} color={theme.colors.modules.kampanya} />
        {kampanyaList.length === 0 ? (
          <EmptyLine text={t('remindersPage.s015')} />
        ) : (
          kampanyaList.map(({ camp, sentCount, total, remaining }) => (
            <ReminderRow
              key={camp.id}
              icon="megaphone"
              category="Kampanya"
              categoryColor={theme.colors.modules.kampanya}
              title={camp.baslik}
              sub={tx('{0}/{1} gönderildi', sentCount, total)}
              badge={{ bg: theme.colors.goldSoft, border: theme.colors.goldBorder, text: theme.colors.goldDark }}
              label={tx('{0} kaldı', remaining)}
              onPress={() => router.push({ pathname: '/campaign-detail', params: { id: camp.id } } as any)}
              onHide={() => hide(`k-${camp.id}`)}
            />
          ))
        )}
      </MotionScrollView>

      {/* Manuel not/hatırlatıcı ekleme-düzenleme modalı */}
      <Modal visible={showAdd} transparent animationType="fade" onRequestClose={() => setShowAdd(false)}>
        <TouchableOpacity style={s.modalOverlay} activeOpacity={1} onPress={() => setShowAdd(false)}>
          <TouchableOpacity activeOpacity={1} style={s.modalCard} onPress={() => {}}>
            <Text style={s.modalTitle}>{editingReminder ? t('remindersPage.s016') : t('remindersPage.s017')}</Text>
            <Text style={s.modalLabel}>{upper(t('remindersPage.s018'))}</Text>
            <MotionInput style={s.modalInput} value={formBaslik} onChangeText={setFormBaslik} placeholder={t('remindersPage.s019')} placeholderTextColor="#94a3b8" testID="manual-reminder-baslik" />
            <Text style={s.modalLabel}>{upper(t('remindersPage.s020'))}</Text>
            <MotionInput style={s.modalInput} value={formTarih} onChangeText={setFormTarih} placeholder="2026-09-01" placeholderTextColor="#94a3b8" testID="manual-reminder-tarih" />
            <Text style={s.modalLabel}>{upper(t('remindersPage.s022'))}</Text>
            <MotionInput style={[s.modalInput, { minHeight: 70, textAlignVertical: 'top' }]} value={formNotu} onChangeText={setFormNotu} placeholder={t('remindersPage.s023')} placeholderTextColor="#94a3b8" multiline testID="manual-reminder-notu" />
            <View style={s.modalBtnRow}>
              {editingReminder && (
                <TouchableOpacity style={s.modalDeleteBtn} onPress={() => removeManualReminder(editingReminder.id)} testID="manual-reminder-delete">
                  <Ionicons name="trash-outline" size={16} color={theme.colors.red} />
                </TouchableOpacity>
              )}
              <TouchableOpacity style={s.modalCancelBtn} onPress={() => setShowAdd(false)}>
                <Text style={s.modalCancelText}>{t('remindersPage.s024')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.modalSaveBtn} onPress={saveManualReminder} disabled={savingReminder} testID="manual-reminder-save">
                <Text style={s.modalSaveText}>{savingReminder ? tx('Kaydediliyor...') : tx('Kaydet')}</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

function SectionHeader({ icon, title, count, color }: { icon: any; title: string; count: number; color: string }) {
  return (
    <View style={s.sectionHdr}>
      <SoftIcon icon={icon} color={color} size={26} iconSize={14} />
      <Text style={s.sectionTitle}>{upper(title)}</Text>
      {count > 0 ? (
        <View style={[s.countPill, { backgroundColor: color }]}><Text style={s.countPillText}>{count}</Text></View>
      ) : null}
    </View>
  );
}

function EmptyLine({ text }: { text: string }) {
  return (
    <View style={s.emptyLineBox}>
      <Text style={s.emptyLineText}>{text}</Text>
    </View>
  );
}

function ReminderRow({
  icon,
  category,
  categoryColor,
  title,
  sub,
  badge,
  label,
  onPress,
  phone,
  waMessage,
  onHide,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  category: string;
  categoryColor: string;
  title: string;
  sub: string;
  badge: { bg: string; border: string; text: string };
  label: string;
  onPress: () => void;
  phone?: string;
  waMessage?: string;
  onHide: () => void;
}) {
  const { t } = useLanguage();
  const cleanedPhone = normalizePhoneForWhatsApp(phone || '');
  return (
    <View style={s.row}>
      <View style={[s.rowStripe, { backgroundColor: badge.text }]} />
      <TouchableOpacity style={s.rowTop} onPress={onPress} activeOpacity={0.85}>
        <IconBadge icon={icon} color={categoryColor} size={36} motion="pop" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={s.rowTitleRow}>
            <Text style={s.rowTitle} numberOfLines={1}>{title}</Text>
            <View style={[s.categoryPill, { backgroundColor: categoryColor + '22' }]}>
              <Text style={[s.categoryPillText, { color: categoryColor }]}>{category}</Text>
            </View>
          </View>
          <Text style={s.rowSub} numberOfLines={1}>{sub}</Text>
        </View>
        {label ? (
          <View style={[s.badge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
            <Text style={[s.badgeText, { color: badge.text }]}>{label}</Text>
          </View>
        ) : null}
      </TouchableOpacity>
      <View style={s.rowActions}>
        {cleanedPhone ? (
          <TouchableOpacity
            style={s.waBtn}
            onPress={() => openWhatsAppChat(phone || '', waMessage || '')}
            activeOpacity={0.85}
          >
            <Ionicons name="logo-whatsapp" size={13} color="#fff" />
            <Text style={s.waBtnText}>{t('remindersPage.s025')}</Text>
          </TouchableOpacity>
        ) : (
          <View />
        )}
        <TouchableOpacity style={s.hideBtn} onPress={onHide} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} activeOpacity={0.7}>
          <Ionicons name="checkmark" size={12} color={theme.colors.textMuted} />
          <Text style={s.hideBtnText}>{t('remindersPage.s026')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(8,11,20,0.58)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalCard: { width: '100%', maxWidth: 420, backgroundColor: theme.colors.surface, borderRadius: 22, borderWidth: 1, borderColor: theme.colors.line, padding: 20, boxShadow: '0 24px 60px rgba(2,6,23,0.4)' },
  modalTitle: { fontSize: 15, fontWeight: '900', color: theme.colors.text, marginBottom: 14 },
  modalLabel: { fontSize: 10.5, fontWeight: '800', color: theme.colors.textSoft, marginBottom: 4, letterSpacing: 0.4, },
  modalInput: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.lineDark, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: theme.colors.text, marginBottom: 12 },
  modalBtnRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  modalDeleteBtn: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.redSoft },
  modalCancelBtn: { flex: 1, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surfaceSoft },
  modalCancelText: { fontSize: 13, fontWeight: '800', color: theme.colors.text },
  modalSaveBtn: { flex: 1.4, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primary },
  modalSaveText: { fontSize: 13, fontWeight: '800', color: '#fff' },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: theme.colors.surface },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.colors.primarySoft, borderWidth: 1, borderColor: theme.colors.primaryBorder, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  actionBtnText: { fontSize: 12.5, fontWeight: '800', color: theme.colors.primary },
  divider: { height: 1, backgroundColor: theme.colors.line },
  emptyBox: { backgroundColor: theme.colors.surface, borderWidth: 1.5, borderStyle: 'dashed', borderColor: theme.colors.lineDark, borderRadius: 14, padding: 26, alignItems: 'center', gap: 8, marginBottom: 20 },
  emptyTextBox: { fontSize: 12.5, color: theme.colors.textMuted, textAlign: 'center' },
  sectionHdr: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18, marginBottom: 10 },
  sectionTitle: { fontSize: 12.5, fontWeight: '900', color: theme.colors.text, letterSpacing: 0.4, flex: 1 },
  countPill: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  countPillText: { fontSize: 11, fontWeight: '900', color: '#fff' },
  emptyLineBox: { paddingVertical: 10 },
  emptyLineText: { fontSize: 12, color: theme.colors.textMuted, fontStyle: 'italic' },

  row: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 11,
    paddingTop: 13,
    borderWidth: 1,
    borderColor: theme.colors.line,
    marginBottom: 10,
    overflow: 'hidden',
    ...theme.shadow.sm,
  },
  rowStripe: { position: 'absolute', top: 0, left: 0, right: 0, height: 3 },
  rowTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 8 },
  categoryPill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  categoryPillText: { fontSize: 9.5, fontWeight: '900', color: '#fff' },
  rowTitle: { fontSize: 13, fontWeight: '800', color: theme.colors.text },
  rowSub: { fontSize: 11, color: theme.colors.textMuted, marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 10, borderWidth: 1 },
  badgeText: { fontSize: 10.5, fontWeight: '800' },

  rowActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: theme.colors.line, paddingTop: 8 },
  waBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: theme.colors.navyDark, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  waBtnText: { fontSize: 11.5, fontWeight: '800', color: '#fff' },
  hideBtn: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  hideBtnText: { fontSize: 11.5, fontWeight: '700', color: theme.colors.textMuted },
}));
