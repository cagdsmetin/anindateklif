// Yaklaşık ağırlık. Bioklimatik ve giyotin: Albert Genau listesindeki metre ağırlıkları ve aynı metraj kuralları.
// Listede ağırlığı olmayan sistemler (kutu karkas, sürme, katlanır, zip): aşağıdaki kabuller. Cam: mm başına 2,5 kg/m².
import { catiH, moduller, doluTavan, coz, koseIsin, koseCam } from './model.js';

const AG = { kiris: 5.02, oluk: 3.467, ray: 2.332 + 0.455, lamel: 3.622, hazne: 2.82 + 0.695, dikme: 4.293 + 2 * 0.779, destek: 3.138, birlesim: 5.332, boru: 2.0, led: 0.797 + 0.025, tavanKayit: 1.561 + 0.438 };
const kutuKg = (a, b) => 2 * (a + b) * 0.003 * 2700; // 3 mm etli alüminyum kutu (150×150×3 = 4,9; listede 4,78 kg/m)

// "4+12+4 temperli ısıcam" → 8 mm cam (ortadaki ara boşluk), "44.2" ya da "4+4" → 8, "8 mm" → 8
export function camKalinlik(t) {
  const s = String(t || '').replace(',', '.');
  const z = s.match(/\d+(?:\.\d+)?(?:\s*\+\s*\d+(?:\.\d+)?)+/);
  if (z) { const p = z[0].split('+').map(Number); return p.length > 2 ? p.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0) : p[0] + p[1]; }
  const l = s.match(/\b([3-9])([3-9])\.\d\b/); if (l) return +l[1] + +l[2];
  const d = s.match(/\d+(?:\.\d+)?/); return d && +d[0] >= 3 && +d[0] <= 40 ? +d[0] : 8;
}
export const camKgM2 = (s) => camKalinlik(s.cam) * 2.5;

function biokl(W, D, L, isik) {
  const { nb = 1, nl = 1, boy = W / nb - 0.3 } = L || {}, ara = W / nb > 3.5 ? nb : 0;
  const alu = AG.kiris * 2 * (W - 0.297 - 0.14 * (nb - 1) + D - 0.297) + AG.oluk * 2 * (W - 0.078 + nb * (D - 0.078)) + AG.ray * 2 * nb * (D - 0.333)
    + AG.lamel * nb * nl * boy + (AG.hazne + AG.boru) * (W - 0.099) + AG.destek * ara * (D - 0.428) + AG.birlesim * (nb - 1) * (D - 0.297) + (isik ? AG.led * 2 * (W + D) : 0);
  return { alu, diger: 2.5 * nb + 2 * Math.max(0, nb * nl - 2 * nb) + 5 * nb + 4 * nb + 8 };
}
// tek göz (w × h), k kanat
const CEPHE = {
  giyotin: (w, h, k) => { const b = Math.max(0.3, h - 0.137), e = Math.max(0.3, w - 0.184);
    return { alu: 9.164 * b + (0.937 * (k > 2 ? 4 : 2) + 0.983 * 2 + 1.742 * 2 + 0.728 + 1.386) * e + 0.983 * b * (k > 2 ? 4 / 3 : 1), diger: 2 * w + 14.3, cam: (w - 0.141) * Math.max(0, h - 0.222) }; },
  surme: (w, h, k) => ({ alu: (1.23 * k - 0.5) * 2 * w + 2.6 * w + 1.0 * 2 * k * h, diger: 0.5 * k, cam: (w + 0.02 * (k - 1)) * Math.max(0, h - 0.22) }),
  katlanir: (w, h, k) => ({ alu: 1.5 * 2 * (w + h) + 2 * w, diger: 0.4 * k, cam: w * Math.max(0, h - 0.12) }),
  sabit: (w, h, k) => ({ alu: 1.3 * 2 * (w + h) + 1.3 * Math.max(0, k - 1) * h, diger: 0, cam: w * h }),
  zip: (w, h) => ({ alu: 5.8 * w + 1.3 * 2 * h, diger: 0.5 * w * h + 3, cam: 0 }),
};

