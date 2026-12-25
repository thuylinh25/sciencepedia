/** Lớp chữ và thước: canvas 2D, toạ độ thiết kế 1080×1920. */
import { FIELD, HUMAN_METRES, IN, IN_SPAN, OUT, OUT_SPAN } from "./timeline.js";
import { clamp, lerp, smooth, win } from "./util.js";

const FONT = '"Be Vietnam Pro"';
const C = { out: "#A78BFA", outDeep: "#8B5CF6", in: "#22D3EE", gold: "#FFD84D", ink: "#F5F7FF", dim: "#B4C0DA" };

const STR = {
  vi: {
    title: ["Thu phóng", "hai chiều"],
    sub: "Mỗi giây: ra xa gấp 10, vào sâu gấp 10",
    note: "Cảnh minh hoạ — kích thước và thang log là thật",
    out: "PHÓNG RA", in: "PHÓNG VÀO",
    model: "mô hình minh hoạ",
    limit: "Giới hạn đo hiện nay", held: "Dừng ở đây",
    limit2: "phía trên vẫn đi tiếp",
    planets: "hành tinh vẽ phóng to", galaxies: "thiên hà vẽ phóng to", empty: "gần như toàn khoảng trống",
    orders: "bậc", ordersLong: "bậc độ lớn",
    quote: [["Ta nhìn ", 0], ["ra xa", 1], [" được hơn", 0]],
    quote2: [["nhìn ", 0], ["vào sâu", 2]],
    sun: "Mặt Trời ở đây", mw: "Ngân Hà", m31: "Andromeda",
    comma: ",",
  },
  en: {
    title: ["Zooming", "both ways"],
    sub: "Every second: 10× farther out, 10× deeper in",
    note: "Illustrated scenes — sizes and log scale are real",
    out: "ZOOM OUT", in: "ZOOM IN",
    model: "illustrative model",
    limit: "Today’s measurement limit", held: "Stopped here",
    limit2: "the top keeps going",
    planets: "planets drawn enlarged", galaxies: "galaxies drawn enlarged", empty: "almost entirely empty space",
    orders: "orders", ordersLong: "orders of magnitude",
    quote: [["We see farther ", 0], ["out", 1], [" than", 0]],
    quote2: [["we can see ", 0], ["in", 2]],
    sun: "The Sun is here", mw: "Milky Way", m31: "Andromeda",
    comma: ".",
  },
};

