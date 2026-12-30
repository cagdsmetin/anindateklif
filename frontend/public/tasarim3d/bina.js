// Çevre binaları: dokulu cephe (sıva, tuğla, taş, ahşap), kabartma (bump), doğramalı pencere ve arkasında
// derinliği olan oda (interior mapping), denizlik, subasman, kapı, balkon, parapet, kiremit çatı, oluk ve iniş borusu.
// Aynı malzemeli parçalar tek geometride birleşir: kalabalık sokakta da çizim hafif kalır.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { DUVARLAR } from './dokular.js';

/** Gece (ışıklar yanınca) pencerelerin bir kısmı içeriden aydınlanır. */
export const BINA_GECE = { value: 0 };
const aplikM = new THREE.MeshStandardMaterial({ color: '#f3e6c8', emissive: '#ffc77a', emissiveIntensity: 0, roughness: 0.4 });
/** Gece/gündüz: pencere içleri ve kapı aplikleri. */
export function binaGece(v) { BINA_GECE.value = v ? 1 : 0; aplikM.emissiveIntensity = v ? 4 : 0; }

export const BINA_CATI = { duz: 'Düz çatı (parapet)', teras: 'Teras korkuluklu', besik: 'Beşik çatı (kiremit)', kirma: 'Kırma çatı (kiremit)' };
export const BINA_KAPLAMA = { siva: 'Sıva', tugla: 'Kırmızı tuğla', tuglaBeyaz: 'Beyaz tuğla', tas: 'Taş kaplama', ahsap: 'Ahşap lambri', beton: 'Brüt beton' };
export const BINA_RENK = { krem: ['Krem', '#efe5d2'], beyaz: ['Beyaz', '#f4f2ee'], bej: ['Bej', '#e0cda9'], gri: ['Açık gri', '#c9c8c3'], antrasit: ['Antrasit', '#6a6d70'], terra: ['Kiremit', '#d39a76'] };
export const BINA_DOGRAMA = { beyaz: ['Beyaz PVC', '#f3f2ee'], antrasit: ['Antrasit', '#3a3e42'], ahsap: ['Ahşap', '#7a5233'] };
export const BINA_KIREMIT = { kirmizi: 'Kırmızı kiremit', antrasit: 'Antrasit kiremit' };

// ---------- doku tuvalleri ----------
const tuval = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
function rastgele(t) { let a = t; return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const KIREMIT_TON = { kirmizi: [[176, 84, 52], [160, 72, 44], [188, 98, 62], [150, 66, 44]], antrasit: [[74, 76, 80], [64, 66, 70], [86, 88, 92], [70, 70, 72]] };
const CIZ = {
  ...Object.fromEntries(Object.entries(DUVARLAR).filter(([, v]) => v.ciz).map(([k, v]) => [k, { m: v.m, ciz: v.ciz }])),
  siva: { m: 2.4, ciz: (x, n, R) => { // ince perdah sıva: mala izi + kum, renk malzemeden gelir
    x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, n, n);
    for (let i = 0; i < 260; i++) { const a = R() * n, b = R() * n, r = n * (0.02 + R() * 0.07), g = x.createRadialGradient(a, b, 0, a, b, r), k = R() < 0.5 ? '0,0,0' : '255,255,255'; g.addColorStop(0, `rgba(${k},.022)`); g.addColorStop(1, `rgba(${k},0)`); x.fillStyle = g; x.fillRect(a - r, b - r, 2 * r, 2 * r); }
    for (let i = 0; i < 50000; i++) { const g = 215 + R() * 40; x.fillStyle = `rgba(${g},${g},${g},.25)`; x.fillRect(R() * n, R() * n, 1.2, 1.2); }
    for (let i = 0; i < 5000; i++) { x.fillStyle = 'rgba(120,120,120,.12)'; x.fillRect(R() * n, R() * n, 1, 1); }
  } },
  subasman: { m: 2, ciz: (x, n, R) => DUVARLAR.tas.ciz(x, n, R) },
  kiremit: { m: 1.6, ciz: (x, n, R, ton = 'kirmizi') => { // Marsilya kiremidi: sıra sıra, ortası kabarık, alt kenarı gölgeli
    const T = KIREMIT_TON[ton], sat = 8, sut = 7, h = n / sat, w = n / sut;
    x.fillStyle = '#2a1a12'; x.fillRect(0, 0, n, n);
    for (let j = 0; j < sat; j++) for (let i = -1; i <= sut; i++) {
      const t = T[(R() * T.length) | 0], k = 0.86 + R() * 0.24, a = i * w + (j % 2 ? w / 2 : 0), y = j * h;
      const g = x.createLinearGradient(a, 0, a + w, 0);
      g.addColorStop(0, `rgb(${t[0] * k * 0.62},${t[1] * k * 0.62},${t[2] * k * 0.62})`); g.addColorStop(0.45, `rgb(${t[0] * k * 1.08},${t[1] * k * 1.08},${t[2] * k * 1.08})`); g.addColorStop(1, `rgb(${t[0] * k * 0.55},${t[1] * k * 0.55},${t[2] * k * 0.55})`);
      x.fillStyle = g; x.beginPath(); x.roundRect(a + 1, y, w - 2, h * 0.96, [2, 2, w * 0.18, w * 0.18]); x.fill();
      const v = x.createLinearGradient(0, y, 0, y + h); v.addColorStop(0, 'rgba(0,0,0,.35)'); v.addColorStop(0.25, 'rgba(0,0,0,0)'); v.addColorStop(0.9, 'rgba(255,255,255,.06)'); v.addColorStop(1, 'rgba(0,0,0,.45)');
      x.fillStyle = v; x.fillRect(a + 1, y, w - 2, h);
      for (let q = 0; q < 14; q++) { x.fillStyle = R() < 0.5 ? 'rgba(30,20,10,.12)' : 'rgba(255,240,220,.06)'; x.beginPath(); x.ellipse(a + R() * w, y + R() * h, 3 + R() * 8, 2 + R() * 5, R() * 3, 0, 7); x.fill(); }
    }
  } },
};
const tuvaller = new Map();
function tuvalAl(ad, ton) {
  const k = `${ad}.${ton || ''}`;
  if (!tuvaller.has(k)) {
    const n = 1024, c = tuval(n); let h = 11; for (const s of k) h = (h * 31 + s.charCodeAt(0)) | 0;
    CIZ[ad].ciz(c.getContext('2d'), n, rastgele(h), ton);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    tuvaller.set(k, t);
  }
  return tuvaller.get(k);
}

