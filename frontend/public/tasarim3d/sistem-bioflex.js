// Albert Genau "Bioflex Harmony" bioklimatik pergola — gerçek DWG kesitlerinden (AG_Bioflex Harmony_Sistem Kesiti).
// Kesit siluetleri mm, kutu merkezi (0,0); dış siluet DWG çizgilerinden çıkarıldı (iç odacıklar atlandı).
import * as THREE from 'three';

const D = {"kiris":{"w":60.2,"h":228.2,"dis":[[28.48,-114.1],[29.49,-113.75],[30.08,-112.75],[30.1,-98.93],[29.29,-97.12],[27.57,-96.4],[10.82,-96.4],[10.1,-95.68],[10.1,112.48],[9.76,113.49],[8.75,114.08],[-28.48,114.1],[-29.49,113.76],[-30.08,112.75],[-30.1,-112.48],[-29.67,-113.58],[-28.69,-114.09]]},"oluk":{"w":179.5,"h":107.63,"dis":[[-85.85,52.28],[-86.56,53.54],[-88.22,53.81],[-89.28,53.35],[-89.75,52.19],[-89.74,-36.38],[-88.72,-37.31],[-70.04,-37.5],[-69.74,-52.4],[-68.7,-53.71],[88.89,-53.81],[89.69,-53.29],[89.4,-51.03],[86.94,-50.55],[86.45,-49.81],[86.44,12.96],[85.85,13.77],[84.62,13.88],[83.1,12.65],[81.81,12.72],[81.42,15.7],[80.89,16.32],[78.8,16.37],[77.99,15.9],[77.72,14.64],[78.56,13.3],[77.77,12.59],[74.38,12.72],[74.04,13.48],[74.88,14.64],[74.65,15.85],[73.8,16.37],[71.85,16.31],[71.16,15.46],[71.15,12.51],[71.65,10.96],[72.95,10.01],[82.03,9.88],[82.73,9.24],[82.75,-32.81],[82.18,-33.58],[-83.39,-33.61],[-85.14,-32.91],[-85.85,-31.22],[-85.92,17.15]]},"hazne":{"w":136.3,"h":130.45,"dis":[[63.14,-64.32],[64.05,-41.71],[61.97,-39.48],[61.91,-36.68],[64.05,-34.06],[64.05,49.71],[68.15,52.63],[67.45,54.64],[64.23,54.15],[64.05,57.58],[67.83,57.84],[67.53,61.1],[62.45,61.57],[58.73,57.83],[60.85,54.86],[60.56,45.39],[56.25,46.11],[53.88,48.78],[52.01,47.27],[55.08,41.58],[54.56,37.56],[60.85,36.82],[60.85,-32.36],[55.25,-33.18],[54.2,-34.7],[54.52,-41.69],[60.83,-43.26],[60.62,-61.79],[-64.15,-62.03],[-64.93,-42.41],[-58.75,-41.84],[-58.29,-35.15],[-59.45,-33.08],[-59.46,8.06],[-64.93,10.12],[-64.95,36.43],[-58.66,37.56],[-58.3,44.15],[-59.95,45.89],[-64.79,45.61],[-64.95,54.97],[-56.3,59.66],[-57.88,61.08],[-64.43,59.03],[-64.82,61.67],[-61.36,62.28],[-61.07,64.63],[-67.09,64.17],[-68.15,46.34],[-66.27,40.75],[-68.15,36.49],[-68.15,8.81],[-66.78,6.59],[-62.65,5.47],[-62.65,-32.24],[-68.15,-38.15],[-68.1,-61.28],[-65.64,-64.73]]},"mkapak":{"w":138.42,"h":8.39,"dis":[[-62.32,-3.79],[-61.26,-2.8],[-60.28,-0.79],[-59.65,-0.52],[54.39,-3.5],[55.45,-4.02],[68.28,-3.71],[69.09,-3.12],[69.21,-1.94],[68.89,-1.15],[68.09,-0.82],[54.81,-0.81],[-57.01,2.12],[-68.16,4.12],[-69.18,2.99],[-68.75,1.62],[-63.92,-0.11],[-64.11,-0.97],[-65.56,-1.46],[-66.19,-2.3],[-66.18,-3.53],[-65.34,-4.18]]},"ray":{"w":53.4,"h":87.97,"dis":[[25.08,-43.99],[26.62,-42.88],[26.55,-41.22],[25.53,-40.35],[16.12,-40.19],[15.63,-37.81],[14.98,-37.3],[12.75,-37.53],[12.47,-39.72],[11.86,-40.27],[1.92,-40.28],[1.23,-39.72],[1.43,-20.72],[11.86,-20.5],[12.47,-21.05],[12.87,-24.21],[14.98,-24.47],[15.69,-23.77],[15.32,-12.06],[12.71,-12.24],[12.08,-16.69],[8.42,-16.78],[7.73,-16.22],[7.79,3.59],[12.14,3.88],[12.65,-0.44],[14.94,-0.93],[15.67,-0.13],[15.93,3.78],[23.42,4.71],[25.57,6.58],[26.7,10.05],[26.18,12.29],[23.78,12.71],[23.04,12.13],[22.73,9.03],[21.04,7.76],[8.59,7.72],[6.66,8.71],[6.2,10.17],[6.2,40.57],[5.37,41.65],[-10.97,41.67],[-12.98,38.43],[-15.75,37.37],[-17.97,38.26],[-18.96,39.95],[-18.41,40.58],[-16.91,40.14],[-15.33,40.92],[-14.95,43.44],[-15.79,43.98],[-19.75,43.93],[-22.04,42.5],[-22.91,38.57],[-25.21,36.52],[-26.32,34.56],[-26.7,-39.45],[-25.35,-42.64],[-22.17,-43.98]]},"raykapak":{"w":56.22,"h":7.52,"dis":[[-26.56,-2.64],[-23.59,-3.76],[-20.7,-2.77],[-18.34,0.56],[-16.21,0.26],[14.11,0.77],[15.6,-0.72],[16.88,0.7],[26.61,0.94],[27.53,0.62],[28.11,1.24],[27.01,2.15],[17.78,2.02],[16.32,0.95],[14.07,1.97],[-11.19,1.64],[-11.86,2.13],[-11.74,3.3],[-12.17,3.74],[-21.03,3.76],[-22.06,3.1],[-22.19,0.55],[-22.93,-0.41],[-24.37,-0.29],[-25.16,1.49],[-25.95,1.93],[-27.54,1.57],[-28.09,0.07]]},"oval":{"w":144.46,"h":19.84,"dis":[[-69.95,-9.68],[-68.59,-9.76],[-67.93,-8.88],[-67.84,-6.39],[-60.76,-1.09],[-53.94,2.37],[-51.3,1.12],[-51.04,-2.41],[-50.45,-3.0],[-49.62,-3.01],[-46.92,0.69],[-47.19,1.48],[-49.22,3.25],[-49.03,4.25],[-44.79,5.58],[-38.65,6.66],[-32.43,7.02],[31.87,7.02],[32.57,6.38],[32.58,2.98],[31.08,1.39],[30.91,0.51],[33.17,-2.72],[34.06,-3.08],[35.05,-2.29],[35.18,0.99],[36.67,1.52],[37.1,2.13],[36.85,2.88],[35.12,4.12],[35.1,6.38],[35.66,6.98],[70.24,7.02],[72.03,8.52],[72.22,9.18],[71.37,9.92],[-32.46,9.92],[-41.16,9.24],[-49.76,7.19],[-57.87,3.85],[-65.36,-0.72],[-72.0,-6.36],[-72.23,-7.12]]},"led":{"w":43.56,"h":69.53,"dis":[[-14.77,-32.8],[-13.89,-34.72],[-9.16,-34.61],[-3.77,-27.2],[-3.88,-24.49],[-5.19,-23.78],[-10.46,-31.98],[-15.07,-29.27],[-15.02,-13.78],[-14.03,-13.33],[-10.57,-15.26],[-8.92,-13.49],[-14.34,-9.54],[-7.17,0.8],[-3.58,-0.84],[-2.36,-3.3],[-0.42,-1.73],[-0.19,1.37],[9.84,1.36],[11.69,-1.38],[14.33,-1.09],[21.78,9.61],[20.91,10.85],[17.42,10.63],[15.36,11.72],[14.82,9.39],[16.95,7.12],[13.5,2.5],[10.25,4.03],[0.6,4.14],[0.51,6.92],[-0.86,8.19],[-6.1,4.49],[-13.16,15.36],[-10.13,17.81],[-7.89,17.49],[-7.55,19.41],[-9.75,20.66],[-13.98,18.2],[-15.05,18.72],[-15.02,31.57],[0.25,31.97],[-2.29,25.42],[-0.76,24.1],[1.0,25.33],[1.39,27.79],[3.56,28.73],[3.97,30.58],[9.56,32.92],[9.12,34.7],[-21.7,34.07],[-21.41,30.71],[-17.8,30.67],[-17.57,17.1],[-8.85,3.42],[-17.75,-9.85],[-17.78,-31.08],[-16.25,-32.61]]},"lamel":{"w":271.19,"h":46.95,"dis":[[-117.35,12.14],[-106.23,13.07],[-105.78,17.39],[-107.55,19.1],[-109.8,18.57],[-109.08,15.83],[-109.8,15.03],[-113.42,15.31],[-113.34,19.0],[-116.32,18.46],[-127.13,2.57],[-135.39,-15.24],[-135.55,-20.44],[-134.06,-22.82],[92.56,-23.47],[95.77,-21.34],[95.61,-15.02],[98.27,-9.03],[95.16,-6.81],[96.85,-3.74],[98.89,-5.38],[100.11,-5.08],[103.71,2.67],[100.55,15.82],[102.11,19.35],[104.88,20.27],[130.19,20.45],[131.34,19.33],[132.03,13.42],[134.81,13.06],[135.6,14.11],[133.68,21.73],[130.58,23.47],[99.41,22.97],[40.95,16.14],[-17.16,7.41],[-23.36,2.86],[-71.73,-4.26],[-119.87,-12.87],[-118.89,-15.41],[-121.45,-16.48],[-122.25,-18.4],[-121.31,-20.18],[-118.6,-20.89],[-119.09,-22.27],[-126.52,-22.14],[-124.41,-17.66],[-124.97,-14.55],[-128.02,-12.33],[-132.62,-12.63],[-128.86,-3.92],[-127.8,-3.62]]},"dikme":{"w":161.4,"h":161.4,"dis":[[-79.28,-80.7],[78.58,-80.7],[80.08,-80.08],[80.7,-78.58],[80.7,79.28],[80.08,80.47],[-24.34,80.7],[-33.04,80.02],[-41.64,77.97],[-49.75,74.63],[-57.25,70.06],[-63.94,64.37],[-70.06,57.25],[-74.63,49.75],[-77.97,41.64],[-80.02,33.04],[-80.7,24.34],[-80.7,-79.57]]}};
const pr = (k) => ({ w: D[k].w, h: D[k].h, dis: D[k].dis });
export const BIOFLEX = {
  dikme: pr('dikme'),     // 160*160 DİKME + oval kapak (plan kesiti; yuvarlak köşe -x,+y)
  kiris: pr('kiris'),     // 59*227 KİRİŞ
  oluk: pr('oluk'),       // 178*106 OLUK
  lamel: pr('lamel'),     // 270*46 PANEL (lamel)
  led: pr('led'),         // 42*68 LED PROFİLİ
  hazne: pr('hazne'),     // 135*129 MOTOR HAZNE
  motorKapak: pr('mkapak'), // 139*21 MOTOR KAPAK
  ray: pr('ray'),         // 52*87 RAY
  rayKapak: pr('raykapak'),
  ovalKapak: pr('oval'),  // 143*19 OVAL DİKME KAPAK
  olcu: { lamelAdim: 230.35, lamelBoy: 270, kirisUst: 227, pivot: [-128.97, -16.9], acikAci: 74, acikAdim: 51.5 },
};

