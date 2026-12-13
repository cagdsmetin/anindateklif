// Fotoğraftaki dört zemin köşesinden kamera çözümü (Levenberg–Marquardt).
// p = [x, y, z, yaw, pitch, fov]; görüntü koordinatı 0..1, oran = en / boy. Kamera yatay (roll = 0) kabul edilir.
export function kameraYansit(p, [X, Y, Z], oran) {
  const [x, y, z, a, b, fov] = p;
  const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b);
  const dx = X - x, dy = Y - y, dz = Z - z;
  const der = dx * sa * cb + dy * sb + dz * ca * cb;
  const sag = -dx * ca + dz * sa;
  const yuk = -dx * sa * sb + dy * cb - dz * ca * sb;
  const d = Math.max(der, 0.05), t = Math.tan(fov / 2);
  return [(sag / d / (t * oran) + 1) / 2, (1 - yuk / d / t) / 2];
}

const sinirla = (p) => {
  p[1] = Math.min(80, Math.max(0.4, p[1]));
  p[4] = Math.min(0.6, Math.max(-1.5, p[4]));
  p[5] = Math.min(1.75, Math.max(0.3, p[5]));
  return p;
};

function coz6(A, b) {
  const n = b.length, m = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let e = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(m[j][i]) > Math.abs(m[e][i])) e = j;
    [m[i], m[e]] = [m[e], m[i]];
    if (Math.abs(m[i][i]) < 1e-14) return null;
    for (let j = 0; j < n; j++) if (j !== i) { const f = m[j][i] / m[i][i]; for (let k = i; k <= n; k++) m[j][k] -= f * m[i][k]; }
  }
  return m.map((r, i) => r[n] / r[i]);
}

function lm(N, K, oran, p0, adim) {
  const art = (p) => {
    const r = [];
    N.forEach((q, i) => { const [u, v] = kameraYansit(p, q, oran); r.push((u - K[i][0]) * oran, v - K[i][1]); });
    r.push((p[5] - 1) * 0.004); // lens tek başına belirsiz kalırsa doğal açıya çek
    return r;
  };
  const top = (r) => r.reduce((a, v) => a + v * v, 0);
  let p = sinirla([...p0]), r = art(p), h = top(r), lam = 1e-2;
  for (let s = 0; s < adim && h > 1e-10; s++) {
    const J = p.map((v, k) => { const e = 1e-5 * Math.max(1, Math.abs(v)), q = [...p]; q[k] += e; return art(q).map((w, i) => (w - r[i]) / e); });
    const A = J.map((a, i) => J.map((b, j) => a.reduce((t, v, k) => t + v * b[k], 0) * (i === j ? 1 + lam : 1) + (i === j ? 1e-12 : 0)));
    const d = coz6(A, J.map((a) => -a.reduce((t, v, k) => t + v * r[k], 0)));
    if (!d) break;
    const q = sinirla(p.map((v, i) => v + d[i])), rq = art(q), hq = top(rq);
    if (hq < h) { const az = h - hq; p = q; r = rq; h = hq; lam = Math.max(1e-9, lam / 4); if (az < 1e-13) break; } else { lam *= 5; if (lam > 1e9) break; }
  }
  return { p, hata: Math.sqrt(h / 4) };
}

export function kameraCoz(N, K, oran, onceki) {
  let iyi = lm(N, K, oran, onceki, 60);
  if (iyi.hata < 0.004) return iyi;
  // yerel çukura düştüyse çevreden yeniden dene
  const cx = (N[0][0] + N[2][0]) / 2, cz = (N[0][2] + N[2][2]) / 2, u = Math.hypot(N[1][0], N[2][2]);
  for (let i = 0; i < 8; i++) for (const y of [0.25, 0.9]) {
    const a = (i * Math.PI) / 4, d = u * 1.4;
    const x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d;
    const t = lm(N, K, oran, [x, y * u, z, Math.atan2(cx - x, cz - z), Math.atan2(-y * u, d), 0.95], 40);
    if (t.hata < iyi.hata * 0.8) iyi = t;
  }
  return iyi;
}
