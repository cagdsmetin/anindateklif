// Sayfa zemini şekli (pergolalı ev): parçacıklardan çizgiler ve içlerinde tepeden uçlara akan turuncu veri.
// Yalnız yapay zekâ ve sesli bölümlerde insan figürü (motor.ts) kullanılır; öbür sayfalarda bu dosya.
// Bağımlılığı yoktur: scripts/figur-uret.js bunu da public/asistan-figur/sekil.js olarak üretir.

type Nokta = [number, number, number];
/** Çizgi: iki uç ve parlaklık payı (1 = taşıyıcı, küçük = ince ayrıntı). */
type Cizgi = [Nokta, Nokta, number];
/** Yüzey: köşe + iki kenar vektörü ve tanecik payı. */
type Yuzey = [Nokta, Nokta, Nokta, number];
interface Govde { cizgi: Cizgi[]; yuzey: Yuzey[]; kaynak: Nokta; orta: Nokta; en: number; boy: number; aci: number }

export interface SekilMotoru {
  /** Veri akışını bir süre hızlandırır; `guc` 0..1. */
  hareket(guc: number): void;
  setFrame(width: number, height: number): void;
  destroy(): void;
}

/** Pergolalı ev: veri çatının tepesinden kirişlere, dikmelere, oradan zemine ve çevreye akar. */
function ev(): Govde {
  const c: Cizgi[] = [], y: Yuzey[] = [];
  const X0 = -1.35, X1 = 0.25, Z0 = -0.72, Z1 = 0.72, H = 0.92, T = 1.5, S = 0.14;
  const kutu = (x0: number, x1: number, y0: number, y1: number, z: number, p: number) => {
    c.push([[x0, y0, z], [x1, y0, z], p], [[x0, y1, z], [x1, y1, z], p], [[x0, y0, z], [x0, y1, z], p], [[x1, y0, z], [x1, y1, z], p]);
  };
  for (const z of [Z0, Z1]) {
    for (const x of [X0, X1]) c.push([[x, 0, z], [x, H, z], 1]);
    c.push([[X0, 0, z], [X1, 0, z], 1], [[X0, H, z], [X1, H, z], 0.7]);
    const ss = z > 0 ? S : -S;
    c.push([[X0 - S, H - 0.08, z + ss], [X1 + S, H - 0.08, z + ss], 1]);
    for (let i = 0; i <= 6; i++) {
      const x = X0 - S + ((X1 - X0 + 2 * S) * i) / 6;
      c.push([[x, T, 0], [x, H - 0.08, z + ss], i % 6 ? 0.45 : 1]);
    }
    y.push([[X0 - S, T, 0], [X1 - X0 + 2 * S, 0, 0], [0, H - 0.08 - T, z + ss], 1]);
  }
  for (const x of [X0, X1]) c.push([[x, 0, Z0], [x, 0, Z1], 1], [[x, H, Z0], [x, H, Z1], 0.6]);
  c.push([[X0 - S, T, 0], [X1 + S, T, 0], 1.2]);
  // Ön cephe: geniş cam ve kapı; yan cephe: pencere
  kutu(X0 + 0.16, X0 + 0.86, 0.22, 0.74, Z1, 0.8);
  c.push([[X0 + 0.51, 0.22, Z1], [X0 + 0.51, 0.74, Z1], 0.6]);
  kutu(X1 - 0.5, X1 - 0.16, 0, 0.74, Z1, 0.8);
  y.push([[X0 + 0.16, 0.22, Z1], [0.7, 0, 0], [0, 0.52, 0], 0.5], [[X0, 0, Z1], [X1 - X0, 0, 0], [0, H, 0], 0.35]);
  // Pergola: dört dikme, çerçeve, lameller
  const P = 1.75, PH = 0.86, A = Z1 + 0.02, B = Z0 + 0.1;
  for (const z of [A, B]) c.push([[P, 0, z], [P, PH, z], 1.1], [[X1, PH, z], [P, PH, z], 1.1]);
  c.push([[P, PH, B], [P, PH, A], 1.1], [[X1, PH, B], [X1, PH, A], 0.8]);
  for (let i = 1; i < 12; i++) { const x = X1 + ((P - X1) * i) / 12; c.push([[x, PH, B], [x, PH, A], 0.5]); }
  // Zemin: evden dışa yayılan yollar
  for (const x of [X0, X1, P]) c.push([[x, 0, Z1], [x, 0, 2.5], 0.6]);
  for (const z of [Z1, 1.35, 2.0]) c.push([[X1, 0, z], [3.4, 0, z], 0.5], [[X1, 0, z], [-3.2, 0, z], 0.5]);
  for (const z of [Z0]) c.push([[P, 0, z], [3.4, 0, z], 0.5], [[X0, 0, z], [-3.2, 0, z], 0.5]);
  c.push([[P, 0, B], [P, 0, A], 0.7]);
  return { cizgi: c, yuzey: y, kaynak: [-0.55, T, 0], orta: [0.12, 0.62, 0], en: 4.1, boy: 2.95, aci: -0.5 };
}

