import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AdminSeriT } from '@/src/lib/api';
import { cssGradient } from '@/src/components/motion';
import { cb, cbStyles, golgePop, KutuRenkleri, WEB, web, EXPO_EGRI } from './cb';
import { Bos, Kart, sayi, u, useIlerleme, yuzde } from './ui';

// Panelin grafikleri. Yay, halka ve çizgi webde SVG ile çizilir; telefonda (SVG kütüphanesi yok)
// aynı bilgi çubuk ve yazıyla verilir.

const el = React.createElement as (tip: string, ozellik?: Record<string, unknown> | null, ...cocuk: React.ReactNode[]) => React.ReactElement;
const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const GUNLER = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const DILIMLER: [string, string][] = [['00:00 – 08:00', '0–8'], ['08:00 – 12:00', '8–12'], ['12:00 – 18:00', '12–18'], ['18:00 – 24:00', '18–24']];
const ADIMLAR = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 1250, 2500, 5000, 10000, 12500, 25000, 50000, 100000, 250000, 1e6];
// "2026-12-20" -> 20.12, "2026-12" -> Ara 2026
const kisaGun = (g: string) => { const [y, a, b] = g.split('-'); return b ? `${b}.${a}` : `${AYLAR[+a - 1]} ${y}`; };
const ayAdi = (g: string) => AYLAR[+g.split('-')[1] - 1] || g;
const taramali = () => (WEB ? { backgroundColor: cb().hatchBg, ...cssGradient(`repeating-linear-gradient(-45deg, ${cb().hatch} 0 2px, transparent 2px 7px)`) } : { backgroundColor: cb().hatch });

/** Özet kutusundaki küçük dikey çubuklar; sonuncusu vurgulu. */
export function MiniCubuk({ l, r, ince }: { l: number[]; r: KutuRenkleri; ince?: boolean }) {
  const p = useIlerleme(1000, 400);
  const m = Math.max(...l, 1);
  return (
    <View style={{ flexDirection: 'row', gap: ince ? 3 : 5, height: 42 }}>
      {l.map((v, i) => (
        <View key={i} style={{ width: ince ? 5 : 13, borderRadius: ince ? 3 : 5, backgroundColor: r.well, overflow: 'hidden', justifyContent: 'flex-end' }}>
          <View style={{ height: `${Math.min(100, ((v * 0.94) / m) * 100) * p}%`, borderRadius: ince ? 3 : 5, backgroundColor: i === l.length - 1 ? r.primary : r.c2 }} />
        </View>
      ))}
    </View>
  );
}

