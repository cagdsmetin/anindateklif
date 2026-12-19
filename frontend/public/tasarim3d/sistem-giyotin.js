// Albert Genau Vertiflex Twin (ısıcamlı giyotin) — gerçek DWG kesitlerinden (AG_Vertiflex Twin_2-3 Panel Sistem Kesiti,
// AG_Vertiflex Twin_Alt Kasa Pr. (NW)). Kesitler mm, kutu merkezi (0,0). Dikey kesitlerde x = derinlik (+ içeri), y = yukarı;
// yanKasa üstten kesit: x = cephe boyunca (duvardan merkeze), y = derinlik ekseni (ters: büyük y = dış).
import * as THREE from 'three';
import { profilGeo, camKenar } from './profil.js';

const dikey = (p) => p; // belge amaçlı
function aynala(p) { return { ...p, dis: p.dis.map(([x, y]) => [-x, y]).reverse() }; }

const P = {
  motorKasa: {w:154.97,h:137.01,kaynak:'137x127 Motor Kapağı (Twin 2-3 Panel, kapalı kesit)',dis:[[-77.48,-65.19],[-77.13,-68.43],[-75.02,-67.68],[-74.99,-63.85],[-60.09,-63.85],[-60.01,-67.29],[-57.49,-67.45],[-58.59,-63.65],[-51.59,-63.65],[-51.59,-66.25],[-53,-66.31],[-52.87,-67.41],[-44.34,-67.45],[-42.9,-65.45],[-34.74,-65.44],[-32.68,-63.45],[-29.18,-63.15],[-22.98,-63.45],[-22.73,-68.5],[-20,-68.24],[-21.48,-67.3],[-21.48,-64.7],[-14.48,-64.7],[-15.58,-68.5],[67.77,-68.2],[71.55,-54.56],[74.99,-28.26],[74.69,51.81],[74.99,60.85],[77.48,65.19],[77.39,68.25],[75.02,67.69],[74.99,63.85],[60.09,63.85],[60.01,67.29],[57.49,67.45],[58.59,63.65],[51.59,63.65],[51.59,66.25],[53,66.31],[52.87,67.41],[44.34,67.45],[42.9,65.45],[34.74,65.44],[32.67,63.45],[29.18,63.15],[22.98,63.45],[22.73,68.5],[20,68.24],[21.48,67.3],[21.48,64.7],[14.48,64.7],[15.58,68.5],[-67.77,68.2],[-71.56,54.56],[-74.99,28.26],[-74.99,-60.85]]},
  yanKasa: {w:85.9,h:116.16,kaynak:'11x116+61x74+19x84 Yandikme (Top View, sol)',dis:[[-42.92,-58.08],[42.84,-58.06],[41.6,-54.8],[31.89,-56.31],[32,-53.86],[28.89,-56.31],[21.9,-53.86],[21.4,-56.31],[-19.7,-56.31],[-25.21,-50.4],[-25.85,-52.89],[-21.63,-56.3],[-27.45,-56.31],[-29.66,-46.32],[-29.65,-19.97],[-26.23,-19.97],[-25.73,-25.87],[-17.69,-19.97],[21.4,-19.97],[21.9,-22.42],[42.95,-20.06],[41.6,-16.66],[31,-18.17],[31,-15.71],[28.91,-18.17],[21.9,-15.72],[21.4,-18.17],[-17.69,-18.17],[-25.19,-12.27],[-25.84,-14.75],[-21.61,-18.17],[-29.65,-18.17],[-29.65,15.18],[-25.19,12.27],[-19.69,18.18],[21.4,18.18],[23.6,15.73],[28.89,18.18],[31,15.73],[31,18.18],[41.68,16.7],[41.8,21.36],[-19.69,19.97],[-25.73,25.87],[-21.61,19.97],[-30.24,16.73],[-27.45,56.32],[-21.63,56.32],[-25.21,50.42],[-19.7,56.32],[21.4,56.32],[23.6,53.87],[28.9,56.32],[32,53.87],[31.9,56.33],[41.6,54.82],[42.9,58.02],[-42.95,58.08],[-42.75,-8.72]]},
  altKasa: {w:126.98,h:37,kaynak:'Vertiflex Su Tahliye Alt Kasası (Alt Kasa Pr. NW)',dis:[[-63.47,-17.44],[-61.77,-18.5],[-23.47,-17.82],[-22.99,-18.5],[-17.1,-18.5],[-16.89,-18.1],[-6.25,-17.8],[13.61,-18.5],[14.48,-17.15],[49.94,-16.54],[51.25,-18.49],[57.64,-18.5],[60.51,-16.56],[60.55,10.42],[61.52,12.31],[63.49,13.71],[63.49,18.15],[62.01,18.5],[61.53,18.15],[57.9,6.61],[57.86,3],[43.06,2.98],[42.72,2.58],[42.71,-1.5],[33.69,-1.8],[23.21,-1.5],[22.62,0.06],[22.64,5.31],[21.92,6.75],[-6.25,6.3],[-36.53,6.45],[-62.72,4.61],[-63.49,3.63],[-63.19,-13.98]]},
  panelUst: {w:26.33,h:49.49,kaynak:'18x50 Panel Profili (1. panel üst, saplı)',dis:[[-0.95,-10.75],[0,-9.77],[0.95,-10.75],[11.15,-10.75],[11.16,-24.5],[13.11,-24.5],[13.17,-6.17],[12.76,-5.76],[8.9,-5.75],[8.9,24.04],[8.52,24.67],[4.91,24.53],[4.93,21.21],[6.71,21.16],[6.71,16.06],[-6.7,16.06],[-6.7,21.16],[-4.92,21.21],[-4.9,24.54],[-8.2,24.74],[-8.82,24.36],[-8.9,-5.75],[-12.75,-5.76],[-13.16,-6.17],[-13.17,-24.25],[-12.75,-24.74],[-11.15,-24.5],[-11.15,-10.75]]},
  panelAlt: {w:26.33,h:49.25,kaynak:'18x50 Panel Profili (son panel alt, saplı)',dis:[[-8.9,5.74],[-8.76,-24.47],[-4.91,-24.58],[-4.92,-21.22],[-6.7,-21.17],[-6.7,-16.08],[6.71,-16.08],[6.71,-21.17],[4.93,-21.22],[4.91,-24.55],[8.61,-24.62],[8.9,5.74],[12.76,5.75],[13.17,6.15],[13.06,24.56],[11.16,24.49],[11.16,10.74],[0.92,10.74],[0.02,9.73],[-0.91,10.74],[-11.15,10.74],[-11.15,24.49],[-12.99,24.62],[-13.17,6.24],[-12.67,5.74]]},
  kenet: {w:35.14,h:35.4,kaynak:'35x34 Çektirme (alt kenar)',dis:[[-15.56,17.45],[-17.16,17.7],[-17.57,17.21],[-17.37,-17.7],[17.53,-17.58],[17.57,-14.66],[17.07,-14.26],[17.07,-13.39],[13.64,-13.39],[12.27,-13.96],[12.27,-9.63],[13.64,-10.19],[17.07,-10.19],[17.07,-8.4],[17.57,-7.45],[17.22,2.68],[16.52,2.79],[16.1,2],[16.07,-2.65],[14.17,-2.82],[14.05,-3.75],[15.51,-5.28],[9.65,-5.29],[11,-3.74],[10.87,-2.78],[8.77,-2.65],[8.57,17.61],[6.75,17.45],[6.74,3.71],[-3.49,3.7],[-4.4,2.48],[-5.32,3.7],[-15.55,3.71]]},
  kenet2: {w:35.03,h:35.38,kaynak:'35x34 Çektirme (üst kenar)',dis:[[-17.51,7.37],[-17.51,-0.95],[-17.03,-2.88],[-16.46,-2.87],[-16.02,-2],[-16.01,2.57],[-14.11,2.74],[-13.98,3.64],[-15.1,5.22],[-9.65,5.22],[-10.94,3.66],[-10.81,2.7],[-8.71,2.57],[-8.51,-17.69],[-6.69,-17.53],[-6.69,-3.79],[3.55,-3.78],[4.46,-2.56],[5.38,-3.78],[15.61,-3.79],[15.61,-17.53],[17.51,-17.61],[17.42,17.62],[-17.22,17.69],[-17.51,14.61],[-17.01,13.31],[-13.58,13.32],[-12.21,13.88],[-12.21,9.55],[-13.58,10.11],[-17.01,10.11],[-17.01,8.32]]},
  kupeste: {w:117.19,h:17.44,kaynak:'117x28 Trabzan',dis:[[-34.83,3.62],[-32.13,4.04],[-32.21,4.99],[-33.94,5.17],[-32.66,7.32],[-26.59,7.24],[-26.59,5.02],[-28,4.96],[-27.75,3.83],[-25.51,4],[-25.39,7.22],[-19.07,7.01],[-6.73,6.38],[-6.72,3.04],[-6.31,2.63],[-4.05,2.95],[-4.17,3.79],[-5.53,3.82],[-5.53,6.3],[1.47,5.79],[1.47,3.82],[0.02,3.73],[0.29,2.63],[2.57,2.83],[2.67,5.69],[20.98,3.83],[38.94,1.34],[57.04,-1.85],[56.09,-6.7],[57.04,-6.64],[57.7,-6.02],[58.6,-1.45],[57.79,-0.47],[30.25,4.14],[2.5,7.21],[-25.39,8.72],[-57.69,8.7],[-58.6,2.12],[-58.56,-1.59],[-56.67,-1.33],[-55.9,6.18],[-54.88,7.39],[-35.19,7.22],[-40.05,-1.22],[-40.07,-3.81],[-44.34,-3.81],[-44.34,-8.72],[-38.02,-8.72],[-38.02,-1.72]]},
};
P.yanKasaSag = aynala(P.yanKasa);

