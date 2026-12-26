// Teklif belgesinin (PDF'in beş şablonu ve teknik çizim sayfaları) dili.
// Şablonlar Türkçe yazılıdır; Türkçe dışında üretilen HTML'deki SABİT etiketler
// burada çevrilir. Kullanıcının yazdığı metinlere (ürün, not, adres) dokunulmaz:
// yalnız listedeki bir etikete birebir eşit olan metin değişir.
import { etkinDil } from './metin';

type Dil = 'en' | 'de' | 'it';

const ETIKET = `
Teklif Formu|Quotation|Angebot|Preventivo
Teklif|Quotation|Angebot|Preventivo
Teklif No|Quote No.|Angebots-Nr.|Preventivo n.
Teklif No:|Quote No.:|Angebots-Nr.:|Preventivo n.:
No|No.|Nr.|N.
Tarih|Date|Datum|Data
Geçerlilik Tarihi|Valid until|Gültig bis|Valido fino al
Müşteri Bilgileri|Customer|Kunde|Cliente
Müşteri|Customer|Kunde|Cliente
Müşteri &amp; Sipariş Bilgileri|Customer &amp; order details|Kunden- und Auftragsdaten|Cliente e ordine
Sipariş Bilgileri|Order details|Auftragsdaten|Dati ordine
Firma|Company|Firma|Azienda
Müşteri Adı|Contact|Ansprechpartner|Referente
Yetkili|Contact|Ansprechpartner|Referente
Telefon|Phone|Telefon|Telefono
Adres|Address|Adresse|Indirizzo
Proje Adı|Project|Projekt|Progetto
Proje|Project|Projekt|Progetto
Nakliye|Delivery terms|Lieferung|Trasporto
Dahil|Included|Inklusive|Incluso
Hariç|Not included|Nicht enthalten|Escluso
Para Birimi|Currency|Währung|Valuta
Ödeme Şekli|Payment terms|Zahlungsbedingungen|Pagamento
Menşei|Origin|Herkunft|Origine
Türkiye|Türkiye|Türkei|Turchia
Teslim|Delivery time|Lieferzeit|Consegna
S.No|No.|Pos.|N.
Sistem / Hizmet|Item / service|System / Leistung|Sistema / servizio
Açıklama|Description|Beschreibung|Descrizione
Adet|Qty|Menge|Q.tà
Miktar|Qty|Menge|Q.tà
Birim Fiyat|Unit price|Einzelpreis|Prezzo unitario
Fiyat|Price|Preis|Prezzo
Toplam Fiyat|Total|Gesamtpreis|Totale
Tutar|Amount|Betrag|Importo
Toplam|Total|Summe|Totale
Kalem yok|No items|Keine Positionen|Nessuna voce
Ölçü ve özellikleri dikkatli kontrol ediniz. Olası hatalardan firmamız sorumlu değildir.|Please check the measurements and specifications carefully. We are not liable for errors not reported.|Bitte prüfen Sie Maße und Ausführung sorgfältig. Für nicht gemeldete Fehler übernehmen wir keine Haftung.|Verificare con attenzione misure e caratteristiche. Non rispondiamo di errori non segnalati.
Özel Notlar &amp; Satış Detayları|Notes &amp; terms|Hinweise und Bedingungen|Note e condizioni
Özel Notlar|Notes|Hinweise|Note
Ara Toplam|Subtotal|Zwischensumme|Subtotale
Genel Toplam|Grand total|Gesamtbetrag|Totale
Genel Toplam (KDV Dahil)|Grand total (incl. VAT)|Gesamtbetrag (inkl. MwSt.)|Totale (IVA inclusa)
KDV Dahil|incl. VAT|inkl. MwSt.|IVA inclusa
Onay / İmza :|Approval / signature:|Bestätigung / Unterschrift:|Approvazione / firma:
Banka Bilgileri|Bank details|Bankverbindung|Coordinate bancarie
Tüm banka masrafları ve transfer ücretleri alıcıya aittir.|All bank and transfer charges are paid by the buyer.|Alle Bank- und Überweisungsgebühren trägt der Käufer.|Tutte le spese bancarie e di bonifico sono a carico dell'acquirente.
İletişim|Contact|Kontakt|Contatti
Bu teklif Anında Teklif uygulaması ile hazırlanmıştır.|This quotation was created with Anında Teklif.|Dieses Angebot wurde mit Anında Teklif erstellt.|Questo preventivo è stato creato con Anında Teklif.
Kalem|Item|Position|Voce
Ölçek|Scale|Maßstab|Scala
Ölçeksiz · ölçüler mm|Not to scale · dimensions in mm|Ohne Maßstab · Maße in mm|Non in scala · misure in mm
Pafta|Sheet|Blatt|Tavola
Ön tasarım · imalat çizimi değildir|Preliminary design · not a production drawing|Vorentwurf · keine Fertigungszeichnung|Progetto preliminare · non è un disegno esecutivo
Yerinde görünüm|On-site view|Ansicht vor Ort|Vista sul posto
Görünüm|View|Ansicht|Vista
3B Tasarım|3D design|3D-Entwurf|Progetto 3D
Kat planı|Floor plan|Grundriss|Pianta
Ön cephe|Front view|Vorderansicht|Prospetto frontale
Yan cephe|Side view|Seitenansicht|Prospetto laterale
Teknik bilgiler|Technical data|Technische Daten|Dati tecnici
Teknik çizim|Technical drawing|Technische Zeichnung|Disegno tecnico
Ölçü, kesit, ankraj ve cam seçimi yerinde ölçü ve statik kontrol sonrası kesinleşir.|Dimensions, profiles, anchoring and glazing are confirmed after site measurement and a structural check.|Maße, Profile, Verankerung und Verglasung werden nach Aufmaß und statischer Prüfung festgelegt.|Misure, profili, ancoraggi e vetri si confermano dopo il rilievo e la verifica statica.
Mahal|Location|Ort|Locale
Firma onayı|Company approval|Freigabe Firma|Approvazione azienda
Müşteri onayı|Customer approval|Freigabe Kunde|Approvazione cliente
Havale/EFT açıklamasına teklif numarasını yazınız:|Please quote the offer number as the transfer reference:|Bitte geben Sie die Angebotsnummer als Verwendungszweck an:|Indicare il numero dell'offerta nella causale del bonifico:
Ödeme bilgileri|Payment details|Zahlungsinformationen|Dati di pagamento
Teklifimizi değerlendirdiğiniz için teşekkür ederiz.|Thank you for considering our offer.|Vielen Dank, dass Sie unser Angebot prüfen.|Grazie per aver preso in considerazione la nostra offerta.
`;
const SIRA: Record<Dil, number> = { en: 1, de: 2, it: 3 };
const kucuk = (s: string) => s.replace(/&amp;/g, '&').toLocaleLowerCase('tr').replace(/dikkatli|dikkatlı/g, 'dikkatli');
const TABLO = new Map(ETIKET.trim().split('\n').map((l) => { const p = l.split('|'); return [kucuk(p[0]), p] as const; }));

