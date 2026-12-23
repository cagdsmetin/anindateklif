// Canlı arayüz hareketleri (21st.dev'deki Floating Dock, Liquid Toggle, Animated Tooltip ve Delivered OTP fikirlerinden, saf JS).
// Panel her değişiklikte yeniden çizildiği için hepsi DOM gözlemcisiyle kendini yeniden bağlar.
const azHareket = matchMedia('(prefers-reduced-motion: reduce)');
const inceImlec = matchMedia('(hover: hover) and (pointer: fine)');

// 1 · sıvı sekme göstergesi: seçili sekmenin altında kayan, varınca esneyen hap
const sekmeKonum = new WeakMap();
function sekmeleriDiz() {
  for (const s of document.querySelectorAll('.sekme:not(.dort)')) {
    const b = s.querySelector('button[aria-pressed=true]');
    if (!b || !s.offsetParent) continue;
    let k = s.querySelector(':scope > .kayan');
    if (!k) { k = document.createElement('i'); k.className = 'kayan'; s.prepend(k); }
    const x = b.offsetLeft, w = b.offsetWidth, once = sekmeKonum.get(s);
    if (once && once.x === x && once.w === w) continue;
    if (!once) { k.style.transition = 'none'; requestAnimationFrame(() => { k.style.transition = ''; }); }
    k.style.setProperty('--x', `${x}px`); k.style.setProperty('--w', `${w}px`);
    if (once && !azHareket.matches) { k.classList.remove('akar'); void k.offsetWidth; k.classList.add('akar'); }
    sekmeKonum.set(s, { x, w });
    s.classList.add('hazir');
  }
}

// 2 · zıplayan sayılar: bir ölçü değişince rakam yerine sıçrar
const sonDeger = new Map();
function sayilariIzle() {
  for (const i of document.querySelectorAll('.sayac input')) {
    const k = i.dataset.k; if (!k) continue;
    const once = sonDeger.get(k);
    if (once !== undefined && once !== i.value && !azHareket.matches) { i.classList.remove('zipla'); void i.offsetWidth; i.classList.add('zipla'); }
    sonDeger.set(k, i.value);
  }
}

let bekleyen = 0;
const tara = () => { if (bekleyen) return; bekleyen = requestAnimationFrame(() => { bekleyen = 0; sekmeleriDiz(); sayilariIzle(); }); };
new MutationObserver(tara).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden', 'class'] });
addEventListener('resize', () => { for (const s of document.querySelectorAll('.sekme')) sekmeKonum.delete(s); tara(); });
tara();
