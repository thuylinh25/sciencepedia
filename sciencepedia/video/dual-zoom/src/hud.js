/** Lớp chữ + thước 10ⁿ, vẽ bằng canvas 2D trên toạ độ chuẩn 1080×1920. */
import vi from "../../../messages/vi.json";
import en from "../../../messages/en.json";
import { ZOOM_LEVELS } from "@/lib/zoom-levels";
import { IN_SPAN, IN_STOPS, OUT_SPAN, OUT_STOPS, stopDistance } from "./timeline.js";
import { clamp, lerp, smooth, win } from "./util.js";

export const OUT = "#8B5CF6", INN = "#22D3EE", GOLD = "#FFD84D";
const OUT_L = "#C4B5FD", IN_L = "#A5F3FC";
const F = (w, s) => `${w} ${s}px "Be Vietnam Pro"`;
const X0 = 64; // lề trái an toàn
const SEAM = 960;
const DEC = 212; // px mỗi bậc trên thước

const strip = (s) => s.replace(/<[^>]+>/g, "").replace(/[⇤⇥]/g, "").trim();
const TXT = {
  vi: {
    m: vi.zoom.dual, rate: "Mỗi giây: ra xa gấp 10, vào sâu gấp 10", model: "mô hình minh hoạ",
    scaled: "hành tinh vẽ phóng to", scaledG: "thiên hà vẽ phóng to", empty: "gần như toàn khoảng trống",
    limit: "giới hạn đo hiện nay", held: "Dừng ở đây", more: "phía trên vẫn đi tiếp", orders: "bậc", sunHere: "Mặt Trời ở đây", mw: "Ngân Hà",
    ly: "năm ánh sáng", mil: "triệu", units: ["micromét", "nanômét", "femtômét"], end: ["Ta nhìn ra xa được", "hơn nhìn vào sâu"], less: "nhỏ hơn", url: "sciencepedia.vn",
  },
  en: {
    m: en.zoom.dual, rate: "Every second: 10× farther out, 10× deeper in", model: "illustrative model",
    scaled: "planets drawn enlarged", scaledG: "galaxies drawn enlarged", empty: "almost entirely empty space",
    limit: "today’s measurement limit", held: "Stopped here", more: "the top keeps going", orders: "orders", sunHere: "The Sun is here", mw: "Milky Way",
    ly: "light-years", mil: "million", units: ["micrometres", "nanometres", "femtometres"], end: ["We can see farther out", "than we can see deep in"], less: "smaller than", url: "sciencepedia.vn",
  },
};
const num = (x, lang, dp) => {
  const s = String(dp === undefined ? +x.toPrecision(3) : x.toFixed(dp));
  return lang === "vi" ? s.replace(".", ",") : s;
};
const sup = (n) => String(n).replace("-", "−");

/** Cỡ của trạm bằng chữ, suy từ `metres` (hoặc chuỗi size có sẵn trong nguồn). */
export function sizeText(stop, lang) {
  const lv = ZOOM_LEVELS.find((l) => l.id === stop.id);
  if (lv) return lang === "vi" ? lv.size : lv.sizeEn;
  const T = TXT[lang], m = stop.metres;
  if (stop.limit) return null;
  // Trạm lòng bàn tay mang mốc 1,7 m của cả người, không phải cỡ bàn tay — không ghi số.
  if (stop.id === "palm") return lang === "vi" ? stop.caption : stop.captionEn;
  if (stop.id === "galaxy-group") return `~${Math.round(m / 9.46e15 / 1e6)} ${T.mil} ${T.ly}`;
  if (m >= 1) return `${num(m, lang)} m`;
  if (m >= 0.01) return `~${num(m * 100, lang)} cm`;
  const [f, k] = m >= 1e-7 ? [1e6, 0] : m >= 5e-11 ? [1e9, 1] : [1e15, 2];
  return `~${num(m * f, lang)} ${T.units[k]}`;
}

