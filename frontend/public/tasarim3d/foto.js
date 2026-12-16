// Görüntü hattı: fotoğraf çözümlemesi, ortam haritası, kare biriktirme (yumuşak gölge + kenar yumuşatma),
// fotoğrafla birleştirme ve ön plan fırçası. Hesap doğrusal ışıkta yapılır, son geçişte sRGB'ye çevrilir.
import * as THREE from 'three';

const PI = Math.PI;
const dog = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const DOG = Float32Array.from({ length: 256 }, (_, i) => dog(i / 255));
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const gec = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tuval = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Dağınık gökyüzü ışığı gölgeli örneklerle verildiği için haritanın gölgesiz katkısı kısılır.
THREE.ShaderChunk.lights_fragment_maps = THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal )', 'iblIrradiance += 0.16 * getIBLIrradiance( geometryNormal )');

// ---------- fotoğraf çözümlemesi ----------
export function fotoAnaliz(c) {
  const w = 160, h = Math.max(40, Math.round((160 * c.height) / c.width)), k = tuval(w, h), x = k.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  const al = (i) => [DOG[d[i * 4]], DOG[d[i * 4 + 1]], DOG[d[i * 4 + 2]]];
  const ort = (L) => { const t = [0, 0, 0]; for (const c of L) for (let j = 0; j < 3; j++) t[j] += c[j] / L.length; return t; };
  const gok = [], yer = [], yan = [[], []]; let enAlt = 0;
  for (let u = 0; u < w; u++) {
    let v = 0;
    for (; v < h * 0.7; v++) { // gökyüzü: üst kenardan kesintisiz inen mavi ya da parlak renksiz bölge
      const i = v * w + u, [r, g, b] = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
      if (!((b > 110 && b >= g && b > r + 12) || (Math.min(r, g, b) > 175 && Math.max(r, g, b) - Math.min(r, g, b) < 40))) break;
      const p = al(i); gok.push([...p, v]); yan[u < w / 2 ? 0 : 1].push(lum(p));
    }
    enAlt = Math.max(enAlt, v);
    for (; v < h; v++) if (v > h * 0.3) yer.push(al(v * w + u));
  }
  const goklu = gok.length > w * h * 0.025;
  const ust = goklu ? ort(gok.filter((p) => p[3] <= enAlt * 0.35)).slice(0, 3) : [0.3, 0.42, 0.6];
  const ufuk = goklu ? ort(gok.filter((p) => p[3] >= enAlt * 0.35 || enAlt < 3)).slice(0, 3).map((v, j) => v || ust[j]) : [0.62, 0.7, 0.78];
  yer.sort((a, b) => lum(a) - lum(b));
  const yuz = (a, b) => ort(yer.slice(Math.floor(yer.length * a), Math.max(Math.floor(yer.length * a) + 1, Math.floor(yer.length * b))));
  const parlak = yuz(0.93, 0.985), acik = yuz(0.55, 0.9), koyu = yuz(0.05, 0.2), zem = yuz(0.2, 0.8), siyah = yuz(0, 0.006);
  const mavi = goklu ? Math.min(1, Math.max(0, (ust[2] - ust[0]) / (ust[2] + 0.01) / 0.6)) : 0.3; // açık hava ölçüsü
  const pn = parlak.map((v) => v / Math.max(...parlak, 1e-3));
  const gm = Math.max(...ust.map((v, j) => v + ufuk[j]));
  // kumlanma: düz bölgelerde komşu farkı
  const n = 256, m = tuval(n, n), y = m.getContext('2d', { willReadFrequently: true }), f = [];
  for (const [a, b] of [[0.5, 0.15], [0.3, 0.7], [0.7, 0.6]]) {
    y.drawImage(c, -Math.max(0, c.width - n) * a, -Math.max(0, c.height - n) * b);
    const q = y.getImageData(0, 0, n, n).data;
    for (let v = 8; v < n - 8; v += 8) for (let u = 8; u < n - 8; u += 8) {
      let t = 0; for (let s = 0; s < 16; s++) { const i = ((v + (s >> 2)) * n + u + (s & 3)) * 4; t += Math.abs(q[i + 1] - (q[i - 3] + q[i + 5]) / 2); } f.push(t / 16 / 255);
    }
  }
  f.sort((a, b) => a - b);
  return {
    goklu, ust, ufuk, zem, siyah: Math.min(0.006, lum(siyah)), acikLum: lum(acik),
    gunesRenk: [1, 1 - (1 - pn[1]) * 0.5 - 0.03, 1 - (1 - pn[2]) * 0.5 - 0.1],
    gokRenk: ust.map((v, j) => 0.45 + (0.55 * (v + ufuk[j])) / gm),
    pay: Math.min(0.5, Math.max(0.2, (lum(koyu) / (lum(acik) + 0.01)) * 1.1 + (1 - mavi) * 0.15)), // gölgede kalan ışık payı
    poz: Math.min(1.15, Math.max(0.35, lum(parlak) / 0.78)),
    yon: yan[0].length && ort(yan[0].map((v) => [v, 0, 0]))[0] < (ort(yan[1].map((v) => [v, 0, 0]))[0] || 0) ? 232 : 128,
    gren: Math.min(0.022, Math.max(0.004, f[Math.floor(f.length * 0.2)])),
  };
}