// ---------- malzemeler ----------
// Dünya ölçüsünde doku + dokunun parlaklığından kabartma: kutu ölçüsü ne olursa olsun tuğla 22 cm görünür.
function dunyaMat(ad, renk, r, kabart) {
  const t = tuvalAl(ad), m = new THREE.MeshStandardMaterial({ color: renk, roughness: r });
  const u = { bT: { value: t }, bM: { value: CIZ[ad].m }, bB: { value: kabart } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vBw,vBn;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvBw=(modelMatrix*vec4(transformed,1.)).xyz; vBn=mat3(modelMatrix)*objectNormal;');
    s.fragmentShader = `varying vec3 vBw,vBn; uniform sampler2D bT; uniform float bM,bB; vec2 bUV;
vec3 bKabart(vec3 sp, vec3 sn, vec2 dH, float fd){ vec3 sx=dFdx(sp), sy=dFdy(sp), r1=cross(sy,sn), r2=cross(sn,sx); float det=dot(sx,r1)*fd; vec3 g=sign(det)*(dH.x*r1+dH.y*r2); return normalize(abs(det)*sn-g); }
` + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
  { vec3 n=normalize(vBn); bUV=abs(n.y)>.6?vBw.xz:vec2(dot(vBw.xz,normalize(vec2(-n.z,n.x)+1e-6)),-vBw.y); diffuseColor.rgb*=texture2D(bT,bUV/bM).rgb*1.08; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { float hh=dot(texture2D(bT,bUV/bM).rgb,vec3(.3,.59,.11)); normal=bKabart(-vViewPosition,normal,vec2(dFdx(hh),dFdy(hh))*bB,faceDirection); }`);
  };
  m.customProgramCacheKey = () => 'bina-dunya';
  return m;
}
const MAT = new Map();
const mat = (k, yap) => { if (!MAT.has(k)) MAT.set(k, yap()); return MAT.get(k); };
const KAPLAMA_PURUZ = { siva: [0.94, 0.07], tugla: [0.9, 0.55], tuglaBeyaz: [0.88, 0.45], tas: [0.93, 0.6], ahsap: [0.7, 0.25], beton: [0.86, 0.2] };
/** Binanın cephe malzemesi; tasarımda duvar dokusu seçildiyse onu kullanır (eski çizimler aynı kalsın). */
export function binaDuvarMat(b, Mbina, duvarD) {
  if (duvarD && !b.kaplama) return Mbina;
  const k = b.kaplama || 'siva', renk = k === 'siva' || k === 'beton' ? (BINA_RENK[b.renk] || BINA_RENK.krem)[1] : '#ffffff', [r, kb] = KAPLAMA_PURUZ[k];
  return mat(`duvar.${k}.${renk}`, () => dunyaMat(k, renk, r, kb));
}
const duzMat = (k, o) => mat(k, () => new THREE.MeshStandardMaterial(o));
const camMat = () => duzMat('cam', { color: '#9fb2ba', metalness: 1, roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false, envMapIntensity: 1.2 });
function kiremitMat(ton) {
  return mat(`kiremit.${ton}`, () => { const t = tuvalAl('kiremit', ton); return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2.2, roughness: 0.82, side: THREE.DoubleSide }); });
}

// ---------- oda içi (interior mapping): düz pencere camının arkasında ışınla izlenen sahte oda ----------
let odaMat = null;
function odaMalzeme() {
  if (odaMat) return odaMat;
  odaMat = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), gece: BINA_GECE },
    fog: true,
    vertexShader: `attribute vec4 oda; varying vec3 vW, vN; varying vec2 vUv; varying vec4 vOda;
#include <fog_pars_vertex>
void main(){ vUv=uv; vOda=oda; vN=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float gece; varying vec3 vW, vN; varying vec2 vUv; varying vec4 vOda;
#include <fog_pars_fragment>
float hs(float n){ return fract(sin(n)*43758.5453); }
void main(){
  vec3 n=normalize(vN), r=vec3(n.z,0.,-n.x), V=normalize(vW-cameraPosition);
  vec3 d=vec3(dot(V,r),V.y,dot(V,-n)); d.z=max(d.z,.02);
  float w=vOda.x, h=vOda.y, s=vOda.z, alt=vOda.w;
  vec3 p=vec3(vUv.x*w, vUv.y*h, 0.);
  float x0=-.5-hs(s*7.1)*1.2, x1=w+.5+hs(s*3.7)*1.2, y0=-alt, y1=h+.32, z1=3.+hs(s*5.3)*2.;
  float tx=d.x>0.?(x1-p.x)/d.x:(x0-p.x)/min(d.x,-1e-4), ty=d.y>0.?(y1-p.y)/d.y:(y0-p.y)/min(d.y,-1e-4), tz=(z1-p.z)/d.z;
  float t=min(tx,min(ty,tz)); vec3 q=p+d*t;
  float sec=hs(s*9.3);
  vec3 duvar=sec<.3?vec3(.93,.84,.62):sec<.55?vec3(.66,.76,.62):sec<.75?vec3(.62,.7,.82):sec<.88?vec3(.92,.66,.52):vec3(.95,.94,.9);
  vec3 c;
  if(t==tz){ c=duvar; // arka duvar: tablo, bazen kapı
    float tb=step(abs(q.x-(x0+x1)*.5-hs(s)*.8+.4),.45)*step(abs(q.y-(y0+1.6)),.32); c=mix(c, mix(vec3(.18,.3,.45),vec3(.6,.32,.2),hs(s*4.)), tb*step(.35,hs(s*6.)));
    float kp=step(abs(q.x-x1+.7),.45)*step(q.y-y0,2.05); c=mix(c, vec3(.45,.3,.18), kp*step(.55,hs(s*8.)));
  } else if(t==ty){ if(d.y>0.){ c=vec3(1.); float l=length(q.xz-vec2((x0+x1)*.5,z1*.45)); c+=vec3(1.,.8,.5)*exp(-l*l*2.5)*.6; }
    else { float pl=fract(q.x*2.4+hs(floor(q.z*1.6))*.3); c=mix(vec3(.36,.22,.12),vec3(.5,.33,.18),pl)*(.85+.15*hs(floor(q.x*2.4)));
      float hal=step(abs(q.x-(x0+x1)*.5),1.)*step(abs(q.z-z1*.55),.8); c=mix(c, vec3(.55,.16,.12)*(.8+.4*hs(s*5.)), hal*step(.4,hs(s*3.))); } }
  else { c=duvar*.8; float dl=step(abs(q.z-z1*.6),.45)*step(q.y-y0,1.9); c=mix(c, vec3(.9,.88,.84)*.75, dl*step(.5,hs(s*12.))); } // yan duvar, dolap
  // mobilya: arka duvar önünde kanepe / yatak kutusu (ışın-kutu kesişimi)
  { float mx=(x0+x1)*.5+(hs(s*41.)-.5)*1.2, mw=.9+hs(s*43.)*.5; vec3 b0=vec3(mx-mw,y0,z1-.95), b1=vec3(mx+mw,y0+.45+hs(s*47.)*.35,z1);
    vec3 ta=(b0-p)/d, tb2=(b1-p)/d, tn=min(ta,tb2), tf=max(ta,tb2); float te=max(max(tn.x,tn.y),tn.z), tl=min(min(tf.x,tf.y),tf.z);
    if(te<tl && te>0. && te<t && hs(s*53.)>.25){ t=te; q=p+d*te; vec3 mc=hs(s*59.)<.5?vec3(.35,.38,.44):vec3(.62,.52,.4); c=mc*(abs(q.y-b1.y)<.01?1.15:.85); } }
  float yanik=step(.32,hs(s*31.))*gece;
  c*=mix(1., .22, pow(clamp(q.z/z1,0.,1.),.7)); // derinlik karanlığı: pencereden uzaklaştıkça ışık azalır
  c*=mix(.62, mix(.06, 1.5, yanik), gece); c+=yanik*vec3(.1,.06,0.);
  float pr=.12+.1*hs(s*15.); float kenar=max(step(vUv.x,pr),step(1.-pr,vUv.x)); // perde: pencereye yakın, ışık alır
  vec3 perde=mix(vec3(.93,.9,.84), vec3(.72,.62,.5), step(.55,hs(s*17.)))*(.78+.22*sin(vUv.x*w*38.));
  float isk=mix(.9, mix(.08,1.2,yanik), gece);
  c=mix(c, perde*isk, kenar*step(.25,hs(s*19.)));
  float st=1.-(.12+.35*hs(s*23.))*step(.7,hs(s*29.)); // stor perde
  if(vUv.y>st) c=vec3(.88,.86,.82)*(.86+.14*step(.5,fract(vUv.y*h*14.)))*isk;
  gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`,
  });
  return odaMat;
}

// ---------- geometri toplayıcı ----------
class Topla {
  constructor() { this.L = new Map(); }
  ekle(m, g) { if (!this.L.has(m)) this.L.set(m, []); this.L.get(m).push(g); }
  kutu(m, w, h, d, x, y, z) { if (w <= 0.001 || h <= 0.001 || d <= 0.001) return; this.ekle(m, new THREE.BoxGeometry(w, h, d).translate(x, y, z)); }
  boru(m, r, y0, y1, x, z) { this.ekle(m, new THREE.CylinderGeometry(r, r, y1 - y0, 10).translate(x, (y0 + y1) / 2, z)); }
  cubuk(m, a, b, gen, kal) { // a'dan b'ye uzanan çubuk (mahya, kırma sırtı)
    const v = new THREE.Vector3().subVectors(b, a), L = v.length(), g = new THREE.BoxGeometry(gen, kal, L);
    g.applyMatrix4(new THREE.Matrix4().lookAt(new THREE.Vector3(), v, new THREE.Vector3(0, 1, 0))).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    this.ekle(m, g);
  }
  bitir(golge = true) {
    const g = new THREE.Group();
    for (const [m, L] of this.L) {
      const geo = mergeGeometries(L, false); L.forEach((x) => x.dispose()); if (!geo) continue;
      const me = new THREE.Mesh(geo, m), saydam = m.transparent || m.isShaderMaterial; me.castShadow = golge && !saydam; me.receiveShadow = !m.isShaderMaterial; g.add(me);
    }
    return g;
  }
}
/** Dörtgen: c merkez, r sağ vektör, n dış normal; uv 0..1. ek: ek öznitelikler (oda) */
function dortgen(c, r, n, w, h, ek) {
  const up = new THREE.Vector3(0, 1, 0), P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => c.clone().addScaledVector(r, (a * w) / 2).addScaledVector(up, (b * h) / 2));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => [p.x, p.y, p.z]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [n.x, n.y, n.z]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  if (ek) g.setAttribute('oda', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => ek), 4));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
/** Eğik çatı yüzü: köşeler dünya koordinatında, uv metre/doku boyu (sıralar saçağa paralel). */
function catiYuz(P, saçakA, saçakB, m) {
  const e = new THREE.Vector3().subVectors(saçakB, saçakA).normalize(), n = new THREE.Vector3().subVectors(P[1], P[0]).cross(new THREE.Vector3().subVectors(P[2], P[0])).normalize();
  const yuk = new THREE.Vector3().crossVectors(n, e).normalize(); // eğim yukarı
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => [p.x, p.y, p.z]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(P.flatMap(() => [n.x, n.y, n.z]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(P.flatMap((p) => { const q = new THREE.Vector3().subVectors(p, saçakA); return [q.dot(e) / m, q.dot(yuk) / m]; }), 2));
  g.setIndex(P.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]);
  return g;
}

/**
 * Binanın cephe ayrıntıları ve çatısı. o: { kat, kh, atla(x0,x1,z0,z1,y0,y1), delinen(x,z,w,y0,y1), duvarMat, korkulukM, metalM }
 * onunde(x0,x1,z0,z1): yer kotundaki tasarımla çakışma. Dönen grup doğrudan çevreye eklenir.
 */
export function binaSus(b, o) {
  const T = new Topla(), R = rastgele(Math.round(b.x * 131 + b.z * 71 + b.en * 17 + b.derinlik * 7) | 0);
  const { kat, kh, duvarMat } = o, cx = b.x + b.en / 2, cz = b.z + b.derinlik / 2;
  const cati = b.teras ? 'teras' : b.cati || 'duz', egik = cati === 'besik' || cati === 'kirma';
  const dogC = (BINA_DOGRAMA[b.dograma] || BINA_DOGRAMA.beyaz)[1];
  const dogM = duzMat(`dog.${dogC}`, { color: dogC, roughness: 0.42, metalness: b.dograma === 'antrasit' ? 0.35 : 0.05 });
  const tasM = duzMat('denizlik', { color: '#e3ded4', roughness: 0.6 }), subM = mat('subasman', () => dunyaMat('subasman', '#b8ada0', 0.92, 0.6));
  const silmeM = duzMat('silme', { color: '#ece8e0', roughness: 0.8 }), metalM = duzMat('metal', { color: '#6f7377', roughness: 0.45, metalness: 0.6 });
  const kapiM = mat('kapi', () => dunyaMat('ahsap', '#8a6a52', 0.6, 0.2)), camM = camMat(), odaM = odaMalzeme(), korM = o.korkulukM;
  const villa = egik || (kat <= 2 && !b.balkon && b.zemin !== 'dukkan');
  const yuzler = [ // [ad, boy, nokta(u), dış normal]
    ['on', b.en, (u) => [b.x + u, b.z], [0, -1]], ['arka', b.en, (u) => [b.x + b.en - u, b.z + b.derinlik], [0, 1]],
    ['sol', b.derinlik, (u) => [b.x, b.z + b.derinlik - u], [-1, 0]], ['sag', b.derinlik, (u) => [b.x + b.en, b.z + u], [1, 0]],
  ];
  // cepheye göre kutu: boy cephe boyunca, h yukarı, d dışa doğru; ofs: yüzden dışa uzaklık (kutunun merkezi)
  const ckutu = (Y, m, u, y, boy, h, d, ofs) => { const [x, z] = Y.nok(u), [nx, nz] = Y.n, yan = nx !== 0; T.kutu(m, yan ? d : boy, h, yan ? boy : d, x + nx * ofs, y, z + nz * ofs); };
  const bos = (Y, u, w, y0, y1) => { const [x, z] = Y.nok(u); return o.delinen(x, z, w, y0, y1); };
  // cephe boyunca delik olmayan sürekli parçalar (subasman, silme)
  const seritler = (Y, y0, y1, haric = []) => { const P = [], n = Math.max(1, Math.ceil(Y.L / 0.2)), a = Y.L / n; let s0 = null; for (let i = 0; i <= n; i++) { const u = (i + 0.5) * a, ok = i < n && !bos(Y, u, a, y0, y1) && !haric.some(([p, q]) => u > p && u < q); if (ok && s0 === null) s0 = i * a; if (!ok && s0 !== null) { if (i * a - s0 > 0.15) P.push([s0, i * a]); s0 = null; } } return P; };

  for (const [ad, L, nok, n] of yuzler) {
    const Y = { ad, L, nok, n }, yan = n[0] !== 0, rv = new THREE.Vector3(n[1], 0, -n[0]), nv = new THREE.Vector3(n[0], 0, n[1]);
    const nP = Math.max(1, Math.floor((L - 0.8) / (villa ? 2.4 : 2.6))), adim = L / nP;
    const balkonlu = b.balkon === 'cevre' || (b.balkon === 'on' && ad === 'on');
    const kapiI = ad === 'on' && b.zemin !== 'dukkan' && L > 3 ? Math.floor(nP / 2) : -1;
    const haric = [...(kapiI >= 0 ? [[(kapiI + 0.5) * adim - 0.7, (kapiI + 0.5) * adim + 0.7]] : []), ...(ad === 'on' && b.zemin === 'dukkan' ? [[-1, L + 1]] : [])];
    // subasman: 55 cm taş bant
    for (const [a, c] of seritler(Y, 0, 0.55, haric)) ckutu(Y, subM, (a + c) / 2, 0.275, c - a + (a < 0.01 ? 0.07 : 0) + (c > L - 0.01 ? 0.07 : 0), 0.55, 0.07, 0.035);
    // kat silmeleri (apartmanda)
    if (!villa) for (let f = 1; f < kat; f++) for (const [a, c] of seritler(Y, f * kh - 0.1, f * kh + 0.1)) ckutu(Y, silmeM, (a + c) / 2, f * kh, c - a + (a < 0.01 ? 0.08 : 0) + (c > L - 0.01 ? 0.08 : 0), 0.16, 0.08, 0.04);
    for (let f = 0; f < kat; f++) {
      const y0 = f * kh, dukkan = f === 0 && b.zemin === 'dukkan' && ad === 'on';
      for (let i = 0; i < nP; i++) {
        const u = (i + 0.5) * adim, [x, z] = nok(u), kapi = f === 0 && i === kapiI, balk = balkonlu && f > 0 && !kapi;
        const pw = dukkan ? adim - 0.5 : kapi ? 1.2 : balk ? Math.min(adim - 0.8, 2.2) : villa ? 1.4 : 1.3;
        const ph = dukkan ? kh - 0.9 : kapi ? 2.25 : balk ? kh - 0.75 : villa ? 1.55 : 1.5;
        const alt = dukkan ? 0.15 : kapi ? 0.12 : balk ? 0.1 : 0.9, py = y0 + alt + ph / 2;
        if (o.atla(yan ? x - 1.5 : x - pw / 2, yan ? x + 1.5 : x + pw / 2, yan ? z - pw / 2 : z - 1.5, yan ? z + pw / 2 : z + 1.5, y0, y0 + kh) || bos(Y, u, pw + 0.2, py - ph / 2, py + ph / 2)) continue;
        const c = new THREE.Vector3(x, py, z);
        const ft = dukkan ? 0.08 : 0.065, cd = 0.08;
        if (kapi) { // giriş kapısı: ahşap kanat, kasa, saçak, iki basamak
          T.ekle(kapiM, new THREE.BoxGeometry(yan ? 0.06 : pw - 0.1, ph - 0.05, yan ? pw - 0.1 : 0.06).translate(x + n[0] * 0.02, py - 0.025, z + n[1] * 0.02));
          for (const s of [-1, 1]) ckutu(Y, dogM, u + s * (pw / 2 - 0.04), py, 0.08, ph, 0.12, 0.04);
          ckutu(Y, dogM, u, py + ph / 2 - 0.04, pw, 0.08, 0.12, 0.04);
          ckutu(Y, metalM, u + pw / 2 - 0.2, py - 0.1, 0.03, 0.3, 0.05, 0.09); // kol
          for (const sx of [-1, 1]) { ckutu(Y, metalM, u + sx * (pw / 2 + 0.3), y0 + 1.95, 0.16, 0.26, 0.1, 0.05); ckutu(Y, aplikM, u + sx * (pw / 2 + 0.3), y0 + 1.93, 0.11, 0.17, 0.08, 0.1); } // aplik
          if (!o.onunde(yan ? x - 1.2 : x - 1, yan ? x + 1.2 : x + 1, yan ? z - 1 : z - 1.2, yan ? z + 1 : z + 1.2)) { // tasarımın arkasındaysa saçak ve basamak konmaz
            ckutu(Y, silmeM, u, y0 + alt + ph + 0.12, pw + 0.8, 0.1, 1.0, 0.5); // saçak
            ckutu(Y, tasM, u, 0.03, pw + 1.0, 0.06, 1.1, 0.55); ckutu(Y, tasM, u, 0.09, pw + 0.6, 0.06, 0.6, 0.3);
          }
          continue;
        }
        // oda + cam + kasa
        T.ekle(odaM, dortgen(c.clone().addScaledVector(nv, 0.012), rv, nv, pw - ft, ph - ft, [pw - ft, ph - ft, R() * 97 + f * 13 + i * 7, alt]));
        T.ekle(camM, dortgen(c.clone().addScaledVector(nv, 0.03), rv, nv, pw - ft, ph - ft));
        for (const s of [-1, 1]) { ckutu(Y, dogM, u + (s * (pw - ft)) / 2, py, ft, ph, cd, 0.03); ckutu(Y, dogM, u, py + (s * (ph - ft)) / 2, pw, ft, cd, 0.03); }
        if (!dukkan) { // orta kayıt + vasistas
          if (pw > 0.9) ckutu(Y, dogM, u, py, 0.06, ph - ft, cd * 0.8, 0.035);
          if (!balk) ckutu(Y, dogM, u, py + ph / 2 - 0.42, pw - ft, 0.05, cd * 0.8, 0.035);
          else ckutu(Y, dogM, u, py - ph / 2 + 0.5, pw - ft, 0.05, cd * 0.8, 0.035);
        }
        if (!balk && !dukkan) ckutu(Y, tasM, u, py - ph / 2 - 0.025, pw + 0.12, 0.05, 0.14, 0.06); // denizlik
        if (!balk && !dukkan && villa) ckutu(Y, silmeM, u, py + ph / 2 + 0.07, pw + 0.16, 0.14, 0.05, 0.025); // lento silmesi
        if (balk) { // balkon: döşeme + alın + cam korkuluk + küpeşte
          const bd = 1.3, bw = adim - 0.25;
          const [bx0, bz0] = nok(u), bx = bx0 + (n[0] * bd) / 2, bz = bz0 + (n[1] * bd) / 2;
          if (o.atla(yan ? bx - bd / 2 : bx - bw / 2, yan ? bx + bd / 2 : bx + bw / 2, yan ? bz - bw / 2 : bz - bd / 2, yan ? bz + bw / 2 : bz + bd / 2, y0, y0 + kh)) continue;
          ckutu(Y, silmeM, u, y0 + 0.08, bw, 0.16, bd, bd / 2);
          ckutu(Y, korM, u, y0 + 0.62, bw - 0.1, 0.9, 0.02, bd - 0.06);
          for (const s of [-1, 1]) { ckutu(Y, korM, u + (s * (bw - 0.06)) / 2, y0 + 0.62, 0.02, 0.9, bd - 0.1, bd / 2); ckutu(Y, metalM, u + (s * (bw - 0.06)) / 2, y0 + 0.62, 0.04, 0.95, 0.04, bd - 0.06); }
          ckutu(Y, metalM, u, y0 + 1.1, bw, 0.045, 0.06, bd - 0.06);
          ckutu(Y, metalM, u - (bw - 0.06) / 2, y0 + 1.1, 0.05, 0.045, bd, bd / 2); ckutu(Y, metalM, u + (bw - 0.06) / 2, y0 + 1.1, 0.05, 0.045, bd, bd / 2);
        }
      }
      if (dukkan) { // dükkân tabelası ve saçağı
        ckutu(Y, duzMat('tabela', { color: '#2d3236', roughness: 0.5, metalness: 0.3 }), L / 2, y0 + kh - 0.45, L - 0.4, 0.5, 0.08, 0.04);
        ckutu(Y, duzMat('tente', { color: '#7a2f2a', roughness: 0.9 }), L / 2, y0 + kh - 0.78, L - 0.6, 0.06, 1.1, 0.55);
      }
    }
    // klima dış üniteleri: apartmanın yan cephelerinde
    if (!villa && yan && kat > 1) for (let f = 1; f < kat; f++) { if (R() < 0.45) continue; const u = 0.9 + R() * (L - 1.8), y = f * kh + 0.45; const [kx, kz] = nok(u); if (bos(Y, u, 1, y - 0.4, y + 0.4) || o.atla(kx - 1, kx + 1, kz - 1, kz + 1, y - 1, y + 1)) continue; ckutu(Y, duzMat('klima', { color: '#e9eae8', roughness: 0.5 }), u, y, 0.8, 0.55, 0.28, 0.16); ckutu(Y, duzMat('klimaFan', { color: '#3a3c3e', roughness: 0.7 }), u - 0.12, y, 0.4, 0.4, 0.02, 0.31); }
  }

  // ---------- çatı ----------
  const H = b.h, W = b.en, D = b.derinlik;
  if (!egik) {
    const pH = cati === 'teras' ? 0.12 : 0.55, k = 0.2;
    if (cati !== 'teras') { // parapet
      T.kutu(duvarMat, W, pH, k, cx, H + pH / 2, b.z + k / 2); T.kutu(duvarMat, W, pH, k, cx, H + pH / 2, b.z + D - k / 2);
      T.kutu(duvarMat, k, pH, D - 2 * k, b.x + k / 2, H + pH / 2, cz); T.kutu(duvarMat, k, pH, D - 2 * k, b.x + W - k / 2, H + pH / 2, cz);
    }
    T.kutu(duzMat('membran', { color: '#8d8a84', roughness: 0.98 }), W - 0.05, 0.04, D - 0.05, cx, H + 0.02, cz);
    // harpuşta: parapet üstü taş başlık
    const hy = H + pH + 0.03;
    T.kutu(tasM, W + 0.08, 0.06, k + 0.08, cx, hy, b.z + k / 2); T.kutu(tasM, W + 0.08, 0.06, k + 0.08, cx, hy, b.z + D - k / 2);
    T.kutu(tasM, k + 0.08, 0.06, D - 2 * k, b.x + k / 2, hy, cz); T.kutu(tasM, k + 0.08, 0.06, D - 2 * k, b.x + W - k / 2, hy, cz);
    if (!villa) for (const [x, z] of [[b.x - 0.07, b.z - 0.07], [b.x + W + 0.07, b.z - 0.07]]) T.boru(metalM, 0.045, 0.1, H + pH - 0.1, x, z);
  } else {
    const tan = 0.55, o_ = 0.45, uzun = W >= D, S = uzun ? D : W, yb = H - o_ * tan, tepe = H + (S / 2) * tan;
    const x0 = b.x - o_, x1 = b.x + W + o_, z0 = b.z - o_, z1 = b.z + D + o_, zm = cz, xm = cx;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), km = kiremitMat(b.kiremit === 'antrasit' ? 'antrasit' : 'kirmizi'), m = CIZ.kiremit.m;
    const yuzEkle = (P, a, c) => T.ekle(km, catiYuz(P, a, c, m));
    if (uzun) {
      const r0 = cati === 'kirma' ? x0 + (S / 2 + o_) : x0, r1 = cati === 'kirma' ? x1 - (S / 2 + o_) : x1, rr0 = Math.min(r0, xm), rr1 = Math.max(r1, xm);
      yuzEkle([V(x0, yb, z0), V(x1, yb, z0), V(rr1, tepe, zm), V(rr0, tepe, zm)], V(x0, yb, z0), V(x1, yb, z0));
      yuzEkle([V(x1, yb, z1), V(x0, yb, z1), V(rr0, tepe, zm), V(rr1, tepe, zm)], V(x1, yb, z1), V(x0, yb, z1));
      if (cati === 'kirma') { yuzEkle([V(x0, yb, z1), V(x0, yb, z0), V(rr0, tepe, zm)], V(x0, yb, z1), V(x0, yb, z0)); yuzEkle([V(x1, yb, z0), V(x1, yb, z1), V(rr1, tepe, zm)], V(x1, yb, z0), V(x1, yb, z1)); }
      T.cubuk(km, V(rr0 - (cati === 'kirma' ? 0 : 0.02), tepe + 0.06, zm), V(rr1, tepe + 0.06, zm), 0.26, 0.14);
      if (cati === 'kirma') for (const [a, c] of [[V(x0, yb, z0), V(rr0, tepe, zm)], [V(x0, yb, z1), V(rr0, tepe, zm)], [V(x1, yb, z0), V(rr1, tepe, zm)], [V(x1, yb, z1), V(rr1, tepe, zm)]]) T.cubuk(km, a.clone().setY(a.y + 0.05), c.clone().setY(c.y + 0.05), 0.22, 0.12);
      else for (const x of [b.x, b.x + W]) { // beşik: alın üçgeni
        const g = new THREE.BufferGeometry(), P = [x, H, b.z, x, H, b.z + D, x, tepe - 0.02, zm];
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); g.setIndex(x === b.x ? [0, 1, 2] : [0, 2, 1]); g.computeVertexNormals(); T.ekle(duvarMat, g);
      }
    } else {
      const r0 = cati === 'kirma' ? z0 + (S / 2 + o_) : z0, r1 = cati === 'kirma' ? z1 - (S / 2 + o_) : z1, rr0 = Math.min(r0, zm), rr1 = Math.max(r1, zm);
      yuzEkle([V(x0, yb, z1), V(x0, yb, z0), V(xm, tepe, rr0), V(xm, tepe, rr1)], V(x0, yb, z1), V(x0, yb, z0));
      yuzEkle([V(x1, yb, z0), V(x1, yb, z1), V(xm, tepe, rr1), V(xm, tepe, rr0)], V(x1, yb, z0), V(x1, yb, z1));
      if (cati === 'kirma') { yuzEkle([V(x0, yb, z0), V(x1, yb, z0), V(xm, tepe, rr0)], V(x0, yb, z0), V(x1, yb, z0)); yuzEkle([V(x1, yb, z1), V(x0, yb, z1), V(xm, tepe, rr1)], V(x1, yb, z1), V(x0, yb, z1)); }
      T.cubuk(km, V(xm, tepe + 0.06, rr0), V(xm, tepe + 0.06, rr1), 0.26, 0.14);
      if (cati === 'kirma') for (const [a, c] of [[V(x0, yb, z0), V(xm, tepe, rr0)], [V(x1, yb, z0), V(xm, tepe, rr0)], [V(x0, yb, z1), V(xm, tepe, rr1)], [V(x1, yb, z1), V(xm, tepe, rr1)]]) T.cubuk(km, a.clone().setY(a.y + 0.05), c.clone().setY(c.y + 0.05), 0.22, 0.12);
      else for (const z of [b.z, b.z + D]) {
        const g = new THREE.BufferGeometry(), P = [b.x, H, z, b.x + W, H, z, xm, tepe - 0.02, z];
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); g.setIndex(z === b.z ? [0, 2, 1] : [0, 1, 2]); g.computeVertexNormals(); T.ekle(duvarMat, g);
      }
    }
    // saçak altı (sofit), alın tahtası, oluk ve iniş boruları
    const sof = duzMat('sofit', { color: '#f1eee8', roughness: 0.8 });
    T.kutu(sof, W + 2 * o_, 0.04, D + 2 * o_, cx, yb - 0.03, cz);
    const olukX = uzun || cati === 'kirma', olukZ = !uzun || cati === 'kirma';
    if (olukX) for (const z of [z0 - 0.05, z1 + 0.05]) T.kutu(metalM, W + 2 * o_, 0.12, 0.12, cx, yb - 0.02, z);
    if (olukZ) for (const x of [x0 - 0.05, x1 + 0.05]) T.kutu(metalM, 0.12, 0.12, D + 2 * o_, x, yb - 0.02, cz);
    for (const [x, z] of [[b.x - 0.08, b.z - 0.08], [b.x + W + 0.08, b.z - 0.08], [b.x - 0.08, b.z + D + 0.08], [b.x + W + 0.08, b.z + D + 0.08]]) T.boru(metalM, 0.045, 0.08, yb - 0.04, x, z);
    // baca
    if (W * D > 30) { const bx = b.x + W * (0.25 + R() * 0.5), bz = b.z + D * (uzun ? 0.68 : 0.3 + R() * 0.4), bh = tepe + 0.7 - H; T.kutu(duvarMat, 0.6, bh, 0.6, bx, H + bh / 2, bz); T.kutu(tasM, 0.74, 0.08, 0.74, bx, H + bh + 0.04, bz); }
  }
  return T.bitir();
}