const sekilCache = new Map();
function sekil(p, q0, v0) {
  // kesit (merkezli) -> bölüm çerçevesi (q: dış yüzden iç yöne, v: kiriş üstünden aşağı/yukarı), metre
  const k = p.dis.map(([x, y]) => new THREE.Vector2((q0 + x + p.w / 2) / 1000, (v0 + y + p.h / 2) / 1000));
  return new THREE.Shape(k);
}
// Bir profili L uzunlukta uzatır; yerel z = uzatma ekseni (merkezli), yerel x = q, y = v. mitre: uçlar q kadar 45° kırpılır.
function cubukGeo(p, q0, v0, L, mitre) {
  const g = new THREE.ExtrudeGeometry(sekil(p, q0, v0), { depth: L, bevelEnabled: false, steps: 1, curveSegments: 1 });
  g.translate(0, 0, -L / 2);
  if (mitre) {
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const z = a.getZ(i), q = a.getX(i);
      if (Math.abs(Math.abs(z) - L / 2) < 1e-7) a.setZ(i, z - Math.sign(z) * q);
    }
    g.computeVertexNormals();
  }
  return g;
}
const TABAN = {
  // kenar: dış yüzün yönü. basis: yerel x (q) -> dünya, yerel y -> yukarı, yerel z (uzatma) = x × y
  arka: { xp: [0, 0, -1] }, on: { xp: [0, 0, 1] }, sol: { xp: [1, 0, 0] }, sag: { xp: [-1, 0, 0] },
};
function yerles(geo, kenar, merkez, mat) {
  const xp = new THREE.Vector3(...TABAN[kenar].xp), yp = new THREE.Vector3(0, 1, 0), zp = new THREE.Vector3().crossVectors(xp, yp);
  const m = new THREE.Mesh(geo, mat);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xp, yp, zp));
  m.position.set(...merkez);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// kiriş üstüne göre v (mm) ve dış yüzden q (mm) yerleşimleri (DWG kesitinden ölçüldü)
