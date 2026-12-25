#!/usr/bin/env node
/**
 * Dựng khung hình / video. Xem README.md.
 *   node render.mjs --frame 300 [--lang vi|en] [--out x.jpg]
 *   node render.mjs --d 12.7                    (khung đúng ở khoảng đã đi d)
 *   node render.mjs --frames 0,100,300 --out thư-mục
 *   node render.mjs --range 0-300 --out doan.mp4
 *   node render.mjs --full --lang vi --out out/vi.mp4 [--size 1080|540] [--workers 2] [--crf 16]
 */
import { spawn, spawnSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { cpus, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const DIR = dirname(fileURLToPath(import.meta.url));
const args = {};
for (let i = 2; i < process.argv.length; i += 1) {
  const m = process.argv[i].match(/^--([\w-]+)$/);
  if (!m) continue;
  const v = process.argv[i + 1];
  args[m[1]] = v === undefined || v.startsWith("--") ? true : (i += 1, v);
}
const lang = args.lang ?? "vi";
if (!["vi", "en"].includes(lang)) throw new Error("--lang phải là vi hoặc en");
const width = Number(args.size ?? 1080);
const height = Math.round((width * 16) / 9);
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const chromePath = process.env.CHROMIUM ?? ["/opt/pw-browsers/chromium"].find(existsSync);

const cache = join(DIR, ".cache");
mkdirSync(cache, { recursive: true });
const alias = { "@": resolve(DIR, "../../src") };
const common = { bundle: true, alias, loader: { ".json": "json" }, logLevel: "warning", define: { "process.env": "{}" } };
const tl = join(cache, `timeline-${process.pid}.mjs`);
await build({ ...common, entryPoints: [join(DIR, "src/timeline.js")], outfile: tl, format: "esm", platform: "node" });
const { TOTAL_FRAMES, FPS, frameAt } = await import(tl);
rmSync(tl);
const js = (await build({ ...common, entryPoints: [join(DIR, "src/main.js")], write: false, format: "iife", minify: true })).outputFiles[0].text;

const FONT = join(DIR, "node_modules/@fontsource/be-vietnam-pro");
const fontCss = [600, 700, 800].map((w) => `@import url(/font/${w}.css);`).join("");
const html = `<!doctype html><meta charset=utf-8><style>${fontCss}body{margin:0}</style><body><script src=/main.js></script>`;

const sinks = new Map();
const server = createServer((q, s) => {
  if (q.method === "POST") {
    const [, , slot, n] = q.url.split("/");
    const parts = [];
    q.on("data", (c) => parts.push(c));
    q.on("end", async () => { await sinks.get(slot)(Buffer.concat(parts), Number(n)); s.end("ok"); });
    return;
  }
  if (q.url === "/") { s.setHeader("content-type", "text/html"); s.end(html); return; }
  if (q.url === "/main.js") { s.setHeader("content-type", "text/javascript"); s.end(js); return; }
  const f = q.url.match(/^\/font\/([\w./-]+)$/);
  const p = f && !f[1].includes("..") && join(FONT, f[1]);
  if (p && existsSync(p)) { s.setHeader("content-type", p.endsWith("css") ? "text/css" : "font/woff2"); createReadStream(p).pipe(s); return; }
  s.statusCode = 404; s.end();
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const url = `http://127.0.0.1:${server.address().port}/`;

async function openPage() {
  const b = await chromium.launch({ executablePath: chromePath, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-gpu-watchdog"] });
  const p = await b.newPage();
  p.setDefaultTimeout(0);
  p.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/GPU stall|ReadPixels|GL Driver/.test(m.text())) console.error("[trang]", m.text().slice(0, 1500)); });
  p.on("pageerror", (e) => console.error("[trang]", e.message));
  await p.goto(url);
  const ti = Date.now();
  await p.evaluate((o) => window.dz.init(o), { width, height, lang, samples: Number(args.msaa ?? 4) });
  if (args.verbose) console.log(`mở trang ${((Date.now() - ti) / 1000).toFixed(1)} s`);
  return { b, p };
}

const raw = ["-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${width}x${height}`];
const times = [];
const t0 = Date.now();

if (args.frame !== undefined || args.d !== undefined || args.frames) {
  const list = args.frames ? String(args.frames).split(",").map((v) => (v.startsWith("d") ? frameAt(Number(v.slice(1))) : Number(v))) : [args.d !== undefined ? frameAt(Number(args.d)) : Number(args.frame)];
  // chia các khung lẻ cho vài trang chạy song song: mở trang tốn thời gian hơn vẽ
  const workers = Math.min(Number(args.workers ?? 3), list.length);
  await Promise.all(Array.from({ length: workers }, async (_, w) => {
    const { b, p } = await openPage();
    sinks.set(`s${w}`, (buf, n) => {
      const name = `${lang}-${String(n).padStart(4, "0")}.jpg`;
      const out = args.frames ? join(args.out ?? "out", name) : args.out ?? join("out", name);
      mkdirSync(dirname(resolve(out)), { recursive: true });
      const r = spawnSync(FFMPEG, ["-loglevel", "error", "-y", ...raw, "-i", "-", ...(/\.jpe?g$/.test(out) ? ["-pix_fmt", "yuvj444p", "-q:v", String(args.q ?? 2)] : []), "-frames:v", "1", "-update", "1", out], { input: buf });
      if (r.status) throw new Error(String(r.stderr));
    });
    for (let i = w; i < list.length; i += workers) {
      const n = list[i];
      const s = await p.evaluate(([k, q]) => window.dz.frame(k, q), [n, `s${w}`]);
      times.push(s.ms);
      console.log(`khung ${n}  t=${s.t.toFixed(2)}s  d=${s.d.toFixed(3)}  ra=10^${s.outE.toFixed(3)}  vào=10^${s.inE.toFixed(3)}${s.held ? " (dừng)" : ""}  ${Math.round(s.ms)} ms`);
    }
    await b.close();
  }));
} else {
  const [a, z] = args.range ? String(args.range).split("-").map(Number) : [0, TOTAL_FRAMES];
  if (!args.range && !args.full) throw new Error("Thiếu --frame, --d, --frames, --range a-b hoặc --full");
  const workers = Math.min(Number(args.workers ?? Math.max(1, Math.floor(cpus().length / 2))), z - a);
  const out = resolve(args.out ?? `out/dual-zoom-${lang}-${width}.mp4`);
  mkdirSync(dirname(out), { recursive: true });
  const tmp = join(tmpdir(), `dz-${process.pid}`);
  mkdirSync(tmp);
  const seg = [];
  await Promise.all(Array.from({ length: workers }, async (_, w) => {
    const from = a + Math.round(((z - a) * w) / workers), to = a + Math.round(((z - a) * (w + 1)) / workers);
    const file = join(tmp, `${w}.mkv`);
    seg[w] = file;
    // đoạn trung gian không mất dữ liệu; nén một lần ở bước nối
    const ff = spawn(FFMPEG, ["-loglevel", "error", "-y", ...raw, "-r", String(FPS), "-i", "-", "-c:v", "libx264rgb", "-preset", "ultrafast", "-crf", "0", file], { stdio: ["pipe", "inherit", "inherit"] });
    const done = new Promise((r, j) => ff.on("close", (c) => (c ? j(new Error(`ffmpeg ${c}`)) : r())));
    sinks.set(String(w), (buf) => new Promise((r) => ff.stdin.write(buf, r)));
    const { b, p } = await openPage();
    for (let n = from; n < to; n += 1) {
      const s = await p.evaluate(([k, q]) => window.dz.frame(k, q), [n, String(w)]);
      times.push(s.ms);
      if (times.length % 30 === 0) console.log(`${times.length}/${z - a} khung · ${((Date.now() - t0) / times.length / 1000).toFixed(2)} s/khung (cả máy)`);
    }
    await b.close();
    ff.stdin.end();
    await done;
  }));
  writeFileSync(join(tmp, "list.txt"), seg.map((s) => `file '${s}'`).join("\n"));
  const r = spawnSync(FFMPEG, ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(tmp, "list.txt"), "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", String(args.crf ?? 16), "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", out], { stdio: "inherit" });
  rmSync(tmp, { recursive: true });
  if (r.status) process.exit(1);
  console.log(out);
}
times.sort((x, y) => x - y);
console.log(`trung vị ${Math.round(times[times.length >> 1])} ms/khung mỗi tiến trình · tổng ${((Date.now() - t0) / 1000).toFixed(1)} s`);
server.close();