/** Khoảng `d` mà tên từng trạm hiện: [vào, ra]. Gần trạm nào thì gọi tên trạm đó. */
const LEAD = { earth: 1.7, "solar-system": 1.7, "milky-way": 1.5, universe: 1.5, "quark-limit": 0.9, nucleus: 1.0, organ: 0.08 };
const TAIL = { earth: 1.9, "solar-system": 1.9, atom: 2.6 };
export function windows(stops) {
  return stops.map((s, i) => {
    const d = stopDistance(s);
    const prev = stops[i - 1], next = stops[i + 1];
    const lead = LEAD[s.id] ?? 0.9, tail = TAIL[s.id] ?? 1.5;
    const a = prev ? Math.max(d - lead, (stopDistance(prev) + d) / 2) : -9;
    const b = next ? Math.min(d + tail, Math.max((stopDistance(next) + d) / 2, stopDistance(next) - (LEAD[next.id] ?? 0.9))) : 99;
    return { s, a, b };
  });
}
const WO = windows(OUT_STOPS), WI = windows(IN_STOPS);

function pill(x, px, py, w, h, r) { x.beginPath(); x.roundRect(px, py, w, h, r); }
function text(x, s, px, py, font, fill, { align = "left", alpha = 1, shadow = 14 } = {}) {
  if (alpha <= 0.004) return 0;
  x.save();
  x.globalAlpha *= alpha; x.font = font; x.textAlign = align; x.textBaseline = "alphabetic";
  x.shadowColor = "rgba(2,4,14,.9)"; x.shadowBlur = shadow * x.getTransform().a; x.fillStyle = fill;
  x.fillText(s, px, py);
  if (shadow) x.fillText(s, px, py);
  const w = x.measureText(s).width;
  x.restore();
  return w;
}
/** 10 với số mũ. Trả về bề rộng. */
function pow10(x, e, px, py, size, fill, o = {}) {
  const w = text(x, "10", px, py, F(800, size), fill, o);
  x.font = F(800, size * 0.6);
  const w2 = x.measureText(sup(e)).width;
  text(x, sup(e), px + w + size * 0.04, py - size * 0.4, F(800, size * 0.6), fill, o);
  return w + w2 + size * 0.06;
}

/**
 * Thước loga chạy liên tục. Hai thước cùng trôi sang trái cùng tốc độ:
 * phía ra số mũ tăng, phía vào số mũ giảm. Phía vào hết thước ở −18.
 */