export function agirlikHesap(s, b) {
  let alu = 0, cam = 0, diger = 0;
  const ekle = (r, kg) => { alu += r.alu || 0; diger += r.diger || 0; cam += (r.cam || 0) * kg; };
  const kgC = camKgM2(s), mods = moduller(s);
  mods.forEach((md, j) => {
    if (md.gizli) return; // yalnız duvar: ana yapı yok
    const mb = b?.moduller?.[j] || (j === 0 ? b : null), bio = md.ortu === 'lamel', W = md.en, D = md.derinlik;
    const P = mb?.P || 0.12, BH = mb?.BH || 0.15, dilim = md.cati === 'besik' ? 2 : 1;
    const egik = md.cati === 'duz' ? D : dilim * Math.hypot(D / dilim, md.h2 - md.h1);
    if (bio) ekle(biokl(W, D, mb?.lamel, String(s.isik || '').includes('serit')), 0);
    else if (md.cati === 'kose') { // köşe: çevre kirişi, köşegen, yelpaze kayıtları, üçgen levhalar
      const { tepe, P: U, hip } = koseIsin(md), boy = (u) => Math.hypot(u[0] - tepe[0], u[1] - tepe[1], md.h2 - md.h1), alan = koseCam(md).reduce((t, c) => t + c.a, 0);
      alu += kutuKg(P, BH) * (W + D + Math.hypot(W, md.h2 - md.h1) + Math.hypot(D, md.h2 - md.h1) + boy(U[hip]));
      if (doluTavan(md.ortu)) diger += alan * (md.ortu === 'panel' ? 11 : 8.5); else { alu += AG.tavanKayit * U.reduce((t, u) => t + boy(u), 0); cam += alan * kgC; }
    } else {
      alu += kutuKg(P, BH) * ((md.cati === 'besik' ? 3 : 2) * W + 2 * egik);
      const nr = Math.max(2, Math.ceil(W / 0.75));
      if (doluTavan(md.ortu)) diger += W * egik * (md.ortu === 'panel' ? 11 : 8.5);
      else if (md.ortu === 'camSabit' || md.ortu === 'camSurme') {
        alu += AG.tavanKayit * (nr + 1) * egik; cam += W * egik * kgC;
        if (md.ortu === 'camSurme') { alu += 0.75 * 2 * nr * (egik + 3 * dilim * (W / nr)); diger += 6.5 * dilim; }
      } else if (md.ortu === 'kumas') {
        const nb = Math.max(1, Math.ceil(W / 4.5 - 1e-6)), cubukN = Math.ceil(Math.max(4, Math.ceil(D / 0.45)) / 2) + 1;
        alu += kutuKg(0.09, BH) * (nb - 1) * egik + 1.5 * 2 * nb * egik + 0.9 * cubukN * W; diger += 0.9 * W * egik + 8 * nb;
      }
    }
    for (const k of ['on', 'arka', 'sol', 'sag', 'pah']) {
      const cb = mb?.cepheBilgi?.[k], [ana, ek] = String(md.cephe?.[k] || 'bos').split('+');
      if (cb?.parca) { alu += cb.alu; cam += cb.parca.reduce((t, c) => t + (c.a ?? (c.w * (c.h + (c.h2 ?? c.h))) / 2), 0) * kgC; }
      else if (!cb || !CEPHE[ana]) continue;
      if (!cb.parca) for (let i = 0; i < cb.aks; i++) {
        ekle(CEPHE[ana](cb.L / cb.aks, cb.H, cb.kanat / cb.aks), kgC);
        if (ek === 'zip') ekle(CEPHE.zip(cb.L / cb.aks, cb.H), 0);
      }
      if (cb.ucgen) cam += ((cb.L * (md.h2 - md.h1)) / (k === 'on' || k === 'arka' ? 1 : 2)) * kgC;
    }
    if (md.tavanZip) ekle(CEPHE.zip(W, D), 0);
  });
  for (const x of b?.bosluklar || []) { // duvar boşluklarındaki ürünler
    if (x.dolgu === 'bos') continue;
    if (x.parca.length) { alu += x.alu - (x.ustAlu || 0); cam += x.parca.reduce((t, c) => t + (c.a ?? (c.w * (c.h + (c.h2 ?? c.h))) / 2), 0) * kgC; }
    else for (let i = 0; i < x.aks; i++) ekle(CEPHE[x.dolgu](x.L / x.aks, x.H, x.kanat / x.aks), kgC);
    if (x.ust) { alu += x.ustAlu; cam += x.ust.reduce((t, c) => t + (c.a ?? (c.w * (c.h + c.h2)) / 2), 0) * kgC; }
  }
  for (const [x, z] of b?.dikmeler || []) { // dikmeler modüller arasında ortak: modeldeki gerçek adet
    const md = mods.find((v) => { const [a, b] = coz(v, [x, z]); return a >= v.x - 0.2 && a <= v.x + v.en + 0.2 && b >= v.z - 0.2 && b <= v.z + v.derinlik + 0.2; }) || mods[0], [kx, kz] = coz(md, [x, z]);
    if (md.ortu === 'lamel') { alu += AG.dikme * md.h1; diger += 3; } else alu += kutuKg(b.P || 0.12, b.P || 0.12) * catiH(md, Math.min(md.derinlik, Math.max(0, kz - md.z)), kx - md.x);
  }
  return { alu, cam, diger, toplam: alu + cam + diger };
}
const kg = (v) => (v >= 100 ? Math.round(v / 10) * 10 : Math.round(v)).toLocaleString('tr-TR');
export function agirlikYazi(s, b) {
  const a = agirlikHesap(s, b);
  return `yaklaşık ${kg(a.toplam)} kg · alüminyum ${kg(a.alu)} kg${a.cam > 1 ? ` · cam ${kg(a.cam)} kg` : ''} · diğer (kaplama, motor, bağlantı) ${kg(a.diger)} kg`;
}