const KIRIS = { q: 0, v: -227 };            // dış yüz q=0, alt v=-227
const OLUK = { q: 45, v: -227 };            // yüksek duvar kirişin iç yüzüne bitişik
const HAZNE = { q: 47.5, v: -208 };         // oluk üstünde
const MKAPAK = { q: 47.5, v: -80 };
const RAY = { q: 57, v: -212 };
const LEDP = { q: 214, v: -233 };
const PIV = { s: 205, v: -142 };            // ilk lamel mili: arka dış yüzden 205 mm, kiriş üstünden -142 mm

// Albert Genau fiyat hesabındaki modül kuralının aynısı (backend/albert_genau_calc.py module_panel_count):
// modül en çok 30,4 m² ve 7 m; 3,5 m üstü modüle orta destek, 5,5 m üstü modüle yardımcı dikme girer.
const AG_DERINLIK = [1070, 1300, 1530, 1770, 2000, 2230, 2470, 2700, 2930, 3170, 3400, 3640, 3870, 4100, 4340, 4570, 4800, 5040, 5270, 5510, 5740, 5970, 6210, 6440, 6670, 6910]; // üretilen derinlikler, mm
export function agModul(W, D) {
  const w = Math.round(W * 1000), h = D * 1000, d = AG_DERINLIK.filter((v) => v <= h + 5).pop() || h;
  let nb = 1; while ((w * d) / 1e6 > 30.4 * nb) nb++;
  if (w / nb > 7000) nb = Math.ceil(w / 7000);
  return { nb, destek: w / nb > 3500, yardimci: w / nb > 5500, goz: nb * (w / nb > 5500 ? 2 : 1) };
}