function ruler(x, { exp, dir, y, h, color, light, end, stops, held, fade }) {
  const L = 0, R = 1080, cx = 540;
  x.save();
  x.globalAlpha *= fade;
  const top = dir > 0;
  const base = top ? y + h : y;
  const g = x.createLinearGradient(0, y - (top ? 40 : 0), 0, y + h + (top ? 0 : 40));
  g.addColorStop(top ? 0 : 1, "rgba(4,7,22,0)"); g.addColorStop(top ? 0.5 : 0.5, "rgba(4,7,22,.7)"); g.addColorStop(top ? 1 : 0, "rgba(4,7,22,.92)");
  x.fillStyle = g; x.fillRect(0, y - (top ? 40 : 0), 1080, h + 40);
  const X = (e) => cx + dir * (e - exp) * DEC;
  const edge = (px) => smooth(L - 4, L + 150, px) * (1 - smooth(R - 175, R - 40, px));
  const e0 = Math.floor(exp - 3.2), e1 = Math.ceil(exp + 3.2);
  const beyond = (e) => end !== undefined && (dir > 0 ? e > end + 1e-6 : e < end - 1e-6);
  for (let n = e0; n <= e1; n += 1) {
    for (let k = 1; k < 10; k += 1) {
      const e = n + Math.log10(k);
      if (beyond(e)) continue;
      const px = X(e);
      const a = edge(px);
      if (a <= 0) continue;
      const major = k === 1;
      const hh = major ? 30 : k === 5 ? 17 : 10;
      x.globalAlpha = fade * a * (major ? 1 : 0.5);
      x.fillStyle = major ? light : color;
      x.fillRect(px - (major ? 1.75 : 1), top ? base - hh : base, major ? 3.5 : 2, hh);
      if (major) {
        x.font = F(700, 27);
        const near = 1 - 0.72 * smooth(66, 20, Math.abs(px - cx)) * 0;
        const w = 34 + x.measureText(sup(n)).width * 0.62;
        pow10(x, n, px - w / 2, top ? base - 40 : base + 62, 27, light, { alpha: 0.82 * near, shadow: 0 });
      }
    }
  }
  x.globalAlpha = fade;
  for (const s of stops) {
    const e = Math.log10(s.metres);
    const px = X(e);
    const a = edge(px);
    if (a <= 0) continue;
    x.globalAlpha = fade * a;
    x.fillStyle = s.limit ? GOLD : "#fff";
    x.beginPath(); x.arc(px, top ? base - 3 : base + 3, 7, 0, 7); x.fill();
  }
  if (end !== undefined) {
    const px = X(end);
    if (px < R) {
      const a = edge(px);
      x.globalAlpha = fade * a;
      if (dir < 0) {
        x.save();
        x.beginPath(); x.rect(px, y, 1080 - px, h); x.clip();
        x.strokeStyle = "rgba(255,216,77,.34)"; x.lineWidth = 3;
        for (let q = px - h; q < 1080 + h; q += 19) { x.globalAlpha = fade * edge(Math.max(q, px)); x.beginPath(); x.moveTo(q, y + h - 12); x.lineTo(q + h - 12, y); x.stroke(); }
        x.restore();
      }
      x.globalAlpha = fade * a;
      x.fillStyle = dir < 0 ? GOLD : light;
      if (top) x.fillRect(px - 3, y, 6, h); else x.fillRect(px - 3, y, 6, 36); // chừa chỗ cho nhãn 10⁻¹⁸
    }
  }
  // kim chỉ
  x.globalAlpha = fade;
  const pc = held ? GOLD : "#fff";
  x.fillStyle = pc; x.shadowColor = held ? GOLD : color; x.shadowBlur = 16;
  x.beginPath();
  if (top) { x.moveTo(cx - 13, y - 4); x.lineTo(cx + 13, y - 4); x.lineTo(cx, y + 16); } else { x.moveTo(cx - 13, y + h + 4); x.lineTo(cx + 13, y + h + 4); x.lineTo(cx, y + h - 16); }
  x.fill();
  x.restore();
}

function tag(x, s, px, py, color, light, dir, alpha) {
  if (alpha <= 0) return;
  x.save();
  x.globalAlpha *= alpha; x.font = F(800, 25); x.letterSpacing = "2px";
  const w = x.measureText(s.toUpperCase()).width + 82;
  pill(x, px, py, w, 48, 24); x.fillStyle = "rgba(4,7,22,.55)"; x.fill(); x.strokeStyle = color; x.lineWidth = 2.5; x.stroke();
  x.fillStyle = light; x.textBaseline = "middle"; x.fillText(s.toUpperCase(), px + 56, py + 26);
  x.translate(px + 32, py + 24); x.strokeStyle = light; x.lineWidth = 3.5; x.lineCap = "round"; x.lineJoin = "round";
  for (const s2 of [-1, 1]) {
    x.beginPath();
    if (dir > 0) { x.moveTo(s2 * 3, 0); x.lineTo(s2 * 11, 0); x.moveTo(s2 * 6.5, -5); x.lineTo(s2 * 11.5, 0); x.lineTo(s2 * 6.5, 5); } else { x.moveTo(s2 * 12, 0); x.lineTo(s2 * 3.5, 0); x.moveTo(s2 * 8, -5); x.lineTo(s2 * 3, 0); x.lineTo(s2 * 8, 5); }
    x.stroke();
  }
  x.restore();
}