const VERT = `
attribute vec3 aPos;
attribute vec4 aVeri; // x: tür (0 çizgi, 1 yüzey, 2 veri), y: kaynağa uzaklık, z: parlaklık, w: rastgele
uniform vec2 uMerkez;
uniform vec2 uOlcek;
uniform vec3 uOrta;
uniform vec2 uDon;    // yatay dönüş, yukarıdan bakış
uniform float uBoy;
uniform float uAn;
uniform float uAkis;
uniform float uGuc;   // akışın gücü
uniform float uKur;   // 0: dağınık toz, 1: kurulmuş şekil
uniform float uInk;
varying vec4 vRenk;

void main() {
  float tur = aVeri.x, sans = aVeri.w;
  vec3 p = aPos - uOrta;
  float gec = clamp(uKur * 1.6 - sans * 0.6, 0.0, 1.0);
  gec = gec * gec * (3.0 - 2.0 * gec);
  vec3 toz = vec3(sin(sans * 91.7), sin(sans * 47.3 + 1.0), cos(sans * 63.1)) * 2.2;
  p = mix(toz, p, gec);
  p += 0.006 * vec3(sin(uAn * (0.5 + sans) + sans * 40.0), cos(uAn * (0.4 + sans) + sans * 70.0), 0.0);
  float c = cos(uDon.x), s = sin(uDon.x);
  p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
  c = cos(uDon.y); s = sin(uDon.y);
  p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
  float pers = 7.0 / (7.0 - p.z);
  gl_Position = vec4(uMerkez + p.xy * pers * uOlcek, 0.0, 1.0);

  // Uzaklaştıkça sönen çevre yolları
  float kenar = 1.0 - smoothstep(1.7, 3.3, length(aPos.xz - uOrta.xz));
  float isik;
  vec3 renk;
  if (tur > 1.5) {
    // Kaynaktan çıkan ışık paketleri; baş parlak, kuyruk sönük.
    float w = fract(uAkis * 0.34 - aVeri.y * 0.42);
    float bas = exp(-(1.0 - w) * 3.6);
    isik = (0.08 + 1.5 * bas) * uGuc * aVeri.z;
    renk = mix(mix(vec3(1.0, 0.40, 0.18), vec3(1.0, 0.72, 0.45), bas), vec3(0.92, 0.34, 0.04), uInk);
  } else {
    isik = (tur > 0.5 ? 0.16 : 0.46) * aVeri.z * (0.8 + 0.2 * sin(uAn * 1.2 + sans * 40.0));
    renk = mix(mix(vec3(0.34, 0.58, 1.0), vec3(0.78, 0.88, 1.0), sans), vec3(0.16, 0.30, 0.74), uInk);
  }
  isik *= kenar * gec * (0.82 + 0.18 * clamp(pers, 0.8, 1.2));
  gl_PointSize = max(1.0, uBoy * pers * (tur > 1.5 ? 1.2 + 0.7 * exp(-(1.0 - fract(uAkis * 0.34 - aVeri.y * 0.42)) * 3.6) : 0.85) * (0.75 + 0.5 * sans));
  float a = clamp(isik, 0.0, 1.0);
  vRenk = vec4(renk, a);
}
`;

const FRAG = `
precision mediump float;
varying vec4 vRenk;
void main() {
  float a = smoothstep(0.5, 0.2, length(gl_PointCoord - 0.5)) * vRenk.a;
  gl_FragColor = vec4(vRenk.rgb * a, a);
}
`;