function etiket(metin: string, dil: Dil): string | null {
  const p = TABLO.get(kucuk(metin));
  if (!p) return null;
  const c = p[SIRA[dil]];
  // Kaynak BÜYÜK harfse karşılığı da büyük yazılır ("&amp;" bozulmadan).
  return metin.length > 2 && metin === metin.toLocaleUpperCase('tr').replace(/&AMP;/g, '&amp;') ? c.toLocaleUpperCase(dil).replace(/&AMP;/g, '&amp;') : c;
}

// Değer taşıyan etiketler: yalnız etiket kısmı çevrilir.
function kalip(m: string, dil: Dil): string {
  const buyuk = (a: string, b: string) => (a === a.toLocaleUpperCase('tr') ? b.toLocaleUpperCase(dil) : b);
  const yuzde = (n: string) => (dil === 'de' ? `${n} %` : `${dil === 'en' ? n.replace(',', '.') : n}%`);
  const sec = (en: string, de: string, it: string) => ({ en, de, it }[dil]);
  return m
    .replace(/^(KDV) \(%([\d.,]+)\)$/i, (_, _a, n) => `${sec('VAT', 'MwSt.', 'IVA')} (${yuzde(n)})`)
    .replace(/^(İskonto|İSKONTO) \(%([\d.,]+)\)$/, (_, a, n) => `${buyuk(a, sec('Discount', 'Rabatt', 'Sconto'))} (${yuzde(n)})`)
    .replace(/^(Kupon Kodu|KUPON KODU): /, (_, a) => `${buyuk(a, sec('Coupon code', 'Gutscheincode', 'Codice coupon'))}: `)
    .replace(/^(Banka Bilgileri|BANKA BİLGİLERİ) (—|&mdash;) /, (_, a, t) => `${buyuk(a, sec('Bank details', 'Bankverbindung', 'Coordinate bancarie'))} ${t} `)
    .replace(/^Tarih: (.*?) &nbsp;·&nbsp; Geçerlilik: /, (_, t) => `${sec('Date', 'Datum', 'Data')}: ${t} &nbsp;·&nbsp; ${sec('Valid until', 'Gültig bis', 'Valido fino al')}: `)
    .replace(/^· Teknik Çizim (\d+\/\d+)$/, (_, n) => `· ${sec('Technical drawing', 'Technische Zeichnung', 'Disegno tecnico')} ${n}`)
    .replace(/^Onay \/ İmza :(?=\s)/, () => etiket('Onay / İmza :', dil) as string)
    .replace(/^(Bu teklif Anında Teklif uygulaması ile hazırlanmıştır\.)( &nbsp;)$/, (_, a, b) => etiket(a, dil) + b);
}