/** Tên trạm + cỡ. Tên cũ trượt đi, tên mới trượt vào, theo `d` chứ không theo trạng thái. */
function names(x, W, d, y, lang, light, exp, alpha, side) {
  const T = TXT[lang];
  for (const { s, a, b } of W) {
    const f = Math.min(0.09, (b - a) / 5);
    const k = win(d, a, a + f, b - f, b) * alpha; // tên cũ tắt hẳn rồi tên mới mới lên, chữ không chồng nhau
    if (k <= 0.004) continue;
    const off = (1 - smooth(a, a + f, d)) * 22 - smooth(b - f, b, d) * 22;
    const full = lang === "vi" ? s.name : s.nameEn;
    const name = full.split(" — ")[0];
    let fs = 66;
    x.font = F(800, fs);
    const w = x.measureText(name).width;
    if (w > 850) fs *= 850 / w;
    text(x, name, X0, y + off, F(800, fs), "#fff", { alpha: k, shadow: 22 });
    const lim = s.limit ? T.limit : null;
    const sub = lim ?? (s.id === "atom" && d > stopDistance(s) + 0.45 ? T.empty : sizeText(s, lang));
    text(x, sub, X0 + 2, y + 47 + off, F(600, 33), s.limit ? GOLD : light, { alpha: k });
    if (s.illustrative) chip(x, T.model, X0 + 2, y + 68 + off, k);
  }
  void exp; void side;
}
function chip(x, s, px, py, alpha) {
  if (alpha <= 0.004) return;
  x.save();
  x.globalAlpha *= alpha; x.font = F(600, 23);
  const w = x.measureText(s).width + 32;
  pill(x, px, py, w, 40, 20); x.fillStyle = "rgba(4,7,22,.6)"; x.fill();
  x.setLineDash([6, 5]); x.strokeStyle = "rgba(255,255,255,.55)"; x.lineWidth = 2; x.stroke();
  x.fillStyle = "rgba(255,255,255,.92)"; x.textBaseline = "middle"; x.fillText(s, px + 16, py + 21.5);
  x.restore();
}

