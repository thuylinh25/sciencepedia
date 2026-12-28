/** Dựng khung hình / video. Xem README.md. */
import { build } from "esbuild";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { availableParallelism } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(import.meta.url)("playwright");
const args = process.argv.slice(2), cmd = args[0];
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args[i + 1]; };
const langs = opt("lang", "vi").split(","), scale = Number(opt("scale", 1)), out = resolve(opt("out", join(here, "out")));
const workers = Number(opt("workers", Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2)))));

const js = (await build({ entryPoints: [join(here, "src/page.js")], bundle: true, write: false, format: "iife", target: "es2022", loader: { ".json": "json" }, alias: { "@": resolve(here, "../../src") }, logLevel: "error", tsconfigRaw: {} })).outputFiles[0].text;
const fonts = [500, 600, 700, 800].flatMap((w) => [["vietnamese", "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB"], ["latin-ext", "U+0100-0101,U+0104-010F,U+0112-0127,U+2070-209F,U+2190-2199"], ["latin", "U+0000-00FF,U+2000-206F,U+2212,U+00B2-00B3,U+00B9"]].map(([s, r]) => `@font-face{font-family:"Be Vietnam Pro";font-weight:${w};src:url(node_modules/@fontsource/be-vietnam-pro/files/be-vietnam-pro-${s}-${w}-normal.woff2);unicode-range:${r}}`)).join("\n");
const html = `<!doctype html><meta charset="utf-8"><style>${fonts}</style><body><script src="/page.js"></script>`;
const server = createServer((q, r) => {
  const p = decodeURIComponent(q.url.split("?")[0]);
  if (p === "/") return r.setHeader("content-type", "text/html"), r.end(html);
  if (p === "/page.js") return r.setHeader("content-type", "text/javascript"), r.end(js);
  if (!p.includes("..") && /^\/(assets|node_modules\/@fontsource)\//.test(p)) try { return r.end(readFileSync(join(here, p))); } catch { /* rơi xuống 404 */ }
  r.statusCode = 404; r.end();
}).listen(0, "127.0.0.1");
await new Promise((ok) => server.once("listening", ok));
const url = `http://127.0.0.1:${server.address().port}/`;

async function open() {
  const exe = process.env.CHROMIUM_PATH;
  const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-gpu-watchdog"] });
  const page = await browser.newPage();
  page.setDefaultTimeout(0);
  page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/GPU stall|GL Driver Message|swiftshader/i.test(m.text())) console.error(m.text().slice(0, 1500)); });
  page.on("pageerror", (e) => console.error("LỖI TRANG:", e.message));
  await page.goto(url);
  const info = await page.evaluate((o) => window.DZ.init(o), { scale, samples: Number(opt("samples", 4)) });
  return { browser, info, shot: (n, type) => page.evaluate(([a, l, t]) => window.DZ.frame(a, l, t), [n, langs, type]).then((r) => r.map((b) => Buffer.from(b, "base64"))) };
}
const run = (bin, a, stdin) => { const p = spawn(bin, a, { stdio: [stdin ? "pipe" : "ignore", "inherit", "inherit"] }); return { p, done: new Promise((ok, no) => p.on("close", (c) => (c ? no(new Error(`${bin} thoát ${c}`)) : ok()))) }; };

