/** Soát trục thời gian: số mũ của video phải khớp outExponent/inExponent, mốc trạm đúng chỗ. */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const DIR = dirname(fileURLToPath(import.meta.url));
mkdirSync(join(DIR, ".cache"), { recursive: true });
const opt = { bundle: true, format: "esm", platform: "node", alias: { "@": resolve(DIR, "../../src") }, define: { "process.env": "{}" } };
const load = async (f, n) => { const o = join(DIR, ".cache", n); await build({ ...opt, entryPoints: [f], outfile: o }); return import(o); };
const T = await load(join(DIR, "src/timeline.js"), "check-timeline.mjs");
const D = await load(resolve(DIR, "../../src/lib/dual-zoom.ts"), "check-dual.mjs");
const H = await load(join(DIR, "src/hud.js"), "check-hud.mjs");

for (let f = 0; f < T.TOTAL_FRAMES; f += 1) {
  const s = T.stateAt(f);
  const d = Math.min(Math.max(f / 30 - 2, 0), D.OUT_SPAN); // 1 bậc/giây, tính độc lập
  assert.ok(Math.abs(s.outE - D.outExponent(d)) < 1e-12);
  assert.ok(Math.abs(s.inE - D.inExponent(d)) < 1e-12);
  if (d < D.IN_SPAN) assert.ok(Math.abs(s.outE + s.inE - 2 * Math.log10(D.HUMAN_METRES)) < 1e-9, "hai phía phải cách người bằng nhau");
}
for (const f of [0, 60, 90, 210, 360, 441, 607, 690, 800, 861, 989]) {
  const s = T.stateAt(f);
  console.log(`khung ${String(f).padStart(3)}  t=${s.t.toFixed(2).padStart(5)}  d=${s.d.toFixed(2).padStart(5)}  ra 10^${s.outE.toFixed(2)}  vào 10^${s.inE.toFixed(2)}${s.held ? "  dừng" : ""}`);
}
for (const [side, stops] of [["ra", D.OUT_STOPS], ["vào", D.IN_STOPS]])
  for (const w of H.windows(stops)) {
    const a = Math.max(w.a, 0), b = Math.min(w.b, side === "ra" ? D.OUT_SPAN : D.IN_SPAN);
    assert.ok(a <= D.stopDistance(w.s) + 1e-9 && D.stopDistance(w.s) <= b + 1e-9, `${w.s.id}: tên phải hiện đúng lúc tới trạm`);
    console.log(`${side.padEnd(4)} ${w.s.id.padEnd(13)} tới d=${D.stopDistance(w.s).toFixed(2).padStart(5)}  tên hiện ${a.toFixed(2)}–${b.toFixed(2)}  [${H.sizeText(w.s, "vi") ?? "giới hạn"} | ${H.sizeText(w.s, "en") ?? "limit"}]`);
  }
console.log("ĐẠT");