/** Özet kutusundaki eğilim çizgisi. */
export function Kivilcim({ l, r }: { l: number[]; r: KutuRenkleri }) {
  const p = useIlerleme(1300, 450);
  if (!WEB || l.length < 2) return <MiniCubuk l={l.slice(-3)} r={r} />;
  const lo = Math.min(...l) * 0.9, hi = Math.max(...l) || 1;
  const xy = l.map((v, i) => [4 + (i * 76) / (l.length - 1), 34 - ((v - lo) / (hi - lo || 1)) * 28]);
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const son = xy[xy.length - 1];
  return el('svg', { viewBox: '0 0 84 40', width: 84, height: 40, style: { overflow: 'visible' } },
    el('path', { d: `${d} L80 40 L4 40 Z`, fill: r.c1, opacity: 0.12 * p }),
    el('path', { d, pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - p, fill: 'none', stroke: r.c1, strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
    el('circle', { cx: son[0], cy: son[1], r: 3.2, fill: r.surface, stroke: r.c1, strokeWidth: 2.2, opacity: p }));
}

/** Özet kutusundaki oran halkası (0–1). */
export function Halka({ o, r }: { o: number; r: KutuRenkleri }) {
  const p = useIlerleme(1400, 450);
  if (!WEB) return <Text style={{ fontSize: 15, fontWeight: '700', color: r.text }}>{yuzde(o * 100)}</Text>;
  return el('svg', { viewBox: '0 0 44 44', width: 46, height: 46, style: { transform: 'rotate(-90deg)' } },
    el('circle', { cx: 22, cy: 22, r: 17, fill: 'none', strokeWidth: 5, stroke: r.well }),
    o > 0 ? el('circle', { cx: 22, cy: 22, r: 17, fill: 'none', strokeWidth: 5, stroke: r.c3 === r.text ? r.text : r.c3, pathLength: 1, strokeDasharray: `${Math.min(1, o) * p} 1`, strokeLinecap: 'butt' }) : null);
}

/** Hedef göstergesi: yarım yay, çentikler ve ortada yüzde. */
export function Gosterge({ oran, var_, r }: { oran: number; var_: boolean; r: KutuRenkleri }) {
  const ilerleme = useIlerleme(1700, 450);
  const p = (Math.min(100, oran) / 100) * ilerleme;
  const orta = (
    <View style={g.gostOrta} pointerEvents="none">
      <Text style={[g.gostB, { color: r.text }]}>{var_ ? yuzde(oran * ilerleme) : '–'}</Text>
      <Text style={[u.alt, { color: r.faint }]}>{var_ ? 'hedefin' : 'hedef yok'}</Text>
    </View>
  );
  if (!WEB) {
    return (
      <View style={{ gap: 10, marginVertical: 12 }}>
        <View style={{ alignItems: 'center' }}><Text style={[g.gostB, { color: r.text }]}>{var_ ? yuzde(oran * ilerleme) : '–'}</Text><Text style={[u.alt, { color: r.faint }]}>{var_ ? 'hedefin' : 'hedef yok'}</Text></View>
        <View style={{ height: 14, borderRadius: 7, backgroundColor: r.well, overflow: 'hidden' }}><View style={{ height: 14, borderRadius: 7, width: `${p * 100}%`, backgroundColor: r.c1 }} /></View>
      </View>
    );
  }
  const yay = 'M30 125 A90 90 0 0 1 210 125', aci = Math.PI * (1 - p);
  const centik = Array.from({ length: 31 }, (_, i) => {
    const a = Math.PI * (1 - i / 30), uz = i % 5 ? 109 : 113;
    return el('line', { key: i, x1: 120 + 104 * Math.cos(a), y1: 125 - 104 * Math.sin(a), x2: 120 + uz * Math.cos(a), y2: 125 - uz * Math.sin(a), stroke: r.primary, strokeWidth: 2, strokeLinecap: 'round', opacity: var_ && i <= p * 30 ? 0.85 : 0.16 });
  });
  return (
    <View style={g.gost}>
      {el('svg', { viewBox: '0 0 240 136', role: 'img', 'aria-label': var_ ? `Hedefin yüzde ${Math.round(oran)} kadarı tamam` : 'Hedef girilmedi', style: { display: 'block', width: '100%', overflow: 'visible' } },
        ...centik,
        el('path', { d: yay, fill: 'none', stroke: r.well, strokeWidth: 16, strokeLinecap: 'round' }),
        p > 0 ? el('path', { d: yay, fill: 'none', stroke: r.c1, strokeWidth: 16, strokeLinecap: 'round', pathLength: 1, strokeDasharray: `${p} 2` }) : null,
        var_ && ilerleme > 0.98 ? el('circle', { cx: 120 + 90 * Math.cos(aci), cy: 125 - 90 * Math.sin(aci), r: 7, fill: r.surface, stroke: r.primary, strokeWidth: 3 }) : null)}
      {orta}
    </View>
  );
}

/** 12 aylık çubuk grafik: seçili ayın üstünde mercek ve bilgi kutusu, kesik ortalama çizgisi. */
export function AylikGrafik({ seri, yaz, kisa, birim }: { seri: AdminSeriT; yaz: (n: number) => string; kisa: (n: number) => string; birim: string }) {
  const c = cb();
  const p = useIlerleme(1000, 400);
  const n = seri.length, deger = seri.map((x) => x.n), son = n - 1;
  const [sec, setSec] = useState(son);
  const [uzerinde, setUzerinde] = useState<number | null>(null);
  const i = Math.min(son, uzerinde ?? sec);
  const ust = Math.max(...deger, 1);
  const adim = ADIMLAR.find((a) => a * 4 >= ust * 1.04) || Math.ceil(ust / 4);
  const max = adim * 4;
  const ort = deger.reduce((a, b) => a + b, 0) / n;
  const onceki = i > 0 ? deger[i - 1] : 0;
  const gecis = web({ transitionProperty: 'left, top, height, transform, opacity', transitionDuration: '550ms', transitionTimingFunction: EXPO_EGRI });
  return (
    <View style={g.graf}>
      {[4, 3, 2, 1, 0].map((k) => (
        <View key={k} style={[g.cizgi, { top: `${100 - k * 25}%`, borderTopColor: c.line2 }]} pointerEvents="none">
          <Text style={g.cizgiT}>{kisa(adim * k)}</Text>
        </View>
      ))}
      {ort > 0 ? (
        <View style={[g.ort, { top: `${100 - (ort / max) * 100}%`, borderTopColor: c.c4 }]} pointerEvents="none">
          <Text style={g.ortT}>ortalama {yaz(Math.round(ort))}</Text>
        </View>
      ) : null}
      <View style={g.sutunlar} {...(WEB ? ({ onMouseLeave: () => setUzerinde(null) } as object) : {})}>
        <View style={[g.mercek, gecis, { left: `${(i * 100) / n}%`, width: `${100 / n}%`, opacity: p > 0.9 ? 1 : 0 }]} pointerEvents="none">
          <View style={g.iz}>
            <View style={[g.mercekD, gecis, { height: `${(deger[i] / max) * 100}%`, opacity: deger[i] ? 1 : 0 }, cssGradient(`linear-gradient(180deg, ${c.primary2}, ${c.primary} 40%, ${c.primaryInk})`), !WEB && { backgroundColor: c.primary }]}>
              <View style={[g.mercekN, { backgroundColor: c.surface }]} />
            </View>
          </View>
        </View>
        {seri.map((x, k) => (
          <Pressable key={x.gun} style={g.sutun} onHoverIn={() => setUzerinde(k)} onPress={() => setSec(k)}
            accessibilityRole="button" accessibilityState={{ selected: k === sec }} accessibilityLabel={`${kisaGun(x.gun)}: ${yaz(x.n)} ${birim}`}>
            <View style={g.iz}><View style={[g.dolu, taramali(), { height: `${(x.n / max) * 100 * p}%` }]} /></View>
            <Text style={[g.ay, k === i && { color: c.text, fontWeight: '700' }]}>{ayAdi(x.gun)}</Text>
          </Pressable>
        ))}
        <View style={[g.ipucuYer, gecis, { left: `${(i * 100) / n}%`, width: `${100 / n}%`, top: Math.max(-8, 238 * (1 - deger[i] / max) - 104), opacity: p > 0.95 ? 1 : 0 }]} pointerEvents="none">
          <View style={[g.ipucu, golgePop(), gecis, { backgroundColor: c.pill, transform: [{ translateX: `-${10 + (i / Math.max(1, son)) * 80}%` as unknown as number }] }]}>
            <Text style={[g.ipucuB, { color: c.onPill }]}>{kisaGun(seri[i].gun)}</Text>
            <View style={g.ikili}><Text style={[g.ipucuT, { color: c.onPill }]}>{birim}</Text><Text style={[g.ipucuT, { color: c.onPill }]}>{yaz(deger[i])}</Text></View>
            <View style={g.ikili}><Text style={[g.ipucuT, { color: c.onPill }]}>Önceki aya göre</Text>
              <Text style={[g.ipucuT, { color: c.onPill }]}>{onceki ? `${deger[i] >= onceki ? '+' : '−'}%${Math.abs(Math.round(((deger[i] - onceki) / onceki) * 100))}` : '–'}</Text></View>
          </View>
        </View>
      </View>
    </View>
  );
}

/** Haftanın günü x saat dilimi yoğunluk haritası. */
export function IsiHaritasi({ h, birim, bos }: { h: number[][]; birim: string; bos: string }) {
  const c = cb();
  const p = useIlerleme(900, 500);
  const m = Math.max(0, ...h.flat());
  let ust = [0, 0, 0];
  h.forEach((satir, a) => satir.forEach((v, b) => { if (v > ust[0]) ust = [v, a, b]; }));
  const ilk = m ? `En yoğun: ${GUNLER[ust[2]]}, ${DILIMLER[ust[1]][0]}, ${sayi(ust[0])} ${birim}` : bos;
  const [oku, setOku] = useState('');
  const isi = [c.heat0, c.heat1, c.heat2, c.heat3, c.heat4];
  return (
    <View>
      <Text style={[u.alt, { marginBottom: 12 }]} accessibilityLiveRegion="none">{oku || ilk}</Text>
      <View style={{ gap: 7 }} {...(WEB ? ({ onMouseLeave: () => setOku('') } as object) : {})} accessibilityLabel={ilk}>
        <View style={g.isiSatir}><View style={g.isiAd} />{GUNLER.map((x) => <Text key={x} style={g.isiGun}>{x}</Text>)}</View>
        {h.map((satir, a) => (
          <View key={a} style={g.isiSatir}>
            <Text style={[g.isiAd, g.isiAdT]} numberOfLines={1}>{DILIMLER[a][1]}</Text>
            {satir.map((v, b) => {
              const yazi = `${GUNLER[b]}, ${DILIMLER[a][0]}: ${sayi(v)} ${birim}`;
              return (
                <Pressable key={b} style={[g.isiHucre, { backgroundColor: isi[v ? Math.max(1, Math.ceil((v / m) * 4)) : 0], opacity: Math.min(1, Math.max(0, p * 2 - (a * 7 + b) / 28)) }]}
                  onHoverIn={() => setOku(yazi)} onPress={() => setOku(yazi)} accessibilityLabel={yazi} />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Halka grafik ve yanında tıklanabilir açıklama listesi. */
export function Pay({ satirlar, toplam, alt }: { satirlar: { key: string; ad: string; n: number; onPress?: () => void }[]; toplam: string; alt: string }) {
  const c = cb();
  const p = useIlerleme(1100, 700);
  const renk = [c.c1, c.c2, c.c3, c.c4, c.c5];
  const t = satirlar.reduce((a, x) => a + x.n, 0);
  const buyuk = satirlar.reduce((a, x, k) => (x.n > (satirlar[a]?.n || 0) ? k : a), 0);
  const [odak, setOdak] = useState(-1);
  const k = odak < 0 ? buyuk : odak;
  let bir = 0;
  const dilimler = satirlar.map((x, j) => {
    const yz = t ? (x.n / t) * 100 : 0;
    const d = yz ? el('circle', {
      key: x.key, cx: 80, cy: 80, r: 62, fill: 'none', strokeWidth: 20, stroke: renk[j % 5], pathLength: 100,
      strokeDasharray: `${Math.max(0, yz - (yz < 100 ? 1.4 : 0)) * p} 200`, transform: `rotate(${-90 + bir * 3.6} 80 80)`,
      style: { opacity: odak < 0 || odak === j ? 1 : 0.3, transition: 'opacity .25s' }, onMouseEnter: () => setOdak(j), onMouseLeave: () => setOdak(-1),
    }) : null;
    bir += yz;
    return d;
  });
  return (
    <View style={g.pay}>
      <View style={{ flexGrow: 1, flexBasis: 180, minWidth: 0 }}>
        <Text style={u.buyuk}>{toplam}</Text>
        <Text style={[u.alt, { marginTop: 8 }]}>{alt}</Text>
        <View style={{ marginTop: 12 }}>
          {satirlar.map((x, j) => (
            <Pressable key={x.key} style={({ hovered }: { hovered?: boolean }) => [g.payS, hovered && { backgroundColor: c.well }]} onPress={x.onPress} disabled={!x.onPress}
              onHoverIn={() => setOdak(j)} onHoverOut={() => setOdak(-1)} accessibilityRole={x.onPress ? 'button' : undefined} accessibilityLabel={`${x.ad}: ${sayi(x.n)}`}>
              <View style={[g.payK, { backgroundColor: renk[j % 5] }]} />
              <Text style={g.payAd} numberOfLines={1}>{x.ad}</Text>
              <Text style={u.ad}>{sayi(x.n)}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {WEB ? (
        <View style={g.payH}>
          {el('svg', { viewBox: '0 0 160 160', 'aria-hidden': true, style: { display: 'block', width: '100%', overflow: 'visible' } },
            el('circle', { cx: 80, cy: 80, r: 62, fill: 'none', stroke: c.well, strokeWidth: 20 }), ...dilimler)}
          <View style={g.payO} pointerEvents="none">
            <Text style={u.buyuk}>{t ? yuzde((satirlar[k].n / t) * 100) : '–'}</Text>
            <Text style={u.alt} numberOfLines={1}>{t ? satirlar[k].ad : 'kayıt yok'}</Text>
          </View>
        </View>
      ) : t ? (
        <View style={{ flexBasis: '100%', flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: c.well }}>
          {satirlar.map((x, j) => <View key={x.key} style={{ flexGrow: x.n * p, backgroundColor: renk[j % 5] }} />)}
        </View>
      ) : null}
    </View>
  );
}

// Tek seri çubuk grafik (günlük veya aylık). Çubuğun üstüne gelince / dokununca o dönemin değeri yazılır.
export function CubukGrafik({ baslik, seri, ozet, yaz, testID }: { baslik: string; seri: AdminSeriT; ozet: string; yaz: (n: number) => string; testID?: string }) {
  const c = cb();
  const p = useIlerleme(900, 300);
  const [i, setI] = useState<number | null>(null);
  const enCok = Math.max(...seri.map((x) => x.n)) || 1;
  return (
    <Kart style={g.grafikKart} testID={testID}>
      <Text style={u.kartT}>{baslik}</Text>
      <Text style={[u.alt, { marginTop: 4, marginBottom: 12 }]}>{i === null ? ozet : `${kisaGun(seri[i].gun)}: ${yaz(seri[i].n)}`}</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <View style={{ flex: 1 }}>
          <View style={g.kucukGraf}>
            {seri.map((x, k) => (
              <Pressable key={x.gun} style={g.kucukSutun} onHoverIn={() => setI(k)} onHoverOut={() => setI(null)} onPress={() => setI(k === i ? null : k)}
                accessibilityLabel={`${kisaGun(x.gun)}: ${yaz(x.n)}`}>
                <View style={{ height: x.n ? Math.max(4, (x.n / enCok) * 96 * p) : 0, borderRadius: 5, width: '100%', maxWidth: 22, backgroundColor: i === k || (i === null && k === seri.length - 1) ? c.primary : c.c2 }} />
              </Pressable>
            ))}
          </View>
          <View style={g.eksen}>
            <Text style={g.eksenT}>{kisaGun(seri[0].gun)}</Text>
            <Text style={g.eksenT}>{kisaGun(seri[seri.length - 1].gun)}</Text>
          </View>
        </View>
        <Text style={[g.eksenT, { minWidth: 18 }]}>{sayi(enCok)}</Text>
      </View>
    </Kart>
  );
}

// Yatay çubuklar: adlar uzun olabildiği için ad ve değer çubuğun üstünde yazar.
export function YatayGrafik({ baslik, satirlar, bos, birim, testID }: {
  baslik: string; satirlar: { key: string; ad: string; n: number; onPress?: () => void }[]; bos: string; birim: string; testID?: string;
}) {
  const c = cb();
  const p = useIlerleme(1000, 400);
  const enCok = Math.max(1, ...satirlar.map((x) => x.n));
  return (
    <Kart style={g.grafikKart} testID={testID} baslik={baslik}>
      {!satirlar.length ? <Bos metin={bos} /> : satirlar.map((x, k) => (
        <TouchableOpacity key={x.key} style={g.yatay} onPress={x.onPress} disabled={!x.onPress} accessibilityLabel={`${x.ad}: ${sayi(x.n)} ${birim}`}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Text style={g.yatayT} numberOfLines={1}>{x.ad}</Text>
            <Text style={u.ad}>{sayi(x.n)} <Text style={u.alt}>{birim}</Text></Text>
          </View>
          <View style={[g.yatayIz, { backgroundColor: c.well }]}>
            <View style={{ height: 8, width: `${(x.n / enCok) * 100 * p}%`, borderRadius: 4, backgroundColor: k ? c.c2 : c.primary }} />
          </View>
        </TouchableOpacity>
      ))}
    </Kart>
  );
}

const g = cbStyles(() => {
  const c = cb();
  const kesik = WEB ? 'dashed' : 'solid';
  return StyleSheet.create({
    gost: { width: '100%', maxWidth: 290, alignSelf: 'center', marginTop: 2 },
    gostOrta: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
    gostB: { fontSize: 34, fontWeight: '600', letterSpacing: -1.2, lineHeight: 36 },
    graf: { height: 238, marginBottom: 28, marginTop: 8 },
    cizgi: { position: 'absolute', left: 52, right: 0, borderTopWidth: 1, borderStyle: kesik },
    cizgiT: { position: 'absolute', left: -52, top: -8, width: 44, textAlign: 'right', fontSize: 11, lineHeight: 16, color: c.faint },
    ort: { position: 'absolute', left: 52, right: 0, borderTopWidth: 1.5, borderStyle: kesik, zIndex: 2 },
    ortT: { position: 'absolute', right: 0, top: -21, paddingHorizontal: 7, paddingVertical: 1, borderRadius: 6, backgroundColor: c.seaSoft, color: c.sea, fontSize: 11, fontWeight: '600', overflow: 'hidden' },
    sutunlar: { position: 'absolute', left: 52, right: 0, top: 0, bottom: 0, flexDirection: 'row' },
    sutun: { flex: 1, alignItems: 'center', height: '100%', ...web({ cursor: 'pointer', outlineStyle: 'none' }) },
    iz: { width: '66%', maxWidth: 30, height: '100%', borderRadius: 999, overflow: 'hidden', justifyContent: 'flex-end' },
    dolu: { width: '100%', borderRadius: 999 },
    ay: { position: 'absolute', bottom: -25, fontSize: 11, color: c.faint },
    mercek: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center', zIndex: 1 },
    mercekD: { width: '100%', borderRadius: 999, alignItems: 'center' },
    mercekN: { width: 10, height: 10, borderRadius: 5, marginTop: 7, ...web({ boxShadow: '0 0 0 4px rgba(255,255,255,0.3)' }) },
    ipucuYer: { position: 'absolute', zIndex: 3, height: 0 },
    ipucu: { position: 'absolute', left: '50%', minWidth: 178, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, gap: 5 },
    ipucuB: { fontSize: 12.5, fontWeight: '600', marginBottom: 1 },
    ipucuT: { fontSize: 12.5, fontWeight: '500' },
    ikili: { flexDirection: 'row', justifyContent: 'space-between', gap: 18 },
    isiSatir: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    isiAd: { width: 44 },
    isiAdT: { fontSize: 11.5, color: c.faint },
    isiGun: { flex: 1, textAlign: 'center', fontSize: 11.5, color: c.faint },
    isiHucre: { flex: 1, height: 32, borderRadius: 10 },
    pay: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, alignItems: 'center' },
    payS: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 7, paddingHorizontal: 8, marginLeft: -8, borderRadius: 9 },
    payK: { width: 10, height: 10, borderRadius: 3 },
    payAd: { flex: 1, minWidth: 0, fontSize: 14, fontWeight: '500', color: c.muted },
    payH: { width: 168, height: 168, alignSelf: 'center', marginHorizontal: 'auto' },
    payO: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
    grafikKart: { flexGrow: 1, flexBasis: 320, minWidth: 280 },
    kucukGraf: { flexDirection: 'row', alignItems: 'flex-end', height: 97, gap: 3, borderBottomWidth: 1, borderColor: c.line },
    kucukSutun: { flex: 1, height: 96, justifyContent: 'flex-end', alignItems: 'center' },
    eksen: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
    eksenT: { fontSize: 11, color: c.faint },
    yatay: { paddingVertical: 7, gap: 6 },
    yatayT: { flex: 1, fontSize: 14, fontWeight: '500', color: c.muted },
    yatayIz: { height: 8, borderRadius: 4, overflow: 'hidden' },
  });
});