export function drawOverlay(g, s, lang, marks) {
  const L = STR[lang];
  const num = (x, n = 1) => x.toFixed(n).replace(".", L.comma);
  const font = (w, px) => (g.font = `${w} ${px}px ${FONT}`);
  const text = (str, x, y, { w = 700, px = 40, c = C.ink, a = 1, align = "left", shadow = true } = {}) => {
    if (a <= 0.003) return 0;
    g.save();
    g.globalAlpha *= a;
    font(w, px);
    g.textAlign = align;
    if (shadow) { g.shadowColor = "rgba(2,5,18,.9)"; g.shadowBlur = 18 * g.getTransform().a; }
    g.fillStyle = c;
    g.fillText(str, x, y);
    const width = g.measureText(str).width;
    g.restore();
    return width;
  };
  /** 10ⁿ với số mũ nâng lên thật, dấu trừ đúng kiểu. Trả về bề rộng. */
  const pow = (n, x, y, { px = 34, w = 700, c = C.ink, a = 1, align = "left", unit = "" } = {}) => {
    const e = String(n).replace("-", "−");
    font(w, px);
    const w1 = g.measureText("10").width;
    font(w, px * 0.66);
    const w2 = g.measureText(e).width;
    font(w, px);
    const w3 = unit ? g.measureText(` ${unit}`).width : 0;
    const total = w1 + w2 + w3 + px * 0.04;
    let x0 = x;
    if (align === "center") x0 = x - (w1 + w2) / 2;
    if (align === "right") x0 = x - total;
    if (align === "mid") x0 = x - total / 2;
    text("10", x0, y, { w, px, c, a });
    text(e, x0 + w1 + px * 0.04, y - px * 0.38, { w, px: px * 0.66, c, a });
    if (unit) text(` ${unit}`, x0 + w1 + w2 + px * 0.04, y, { w, px, c, a });
    return total;
  };

  /** Chữ có 10⁻¹⁸: vẽ số mũ bằng chữ số thường nâng lên, font không có đủ chữ số mũ cùng kiểu. */
  const rich = (str, x, y, o) => {
    const m = str.match(/^(.*)10([⁻⁰¹²³⁴-⁹]+)(.*)$/);
    if (!m) return text(str, x, y, o);
    const e = [...m[2]].map((ch) => (ch === "⁻" ? "-" : "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(ch))).join("");
    let w = text(m[1], x, y, o); w += pow(Number(e), x + w, y, o); w += text(m[3], x + w, y, o); return w;
  };

  const ui = smooth(1.35, 1.95, s.t);          // thước hiện dần trong phần mở đầu
  const end = smooth(0.15, 0.9, s.sinceEnd);  // màn kết

  /* Dải tối giữa hai nửa để chữ luôn đọc được. */
  if (ui > 0) {
    const grad = g.createLinearGradient(0, 570, 0, 1330);
    grad.addColorStop(0, "rgba(3,6,20,0)");
    grad.addColorStop(0.3, "rgba(3,6,20,.62)");
    grad.addColorStop(0.42, "rgba(3,6,20,.86)");
    grad.addColorStop(0.58, "rgba(3,6,20,.86)");
    grad.addColorStop(0.72, "rgba(3,6,20,.58)");
    grad.addColorStop(1, "rgba(3,6,20,0)");
    g.globalAlpha = ui;
    g.fillStyle = grad;
    g.fillRect(0, 570, 1080, 760);
    g.globalAlpha = 1;
  }

  /* Đường chia đôi sáng dần từ giữa ra. */
  const cut = smooth(0.9, 1.4, s.t);
  if (cut > 0) {
    const gr = g.createLinearGradient(540 - 540 * cut, 0, 540 + 540 * cut, 0);
    gr.addColorStop(0, "rgba(139,92,246,0)");
    gr.addColorStop(0.25, C.outDeep);
    gr.addColorStop(0.5, "#fff");
    gr.addColorStop(0.75, C.in);
    gr.addColorStop(1, "rgba(34,211,238,0)");
    g.fillStyle = gr;
    g.globalAlpha = lerp(1, 0.5, ui);
    g.fillRect(540 - 540 * cut, 958.5, 1080 * cut, 3);
    g.globalAlpha = 1;
  }

  /* Mở đầu */
  const ti = win(s.t, -1, -0.5, 0.95, 1.25);
  if (ti > 0) {
    const y = 360;
    text(L.title[0], 540, y, { w: 800, px: 104, align: "center", a: ti });
    text(L.title[1], 540, y + 112, { w: 800, px: 104, align: "center", a: ti, c: C.gold });
    text(L.sub, 540, y + 184, { w: 600, px: 38, align: "center", a: ti, c: "#FFE9A8" });
    // cột đo cạnh người (từ bản A): mốc 1,7 m là gốc của cả hai thước
    const px = 768, h = (HUMAN_METRES / FIELD / 10 ** s.eOut) * 1080, a0 = 1010 - h / 2, b0 = 1010 + h / 2;
    g.save(); g.globalAlpha = ti; g.strokeStyle = C.gold; g.lineWidth = 4; g.lineCap = "round"; g.shadowColor = "rgba(2,5,18,.7)"; g.shadowBlur = 10 * g.getTransform().a;
    g.beginPath(); g.moveTo(px, a0); g.lineTo(px, b0); g.moveTo(px - 15, a0); g.lineTo(px + 15, a0); g.moveTo(px - 15, b0); g.lineTo(px + 15, b0); g.stroke(); g.restore();
    text(`${num(HUMAN_METRES)} m`, px + 28, 1026, { w: 800, px: 46, a: ti, c: C.gold });
    text(L.note, 540, 1500, { w: 500, px: 30, align: "center", a: ti, c: C.dim });
  }

  /* Hai thước chạy. Kim đứng yên, băng thước trượt: khi phía vào chạm giới
     hạn, băng dưới đứng lại còn băng trên chạy tiếp. */
  const PPO = 170, NX = 540;
  const tape = (side) => {
    const out = side === "out";
    const trav = out ? s.d : Math.min(s.d, IN_SPAN);
    const e = out ? s.eOut : s.eIn;
    const span = out ? OUT_SPAN : IN_SPAN;
    const y0 = out ? 872 : 972, h = 76;
    const col = out ? C.out : C.in;
    const X = (dist) => NX + (dist - trav) * PPO;
    const e0 = out ? e - trav : e + trav; // số mũ tại con người
    g.save();
    g.globalAlpha = ui * (1 - end);
    g.beginPath(); g.rect(0, y0, 1080, h); g.clip();
    g.fillStyle = out ? "rgba(76,52,160,.34)" : "rgba(10,92,120,.34)";
    const x0 = Math.max(X(0), 0), x1 = Math.min(X(span), 1080);
    g.fillRect(x0, y0, Math.max(x1 - x0, 0), h);
    // phần đã đi
    const grd = g.createLinearGradient(Math.max(x0, 0), 0, NX, 0);
    grd.addColorStop(0, "rgba(255,255,255,0)");
    grd.addColorStop(1, out ? "rgba(139,92,246,.75)" : "rgba(34,211,238,.6)");
    g.fillStyle = grd;
    g.fillRect(x0, out ? y0 + h - 8 : y0, NX - x0, 8);
    // phía ra: đoạn đi xa hơn phía vào, tô vàng
    if (out && s.d > IN_SPAN) {
      const xg = Math.max(X(IN_SPAN), 0);
      g.fillStyle = C.gold;
      g.globalAlpha = ui * (1 - end) * 0.9;
      g.fillRect(xg, y0 + h - 8, NX - xg, 8);
      g.globalAlpha = ui * (1 - end);
    }
    // sau giới hạn: gạch chéo vàng, không có số
    if (!out && X(span) < 1080) {
      const xe = X(span);
      g.save();
      g.beginPath(); g.rect(xe, y0, 1080 - xe, h); g.clip();
      g.strokeStyle = "rgba(255,216,77,.34)"; g.lineWidth = 5;
      for (let x = xe - 80; x < 1160; x += 24) { g.beginPath(); g.moveTo(x, y0 + h); g.lineTo(x + h, y0); g.stroke(); }
      g.restore();
    }
    const n0 = Math.floor(e - 4), n1 = Math.ceil(e + 4);
    for (let n = n0; n <= n1; n++) {
      for (let k = 1; k <= 9; k++) {
        const v = n + Math.log10(k);
        const dist = out ? v - e0 : e0 - v;
        if (dist < 0 || dist > span + 1e-6) continue;
        const x = X(dist);
        if (x < -80 || x > 1160) continue;
        const fade = clamp(Math.min(x - 10, 1070 - x) / 160);
        g.globalAlpha = ui * (1 - end) * (k === 1 ? 0.95 : 0.4) * fade;
        g.fillStyle = k === 1 ? col : C.dim;
        const len = k === 1 ? 24 : k === 5 ? 15 : 10;
        g.fillRect(x - (k === 1 ? 2 : 1), out ? y0 + h - len : y0, k === 1 ? 4 : 2, len);
        if (k === 1) pow(n, x, out ? y0 + 38 : y0 + h - 12, { px: 34, align: "center", a: 1 });
      }
    }
    // chấm trạm
    for (const st of out ? OUT : IN) {
      const x = X(st.at);
      if (x < -20 || x > 1100) continue;
      g.globalAlpha = ui * (1 - end) * clamp(Math.min(x - 10, 1070 - x) / 160);
      g.fillStyle = st.limit || st.at < 0.01 ? C.gold : "#fff";
      g.beginPath(); g.arc(x, out ? y0 + h - 8 : y0 + 8, 8, 0, 7); g.fill();
    }
    g.restore();
  };
  if (ui > 0 && end < 1) {
    tape("out"); tape("in");
    g.save();
    g.globalAlpha = ui * (1 - end);
    g.fillStyle = C.gold;
    g.shadowColor = C.gold; g.shadowBlur = 14 * g.getTransform().a;
    g.fillRect(NX - 3, 920, 6, 80); // chỉ nằm trên vạch chia, không đè số
    g.beginPath(); g.moveTo(NX, 943); g.lineTo(NX + 17, 960); g.lineTo(NX, 977); g.lineTo(NX - 17, 960); g.fill();
    g.restore();
  }

  /* Tên trạm + số mũ */
  const label = (side) => {
    const out = side === "out";
    const a0 = ui * (1 - end);
    if (a0 <= 0) return;
    const yN = out ? 704 : 1186, yS = out ? 748 : 1232;
    const dNow = out ? s.d : Math.min(s.d, IN_SPAN);
    for (const st of out ? OUT : IN) {
      const a = a0 * win(dNow, st.from, st.from + 0.16, st.to - 0.16, st.to);
      if (a <= 0.003) continue;
      const name = lang === "en" ? st.nameEn : st.name;
      const size = st.id === "atom" && dNow > 11.4 ? L.empty : lang === "en" ? st.sizeEn : st.size;
      const slide = (1 - smooth(st.from, st.from + 0.22, dNow)) * 14 * (out ? 1 : -1);
      let px = 62;
      font(800, px);
      const mw = g.measureText(name).width;
      if (mw > 600) px *= 600 / mw;
      text(name, 64, yN + slide, { w: 800, px, a, c: st.limit ? C.gold : C.ink });
      let x = 64;
      if (size) x += rich(size, 64, yS + slide, { w: 600, px: 34, a, c: st.limit ? "#FFE9A8" : C.dim }) + 22;
      // vật nào phải vẽ to hơn thật thì nói ngay trên hình (từ bản A)
      const chip = st.illustrative ? L.model : st.id === "solar-system" ? L.planets : st.id === "galaxy-group" ? L.galaxies : null;
      if (chip) {
        font(600, 28);
        const w = g.measureText(chip).width;
        g.save();
        g.globalAlpha = a;
        g.strokeStyle = "rgba(255,216,77,.75)"; g.fillStyle = "rgba(20,18,30,.6)"; g.lineWidth = 2;
        g.beginPath(); g.roundRect(x, yS - 32 + slide, w + 32, 44, 22); g.fill(); g.stroke();
        g.restore();
        text(chip, x + 16, yS - 1 + slide, { w: 600, px: 28, a, c: "#FFE9A8", shadow: false });
      }
    }
    // số mũ hiện tại, làm tròn như trang web
    const held = !out && s.held;
    pow(Math.round(out ? s.eOut : s.eIn), NX, out ? 854 : 1112, { px: 74, w: 800, align: "mid", unit: "m", a: a0, c: held ? C.gold : out ? "#C4B5FD" : "#7DEBFA" });
  };
  label("out"); label("in");

  /* Nhãn hướng */
  const tag = (str, y, c, until) => text(str, 64, y, { w: 800, px: 32, c, a: ui * (1 - end) * (1 - smooth(until, until + 0.5, s.d)) });
  tag(L.out, 638, "#C4B5FD", 99);
  tag(L.in, 1286, "#7DEBFA", 16.6);

  /* Phía vào đã dừng */
  const hold = smooth(0, 0.35, s.sinceHold) * (1 - end);
  if (hold > 0) {
    // câu "dừng" nằm trong vòng vàng (từ bản A): mắt đang ở đó
    text(L.limit, NX, 1494, { w: 600, px: 34, c: "#FFE9A8", a: hold, align: "center" });
    text(L.held, NX, 1712, { w: 800, px: 56, c: C.gold, a: hold, align: "center" });
    text(L.limit2, NX, 1762, { w: 600, px: 36, a: hold, align: "center" });
    const more = s.d - IN_SPAN;
    text(`+${num(more)} ${L.orders}`, NX + 150, 846, { w: 800, px: 36, c: C.gold, a: hold * smooth(0.1, 0.4, more) });
  }

  /* Nhãn nhỏ neo vào cảnh */
  for (const m of marks) text(m.raw ?? L[m.key], m.x, m.y, { w: m.w ?? 600, px: m.px ?? 30, shadow: m.shadow ?? true, c: m.c ?? "#FFE9A8", a: m.a, align: m.align ?? "left" });

  /* Màn kết: hai thanh cùng gốc, cùng thang */
  if (end > 0) {
    g.fillStyle = `rgba(3,6,20,${0.66 * end})`;
    g.fillRect(0, 0, 1080, 1920);
    const x0 = 90, W = 780, k = W / OUT_SPAN;
    const grow = smooth(0.35, 1.5, s.sinceEnd);
    const bar = (y, orders, c1, c2, name, c) => {
      const len = Math.min(orders, OUT_SPAN * grow) * k;
      const gr = g.createLinearGradient(x0, 0, x0 + orders * k, 0);
      gr.addColorStop(0, c1); gr.addColorStop(1, c2);
      g.globalAlpha = end; g.fillStyle = gr;
      g.beginPath(); g.roundRect(x0, y, Math.max(len, 8), 40, 8); g.fill();
      g.globalAlpha = 1;
      const v = Math.min(orders, OUT_SPAN * grow);
      const w = text(num(v), x0, y - 22, { w: 800, px: 64, a: end, c });
      text(L.ordersLong, x0 + w + 16, y - 22, { w: 600, px: 34, a: end });
      text(name, x0 + W, y - 22, { w: 800, px: 32, a: end, c, align: "right" });
    };
    bar(880, OUT_SPAN, "#5B3BC4", C.out, L.out, "#C4B5FD");
    bar(1040, IN_SPAN, "#0B7D96", C.in, L.in, "#7DEBFA");
    // phần chưa ai đo được
    const xg = x0 + IN_SPAN * k;
    g.save();
    g.globalAlpha = end * smooth(1.2, 1.7, s.sinceEnd);
    g.strokeStyle = C.gold; g.lineWidth = 3; g.setLineDash([12, 9]);
    g.strokeRect(xg + 6, 1041.5, W - IN_SPAN * k - 6, 37);
    g.restore();
    text("?", (xg + x0 + W) / 2, 1073, { w: 800, px: 34, c: C.gold, align: "center", a: smooth(1.2, 1.7, s.sinceEnd) });

    const q = smooth(1.3, 1.9, s.sinceEnd);
    const line = (parts, y) => {
      font(800, 60);
      let x = 480 - parts.reduce((n, [p]) => n + g.measureText(p).width, 0) / 2;
      for (const [p, k2] of parts) x += text(p, x, y, { w: 800, px: 60, a: q, c: [C.ink, "#C4B5FD", "#7DEBFA"][k2] });
    };
    line(L.quote, 620); line(L.quote2, 698);
    text("sciencepedia.vn", 480, 1172, { w: 700, px: 40, align: "center", a: smooth(1.8, 2.3, s.sinceEnd), c: C.gold });
    text(L.note, 480, 1222, { w: 500, px: 28, align: "center", a: smooth(1.8, 2.3, s.sinceEnd), c: C.dim });
  }
}
