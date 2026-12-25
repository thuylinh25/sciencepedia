export const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Cửa sổ hiện/ẩn: 0 → 1 trong [a,b], 1 → 0 trong [c,d]. */
export const win = (x, a, b, c, d) => smooth(a, b, x) * (1 - smooth(c, d, x));

/** RNG tất định (mulberry32) — nguồn ngẫu nhiên DUY NHẤT của bộ dựng. */
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.gauss = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(2 * Math.PI * f());
  f.dir = () => {
    const z = 2 * f() - 1;
    const p = 2 * Math.PI * f();
    const r = Math.sqrt(1 - z * z);
    return [r * Math.cos(p), r * Math.sin(p), z];
  };
  return f;
}