export function drawHud(x, st, lang, marks) {
  const T = TXT[lang];
  const { t, d, outE, inE, held, heldFor, endFor } = st;
  const endK = smooth(0.65, 1.3, endFor);
  const live = 1 - smooth(0.3, 0.7, endFor); // chữ trạm tắt trước, chữ kết mới lên
  const intro = 1 - smooth(1.45, 1.8, t);

  // vệt tối nhẹ sau chữ
  const sc = (y, h, a) => { const g = x.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, "rgba(3,5,16,0)"); g.addColorStop(0.45, `rgba(3,5,16,${a})`); g.addColorStop(1, "rgba(3,5,16,0)"); x.fillStyle = g; x.fillRect(0, y, 1080, h); };
  x.save(); x.globalAlpha = live; sc(120, 420, 0.3); sc(1000, 420, 0.32); x.restore();

  // nhãn trong cảnh
  const mk = (m, s, dx, dy, col, size = 28, align = "left") => m && m.a > 0 && !(m.y > SEAM - 100 && m.y < 1130) && text(x, s, m.x + dx, m.y + dy, F(700, size), col, { alpha: m.a * live, align });
  mk(marks.sun, T.sunHere, 24, 9, "#FFE9A8");
  mk(marks.mw, T.mw, 0, 84, "#FFE9A8", 28, "center");
  mk(marks.m31, "Andromeda", 0, -74, "#DCE6FF", 28, "center");
  for (const [k, l] of [["q0", "u"], ["q1", "u"], ["q2", "d"]]) mk(marks[k], l, 0, 13, "#fff", 40, "center");

  /* phía ra */
  const showOut = live * smooth(1.75, 2.05, t);
  tag(x, strip(T.m.tagOut), X0, 236, OUT, OUT_L, 1, showOut);
  names(x, WO, d, 352, lang, OUT_L, outE, showOut, "out");
  const note = (s, a) => chip(x, s, X0 + 2, 418, a * showOut);
  note(T.scaled, win(outE, 11.1, 11.5, 13.5, 13.8));
  note(T.scaledG, win(outE, 21.95, 22.2, 23.6, 23.9));

  /* phía vào */
  const showIn = live * smooth(1.75, 2.05, t);
  tag(x, strip(T.m.tagIn), X0, 1086, held ? GOLD : INN, held ? GOLD : IN_L, -1, showIn);
  names(x, WI, Math.min(d, IN_SPAN), 1202, lang, IN_L, inE, showIn, "in");

  /* phía vào đã dừng */
  const hk = smooth(0.05, 0.45, heldFor) * live;
  if (hk > 0) {
    x.save(); x.globalAlpha = hk;
    const y = 1492;
    text(x, T.held, 540, y, F(800, 46), GOLD, { align: "center", shadow: 22 });
    text(x, T.more, 540, y + 46, F(600, 32), "#fff", { align: "center" });
    x.restore();
  }

  /* hai thước, đường nối */
  const rf = live;
  ruler(x, { exp: outE, dir: 1, y: SEAM - 88, h: 84, color: OUT, light: OUT_L, end: Math.log10(OUT_STOPS.at(-1).metres), stops: OUT_STOPS, held: endFor >= 0, fade: rf });
  ruler(x, { exp: inE, dir: -1, y: SEAM + 4, h: 84, color: INN, light: IN_L, end: Math.log10(IN_STOPS.at(-1).metres), stops: IN_STOPS, held, fade: rf });
  const g = x.createLinearGradient(0, 0, 1080, 0);
  g.addColorStop(0, "rgba(139,92,246,0)"); g.addColorStop(0.18, OUT); g.addColorStop(0.5, "#fff"); g.addColorStop(0.82, INN); g.addColorStop(1, "rgba(34,211,238,0)");
  x.save(); x.globalAlpha = live; x.fillStyle = g; x.fillRect(0, SEAM - 2, 1080, 4); x.restore();

  /* số mũ lớn, bên trái thước không đủ chỗ → đặt cạnh kim, phía cảnh */
  const big = (e, y, light, a, hl) => {
    const n = Math.round(e);
    x.save(); x.globalAlpha = a;
    x.font = F(800, 58);
    const w0 = x.measureText("10").width; x.font = F(800, 35);
    const w1 = x.measureText(sup(n)).width; x.font = F(700, 40);
    const wm = x.measureText(" m").width;
    const px = 540 - (w0 + w1 + wm + 4) / 2;
    const w = pow10(x, n, px, y, 58, hl ? GOLD : "#fff", { shadow: 20 });
    text(x, " m", px + w, y, F(700, 40), hl ? GOLD : light, { shadow: 14 });
    x.restore();
  };
  big(outE, SEAM - 112, OUT_L, live, endFor >= 0);
  big(inE, SEAM + 152, IN_L, live, held);

  /* mở đầu */
  if (intro > 0) {
    x.save(); x.globalAlpha = intro * smooth(-0.25, 0.3, t);
    text(x, strip(T.m.title), 540, 252, F(800, 76), "#fff", { align: "center", shadow: 30 });
    let fs = 34; x.font = F(600, fs); const rw = x.measureText(T.rate).width; if (rw > 900) fs *= 900 / rw;
    text(x, T.rate, 540, 306, F(600, fs), "#FFE9A8", { align: "center", shadow: 18 });
    // cột đo 1,7 m ở cả hai nửa
    for (const cy of [612, 1400]) {
      const px = 765, a = cy - 272, b = cy + 272;
      x.strokeStyle = GOLD; x.lineWidth = 4; x.lineCap = "round";
      x.beginPath(); x.moveTo(px, a); x.lineTo(px, b); x.moveTo(px - 15, a); x.lineTo(px + 15, a); x.moveTo(px - 15, b); x.lineTo(px + 15, b); x.stroke();
      text(x, `${num(OUT_STOPS[0].metres, lang)} m`, px + 26, cy + 14, F(800, 44), GOLD);
    }
    x.restore();
  }

  if (endK > 0) ending(x, T, lang, endK, endFor);
}