// ---------- ortam haritası (eşdikdörtgen, HDR) ----------
const karma = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function gurultu(x, y) {
  let t = 0, g = 0.5;
  for (let i = 0; i < 5; i++, g /= 2, x *= 2.03, y *= 2.03) {
    const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
    t += g * ((karma(X, Y) * (1 - u) + karma(X + 1, Y) * u) * (1 - v) + (karma(X, Y + 1) * (1 - u) + karma(X + 1, Y + 1) * u) * v);
  }
  return t;
}
/** r: {ust, ufuk, zem, goklu}; foto verilirse ön yarıya fotoğraf, arka yarıya aynası yerleşir. yaw/ufukY fotoğraf kamerasından. */
export function ortamYap(r, foto, yaw = 0, ufukY = 0.4) {
  const W = 1024, H = 512, v = new Uint16Array(W * H * 4), yari = THREE.DataUtils.toHalfFloat, bir = yari(1);
  let d, fw = 512, fh;
  if (foto) { fh = Math.round((fw * foto.height) / foto.width); const k = tuval(fw, fh), x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(foto, 0, 0, fw, fh); d = x.getImageData(0, 0, fw, fh).data; }
  ufukY = Math.min(0.85, Math.max(0.12, ufukY));
  for (let j = 0; j < H; j++) {
    const e = ((j + 0.5) / H - 0.5) * 180, yuk = Math.sin((Math.abs(e) * PI) / 180);
    const ka = e > 0 ? 1 - (r.goklu ? gec(9, 27, e) : gec(5, 20, e)) : 1 - gec(20, 55, -e);
    const sat = foto && Math.min(fh - 1, Math.max(0, Math.floor((e > 0 ? ufukY * (1 - e / 50) : ufukY - (e / 65) * (1 - ufukY)) * fh)));
    for (let i = 0; i < W; i++) {
      const fi = ((i + 0.5) / W - 0.5) * 2 * PI;
      let c;
      if (e > 0) { const t = yuk ** (r.bulut ? 0.8 : 0.55); c = [0, 1, 2].map((k) => r.ufuk[k] * (1 - t) + r.ust[k] * t); } else { const t = r.bulut ? gec(5, 14, -e) : gec(0, 5, -e); c = [0, 1, 2].map((k) => r.ufuk[k] * (1 - t) + r.zem[k] * t); }
      if (r.bulut && e > 2) { const q = 2.6 / (yuk + 0.22), b = gec(0.46, 0.74, gurultu(Math.cos(fi) * q + 9, Math.sin(fi) * q + 4)) * 0.75 * gec(2, 14, e); c = c.map((a) => a + (0.95 - a) * b); }
      if (foto && ka > 0) {
        let g = PI / 2 - fi - yaw; g = Math.atan2(Math.sin(g), Math.cos(g));
        const s = 0.5 - (Math.abs(g) < PI / 2 ? g : Math.sign(g) * (PI - Math.abs(g))) / PI;
        const n = (sat * fw + Math.min(fw - 1, Math.floor(s * fw))) * 4;
        c = c.map((a, k) => a + (DOG[d[n + k]] - a) * ka);
      }
      const l = lum(c), p = 1 + 0.7 * gec(0.55, 1, l), n = (j * W + i) * 4; // parlak yerleri kırpılmadan önceki değerine yaklaştır
      v[n] = yari(c[0] * p); v[n + 1] = yari(c[1] * p); v[n + 2] = yari(c[2] * p); v[n + 3] = bir;
    }
  }
  const t = new THREE.DataTexture(v, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
}

// ---------- malzeme ----------
const GURULTU = `varying vec3 vDunya; varying vec3 vYer;
float kr(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float gr(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(kr(i),kr(i+vec3(1,0,0)),f.x),mix(kr(i+vec3(0,1,0)),kr(i+vec3(1,1,0)),f.x),f.y),mix(mix(kr(i+vec3(0,0,1)),kr(i+vec3(1,0,1)),f.x),mix(kr(i+vec3(0,1,1)),kr(i+vec3(1,1,1)),f.x),f.y),f.z);}\n`;
const yama = (m, anahtar, fn) => {
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vDunya; varying vec3 vYer;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvDunya=(modelMatrix*vec4(transformed,1.)).xyz; vYer=modelMatrix[3].xyz;');
    s.fragmentShader = GURULTU + fn(s.fragmentShader);
  };
  m.customProgramCacheKey = () => anahtar;
};
/** Toz boya pütürü ve Fresnel'li, arkası görünen cam. */
export function malzemeIsle(M) {
  for (const m of [M.frame, M.lamel]) yama(m, 'tozboya', (f) => f
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=.86+.28*gr(vDunya*7.);')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 p=vDunya*420.; float sil=1.-smoothstep(.25,1.1,length(fwidth(p)));
        normal=normalize(normal+(vec3(gr(p),gr(p+31.),gr(p+67.))-.5)*.16*sil+(vec3(gr(vDunya*3.),gr(vDunya*3.+9.),gr(vDunya*3.+21.))-.5)*.02); }`));
  for (const cm of [M.glass, M.tavanCam].filter(Boolean)) yama(cm, 'cam', (f) => f
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal=normalize(normal+(vec3(kr(vYer*3.7),kr(vYer*5.1+2.),kr(vYer*7.3+5.))-.5)*.022+(vec3(gr(vDunya*1.7),gr(vDunya*1.7+9.),gr(vDunya*1.7+21.))-.5)*.016);`)
    .replace('#include <opaque_fragment>', `
      float fr=.1+.9*pow(1.-clamp(abs(dot(normal,geometryViewDir)),0.,1.),5.);
      gl_FragColor=vec4(reflectedLight.indirectSpecular+min(reflectedLight.directSpecular*.04,vec3(.25))+totalDiffuse*(.05+.7*max(opacity-.12,0.)),1.-(1.-fr)*(1.-opacity));`)
    .replace('#include <premultiplied_alpha_fragment>', ''));
}

