/** Hàm khoảng cách có dấu + surface nets: dựng lưới người, bàn tay, tim bằng code. */
import * as THREE from "three";

export const len = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const smax = (a, b, k) => -smin(-a, -b, k);
/** Nón cụt bo tròn từ a (bán kính ra) tới b (rb). */
export function cap(p, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return len(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
}
export function ell(p, c, r) {
  const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2];
  const k0 = len(x, y, z);
  const k1 = len(x / r[0], y / r[1], z / r[2]);
  return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
}
/** Chuỗi nón cụt nối tiếp. */
export function chain(p, pts, rs) {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i += 1)
    d = Math.min(d, cap(p, pts[i], pts[i + 1], rs[i], rs[i + 1]));
  return d;
}

/** Surface nets trên lưới đều; pháp tuyến lấy từ gradient của sdf. */
export function mesh(f, lo, hi, h) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1);
  const [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz);
  const p = [0, 0, 0];
  for (let k = 0, o = 0; k < nz; k += 1)
    for (let j = 0; j < ny; j += 1)
      for (let i = 0; i < nx; i += 1, o += 1) {
        p[0] = lo[0] + i * h; p[1] = lo[1] + j * h; p[2] = lo[2] + k * h;
        v[o] = f(p);
      }
  const id = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], idx = [];
  const at = (i, j, k) => i + nx * (j + ny * k);
  const C = [];
  for (let c = 0; c < 8; c += 1) C.push([c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  const EDG = [];
  for (let a = 0; a < 8; a += 1)
    for (const b of [a | 1, a | 2, a | 4]) if (b !== a) EDG.push([a, b]);
  for (let k = 0; k < nz - 1; k += 1)
    for (let j = 0; j < ny - 1; j += 1)
      for (let i = 0; i < nx - 1; i += 1) {
        let m = 0;
        const g = C.map((c, q) => {
          const w = v[at(i + c[0], j + c[1], k + c[2])];
          if (w < 0) m |= 1 << q;
          return w;
        });
        if (m === 0 || m === 255) continue;
        let x = 0, y = 0, z = 0, cnt = 0;
        for (const [a, b] of EDG) {
          if (g[a] < 0 === g[b] < 0) continue;
          const t = g[a] / (g[a] - g[b]);
          x += C[a][0] + (C[b][0] - C[a][0]) * t;
          y += C[a][1] + (C[b][1] - C[a][1]) * t;
          z += C[a][2] + (C[b][2] - C[a][2]) * t;
          cnt += 1;
        }
        id[at(i, j, k)] = pos.length / 3;
        pos.push(lo[0] + (i + x / cnt) * h, lo[1] + (j + y / cnt) * h, lo[2] + (k + z / cnt) * h);
      }
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k += 1)
    for (let j = 1; j < ny - 1; j += 1)
      for (let i = 1; i < nx - 1; i += 1) {
        const s = v[at(i, j, k)] < 0;
        if (s !== v[at(i + 1, j, k)] < 0)
          quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
        if (s !== v[at(i, j + 1, k)] < 0)
          quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
        if (s !== v[at(i, j, k + 1)] < 0)
          quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
      }
  const nor = new Float32Array(pos.length);
  const e = h * 0.6;
  for (let q = 0; q < pos.length; q += 3) {
    const [x, y, z] = [pos[q], pos[q + 1], pos[q + 2]];
    const gx = f([x + e, y, z]) - f([x - e, y, z]);
    const gy = f([x, y + e, z]) - f([x, y - e, z]);
    const gz = f([x, y, z + e]) - f([x, y, z - e]);
    const l = len(gx, gy, gz) || 1;
    nor[q] = gx / l; nor[q + 1] = gy / l; nor[q + 2] = gz / l;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

/* ---------------- Người: ma-nơ-canh trơn, không giống ai cụ thể ---------------- */
function bodySdf(raised) {
  return (p) => {
    const m = [Math.abs(p[0]), p[1], p[2]];
    let d = ell(p, [0, 0.4, 0], [0.165, 0.2, 0.105]);
    d = smin(d, ell(p, [0, 0.17, 0.005], [0.132, 0.18, 0.09]), 0.09);
    d = smin(d, ell(p, [0, -0.01, -0.005], [0.158, 0.115, 0.105]), 0.08);
    d = smin(d, cap(m, [0.05, 0.525, -0.01], [0.175, 0.49, -0.005], 0.05, 0.056), 0.06);
    d = smin(d, cap(p, [0, 0.5, -0.01], [0, 0.66, 0.01], 0.056, 0.05), 0.045);
    const leg = chain(m, [[0.085, -0.06, 0], [0.095, -0.42, 0.012], [0.1, -0.79, -0.02]], [0.078, 0.05, 0.034]);
    d = smin(d, leg, 0.05);
    d = smin(d, cap(m, [0.1, -0.44, -0.012], [0.1, -0.62, -0.02], 0.045, 0.036), 0.05);
    d = smin(d, cap(m, [0.1, -0.815, -0.03], [0.118, -0.825, 0.12], 0.032, 0.025), 0.03);
    const rest = (q) => {
      let a = chain(q, [[0.195, 0.485, -0.005], [0.245, 0.2, -0.02], [0.27, -0.045, 0.045]], [0.049, 0.037, 0.024]);
      a = smin(a, ell(q, [0.277, -0.13, 0.062], [0.024, 0.075, 0.04]), 0.03);
      return a;
    };
    if (raised) {
      d = p[0] > 0 ? smin(d, rest(p), 0.03) : d;
      d = smin(d, chain(p, [[-0.195, 0.485, 0], [-0.265, 0.21, 0.07], [-0.012, 0.265, 0.232]], [0.049, 0.038, 0.026]), 0.03);
    } else d = smin(d, rest(m), 0.03);
    let head = ell(p, [0, 0.745, 0.005], [0.074, 0.105, 0.09]);
    head = smin(head, ell(p, [0, 0.69, 0.03], [0.05, 0.055, 0.055]), 0.05);
    return smin(d, head, 0.03);
  };
}
export const humanGeometry = (raised) =>
  mesh(bodySdf(raised), [-0.36, -0.88, -0.17], [0.36, 0.88, raised ? 0.3 : 0.2], 0.0085);

/** Bàn tay xoè, lòng bàn tay hướng +z, gốc ở giữa lòng bàn tay; dài ~0,18 m. */
export function handGeometry() {
  const fingers = [
    [[-0.03, 0.04, 0], [-0.037, 0.07, 0.002], [-0.041, 0.092, 0.005], [-0.043, 0.108, 0.01]],
    [[-0.0105, 0.045, 0], [-0.0125, 0.08, 0.002], [-0.0135, 0.105, 0.005], [-0.014, 0.123, 0.01]],
    [[0.0095, 0.043, 0], [0.0125, 0.076, 0.002], [0.0145, 0.099, 0.005], [0.0155, 0.116, 0.01]],
    [[0.0285, 0.034, 0], [0.036, 0.058, 0.002], [0.0405, 0.074, 0.005], [0.043, 0.088, 0.01]],
  ];
  const fr = [[0.0098, 0.009, 0.0082, 0.0066], [0.0102, 0.0094, 0.0086, 0.0069], [0.0099, 0.009, 0.0082, 0.0066], [0.0088, 0.0078, 0.0071, 0.0058]];
  const creases = [
    [[-0.034, 0.012, 0.017], [-0.012, 0.004, 0.019], [0.004, -0.014, 0.018], [0.01, -0.04, 0.02]].map((q) => [-q[0] * 1, q[1], q[2]]),
    [[-0.036, 0.013, 0.017], [-0.008, 0.008, 0.016], [0.018, -0.004, 0.017], [0.036, -0.02, 0.016]],
    [[-0.02, 0.034, 0.016], [0.0, 0.024, 0.016], [0.02, 0.02, 0.016], [0.039, 0.022, 0.014]],
  ];
  const f = (p) => {
    let d = ell(p, [0, 0.004, 0], [0.047, 0.055, 0.0165]);
    d = smin(d, ell(p, [0.0, -0.02, 0], [0.038, 0.042, 0.017]), 0.02);
    d = smin(d, ell(p, [-0.024, -0.02, 0.008], [0.018, 0.032, 0.0145]), 0.014); // mô cái
    d = smin(d, ell(p, [0.028, -0.018, 0.006], [0.0145, 0.036, 0.0135]), 0.014); // mô út
    for (let i = 0; i < 4; i += 1)
      d = smin(d, ell(p, [[-0.031, -0.0105, 0.0105, 0.03][i], 0.037, 0.006], [0.0105, 0.012, 0.0105]), 0.01);
    for (let i = 0; i < 4; i += 1) d = smin(d, chain(p, fingers[i], fr[i]), 0.0065);
    d = smin(d, chain(p, [[-0.028, -0.026, 0.004], [-0.054, 0.004, 0.012], [-0.068, 0.024, 0.016], [-0.076, 0.041, 0.018]], [0.0145, 0.0112, 0.0096, 0.0074]), 0.012);
    d = smin(d, cap(p, [0, -0.045, -0.002], [0, -0.1, -0.006], 0.026, 0.024), 0.024);
    for (const c of creases) d = smax(d, -(chain(p, c, [0.0011, 0.0016, 0.0016, 0.0011]) - 0.0004), 0.0024);
    for (let i = 0; i < 4; i += 1)
      for (const j of [1, 2]) {
        const q = fingers[i][j];
        const s = d - 0;
        const w = Math.abs(p[1] - q[1]);
        if (w < 0.004 && Math.abs(p[0] - q[0]) < 0.012 && p[2] > 0) d = s + 0.0009 * Math.exp(-(w * w) / 1.4e-6);
      }
    return d;
  };
  return mesh(f, [-0.09, -0.12, -0.032], [0.056, 0.136, 0.036], 0.0014);
}

/** Tim cách điệu, cao ~0,12 m; gốc ở giữa khối thất. */
export function heartGeometry() {
  const f = (p) => {
    let d = ell(p, [0.006, 0.006, 0], [0.036, 0.04, 0.029]);
    d = smin(d, cap(p, [0.004, 0, 0], [0.026, -0.04, 0.008], 0.032, 0.0105), 0.025);
    d = smin(d, ell(p, [-0.018, 0.0, 0.008], [0.026, 0.032, 0.025]), 0.012);
    d = smin(d, ell(p, [-0.031, 0.027, 0.002], [0.018, 0.021, 0.018]), 0.007); // nhĩ phải
    d = smin(d, ell(p, [0.026, 0.032, -0.006], [0.018, 0.014, 0.017]), 0.007); // nhĩ trái
    // động mạch chủ
    d = smin(d, chain(p, [[-0.006, 0.026, 0], [-0.012, 0.052, 0.002], [-0.002, 0.067, -0.002], [0.014, 0.065, -0.012], [0.02, 0.05, -0.022]], [0.0115, 0.0108, 0.0104, 0.0098, 0.009]), 0.005);
    for (const [x, y] of [[-0.009, 0.064], [0.0, 0.07], [0.0085, 0.069]])
      d = smin(d, cap(p, [x, y - 0.004, -0.002], [x * 1.25, y + 0.014, -0.004], 0.0038, 0.0034), 0.003);
    // động mạch phổi
    d = smin(d, chain(p, [[0.006, 0.024, 0.014], [0.012, 0.043, 0.01], [0.03, 0.052, 0.0], [0.044, 0.053, -0.006]], [0.0112, 0.0102, 0.0085, 0.007]), 0.005);
    // tĩnh mạch chủ trên / dưới
    d = smin(d, cap(p, [-0.032, 0.03, -0.004], [-0.031, 0.069, -0.006], 0.0088, 0.0082), 0.005);
    d = smin(d, cap(p, [-0.03, 0.01, -0.012], [-0.028, -0.036, -0.016], 0.009, 0.0082), 0.006);
    return d;
  };
  return mesh(f, [-0.056, -0.06, -0.044], [0.058, 0.09, 0.044], 0.0014);
}