/** Tấm kết: hai cột theo đúng tỉ lệ số bậc, chung một gốc là con người. */
function ending(x, T, lang, k, s) {
  x.save(); x.globalAlpha = k;
  x.fillStyle = "rgba(4,6,20,.60)"; x.fillRect(0, 0, 1080, 1920);
  text(x, T.end[0], 540, 322, F(800, lang === "vi" ? 72 : 68), "#fff", { align: "center", shadow: 28 });
  text(x, T.end[1], 540, 408, F(800, lang === "vi" ? 72 : 68), GOLD, { align: "center", shadow: 28 });
  const U = 19.4; // px mỗi bậc, chung cho hai chiều
  const y0 = 1030, bx = 300;
  const go = smooth(0.7, 2.0, s);
  const a = OUT_SPAN * U * go, b = Math.min(IN_SPAN, OUT_SPAN * go) * U;
  const bar = (ya, yb, c1, c2) => { const g = x.createLinearGradient(0, ya, 0, yb); g.addColorStop(0, c1); g.addColorStop(1, c2); x.strokeStyle = g; x.lineWidth = 20; x.lineCap = "butt"; x.shadowColor = c2; x.shadowBlur = 34; x.beginPath(); x.moveTo(bx, ya); x.lineTo(bx, yb); x.stroke(); x.shadowBlur = 0; };
  bar(y0, y0 - a, "#3b2a86", OUT); bar(y0, y0 + b, "#0b5566", INN);
  x.globalAlpha = k * 0.8; x.fillStyle = "#040614";
  for (let i = 1; i <= 26; i += 1) { if (i * U < a) x.fillRect(bx - 10, y0 - i * U - 1, 20, 2); if (i * U < b) x.fillRect(bx - 10, y0 + i * U - 1, 20, 2); }
  x.globalAlpha = k;
  x.fillStyle = "#fff"; x.beginPath(); x.arc(bx, y0 - a, 15, 0, 7); x.fill();
  const lk = smooth(1.35, 2.0, s);
  x.strokeStyle = GOLD; x.lineWidth = 6; x.setLineDash([13, 9]); x.globalAlpha = k * lk; x.beginPath(); x.moveTo(bx - 62, y0 + IN_SPAN * U + 4); x.lineTo(bx + 62, y0 + IN_SPAN * U + 4); x.stroke(); x.setLineDash([]);
  // phần "thiếu": phía vào mà dài bằng phía ra thì tới đây
  x.globalAlpha = k * lk * 0.5; x.strokeStyle = "#8aa3b8"; x.lineWidth = 3; x.setLineDash([3, 11]); x.beginPath(); x.moveTo(bx, y0 + IN_SPAN * U + 18); x.lineTo(bx, y0 + OUT_SPAN * U); x.stroke(); x.setLineDash([]);
  x.globalAlpha = k;
  x.fillStyle = GOLD; x.shadowColor = GOLD; x.shadowBlur = 24; x.beginPath(); x.arc(bx, y0, 17, 0, 7); x.fill(); x.shadowBlur = 0;
  const tx = bx + 86;
  const o = OUT_STOPS.at(-1);
  const uy = y0 - OUT_SPAN * U;
  x.globalAlpha = k * lk;
  text(x, lang === "vi" ? o.name : o.nameEn, tx, uy + 14, F(700, 38), "#fff");
  text(x, `${num(OUT_SPAN, lang, 1)} ${T.orders}`, tx, uy + 92, F(800, 72), OUT_L);
  x.globalAlpha = k;
  text(x, T.m.humanAnchor, tx, y0 + 13, F(700, 36), "#FFE9A8");
  x.globalAlpha = k * lk;
  const iy = y0 + IN_SPAN * U;
  text(x, `${num(IN_SPAN, lang, 1)} ${T.orders}`, tx, iy - 48, F(800, 72), IN_L);
  const w = text(x, `Quark: ${T.less} `, tx, iy + 14, F(700, 38), "#fff");
  const w2 = pow10(x, -18, tx + w, iy + 14, 38, "#fff");
  text(x, " m", tx + w + w2, iy + 14, F(700, 38), "#fff");
  text(x, T.url, tx, iy + 118, F(700, 36), "rgba(255,255,255,.85)");
  x.restore();
}
