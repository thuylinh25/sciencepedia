/**
 * Âm thanh: tổng hợp hoàn toàn bằng code, tất định, mọi mốc suy từ timeline.js.
 *   node audio.mjs                                → out/am-thanh.wav
 *   node audio.mjs --mux a-vi.mp4,a-en.mp4        → thêm out/<tên>-co-tieng.mp4 (hình chép nguyên, không mã hoá lại)
 *   node audio.mjs --stems                        → thêm WAV riêng từng lớp để soát
 */
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args[i + 1]; };
const out = resolve(opt("out", join(here, "out"))); mkdirSync(out, { recursive: true });
const bundled = await build({ stdin: { contents: `export * from "./src/timeline.js"; export { rng } from "./src/util.js"; export { ORDERS_PER_SECOND } from "@/lib/dual-zoom";`, resolveDir: here, loader: "js" }, bundle: true, write: false, format: "esm", alias: { "@": resolve(here, "../../src") }, tsconfigRaw: {} });
const T = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].contents).toString("base64")}`);

/* ---------- mốc ---------- */
const SR = 48000, DUR = T.TOTAL_FRAMES / T.FPS, N = Math.round(DUR * SR);
const timeOf = (d) => T.INTRO + d / T.ORDERS_PER_SECOND, dAt = (t) => T.at(t * T.FPS).d;
const START = T.INTRO, LOCK = timeOf(T.IN_SPAN), END = timeOf(T.OUT_SPAN);
const stop = Object.fromEntries([...T.OUT, ...T.IN].map((s) => [s.id, timeOf(s.at)]));
/** Lúc con số 10ⁿ lớn trên hình đổi (nó làm tròn số mũ): hai phía xen kẽ nhau gần nửa giây một. */
const flips = (key) => { const r = []; let p = Math.round(T.at(0)[key]); for (let i = 1; i < N; i += 24) { const e = Math.round(T.at((i / SR) * T.FPS)[key]); if (e !== p) { r.push(i / SR); p = e; } } return r; };

/* ---------- công cụ ---------- */
const TAU = 2 * Math.PI, clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const ss = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const hz = (m) => 440 * 2 ** ((m - 69) / 12), db = (x) => 10 ** (x / 20);
const bus = () => [new Float32Array(N), new Float32Array(N)];
const table = (h) => { const a = new Float32Array(4097); for (let i = 0; i <= 4096; i++) h.forEach((g, k) => { a[i] += g * Math.sin((TAU * (k + 1) * i) / 4096); }); return a; };
const add = (b, i, x, pan) => { if (i >= 0 && i < N) { b[0][i] += x * Math.cos(((pan + 1) * Math.PI) / 4); b[1][i] += x * Math.sin(((pan + 1) * Math.PI) / 4); } };

/** Tiếng gõ: tổng vài mode tắt dần. modes = [tỉ số tần số, độ to, giây tắt]. */
function strike(b, t0, f, g, pan, modes, attack = 0.004) {
  const i0 = Math.round(t0 * SR);
  for (const [r, a, dec] of modes) {
    const w = (TAU * f * r) / SR; if (w > 2.6) continue;
    const n = Math.min(N - i0, Math.round(dec * 6 * SR));
    for (let i = 0; i < n; i++) { const t = i / SR; add(b, i0 + i, g * a * Math.sin(w * i) * Math.exp(-t / dec) * Math.min(1, t / attack, (n - i) / 2400), pan); }
  }
}
const WARM = [[1, 1, 0.55], [2, 0.32, 0.3], [3.01, 0.1, 0.14]], GLASS = [[1, 1, 0.42], [2.76, 0.22, 0.16], [5.4, 0.07, 0.06]];
const BELL = [[1, 1, 1.3], [2, 0.45, 0.8], [3, 0.16, 0.45], [4.16, 0.1, 0.25]], CRYSTAL = [[1, 1, 1.1], [2.0, 0.25, 0.5], [2.76, 0.28, 0.4], [5.4, 0.09, 0.15]];

/** Tiếng trầm có cao độ tụt nhanh; hài bậc hai và ba để loa điện thoại vẫn nghe được. */
function boom(b, t0, f0, f1, g, dec, drop = 0.05) {
  const i0 = Math.round(t0 * SR); let p = 0;
  for (let i = 0; i < dec * 6 * SR && i0 + i < N; i++) { const t = i / SR; p += (TAU * (f1 + (f0 - f1) * Math.exp(-t / drop))) / SR; add(b, i0 + i, g * (Math.sin(p) + 0.4 * Math.sin(2 * p) + 0.18 * Math.sin(3 * p)) * Math.exp(-t / dec) * Math.min(1, t / 0.003), 0); }
}

/** Nhiễu qua bộ lọc dải, tần số giữa và độ to thay đổi theo thời gian. */
function wind(b, seed, fc, amp, q = 0.9) {
  for (let c = 0; c < 2; c++) {
    const r = T.rng(seed + c); let lo = 0, bp = 0, g = 0, a = 0;
    for (let i = 0; i < N; i++) {
      if (i % 64 === 0) { const t = i / SR; g = 2 * Math.sin((Math.PI * Math.min(fc(t), 7000)) / SR); a = amp(t); }
      lo += g * bp; const hi = (r() * 2 - 1) - lo - q * bp; bp += g * hi; b[c][i] += bp * a;
    }
  }
}

/** Vang: 8 đường trễ trộn Hadamard, đuôi tối dần. */
function reverb(b, wet, decay, damp) {
  const L = [1427, 1753, 2011, 2393, 2741, 3109, 3517, 3989], buf = L.map((n) => new Float32Array(n)), lp = new Float64Array(8), s = new Float64Array(8);
  const gn = L.map((n) => 10 ** ((-3 * n) / SR / decay)), o = bus();
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < 8; k++) { const x = buf[k][i % L[k]]; lp[k] += (1 - damp) * (x - lp[k]); s[k] = lp[k] * gn[k]; }
    o[0][i] = b[0][i] + wet * (s[0] - s[2] + s[4] - s[6]); o[1][i] = b[1][i] + wet * (s[1] - s[3] + s[5] - s[7]);
    for (let h = 1; h < 8; h *= 2) for (let k = 0; k < 8; k++) if (!(k & h)) { const x = s[k], y = s[k + h]; s[k] = x + y; s[k + h] = x - y; }
    for (let k = 0; k < 8; k++) buf[k][i % L[k]] = s[k] * 0.35355 + b[k & 1][i] * 0.5;
  }
  return o;
}

/* ---------- hoà âm: đổi đúng lúc phía ra tới trạm, để tai và mắt cùng sang chương ---------- */
const CHORDS = [
  { from: 0, to: stop.earth, pc: [2, 9, 4, 6] },             // Rê, sáng và mở
  { from: stop.earth, to: stop["solar-system"], pc: [11, 6, 2, 1] }, // Si thứ, xa dần
  { from: stop["solar-system"], to: LOCK, pc: [7, 2, 11, 6] },       // Sol, căng lên tới chỗ khoá
  { from: LOCK, to: END, pc: [9, 4, 2] },                    // La treo: chưa giải quyết, vì phía ra chưa tới
  { from: END, to: DUR + 1, pc: [2, 9, 6, 4] },              // về Rê
];
/** Cùng một tốc độ cho hai phía, chỉ khác dấu: bán âm trên mỗi bậc độ lớn. */
const RATE = 1.0, MID = 70;
const RICH = table([1, 0.6, 0.4, 0.24, 0.14, 0.08]), PURE = table([1, 0.22, 0.09, 0.03]);

/** Nền: các nốt đứng yên, "cửa sổ" nghe được trượt xuống (dir −1) hoặc lên (+1). Không trượt cao độ nên không chói, không say. */
function pad(b, dir, tab, gain, seed) {
  const r = T.rng(seed);
  for (const c of CHORDS) for (let m = 34; m <= 98; m++) {
    if (!c.pc.includes(m % 12)) continue;
    const weight = m % 12 === c.pc[0] ? 1.15 : 0.85;
    for (const cents of [-5, 5]) {
      const inc = (4096 * hz(m + cents / 100)) / SR, lfo = 0.09 + 0.16 * r(), ph0 = r() * TAU, pan = clamp((r() * 2 - 1) * 0.75, -0.75, 0.75);
      const pl = Math.cos(((pan + 1) * Math.PI) / 4), pr = Math.sin(((pan + 1) * Math.PI) / 4);
      let p = r() * 4096, a = 0, da = 0;
      const i0 = Math.max(0, Math.floor((c.from - 0.5) * SR)), i1 = Math.min(N, Math.floor((c.to + 0.9) * SR));
      const amp = (t) => {
        const env = (c.from ? ss(c.from - 0.25, c.from + 0.35, t) : 1) * (1 - ss(c.to - 0.25, c.to + 0.7, t));
        const x = (m - (MID + dir * RATE * dAt(t))) / 8.5, w = Math.exp(-0.5 * x * x);
        return w < 0.004 ? 0 : weight * env * w * gain(t) * (0.75 + 0.25 * Math.sin(TAU * lfo * t + ph0)) * Math.min(1, 1.5 * 2 ** ((60 - m) / 24));
      };
      a = amp(i0 / SR);
      for (let i = i0; i < i1; i++) {
        if ((i - i0) % 96 === 0) da = (amp((i + 96) / SR) - a) / 96;
        a += da; p += inc; if (p >= 4096) p -= 4096;
        if (a > 1e-6) { const k = p | 0, y = (tab[k] + (tab[k + 1] - tab[k]) * (p - k)) * a; b[0][i] += y * pl; b[1][i] += y * pr; }
      }
    }
  }
}
/** Nốt của hợp âm đang vang, gần cửa sổ nhất. */
const near = (t, want) => { const c = CHORDS.findLast((x) => t >= x.from - 0.05); let best = 60; for (let m = 30; m < 105; m++) if (c.pc.includes(m % 12) && Math.abs(m - want) < Math.abs(best - want)) best = m; return best; };

/* ---------- phía ra ---------- */
const O = bus();
const swellEnd = (t) => 1 + 1.5 * ss(END - 4, END, t) * (1 - ss(END, END + 0.2, t));
pad(O, -1, RICH, (t) => 0.034 * (0.55 + 0.45 * ss(START - 0.6, START + 1.5, t)) * ss(0, 0.8, t) * swellEnd(t) * (1 + 0.35 * ss(LOCK + 0.4, LOCK + 2.5, t)), 11);
wind(O, 21, (t) => 1100 * 2 ** (-0.1 * dAt(t)), (t) => 0.030 * ss(START - 1.1, START, t) * (1 - ss(END - 0.05, END + 0.5, t)) * swellEnd(t));
flips("eOut").forEach((t, i) => strike(O, t, hz(near(t, MID + 2 - RATE * dAt(t) + [0, 5, -3, 2][i % 4])), 0.13, -0.28, WARM));
[["earth", 74], ["solar-system", 71], ["milky-way", 69], ["galaxy-group", 64]].forEach(([id, m]) => { strike(O, stop[id], hz(m), 0.14, -0.15, BELL); strike(O, stop[id], hz(m - 12), 0.09, -0.15, BELL); });

/* ---------- phía vào: ngắt hẳn ở LOCK ---------- */
const I = bus();
const rise = (t) => 1 + 0.9 * ss(LOCK - 1.6, LOCK, t);
pad(I, 1, PURE, (t) => 0.028 * ss(START - 0.3, START + 1.5, t) * (t < LOCK + 0.05 ? 1 : 0) * (1 + 0.25 * ss(LOCK - 1.6, LOCK, t)), 31);
wind(I, 41, (t) => 1100 * 2 ** (0.1 * dAt(t)), (t) => 0.017 * ss(START - 1.1, START, t) * rise(t));
flips("eIn").filter((t) => t < LOCK - 0.05).forEach((t, i) => strike(I, t, hz(near(t, MID + 2 + RATE * dAt(t) + [0, 4, -3, 2][i % 4])), 0.10, 0.28, GLASS));
[["organ", 69], ["cell", 76], ["dna", 78], ["molecule", 83], ["atom", 86], ["nucleus", 90], ["proton", 93]].forEach(([id, m]) => strike(I, stop[id], hz(m), 0.15, 0.15, CRYSTAL));
// Nhịp tim: đúng hai lần co bóp thấy trên hình (chu kỳ 0,85 s, lấy từ cảnh "heart" trong scenes.js).
{ const h = T.IN.find((s) => s.id === "organ"); for (let k = 0; k * 0.85 < DUR; k++) [[0.12, 0.25], [0.34, 0.15]].forEach(([u, g]) => { const t = (k + u) * 0.85 - 0.02; if (dAt(t) > h.from && dAt(t) < h.to) boom(I, t, 120, 62, g, 0.07, 0.03); }); }

/* ---------- điểm nhấn: khởi hành, khoá, kết ---------- */
const X = bus();
boom(X, START, 150, 55, 0.34, 0.32);
strike(X, START, hz(62), 0.12, 0, BELL); strike(X, START, hz(69), 0.09, 0, BELL);
// Khoá: hai tiếng tách kim loại, một tiếng trầm cụt; không vang dài để nghe ra chỗ trống.
{ const r = T.rng(77), click = (t0, g, dec, f) => { const i0 = Math.round(t0 * SR); let y = 0, x0 = 0; for (let i = 0; i < dec * 8 * SR; i++) { const x = r() * 2 - 1; y = 0.72 * (y + x - x0); x0 = x; add(X, i0 + i, g * y * Math.exp(-i / SR / dec), 0.05); } strike(X, t0, f, g * 0.8, 0.05, [[1, 1, 0.05], [1.48, 0.7, 0.035], [2.63, 0.45, 0.02]], 0.0008); };
  click(LOCK, 0.42, 0.006, 1480); click(LOCK + 0.075, 0.30, 0.004, 2210); boom(X, LOCK, 190, 73.4, 0.52, 0.16, 0.025); }
// Kết: hợp âm Rê rải nhanh từ trầm lên cao, nền phía ra đã về cùng hợp âm.
boom(X, END, 130, 73.4, 0.42, 0.7);
[50, 57, 62, 66, 69, 74, 78].forEach((m, i) => strike(X, END + i * 0.035, hz(m), 0.15 * 0.93 ** i, (i % 2 ? 1 : -1) * i * 0.07, BELL.map(([a, g, d]) => [a, g, d * 1.5])));
// Dấu "?" hiện ở phía vào: một nốt Mi cao, không thuộc hợp âm ba, để câu hỏi còn mở.
strike(X, END + 1.45, hz(88), 0.085, 0.3, CRYSTAL);

/* ---------- trộn ---------- */
const o = reverb(O, 0.42, 3.2, 0.35), inn = reverb(I, 0.34, 2.0, 0.2), x = reverb(X, 0.26, 2.6, 0.3), mix = bus();
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const gate = 1 - ss(LOCK - 0.004, LOCK + 0.03, t);                 // cắt cả đuôi vang của phía vào
  const duck = 1 - 0.6 * ss(LOCK - 0.01, LOCK + 0.01, t) * (1 - ss(LOCK + 0.22, LOCK + 0.9, t));
  const fade = 1 - ss(DUR - 1.3, DUR - 0.03, t);
  for (let c = 0; c < 2; c++) { o[c][i] *= duck * fade; inn[c][i] *= gate; x[c][i] *= fade; mix[c][i] = o[c][i] + inn[c][i] + x[c][i]; }
}

function wav(name, b) {
  const h = Buffer.alloc(44), d = Buffer.alloc(N * 6);
  h.write("RIFF", 0); h.writeUInt32LE(36 + d.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 6, 28); h.writeUInt16LE(6, 32); h.writeUInt16LE(24, 34); h.write("data", 36); h.writeUInt32LE(d.length, 40);
  for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) d.writeIntLE(Math.round(clamp(b[c][i], -1, 1) * 8388607), (i * 2 + c) * 3, 3);
  const f = join(out, name); writeFileSync(f, Buffer.concat([h, d])); return f;
}
function measure(f) {
  const s = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", f, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" }).stderr.split("Summary:").pop();
  return { lufs: Number(/I:\s+(-?[\d.]+)/.exec(s)[1]), peak: Number(/Peak:\s+(-?[\d.]+)/.exec(s)[1]), lra: Number(/LRA:\s+(-?[\d.]+)/.exec(s)[1]) };
}
/** Hạn đỉnh nhìn trước 4 ms. */
function limit(b, g, ceil) {
  const look = 192, need = new Float32Array(N + look).fill(1); let e = 1;
  for (let i = 0; i < N; i++) need[i] = Math.min(1, ceil / (Math.max(Math.abs(b[0][i]), Math.abs(b[1][i])) * g + 1e-9));
  for (let i = N - 2; i >= 0; i--) need[i] = Math.min(need[i], need[i + 1] + 1 / look);
  const r = bus(); for (let i = 0; i < N; i++) { e = Math.min(need[i], e + (1 - e) / (0.12 * SR)); r[0][i] = b[0][i] * g * e; r[1][i] = b[1][i] * g * e; } return r;
}
const TARGET = -14, CEIL = -1.5;
const raw = Math.max(...mix.map((c) => c.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
const m0 = measure(wav("am-thanh.wav", mix.map((c) => c.map((v) => v / raw))));
let gain = db(TARGET - m0.lufs) / raw, file, m;
for (let k = 0; k < 4; k++) { file = wav("am-thanh.wav", limit(mix, gain, db(CEIL))); m = measure(file); if (Math.abs(m.lufs - TARGET) < 0.15) break; gain *= db(TARGET - m.lufs); }
if (args.includes("--stems")) { wav("lop-ra.wav", o); wav("lop-vao.wav", inn); wav("lop-nhan.wav", x); }
console.log(`Khởi hành ${START.toFixed(2)} s · khoá ${LOCK.toFixed(2)} s · kết ${END.toFixed(2)} s · dài ${DUR.toFixed(2)} s`);
console.log(`→ ${file}  ${m.lufs} LUFS, đỉnh ${m.peak} dBTP, LRA ${m.lra}`);

for (const v of (opt("mux", "") || "").split(",").filter(Boolean)) {
  const dst = join(out, `${basename(v, ".mp4")}-co-tieng.mp4`);
  const r = spawnSync("ffmpeg", ["-loglevel", "error", "-y", "-i", v, "-i", file, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", dst], { stdio: "inherit" });
  if (r.status) throw new Error(`ffmpeg không ghép được ${v}`);
  console.log(`→ ${dst}`);
}