mkdirSync(out, { recursive: true });
if (cmd === "still") {
  const { browser, info, shot } = await open();
  const FPS = info.FPS;
  const list = opt("frames") ? opt("frames").split(",").map(Number) : opt("t", "0").split(",").map((t) => Math.round(Number(t) * FPS));
  const ext = opt("format", "jpg");
  for (const n of list) {
    const t0 = performance.now();
    const im = await shot(n, ext === "png" ? "image/png" : "image/jpeg");
    im.forEach((b, i) => writeFileSync(join(out, `${opt("prefix", "f")}${String(n).padStart(4, "0")}-${langs[i]}.${ext}`), b));
    console.log(`khung ${n} (t=${(n / FPS).toFixed(2)}s): ${((performance.now() - t0) / 1000).toFixed(2)} s`);
  }
  await browser.close();
} else if (cmd === "video") {
  // Mỗi tiến trình một đoạn liền; nối lại không mã hoá lại.
  const crf = opt("crf", "17"), tmp = join(out, `.seg-${process.pid}`); mkdirSync(tmp, { recursive: true });
  const { browser: b0, info } = await open(); await b0.close();
  const from = Number(opt("from", 0)), to = Number(opt("to", info.TOTAL_FRAMES - 1)), total = to - from + 1, SEG = 60;
  const segs = []; for (let a = from; a <= to; a += SEG) segs.push([a, Math.min(a + SEG - 1, to)]);
  let next = 0, done = 0; const t0 = performance.now();
  await Promise.all(Array.from({ length: workers }, async () => {
    const { browser, shot } = await open();
    while (next < segs.length) {
      const k = next++, [a, b] = segs[k];
      const enc = langs.map((l) => run("ffmpeg", ["-loglevel", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", String(info.FPS), "-i", "-", "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-preset", opt("preset", "slow"), "-crf", crf, "-threads", "2", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", join(tmp, `${l}-${String(k).padStart(4, "0")}.mp4`)], true));
      for (let n = a; n <= b; n++) {
        const im = await shot(n, "image/jpeg");
        await Promise.all(im.map((x, i) => new Promise((ok) => enc[i].p.stdin.write(x, ok))));
        if (++done % 30 === 0) console.log(`${done}/${total} khung, ${((performance.now() - t0) / 1000 / done).toFixed(2)} s/khung (tính cả ${workers} tiến trình)`);
      }
      enc.forEach((e) => e.p.stdin.end()); await Promise.all(enc.map((e) => e.done));
    }
    await browser.close();
  }));
  for (const l of langs) {
    const f = join(tmp, `${l}.txt`); writeFileSync(f, segs.map((_, k) => `file '${l}-${String(k).padStart(4, "0")}.mp4'`).join("\n"));
    const dst = join(out, `${opt("name", "dual-zoom")}-${l}.mp4`);
    await run("ffmpeg", ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", f, "-c", "copy", "-movflags", "+faststart", dst]).done;
    console.log(`→ ${dst}`);
  }
  rmSync(tmp, { recursive: true });
  console.log(`Xong ${total} khung trong ${((performance.now() - t0) / 1000).toFixed(0)} s`);
} else if (cmd !== "web") console.log("Dùng: node render.mjs still --t 0,10 [--lang vi,en] | node render.mjs video [--from a --to b] [--lang vi,en] [--scale 0.5]");
/* Hai đoạn hình cho khung tương tác của trang /zoom: mỗi phía một tệp, không chữ, không tiếng.
   node render.mjs web [--sides out,in] [--frames 0,30,…]  → out/dual-zoom-ra.mp4, out/dual-zoom-vao.mp4 */
if (cmd === "web") {
  const names = { out: "dual-zoom-ra", in: "dual-zoom-vao" };
  for (const side of opt("sides", "out,in").split(",")) {
    const first = await open(), total = await first.browser.contexts()[0].pages()[0].evaluate((s) => window.DZ.webFrames(s), side);
    const grab = (o, i) => o.browser.contexts()[0].pages()[0].evaluate(([a, s]) => window.DZ.webFrame(a, s), [i, side]).then((b) => Buffer.from(b, "base64"));
    if (opt("frames")) { for (const i of opt("frames").split(",").map(Number)) if (i < total) writeFileSync(join(out, `web-${side}-${String(i).padStart(4, "0")}.jpg`), await grab(first, i)); await first.browser.close(); continue; }
    const pool = [first, ...(await Promise.all(Array.from({ length: workers - 1 }, open)))], ready = new Map(); let next = 0, wake = () => {};
    const jobs = pool.map(async (o) => { while (next < total) { const i = next++; ready.set(i, await grab(o, i)); wake(); } });
    const file = join(out, `${names[side]}.mp4`);
    // GOP 6 khung: kéo thanh tua tới đâu cũng chỉ phải giải mã tối đa 6 khung.
    const enc = run("ffmpeg", ["-loglevel", "error", "-y", "-f", "image2pipe", "-framerate", "30", "-c:v", "mjpeg", "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", opt("crf", "27"), "-g", "6", "-bf", "0", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", file], true);
    for (let i = 0; i < total; i++) { while (!ready.has(i)) await new Promise((ok) => { wake = ok; }); enc.p.stdin.write(ready.get(i)); ready.delete(i); if (i % 60 === 0) console.log(side, i, "/", total); }
    enc.p.stdin.end(); await Promise.all(jobs); await enc.done; for (const o of pool) await o.browser.close();
    console.log(`→ ${file}`);
  }
}
server.close();
