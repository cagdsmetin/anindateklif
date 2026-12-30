#!/usr/bin/env node
// Web sunucusu (Railway just-mercy). `serve -s dist` yerine geçer; tek farkı:
// uygulamada karşılığı olmayan adresler, gövdesi yine index.html olmak üzere
// gerçek 404 durum koduyla döner (arama motorları "soft 404" görmesin).
// Uygulama rotaları app/ klasöründen açılışta çıkarılır, elle liste tutulmaz.
// public/serve.json'daki redirects ve headers aynen uygulanır.
// Bağımlılık yok: node scripts/sunucu.mjs  (PORT ortam değişkeni, varsayılan 3000)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(KOK, process.env.DIST_DIR || 'dist');
const APP = path.join(KOK, 'app');
const PORT = Number(process.env.PORT || 3000);

// ---------------------------------------------------------------- rotalar
function rotalar() {
  const sabit = new Set(['/']);
  const desen = [];
  (function gez(klasor, parcalar) {
    for (const ad of fs.readdirSync(klasor, { withFileTypes: true })) {
      if (ad.isDirectory()) {
        const p = /^\(.*\)$/.test(ad.name) ? parcalar : [...parcalar, ad.name];
        gez(path.join(klasor, ad.name), p);
        continue;
      }
      if (!/\.(tsx?|jsx?)$/.test(ad.name)) continue;
      const govde = ad.name.replace(/\.(tsx?|jsx?)$/, '');
      if (govde.startsWith('_') || govde.startsWith('+')) continue;
      const p = govde === 'index' ? parcalar : [...parcalar, govde];
      const yol = '/' + p.join('/');
      if (p.some((s) => s.startsWith('['))) {
        const rx = p.map((s) => (s.startsWith('[...') ? '.+' : s.startsWith('[') ? '[^/]+' : s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('/');
        desen.push(new RegExp('^/' + rx + '/?$'));
      } else sabit.add(yol);
    }
  })(APP, []);
  return { sabit, desen };
}
const ROTA = rotalar();
const uygulamaRotasi = (y) => {
  const t = y.length > 1 ? y.replace(/\/+$/, '') : y;
  return ROTA.sabit.has(t) || ROTA.desen.some((r) => r.test(t));
};

// ---------------------------------------------------------- serve.json
let ayar = {};
try { ayar = JSON.parse(fs.readFileSync(path.join(DIST, 'serve.json'), 'utf8')); } catch {}
const globRx = (g) => new RegExp('^' + g
  .replace(/[.+^${}[\]\\]/g, '\\$&')
  .replace(/@\(([^)]*)\)/g, '($1)')
  .replace(/\*\*\//g, '\u0000')
  .replace(/\*\*$/, '\u0001')
  .replace(/\*/g, '[^/]*')
  .replace(/\?/g, '[^/]')
  .replace(/\u0000/g, '(?:.*/)?')
  .replace(/\u0001/g, '.*') + '$');
const BASLIK = (ayar.headers || []).map((h) => ({ rx: globRx(h.source.replace(/^\//, '')), basliklar: h.headers }));
const YONLENDIR = new Map((ayar.redirects || []).map((r) => [r.source, r]));

// ---------------------------------------------------------------- dosyalar
const TUR = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.pdf': 'application/pdf',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.wasm': 'application/wasm',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.webmanifest': 'application/manifest+json',
};
const SIKISTIR = /^(text\/|application\/(javascript|json|xml|manifest)|image\/svg)/;
const onbellek = new Map(); // tam yol -> {mtime, ham, gzip, br}

function dosyaBul(yol) {
  let goreli;
  try { goreli = decodeURIComponent(yol); } catch { return null; }
  const tam = path.join(DIST, path.normalize(goreli));
  if (!tam.startsWith(DIST)) return null;
  for (const aday of [tam, path.join(tam, 'index.html')]) {
    try {
      const st = fs.statSync(aday);
      if (st.isFile()) return { tam: aday, st };
    } catch {}
  }
  return null;
}

// Çerez onaylı ölçüm (public/olcum.js) yalnız tanıtım sayfalarına eklenir; uygulama ekranları,
// bağlantı dönüş sayfaları ve 3B çizim ekranı dışarıda kalır.
const OLCUM_GA = 'G-TGSRQ98RVW';
const OLCUM_CLARITY = '10143y6schc';
const OLCUM_DISI = /^(baglan-|asistan-figur\/|tasarim3d\/|google|yandex_)/;
function olcumlu(goreli, yol, govde) {
  if (OLCUM_DISI.test(goreli)) return null;
  const uygulama = goreli === 'index.html'; // ana sayfa uygulamanın içinde: yalnız "/" ve "/landing", Clarity yok
  if (uygulama && yol !== '/' && yol !== '/landing') return null;
  const gizli = goreli.startsWith('de/') || goreli === 'de.html' ? '/de/datenschutz.html'
    : goreli.startsWith('en/') || goreli === 'en.html' ? '/en/privacy.html' : '/gizlilik.html';
  let e = `<script src="/olcum.js" defer data-ga="${OLCUM_GA}" data-gizlilik="${gizli}"`;
  if (uygulama) e += ' data-yalniz="/,/landing" data-oturum="session_token_v1"';
  else if (goreli !== 'teklif-olustur.html') e += ` data-clarity="${OLCUM_CLARITY}"`;
  return Buffer.from(govde.toString('utf8').replace('</head>', () => e + '></script>\n</head>'));
}

function gonder(req, res, { tam, st }, durum, gorunenYol) {
  const goreli = path.relative(DIST, tam).split(path.sep).join('/');
  const tur = TUR[path.extname(tam).toLowerCase()] || 'application/octet-stream';
  const basliklar = { 'Content-Type': tur, 'Last-Modified': st.mtime.toUTCString(), 'Vary': 'Accept-Encoding' };
  const etag = `W/"${st.size.toString(16)}-${st.mtimeMs.toString(16)}"`;
  basliklar.ETag = etag;
  for (const h of BASLIK) if (h.rx.test(goreli)) for (const { key, value } of h.basliklar) basliklar[key] = value;
  if (durum === 404) basliklar['Cache-Control'] = 'no-cache';

  if (durum === 200 && req.headers['if-none-match'] === etag) {
    res.writeHead(304, basliklar);
    return res.end();
  }
  let govde = null;
  const kabul = String(req.headers['accept-encoding'] || '');
  const etiketli = path.extname(tam) === '.html' ? olcumlu(goreli, gorunenYol, fs.readFileSync(tam)) : null;
  if (etiketli) {
    delete basliklar.ETag; delete basliklar['Last-Modified'];
    basliklar['Cache-Control'] ||= 'no-cache';
    govde = etiketli;
    if (/\bgzip\b/.test(kabul)) { govde = zlib.gzipSync(etiketli); basliklar['Content-Encoding'] = 'gzip'; }
  }
  if (!etiketli && SIKISTIR.test(tur) && st.size > 1024) {
    let k = onbellek.get(tam);
    if (!k || k.mtime !== st.mtimeMs) {
      k = { mtime: st.mtimeMs, ham: fs.readFileSync(tam) };
      onbellek.set(tam, k);
    }
    if (/\bbr\b/.test(kabul)) {
      k.br ||= zlib.brotliCompressSync(k.ham, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } });
      govde = k.br; basliklar['Content-Encoding'] = 'br';
    } else if (/\bgzip\b/.test(kabul)) {
      k.gzip ||= zlib.gzipSync(k.ham, { level: 6 });
      govde = k.gzip; basliklar['Content-Encoding'] = 'gzip';
    } else govde = k.ham;
  }
  if (govde) {
    basliklar['Content-Length'] = govde.length;
    res.writeHead(durum, basliklar);
    return res.end(req.method === 'HEAD' ? undefined : govde);
  }
  basliklar['Content-Length'] = st.size;
  res.writeHead(durum, basliklar);
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(tam).pipe(res);
}

const INDEX = () => dosyaBul('/index.html');

const sunucu = http.createServer((req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      return res.end();
    }
    const url = new URL(req.url, 'http://x');
    const yol = url.pathname;
    const y = YONLENDIR.get(yol) || YONLENDIR.get(yol.replace(/\/+$/, ''));
    if (y) {
      res.writeHead(y.type || 301, { Location: y.destination + url.search });
      return res.end();
    }
    const dosya = yol !== '/' && dosyaBul(yol);
    // Klasör adresi sonda / olmadan gelirse göreli bağlantılar bozulmasın diye / ekle (serve gibi).
    if (dosya && !yol.endsWith('/') && path.basename(dosya.tam) === 'index.html' && !yol.endsWith('index.html')) {
      res.writeHead(301, { Location: yol + '/' + url.search });
      return res.end();
    }
    if (dosya) return gonder(req, res, dosya, 200, yol);
    // Dosya yok: SPA gövdesi her durumda gönderilir (sayfa yine açılır),
    // yalnız uygulamada karşılığı olmayan adreste durum kodu 404 olur.
    return gonder(req, res, INDEX(), uygulamaRotasi(yol) ? 200 : 404, yol);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});

sunucu.listen(PORT, '0.0.0.0', () => {
  console.log(`Sunucu :${PORT} — ${ROTA.sabit.size} uygulama rotası, ${BASLIK.length} başlık kuralı, ${YONLENDIR.size} yönlendirme`);
});
