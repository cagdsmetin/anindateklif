// Köşe çalışması: bina köşesini iki cepheden dönen, yan yana çok modüllü sistem.
// Ön modüller evin önünde, yan modüller evin yanında; aradaki köşe parçası açılı (sabit cam), kare ya da boş.
import { hazirSpec, sistemModul } from './model.js';

export const KOSE_ILK = { sistem: 'bioklimatik', taraf: 'sol', parca: 'acili', onAdet: 3, onEn: 400, onCik: 400, yanAdet: 2, yanBoy: 400, yanCik: 400, h: 280, dolgu: 'bos' };
/** Metre cinsinden kutular: ön modüller, yan modüller, köşe parçası, bina. Ana modül (0,0)'da. */
function kutular(a) {
  const e = a.onEn / 100, d = a.onCik / 100, b = a.yanBoy / 100, y = a.yanCik / 100, W = e * a.onAdet, L = b * a.yanAdet, sol = a.taraf === 'sol', x = sol ? W : -y;
  const on = Array.from({ length: a.onAdet }, (_, i) => ({ x: i * e, z: 0, en: e, derinlik: d })), yan = Array.from({ length: a.yanAdet }, (_, i) => ({ x, z: d + i * b, en: y, derinlik: b }));
  return { on, yan, kose: a.parca === 'bos' ? null : { x, z: 0, en: y, derinlik: d }, bina: { x: 0, z: d, en: W, derinlik: L, h: Math.max(4, a.h / 100 + 1.2) }, W, L, sol };
}
const kesik = (k, sol) => ({ kose: sol ? 'onSol' : 'onSag', a: Math.max(0.3, k.en - 0.5), b: Math.max(0.3, k.derinlik - 0.5) });
export function koseKur(a, ust = {}) {
  const K = kutular(a), y = K.sol ? 'sol' : 'sag', h = a.h / 100, t = sistemModul(a.sistem), acik = { on: 'bos', arka: 'bos', sol: 'bos', sag: 'bos' };
  const ortak = { h1: h, h2: h, cati: 'duz', ortu: t.ortu, bag: 'sol', hiza: 'bas', ana: 0, kay: 0 };
  const [ana, ...on] = K.on, ekler = on.map((k) => ({ ...ortak, ...k, yon: 'z', cephe: { ...acik, on: a.dolgu } }));
  if (K.kose) {
    const acili = a.parca === 'acili', uc = acili && a.dolgu !== 'bos' ? 'sabit' : a.dolgu; // açılı parçanın kısa uçları sabit cam
    ekler.push({ ...ortak, ...K.kose, yon: 'z', ortu: a.parca === 'ayni' ? t.ortu : 'camSabit', cephe: { ...acik, on: uc, [y]: uc, ...(acili ? { pah: a.dolgu } : {}) }, ...(acili ? { pah: kesik(K.kose, K.sol) } : {}) });
  }
  for (const k of K.yan) ekler.push({ ...ortak, ...k, yon: 'x', cephe: { ...acik, [y]: a.dolgu } });
  return hazirSpec(a.sistem, { ...ust, en: ana.en, derinlik: ana.derinlik, h1: h, h2: h, cati: 'duz', yon: 'z', montaj: 'serbest', cephe: { ...acik, on: a.dolgu }, ekler, binalar: [K.bina], duvarlar: [], objeler: [] });
}
/** Pencerede küçük plan (ön altta, sol solda). */
export function koseOnizle(a) {
  const K = kutular(a), T = [...K.on, ...K.yan, ...(K.kose ? [K.kose] : []), K.bina], x0 = Math.min(...T.map((k) => k.x)), x1 = Math.max(...T.map((k) => k.x + k.en)), z1 = Math.max(...T.map((k) => k.z + k.derinlik));
  const s = Math.min(280 / (x1 - x0), 130 / z1), X = (x) => (x1 - x) * s + 10, Y = (z) => (z1 - z) * s + 10, w = (x1 - x0) * s + 20, h = z1 * s + 20;
  const kutu = (k, r) => `<rect x="${X(k.x + k.en).toFixed(1)}" y="${Y(k.z + k.derinlik).toFixed(1)}" width="${(k.en * s).toFixed(1)}" height="${(k.derinlik * s).toFixed(1)}" ${r}/>`;
  const lam = (k, yon) => { const n = Math.max(3, Math.round((yon === 'x' ? k.en : k.derinlik) / 0.5)); let d = ''; for (let i = 1; i < n; i++) d += yon === 'x' ? `M${X(k.x + (k.en * i) / n).toFixed(1)} ${Y(k.z).toFixed(1)}V${Y(k.z + k.derinlik).toFixed(1)}` : `M${X(k.x).toFixed(1)} ${Y(k.z + (k.derinlik * i) / n).toFixed(1)}H${X(k.x + k.en).toFixed(1)}`; return `<path d="${d}" stroke="#7f8893" stroke-width=".7"/>`; };
  let g = kutu(K.bina, 'fill="#1c2a3d" stroke="#5b9dff"');
  for (const [L, y] of [[K.on, 'z'], [K.yan, 'x']]) for (const k of L) g += lam(k, y) + kutu(k, 'fill="none" stroke="#ff9a2e" stroke-width="1.6"');
  if (K.kose) {
    const k = K.kose, P = [[k.x, k.z], [k.x + k.en, k.z], [k.x + k.en, k.z + k.derinlik], [k.x, k.z + k.derinlik]];
    if (a.parca === 'acili') { const p = kesik(k, K.sol); if (K.sol) P.splice(1, 1, [k.x + k.en - p.a, k.z], [k.x + k.en, k.z + p.b]); else P.splice(0, 1, [k.x, k.z + p.b], [k.x + p.a, k.z]); }
    g += `<polygon points="${P.map(([x, z]) => `${X(x).toFixed(1)},${Y(z).toFixed(1)}`).join(' ')}" fill="${a.parca === 'ayni' ? 'none' : '#17343d'}" stroke="${a.parca === 'ayni' ? '#ff9a2e' : '#2fc8e6'}" stroke-width="1.6"/>`;
  }
  const f = (v) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
  return `<svg viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}" aria-hidden="true">${g}</svg><p class="kucuk">${`Ön ${f(K.W)} m`} · ${`Yan ${f(K.L)} m`}</p>`;
}