export const GIYOTIN = {
  ...P,
  rayAralik: 38.4,          // kanal eksenleri arası (mm): 19.4 / 57.6 / 96.0
  rayDerinlik: [19.4, 57.6, 96.0], // cephe dış yüzünden panel cam merkezine (mm)
  kasaDerinlik: 116.23,
  yanKasaGenislik: 86,
  motorYuk: 136.96, motorDerin: 154.98,
  kaydirmaAralik: 35.5,     // kenet yüksekliği / çektirme bindirmesi
  biniş: 13,                // camın yan kasa içine girişi (mm)
  camKalinlik: 22,          // 5+12+5
  camAraligi: 7.8,          // kapalıda komşu cam uçları arası
  altYigin: 58.63,
  altKasaYuk: 37,
};

const mm = 1e-3;
const ZORIGIN = { motor: 74.6, alt: 63.4, kupeste: 59.8 }; // kaynak kesit merkezi -> dış yüzden derinlik (mm)

// yatay uzatma: kesit x -> +z, kesit y -> +y, uzatma -x boyunca (merkezli)
const Bx = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0));
const Qx = new THREE.Quaternion().setFromRotationMatrix(Bx);
function yatay(p, x0, x1, yc, zc, mat) {
  const m = new THREE.Mesh(profilGeo(p, x1 - x0), mat);
  m.quaternion.copy(Qx);
  m.position.set((x0 + x1) / 2, yc, zc);
  m.castShadow = m.receiveShadow = true;
  return m;
}
// düşey uzatma (yan kasa): kesit x -> +x, kesit y -> -z, uzatma +y
const By = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0));
const Qy = new THREE.Quaternion().setFromRotationMatrix(By);
function dusey(p, xc, y0, y1, mat) {
  const m = new THREE.Mesh(profilGeo(p, y1 - y0), mat);
  m.quaternion.copy(Qy);
  m.position.set(xc, (y0 + y1) / 2, (p.h / 2) * mm); // derinlik 0 = kesitin en dış (en büyük y) kenarı
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function dolguGiyotin(Lb, H, M) {
  const g = new THREE.Group();
  const fit = M.fitil || M.frame;
  const KW = P.yanKasa.w * mm, bn = GIYOTIN.biniş * mm;
  const yM = H - P.motorKasa.h * mm;                 // motor kasası altı
  const yAlt = P.altKasa.h * mm;                     // alt kasa üstü
  const N = H < 2.2 ? 2 : 3;
  const D = N === 3 ? GIYOTIN.rayDerinlik : [GIYOTIN.rayDerinlik[0], GIYOTIN.rayDerinlik[1]];

  // sabit parçalar
  g.add(yatay(P.motorKasa, 0, Lb, yM + (P.motorKasa.h / 2) * mm, ZORIGIN.motor * mm, M.frame));
  g.add(yatay(P.altKasa, 0, Lb, yAlt / 2, ZORIGIN.alt * mm, M.frame));
  g.add(dusey(P.yanKasa, KW / 2, yAlt + 0.0003, yM + 0.001, M.frame));
  g.add(dusey(P.yanKasaSag, Lb - KW / 2, yAlt + 0.0003, yM + 0.001, M.frame));

  // düşey ölçüler (m): cam altına göre
  const AL = 0.0523;            // son panel cam altı (sap alt kasaya 20 mm girer)
  const ACIK = 0.0585;          // diğer panellerin açıkta cam altı (alt kasa üstünde)
  const GAP = GIYOTIN.camAraligi * mm, UST = 0.0354, YASTIK = 0.0103;
  const gh = (yM - YASTIK - UST - AL - (N - 1) * GAP) / N; // cam yüksekliği
  const x0 = KW - bn, x1 = Lb - KW + bn, pw = x1 - x0;
  const px0 = KW + 0.002, px1 = Lb - KW - 0.002;

  const camMat = M.glass;
  function cam(y0, z) {
    const grp = new THREE.Group();
    for (const [dz, rot] of [[-0.0105, Math.PI], [0.0105, 0]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, gh), camMat);
      m.position.set(Lb / 2, gh / 2, dz); m.rotation.y = rot; m.renderOrder = 2;
      grp.add(m);
    }
    { const kn = camKenar(pw, gh, 0.022, M); kn.position.set(Lb / 2, gh / 2, 0); grp.add(kn); }
    for (const xs of [KW - 0.0045, Lb - KW + 0.0005]) { // siyah fitil: kanal ağzında dikey şerit
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.004, gh, 0.026), fit);
      b.position.set(xs + 0.002, gh / 2, 0);
      grp.add(b);
    }
    return grp;
  }

  const paneller = [];
  const taban = []; // kapalı cam altları
  taban[N - 1] = AL;
  for (let i = N - 2; i >= 0; i--) taban[i] = taban[i + 1] + gh + GAP;
  for (let i = 0; i < N; i++) {
    const pg = new THREE.Group();
    const z = D[i] * mm;
    pg.position.z = z;
    pg.add(cam());
    const son = i === N - 1, ilk = i === 0;
    // alt profil
    if (son) pg.add(yatay(P.panelAlt, px0, px1, -0.0107, -0.0011, M.frame));
    else pg.add(yatay(P.kenet, px0, px1, -0.0038, 0.0044, M.frame));
    // üst profil
    if (ilk) pg.add(yatay(P.panelUst, px0, px1, gh + 0.0107, 0, M.frame));
    else pg.add(yatay(P.kenet2, px0, px1, gh + 0.0038, -0.0052, M.frame));
    g.add(pg);
    paneller.push(pg);
  }
  // küpeşte: ilk panelin sapına oturur
  const kup = yatay(P.kupeste, px0 - 0.0, px1 + 0.0, 0, ZORIGIN.kupeste * mm, M.frame);
  g.add(kup);

  const upd = (t) => {
    t = Math.min(1, Math.max(0, t));
    for (let i = 0; i < N; i++) {
      const kapali = taban[i];
      const acik = i === N - 1 ? AL : ACIK;
      paneller[i].position.y = kapali + (acik - kapali) * t;
    }
    kup.position.y = paneller[0].position.y + gh + UST + 0.0001;
  };
  upd(0);
  // z-fighting: camlar paneller içinde ayrı derinliklerde, ortak yüz yok
  return { g, k: N, upd, derinlik: GIYOTIN.kasaDerinlik * mm + 0.011 };
}
