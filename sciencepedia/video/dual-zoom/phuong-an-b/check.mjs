/** Kiểm số: thước và chữ trên hình có khớp dual-zoom.ts không. */
import assert from "node:assert/strict";
import { build } from "esbuild";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), src = resolve(here, "../../../src");
const load = async (contents) => {
  const r = await build({ stdin: { contents, resolveDir: here, loader: "js" }, bundle: true, write: false, format: "esm", alias: { "@": src }, tsconfigRaw: {} });
  return import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].contents).toString("base64")}`);
};
const { T, D, Z } = await load(`export * as T from "./src/timeline.js"; export * as D from "@/lib/dual-zoom"; export * as Z from "@/lib/zoom-levels";`);
for (let f = 0; f < T.TOTAL_FRAMES; f++) {
  const s = T.at(f), d = Math.min(Math.max(f / 30 - 2, 0), D.OUT_SPAN); // tính độc lập: 1 bậc mỗi giây
  assert(Math.abs(s.eOut - D.outExponent(d)) < 1e-9 && Math.abs(s.eIn - D.inExponent(d)) < 1e-9, `lệch số mũ ở khung ${f}`);
}
const norm = (x) => x.replace(/~/g, "").toLowerCase();
for (const st of [...T.OUT, ...T.IN]) {
  const lv = Z.ZOOM_LEVELS.find((l) => l.id === st.id), so = st.source;
  assert(!st.size || norm(`${so.caption} ${lv?.size ?? ""}`).includes(norm(st.size)), `${st.id}: "${st.size}" không có trong nguồn`);
  assert(!st.sizeEn || norm(`${so.captionEn} ${lv?.sizeEn ?? ""}`).includes(norm(st.sizeEn)), `${st.id}: "${st.sizeEn}" không có trong nguồn`);
  assert(st.from <= st.at && st.at <= st.to, `${st.id}: tên không hiện lúc tới trạm`);
}
for (const t of [2, 5, 9, 14.7, 20.2, 22.8, 24.7, 28.7, 33]) { const s = T.at(Math.round(t * 30)); console.log(`t=${t}s  ra 10^${s.eOut.toFixed(2)}  vào 10^${s.eIn.toFixed(2)}${s.held ? "  (dừng)" : ""}`); }
console.log(`Khớp: ${T.TOTAL_FRAMES} khung, ${T.OUT.length}+${T.IN.length} trạm. Phía vào dừng ở t=${(2 + D.IN_SPAN).toFixed(2)} s.`);
