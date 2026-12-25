export const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Hình thang mềm: 0 → 1 trong [a,b], 1 → 0 trong [c,d]. */
export const win = (x, a, b, c, d) => smooth(a, b, x) * (1 - smooth(c, d, x));
/** Nội suy theo log: dùng khi điểm nhắm đổi giữa hai vật cách nhau nhiều bậc. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const gauss = (R) => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.283185 * R());
export function onSphere(R) {
  const z = R() * 2 - 1, a = R() * Math.PI * 2, r = Math.sqrt(1 - z * z);
  return [r * Math.cos(a), r * Math.sin(a), z];
}