/** Fotoğraf zemininde gölge: fotoğrafın kendi pikselini ışık oranıyla çarpar. */
export function golgeMalzeme() {
  const m = new THREE.ShadowMaterial();
  m.premultipliedAlpha = true; m.depthWrite = false; m.fog = false;
  m.u = { tFoto: { value: null }, coz: { value: new THREE.Vector2(1, 1) }, gE: { value: new THREE.Color() }, kE: { value: new THREE.Color() }, agir: { value: 1 }, acikLum: { value: 0.4 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.u);
    const g = (i) => `getShadow(directionalShadowMap[${i}],directionalLightShadows[${i}].shadowMapSize,directionalLightShadows[${i}].shadowIntensity,directionalLightShadows[${i}].shadowBias,directionalLightShadows[${i}].shadowRadius,vDirectionalShadowCoord[${i}])`;
    s.fragmentShader = 'uniform sampler2D tFoto; uniform vec2 coz; uniform vec3 gE,kE; uniform float agir,acikLum;\n' + s.fragmentShader.replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );', `
      vec2 uv=gl_FragCoord.xy/coz; vec3 f0=texture2D(tFoto,uv).rgb;
      float yerel=dot(textureLod(tFoto,uv,4.).rgb,vec3(.2126,.7152,.0722))/acikLum;
      vec3 g=gE*(.12+.88*smoothstep(.18,.62,yerel));
      vec3 f=(g*${g(0)}+kE*(1.-agir*(1.-${g(1)})))/(g+kE);
      float a=1.-min(f.r,min(f.g,f.b));
      gl_FragColor=vec4(f0*(f-(1.-a)),a);`);
  };
  return m;
}

// ---------- görüntü hattı ----------
const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
const DORT = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function hatKur({ R, sahne, kam, gunes, gok, golge }) {
  const G = golge.material.u;
  const dortgen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); dortgen.frustumCulled = false;
  const ds = new THREE.Scene().add(dortgen), dk = new THREE.Camera();
  const topla = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: DORT, fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){gl_FragColor=min(texture2D(t,vUv),vec4(40.));}', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
  const bit = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader: DORT,
    uniforms: { t: { value: null }, n: { value: 1 }, tFoto: { value: null }, fotoda: { value: 0 }, siyah: { value: 0 }, gren: { value: 0 }, px: { value: new THREE.Vector2() } },
    fragmentShader: `uniform sampler2D t,tFoto; uniform float n,fotoda,siyah,gren; uniform vec2 px; varying vec2 vUv;
      float kr(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){
        vec4 o=texture2D(t,vUv), b=(texture2D(t,vUv+vec2(px.x,0.))+texture2D(t,vUv-vec2(px.x,0.))+texture2D(t,vUv+vec2(0.,px.y))+texture2D(t,vUv-vec2(0.,px.y)))*.25;
        o=max(o+(o-b)*.22,0.)/n; float a=min(o.a,1.); vec3 c=o.rgb;
        float p=max(c.r,max(c.g,c.b)); if(p>.78){float y=1.-.0484/(p-.56); c*=y/p; c=mix(c,vec3(y),1.-1./(.12*(p-y)+1.));}
        if(fotoda>.5) c=siyah*a+c*(1.-siyah)+texture2D(tFoto,vUv).rgb*(1.-a);
        c=mix(1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,c*12.92,step(c,vec3(.0031308)));
        c+=gren*a*(kr(gl_FragCoord.xy)+kr(gl_FragCoord.xy+71.7)-1.)*1.6;
        gl_FragColor=vec4(c,1.);
      }`,
  });
  let rt, bi, say = 0;
  const b2 = new THREE.Vector2(), yon = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();
  const hat = {
    // ışık kurulumu: hedef, güneş yönü (birim), uzaklık, güneş yarıçapı
    hedef: new THREE.Vector3(), yon: new THREE.Vector3(0, 1, 0), uzak: 30,
    fotoKur(f) { G.tFoto.value = bit.uniforms.tFoto.value = f?.tex || null; bit.uniforms.fotoda.value = f ? 1 : 0; if (f) { bit.uniforms.siyah.value = f.an.siyah; bit.uniforms.gren.value = f.an.gren; G.acikLum.value = f.an.acikLum; } else bit.uniforms.siyah.value = bit.uniforms.gren.value = 0; },
    isikKur(gE, kE) { G.gE.value.copy(gE); G.kE.value.copy(kE); },
    ornek(i) { // i < 0: hareket sırasında tek hızlı kare
      R.getDrawingBufferSize(b2);
      if (!rt || rt.width !== b2.x || rt.height !== b2.y) {
        rt?.dispose(); bi?.dispose();
        const o = { type: THREE.HalfFloatType, generateMipmaps: false };
        rt = new THREE.WebGLRenderTarget(b2.x, b2.y, { ...o, samples: b2.x * b2.y < 2.6e6 ? 4 : 0 });
        bi = new THREE.WebGLRenderTarget(b2.x, b2.y, { ...o, depthBuffer: false });
        G.coz.value.copy(b2); bit.uniforms.px.value.set(1 / b2.x, 1 / b2.y);
      }
      const hizli = i < 0;
      yon.copy(hat.yon);
      if (!hizli) { // güneş diski ve gökyüzü kubbesi örnekleri
        X.set(yon.z, 0, -yon.x).normalize(); Y.crossVectors(yon, X);
        const r = 0.022 * Math.sqrt(halton(i + 1, 5)), a = i * 2.39996; yon.addScaledVector(X, r * Math.cos(a)).addScaledVector(Y, r * Math.sin(a)).normalize();
        kam.setViewOffset(b2.x, b2.y, halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, b2.x, b2.y);
      }
      gunes.position.copy(hat.hedef).addScaledVector(yon, hat.uzak);
      const y = hizli ? 1 : 0.1 + 0.9 * ((0.5 + (i + 1) * 0.7548777) % 1), f = ((i + 1) * 0.5698403 % 1) * 2 * PI, q = Math.sqrt(1 - y * y);
      gok.position.copy(hat.hedef).addScaledVector(yon.set(q * Math.cos(f) + 1e-3, y, q * Math.sin(f)), hat.uzak);
      gok.shadow.intensity = hizli ? 0.35 : 1; G.agir.value = hizli ? 1 : y / 0.55;
      const eski = gok.intensity; if (hizli) gok.intensity *= 0.6;
      R.setRenderTarget(rt); R.setClearColor(0, 0); R.render(sahne, kam);
      gok.intensity = eski; kam.clearViewOffset();
      if (hizli) say = 0; else {
        if (i === 0) { R.setRenderTarget(bi); R.clear(); say = 0; }
        dortgen.material = topla; topla.uniforms.t.value = rt.texture;
        R.autoClear = false; R.setRenderTarget(bi); R.render(ds, dk); R.autoClear = true; say++;
      }
      R.setRenderTarget(null);
    },
    goster() { dortgen.material = bit; bit.uniforms.t.value = say ? bi.texture : rt.texture; bit.uniforms.n.value = say || 1; R.render(ds, dk); },
    hizli() { hat.ornek(-1); hat.goster(); },
    tam(n) { for (let i = 0; i < n; i++) hat.ornek(i); hat.goster(); },
  };
  return hat;
}

// ---------- ön plan fırçası ----------
/** Boyanan yerde özgün fotoğraf yapının üstünde kalır. `akilli` iken fırça, çizginin başladığı renge benzeyen pikselleri tutar. */
export function firca(c, ust) {
  const w = (ust.width = c.width), h = (ust.height = c.height), x = ust.getContext('2d'), d = c.getContext('2d').getImageData(0, 0, w, h).data;
  let ms = new Uint8Array(w * h), ref = [0, 0, 0], son = null; const gecmis = [];
  const o = {
    boyut: 0.03, akilli: true, sil: false, boyali: false, goster: false,
    get geri() { return gecmis.length; },
    yaz(x0 = 0, y0 = 0, x1 = w, y1 = h) {
      x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(w, x1); y1 = Math.min(h, y1); if (x1 <= x0 || y1 <= y0) return;
      const im = x.createImageData(x1 - x0, y1 - y0), q = im.data, t = o.goster ? 0.45 : 0;
      for (let v = y0, n = 0; v < y1; v++) for (let u = x0; u < x1; u++, n += 4) {
        const i = v * w + u, j = i * 4;
        q[n] = d[j] + (42 - d[j]) * t; q[n + 1] = d[j + 1] + (190 - d[j + 1]) * t; q[n + 2] = d[j + 2] + (180 - d[j + 2]) * t; q[n + 3] = ms[i];
      }
      x.putImageData(im, x0, y0);
    },
    damga(px, py, r) {
      const x0 = Math.floor(px - r), y0 = Math.floor(py - r), x1 = Math.ceil(px + r), y1 = Math.ceil(py + r), [rl, ra, rb] = ref, akl = o.akilli && !o.sil;
      for (let v = Math.max(0, y0); v < Math.min(h, y1); v++) for (let u = Math.max(0, x0); u < Math.min(w, x1); u++) {
        const s = Math.hypot(u - px, v - py) / r; if (s >= 1) continue;
        let a = akl ? gec(1, 0.9, s) : gec(1, 0.72, s); const i = v * w + u;
        if (akl) { const j = i * 4, R = d[j], G = d[j + 1], B = d[j + 2]; a *= gec(52, 26, Math.hypot(((R + G + B) / 3 - rl) * 0.42, R - G - ra, (R + G) / 2 - B - rb)); }
        const k = a * 255; if (o.sil) ms[i] = Math.min(ms[i], 255 - k); else if (k > ms[i]) ms[i] = k;
      }
      return [x0, y0, x1, y1];
    },
    basla(px, py) {
      gecmis.push(ms.slice()); if (gecmis.length > 8) gecmis.shift();
      const L = []; // başlangıç rengi: 5×5 ortanca
      for (let v = -2; v < 3; v++) for (let u = -2; u < 3; u++) { const j = (Math.min(h - 1, Math.max(0, Math.round(py) + v)) * w + Math.min(w - 1, Math.max(0, Math.round(px) + u))) * 4, [R, G, B] = [d[j], d[j + 1], d[j + 2]]; L.push([(R + G + B) / 3, R - G, (R + G) / 2 - B]); }
      ref = L.sort((a, b) => a[0] - b[0])[12]; son = [px, py]; o.surukle(px, py);
    },
    surukle(px, py) {
      const r = Math.max(3, o.boyut * w), n = Math.max(1, Math.ceil(Math.hypot(px - son[0], py - son[1]) / (r * 0.35)));
      for (let i = 1; i <= n; i++) o.damga(son[0] + ((px - son[0]) * i) / n, son[1] + ((py - son[1]) * i) / n, r);
      const a = Math.min(px, son[0]) - r, b = Math.min(py, son[1]) - r, e = Math.max(px, son[0]) + r, f = Math.max(py, son[1]) + r;
      o.yaz(Math.floor(a), Math.floor(b), Math.ceil(e), Math.ceil(f)); son = [px, py]; o.boyali = true;
    },
    geriAl() { if (gecmis.length) { ms = gecmis.pop(); o.yaz(); } },
  };
  return o;
}