export function bioflexYapi({ W, D: Dp, H, montaj }, M) {
  const g = new THREE.Group();
  const frame = M.frame, ledM = M.led || M.frame, lamelM = M.lamel;
  const { nb, destek } = agModul(W, Dp);
  const KB = 0.059, QK = 0.225;
  const ys = H;
  const add = (m) => { g.add(m); return m; };

  // çevre: mitreli (kiriş, oluk, led; arkada motor hazne + kapak; yanlarda ray)
  const cevre = (p, o, kenar, ekstra) => {
    const yatay = kenar === 'on' || kenar === 'arka';
    const L = yatay ? W : Dp;
    const merkez = yatay ? [W / 2, ys, kenar === 'arka' ? Dp : 0] : [kenar === 'sol' ? 0 : W, ys, Dp / 2];
    const geo = cubukGeo(p, o.q + (ekstra?.dq || 0), o.v + (ekstra?.dv || 0) , L, true);
    return add(yerles(geo, kenar, merkez, ekstra?.mat || frame));
  };
  for (const k of ['arka', 'on', 'sol', 'sag']) {
    cevre(BIOFLEX.kiris, KIRIS, k);
    cevre(BIOFLEX.oluk, OLUK, k);
    cevre(BIOFLEX.led, LEDP, k, { mat: ledM });
  }
  // oluk kapağı: önde kirişle ilk lamel arasındaki kanal yukarıdan açık görünmesin (içerisi görünmesin)
  const levhaP = (w, h) => ({ w, h, dis: [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] });
  add(yerles(cubukGeo(levhaP(158, 4), 58, -121, W, true), 'on', [W / 2, ys, 0], frame));
  for (const k of ['sol', 'sag']) add(yerles(cubukGeo(levhaP(96, 4), 56, -124, Dp - 2 * QK, false), k, [k === 'sol' ? 0 : W, ys, Dp / 2], frame)); // yan ray üstü
  cevre(BIOFLEX.hazne, HAZNE, 'arka');
  cevre(BIOFLEX.motorKapak, MKAPAK, 'arka');
  // yan raylar (mitresiz, köşelerdeki oluk bölgesi dışında)
  const Lr = Dp - 2 * QK;
  for (const k of ['sol', 'sag']) {
    const geo = cubukGeo(BIOFLEX.ray, RAY.q, RAY.v, Lr, false);
    add(yerles(geo, k, [k === 'sol' ? 0 : W, ys, Dp / 2], frame));
  }
  // ara kirişler: iki kiriş sırt sırta + iç oluklar
  for (let i = 1; i < nb; i++) {
    const xk = (i * W) / nb, Ld = Dp - 2 * QK;
    for (const k of ['sag', 'sol']) { // 'sag' dış yüz xk'da gövde -x'e; 'sol' gövde +x'e
      add(yerles(cubukGeo(BIOFLEX.kiris, KIRIS.q, KIRIS.v, Ld, false), k, [xk, ys, Dp / 2], frame));
      add(yerles(cubukGeo(BIOFLEX.oluk, OLUK.q, OLUK.v, Ld, false), k, [xk, ys, Dp / 2], frame));
      add(yerles(cubukGeo(BIOFLEX.ray, RAY.q, RAY.v, Ld, false), k, [xk, ys, Dp / 2], frame));
    }
  }

  // orta destek: geniş modülde lamellerin altında ince taşıyıcı
  if (destek) for (let b = 0; b < nb; b++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, Dp - 2 * QK), frame);
    m.position.set(((b + 0.5) * W) / nb, ys - 0.182, Dp / 2); m.castShadow = m.receiveShadow = true; add(m);
  }

  // ---- lameller ----
  const IC = 0.15, P0 = BIOFLEX.olcu.pivot;
  const lp = BIOFLEX.lamel;
  const cizgi = new THREE.Shape(lp.dis.map(([x, y]) => new THREE.Vector2((x - P0[0]) / 1000, (y - P0[1]) / 1000)));
  const modGen = (W / nb) - 2 * IC;
  const Lm = modGen;
  const lgeo = new THREE.ExtrudeGeometry(cizgi, { depth: Lm, bevelEnabled: false, curveSegments: 1 });
  lgeo.translate(0, 0, -Lm / 2);
  const Lin = Dp - 0.198 - 0.213;   // arka/ön iç boşluk
  const nl = Math.ceil((Lin - 0.270) / 0.23035) + 1;
  const kapaliAdim = (Lin - 0.270) / (nl - 1);
  const acikAdim = BIOFLEX.olcu.acikAdim / 1000;
  const acikAci = (BIOFLEX.olcu.acikAci * Math.PI) / 180;
  const im = new THREE.InstancedMesh(lgeo, lamelM, nl * nb);
  im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
  g.add(im);
  // alttan bakınca lamel birleşimleri görünsün: her lamelin alt kenarında koyu fitil çizgisi ve altta hafif oluk
  const fitilM = M.lamelFitil || (M.lamelFitil = new THREE.MeshStandardMaterial({ color: '#15181c', roughness: 0.8 }));
  const fgeo = new THREE.BoxGeometry(0.007, 0.004, Lm); fgeo.translate(0.258, -0.0088, 0);
  const fg = new THREE.BoxGeometry(0.004, 0.003, Lm); fg.translate(0.132, -0.0082, 0);
  const im2 = new THREE.InstancedMesh(fgeo, fitilM, nl * nb), im3 = new THREE.InstancedMesh(fg, fitilM, nl * nb);
  for (const m of [im2, im3]) { m.frustumCulled = false; m.receiveShadow = true; g.add(m); }
  const xp = new THREE.Vector3(0, 0, -1), yp = new THREE.Vector3(0, 1, 0), zp = new THREE.Vector3().crossVectors(xp, yp);
  const baz = new THREE.Matrix4().makeBasis(xp, yp, zp);
  const R = new THREE.Matrix4(), T = new THREE.Matrix4(), Mx = new THREE.Matrix4();
  const upd = (t) => {
    t = Math.min(1, Math.max(0, t));
    const adim = kapaliAdim + (acikAdim - kapaliAdim) * t, aci = acikAci * t;
    R.makeRotationZ(aci);
    for (let b = 0; b < nb; b++) {
      const cx = ((b + 0.5) * W) / nb;
      for (let i = 0; i < nl; i++) {
        const s = PIV.s / 1000 + i * adim;
        T.makeTranslation(cx, ys + PIV.v / 1000, Dp - s);
        Mx.copy(T).multiply(baz).multiply(R);
        im.setMatrixAt(b * nl + i, Mx); im2.setMatrixAt(b * nl + i, Mx); im3.setMatrixAt(b * nl + i, Mx);
      }
    }
    im.instanceMatrix.needsUpdate = im2.instanceMatrix.needsUpdate = im3.instanceMatrix.needsUpdate = true;
  };
  upd(0);
  return { g, upd, bilgi: { P: 0.16, BH: 0.227, nb, nl } };
}