/** WebGL yoksa null döner; sayfa şekilsiz çalışır. */
export function sekilKur(canvas: HTMLCanvasElement, { reduced = false, acik = false }: { reduced?: boolean; acik?: boolean }): SekilMotoru | null {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return null;
  const program = gl.createProgram();
  if (!program) return null;
  for (const [tur, kaynak] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const g = gl.createShader(tur);
    if (!g) return null;
    gl.shaderSource(g, kaynak);
    gl.compileShader(g);
    gl.attachShader(program, g);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const govde = ev();
  const kucuk = window.innerWidth < 640;
  const pos: number[] = [], veri: number[] = [];
  const r = Math.random;
  const ekle = (x: number, y: number, z: number, tur: number, pay: number, yayil: number) => {
    const [kx, ky, kz] = govde.kaynak;
    // Uzaklık eksenler boyunca ölçülür: her kirişte tek yönlü ilerler, birleşimlerde kopmaz.
    const d = Math.abs(x - kx) + Math.abs(y - ky) + Math.abs(z - kz);
    pos.push(x + (r() - 0.5) * yayil, y + (r() - 0.5) * yayil, z + (r() - 0.5) * yayil);
    veri.push(tur, d, pay, r());
  };
  const sik = kucuk ? 170 : 280;
  for (const [a, b, pay] of govde.cizgi) {
    const boy = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    for (let i = 0, n = boy * sik; i < n; i++) {
      const t = r(), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
      ekle(x, y, z, 0, 0.5 + 0.5 * Math.min(1, pay), 0.016);
      if (i % 2) ekle(x, y, z, 2, Math.min(1, 0.35 + 0.65 * pay), 0.012);
    }
  }
  for (const [o, u, v, pay] of govde.yuzey) {
    const alan = Math.hypot(...u) * Math.hypot(...v);
    for (let i = 0, n = alan * sik * 7 * pay; i < n; i++) {
      const s = r(), t = r();
      ekle(o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t, o[2] + u[2] * s + v[2] * t, 1, 1, 0.01);
    }
  }
  const adet = veri.length / 4;
  const nitelik = (isim: string, dizi: number[], boy: number) => {
    const yer = gl.getAttribLocation(program, isim);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dizi), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(yer);
    gl.vertexAttribPointer(yer, boy, gl.FLOAT, false, 0, 0);
  };
  nitelik('aPos', pos, 3);
  nitelik('aVeri', veri, 4);
  const u = (isim: string) => gl.getUniformLocation(program, isim);
  const uMerkez = u('uMerkez'), uOlcek = u('uOlcek'), uDon = u('uDon'), uBoy = u('uBoy'), uAn = u('uAn'), uAkis = u('uAkis'), uGuc = u('uGuc'), uKur = u('uKur');
  gl.uniform3f(u('uOrta'), ...govde.orta);
  gl.uniform1f(u('uInk'), acik ? 1 : 0);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  let en = 0, boy = 0, an = 0, akis = 0, istek = 0, canli = 0, kurulum = reduced ? 1 : 0;
  const ciz = () => {
    if (!en) return;
    const birim = Math.min(boy / govde.boy, en / govde.en);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uMerkez, 0, -0.08);
    gl.uniform2f(uOlcek, (birim * 2) / en, (birim * 2) / boy);
    gl.uniform2f(uDon, govde.aci + Math.sin(an * 0.16) * 0.22, 0.24 + Math.sin(an * 0.11) * 0.03);
    gl.uniform1f(uBoy, Math.max(1.25, birim * 0.0085) * Math.min(window.devicePixelRatio || 1, 2));
    gl.uniform1f(uAn, an);
    gl.uniform1f(uAkis, akis);
    gl.uniform1f(uGuc, 0.8 + 0.35 * canli);
    gl.uniform1f(uKur, kurulum);
    gl.drawArrays(gl.POINTS, 0, adet);
  };

  let raf = 0, son = 0;
  const tik = (simdi: number) => {
    raf = requestAnimationFrame(tik);
    // Kimse dokunmuyorken ~20 kare yeter; pil boşuna harcanmaz.
    if (kurulum >= 1 && canli < 0.03 && simdi - son < 45) return;
    const dt = Math.min(0.07, (simdi - son) / 1000);
    son = simdi;
    an += dt;
    kurulum = Math.min(1, kurulum + dt / 1.8);
    istek *= Math.exp(-dt * 0.9);
    canli += (istek - canli) * Math.min(1, dt * (istek > canli ? 6 : 2));
    akis += dt * (0.4 + 2.2 * canli);
    ciz();
  };
  const dur = () => { cancelAnimationFrame(raf); raf = 0; };
  const izle = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) { dur(); return; }
    if (raf || reduced) return;
    son = performance.now();
    raf = requestAnimationFrame(tik);
  });
  izle.observe(canvas);

  return {
    hareket(guc) { istek = Math.min(1, istek + guc); },
    setFrame(width, height) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(width * dpr)), h = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      en = width;
      boy = height;
      if (reduced) ciz();
    },
    destroy() { dur(); izle.disconnect(); },
  };
}
