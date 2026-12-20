// Rehber balonları: ilgili öğeyi gösteren, yaylanarak açılan konuşma balonları. Her ipucu bir kez gösterilir.
import { cevir } from './dil.js';
const ANAH = 'tasarim3d.balon';
const goruldu = () => { try { return JSON.parse(localStorage.getItem(ANAH)) || {}; } catch { return {}; } };
const kaydet = (o) => { try { localStorage.setItem(ANAH, JSON.stringify(o)); } catch { /* gizli mod */ } };

let aktif = null;
export function balonKapat() { if (!aktif) return; const b = aktif; aktif = null; b.classList.add('git'); setTimeout(() => b.remove(), 220); }

/** hedef: CSS seçici; yer: 'alt' | 'ust' | 'sag' | 'sol' */
export function balon(id, hedef, metin, { yer = 'alt', zorla = false, sonra } = {}) {
  const g = goruldu();
  if (!zorla && g[id]) return false;
  const h = typeof hedef === 'string' ? document.querySelector(hedef) : hedef;
  if (!h || !h.getClientRects().length) return false;
  balonKapat();
  const b = document.createElement('div');
  b.className = `balon b-${yer}`; b.setAttribute('role', 'status');
  b.innerHTML = `<p></p><button type="button">${cevir('Anladım')}</button>`;
  b.querySelector('p').textContent = cevir(metin); // boyutu hemen ölçülür, çeviri beklenmez
  document.body.append(b);
  const r = h.getBoundingClientRect(), bw = b.offsetWidth, bh = b.offsetHeight, m = 12;
  let x = r.left + r.width / 2 - bw / 2, y = r.bottom + m;
  if (yer === 'ust') y = r.top - bh - m;
  if (yer === 'sag') { x = r.right + m; y = r.top + r.height / 2 - bh / 2; }
  if (yer === 'sol') { x = r.left - bw - m; y = r.top + r.height / 2 - bh / 2; }
  const cx = Math.min(innerWidth - bw - 8, Math.max(8, x)), cy = Math.min(innerHeight - bh - 8, Math.max(8, y));
  b.style.left = `${cx}px`; b.style.top = `${cy}px`;
  b.style.setProperty('--ok', `${Math.min(bw - 18, Math.max(18, r.left + r.width / 2 - cx))}px`);
  b.style.setProperty('--okY', `${Math.min(bh - 14, Math.max(14, r.top + r.height / 2 - cy))}px`);
  h.classList.add('nabiz'); setTimeout(() => h.classList.remove('nabiz'), 2400);
  b.querySelector('button').onclick = () => { balonKapat(); sonra?.(); };
  g[id] = 1; kaydet(g);
  aktif = b;
  return true;
}