export function bioflexDikme(H, M, opt = {}) {
  const grp = new THREE.Group();
  const h = Math.max(0.5, H - 0.227);
  const p = BIOFLEX.dikme;
  // plan siluetinde yuvarlak köşe (-x,+y) -> dünyada (sx,sz) yönüne bakacak
  const [sx, sz] = opt.kose || [-1, -1];
  const sh = new THREE.Shape(p.dis.map(([x, y]) => new THREE.Vector2(x / 1000, y / 1000)));
  const gov = new THREE.ExtrudeGeometry(sh, { depth: h - 0.01, bevelEnabled: false, curveSegments: 1 });
  // shape (x,y) düzlemi -> dünya (x,z): y -> -z ; extrude +z -> +y
  gov.rotateX(-Math.PI / 2);          // (x,y,z) -> (x, z, -y): kesit y'si -z'ye gider
  // şu an yuvarlak köşe (-x, -z). Yönü ayarla:
  const post = new THREE.Mesh(gov, M.frame);
  post.scale.set(sx < 0 ? 1 : -1, 1, sz < 0 ? 1 : -1);
  if (post.scale.x * post.scale.z < 0) { /* tek yansıma: yüzleri çevir */ }
  post.position.y = 0.012;
  if (post.scale.x * post.scale.z > 0) { /* çift yansıma = dönme, sorun yok */ }
  post.castShadow = post.receiveShadow = true;
  grp.add(post);
  // taban flanşı
  const pw = 0.215, th = 0.01;
  const rs = new THREE.Shape(); const r = 0.03, a = pw / 2;
  rs.moveTo(-a + r, -a); rs.lineTo(a - r, -a); rs.absarc(a - r, -a + r, r, -Math.PI / 2, 0); rs.lineTo(a, a - r); rs.absarc(a - r, a - r, r, 0, Math.PI / 2); rs.lineTo(-a + r, a); rs.absarc(-a + r, a - r, r, Math.PI / 2, Math.PI); rs.lineTo(-a, -a + r); rs.absarc(-a + r, -a + r, r, Math.PI, Math.PI * 1.5);
  const pg = new THREE.ExtrudeGeometry(rs, { depth: th, bevelEnabled: false, curveSegments: 4 }); pg.rotateX(-Math.PI / 2);
  const plate = new THREE.Mesh(pg, M.frame); plate.castShadow = plate.receiveShadow = true; grp.add(plate);
  // cıvata başları
  const bg = new THREE.CylinderGeometry(0.009, 0.009, 0.008, 8);
  for (const [bx, bz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const b = new THREE.Mesh(bg, M.fitil || M.frame); b.position.set(bx * 0.09, th + 0.004, bz * 0.09); grp.add(b);
  }
  // üst: kirişin altına oturan başlık
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.15), M.frame); cap.position.y = h + 0.006 - 0.012; grp.add(cap);
  return grp;
}