export function belgeCevir(html: string): string {
  const dil = etkinDil();
  if (dil === 'tr') return html;
  return html.replace(/<html lang="tr"/, `<html lang="${dil}"`).replace(/>([^<>]+)</g, (tum, metin: string) => {
    const [, bas, ic, son] = metin.match(/^(\s*)([\s\S]*?)(\s*)$/) as RegExpMatchArray;
    if (!ic) return tum;
    return `>${bas}${etiket(ic, dil as Dil) ?? kalip(ic, dil as Dil)}${son}<`;
  });
}

const YEREL: Record<string, string> = { tr: 'tr-TR', en: 'en-GB', de: 'de-DE', it: 'it-IT' };

/** Belgedeki tutar. Türkçe düzen ("€ 1.234,50") değişmez. */
export function belgeTutar(n: number, cur: string): string {
  const dil = etkinDil();
  const kod = cur === 'USD' || cur === 'EUR' ? cur : 'TRY';
  if (dil !== 'tr') return new Intl.NumberFormat(YEREL[dil], { style: 'currency', currency: kod, currencyDisplay: 'narrowSymbol' }).format(n || 0);
  const parts = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0);
  return `${kod === 'USD' ? '$' : kod === 'EUR' ? '€' : '₺'} ${parts}`;
}

/** Belgedeki tarih (kaynak: YYYY-MM-DD). İngilizcede ay adıyla: gün/ay sırası karışmasın. */
export function belgeTarih(iso: string, ayrac = '-'): string {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso || '';
  const dil = etkinDil();
  if (dil === 'en') return `${Number(m[3])} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(m[2]) - 1]} ${m[1]}`;
  const a = dil === 'de' ? '.' : dil === 'it' ? '/' : ayrac;
  return `${m[3]}${a}${m[2]}${a}${m[1]}`;
}
