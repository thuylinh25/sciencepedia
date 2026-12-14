"use client";

/**
 * Cảnh minh hoạ cách điệu cho Thu phóng hai chiều — vẽ tay bằng SVG,
 * cùng ngôn ngữ hình ảnh hai phía như mockup chủ sản phẩm đã duyệt.
 *
 * Vì sao không dùng lại bốn cảnh WebGL 3D của hành trình: các cảnh đó
 * thiết kế cho khung đầy (nhãn, HUD, camera tương tác), nhét vào nửa
 * panel sẽ chật nhãn và lệch chất liệu hẳn với phía vào vẽ tay; hoà mờ
 * giữa hai trạm còn gắn hai canvas cùng lúc ở mỗi ranh giới — rủi ro
 * hiệu năng trên điện thoại. Cảnh vẽ thì không tốn GPU, chạy được ở
 * mọi máy, và hai phía đối xứng nhau đúng tinh thần tác phẩm. Hành
 * trình bốn cấp vẫn là nơi xem cảnh 3D thật; chế độ này nối link sang.
 *
 * Cảnh KHÔNG theo tỉ lệ trong khung — kích thước trạm và thang log mới
 * là phần thật, giao diện ghi rõ "cảnh minh hoạ" trong khung.
 *
 * Mọi cảnh đều `memo`: khi chạy, `d` đổi 60 lần/giây nhưng cảnh chỉ đổi
 * độ mờ và hệ số phóng ở lớp bọc ngoài, không vẽ lại hàng trăm chấm sao.
 */

import { memo } from "react";

import { assetUrl } from "@/lib/asset";
import { AssetImage } from "@/components/ui/asset-image";

/** RNG tất định: cảnh render giống hệt nhau mọi lần, mọi máy. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

type Star = { x: number; y: number; r: number; fill: string; opacity: number };

function starfield(
  seed: number,
  count: number,
  colors: string[],
  maxR = 1.1,
): Star[] {
  const R = rng(seed);
  return Array.from({ length: count }, () => ({
    x: R() * 560,
    y: R() * 470,
    r: R() * maxR + 0.3,
    fill: colors[Math.floor(R() * colors.length)],
    opacity: R() * 0.55 + 0.12,
  }));
}

function Stars({ stars }: { stars: Star[] }) {
  return (
    <>
      {stars.map((s, i) => (
        <circle
          key={i}
          cx={s.x}
          cy={s.y}
          r={s.r}
          fill={s.fill}
          opacity={s.opacity}
        />
      ))}
    </>
  );
}

const OUT_STARS = starfield(11, 220, ["#E8EDF7", "#E8EDF7", "#C4B5FD"]);
const IN_STARS = starfield(23, 130, ["#A5F3FC", "#E0FAFF"]);

function SceneSvg({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 560 470"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full"
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** Hình người vàng — mốc bắt đầu, dùng ở sống giữa và cảnh đầu phía ra. */
export function HumanFigure({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 52" className={className} aria-hidden>
      <circle cx="15" cy="6" r="5" fill="#FFD84D" />
      <path
        d="M15 13 L15 30 M15 17 L6 25 M15 17 L24 25 M15 30 L8 48 M15 30 L22 48"
        stroke="#FFD84D"
        strokeWidth="3.4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Phía ra                                                             */
/* ------------------------------------------------------------------ */

const HumanOutScene = memo(function HumanOutScene() {
  return (
    <SceneSvg>
      <Stars stars={OUT_STARS} />
      {/* mặt đất + đường chân trời */}
      <ellipse cx="280" cy="560" rx="430" ry="190" fill="#12233F" />
      <ellipse cx="280" cy="552" rx="430" ry="190" fill="none" stroke="rgba(56,189,248,.35)" strokeWidth="1.5" />
      {/* nhà và cây cho tỉ lệ người */}
      <g opacity="0.9">
        <rect x="392" y="318" width="74" height="54" rx="3" fill="#1B2E52" />
        <path d="M384 320 L429 288 L474 320 Z" fill="#243A66" />
        <rect x="420" y="338" width="18" height="34" rx="2" fill="#FFD84D" opacity="0.85" />
        <rect x="110" y="330" width="7" height="42" fill="#1B2E52" />
        <circle cx="113" cy="306" r="34" fill="#14532D" opacity="0.9" />
        <circle cx="92" cy="326" r="22" fill="#166534" opacity="0.85" />
        <circle cx="136" cy="326" r="22" fill="#166534" opacity="0.85" />
      </g>
      {/* con người ở tâm */}
      <g transform="translate(248 218) scale(2.15)">
        <circle cx="15" cy="6" r="5" fill="#FFD84D" />
        <path
          d="M15 13 L15 30 M15 17 L6 25 M15 17 L24 25 M15 30 L8 48 M15 30 L22 48"
          stroke="#FFD84D"
          strokeWidth="3.4"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      <circle cx="280" cy="290" r="86" fill="none" stroke="rgba(255,216,77,.35)" strokeDasharray="3 6" />
    </SceneSvg>
  );
});

const EarthScene = memo(function EarthScene() {
  return (
    <SceneSvg>
      <Stars stars={OUT_STARS} />
      <defs>
        <radialGradient id="dz-earth" cx="38%" cy="34%" r="80%">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="55%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#172554" />
        </radialGradient>
        <clipPath id="dz-earth-clip">
          <circle cx="280" cy="225" r="148" />
        </clipPath>
      </defs>
      <circle cx="280" cy="225" r="162" fill="rgba(56,189,248,.14)" />
      <circle cx="280" cy="225" r="148" fill="url(#dz-earth)" />
      <g clipPath="url(#dz-earth-clip)" fill="#22C55E" opacity="0.88">
        <path d="M196 150 q44-34 92-18 q30 10 22 34 q-6 20-34 24 q-14 22-38 30 q-30 8-44-16 q-14-28 2-54Z" />
        <path d="M300 252 q40-12 66 12 q20 20 6 44 q-16 26-48 20 q-34-8-38-38 q-2-26 14-38Z" />
        <path d="M168 268 q26-8 40 10 q10 16-6 28 q-20 12-36-4 q-12-18 2-34Z" />
        <path d="M356 140 q30-16 52 2 q16 14 4 30 q-16 18-40 10 q-24-10-16-42Z" />
      </g>
      <g clipPath="url(#dz-earth-clip)" fill="#FFFFFF" opacity="0.5">
        <ellipse cx="232" cy="176" rx="58" ry="13" />
        <ellipse cx="330" cy="300" rx="66" ry="15" />
        <ellipse cx="268" cy="238" rx="44" ry="10" />
      </g>
      <circle cx="280" cy="225" r="148" fill="none" stroke="rgba(125,211,252,.6)" strokeWidth="1.5" />
    </SceneSvg>
  );
});

const SOLAR_PLANETS = [
  { orbit: 52, r: 3.5, color: "#D6C7B2", angle: 0.7 },
  { orbit: 72, r: 6, color: "#E8C07A", angle: 2.4 },
  { orbit: 94, r: 6.5, color: "#38BDF8", angle: 4.4 },
  { orbit: 116, r: 5, color: "#F87171", angle: 1.5 },
  { orbit: 148, r: 13, color: "#E7C9A0", angle: 5.6 },
  { orbit: 182, r: 11, color: "#FDE68A", angle: 3.3, ring: true },
  { orbit: 214, r: 8, color: "#67E8F9", angle: 0.2 },
  { orbit: 242, r: 8, color: "#60A5FA", angle: 5.0 },
];

const SolarScene = memo(function SolarScene() {
  const cx = 280;
  const cy = 225;
  return (
    <SceneSvg>
      <Stars stars={OUT_STARS} />
      <defs>
        <radialGradient id="dz-sun">
          <stop offset="0%" stopColor="#FFF7D6" />
          <stop offset="55%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="rgba(251,191,36,0)" />
        </radialGradient>
      </defs>
      {SOLAR_PLANETS.map((p) => (
        <ellipse
          key={p.orbit}
          cx={cx}
          cy={cy}
          rx={p.orbit}
          ry={p.orbit * 0.62}
          fill="none"
          stroke="rgba(255,255,255,.16)"
          strokeWidth="1"
        />
      ))}
      <circle cx={cx} cy={cy} r="46" fill="url(#dz-sun)" />
      <circle cx={cx} cy={cy} r="17" fill="#FDE68A" />
      {SOLAR_PLANETS.map((p) => {
        const x = cx + Math.cos(p.angle) * p.orbit;
        const y = cy + Math.sin(p.angle) * p.orbit * 0.62;
        return (
          <g key={p.orbit}>
            {p.ring ? (
              <ellipse
                cx={x}
                cy={y}
                rx={p.r * 1.9}
                ry={p.r * 0.55}
                fill="none"
                stroke="rgba(253,230,138,.65)"
                strokeWidth="2.4"
              />
            ) : null}
            <circle cx={x} cy={y} r={p.r} fill={p.color} />
          </g>
        );
      })}
    </SceneSvg>
  );
});

const GALAXY_POINTS: Star[] = (() => {
  const R = rng(42);
  const cols = ["#FFFFFF", "#DCE6FF", "#B9C8FF", "#FFE3B3", "#C4B5FD"];
  const points: Star[] = [];
  for (let arm = 0; arm < 3; arm += 1) {
    const base = arm * ((Math.PI * 2) / 3) + 0.5;
    for (let i = 0; i < 260; i += 1) {
      const t = Math.pow(R(), 0.72);
      const ang = base + t * 4.1 + (R() - 0.5) * (0.55 - 0.32 * t);
      const rad = 14 + t * 238;
      points.push({
        x: 280 + Math.cos(ang) * rad + (R() - 0.5) * 16,
        y: 225 + Math.sin(ang) * rad * 0.52 + (R() - 0.5) * 10,
        r: R() * 1.7 + 0.4,
        fill: cols[Math.floor(R() * cols.length)],
        opacity: (1 - t) * 0.75 + 0.18,
      });
    }
  }
  return points;
})();

const MilkyWayScene = memo(function MilkyWayScene({
  locale,
}: {
  locale: string;
}) {
  const sx = 280 + 118;
  const sy = 225 + 52;
  return (
    <SceneSvg>
      <Stars stars={OUT_STARS} />
      <defs>
        <radialGradient id="dz-core">
          <stop offset="0%" stopColor="#FFF3D6" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#F5C97B" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#F5C97B" stopOpacity="0" />
        </radialGradient>
      </defs>
      <Stars stars={GALAXY_POINTS} />
      <ellipse cx="280" cy="225" rx="95" ry="52" fill="url(#dz-core)" />
      <circle cx="280" cy="225" r="7" fill="#FFF8E6" />
      <circle cx={sx} cy={sy} r="11" fill="none" stroke="rgba(255,216,77,.55)" strokeWidth="1.2" />
      <circle cx={sx} cy={sy} r="4" fill="#FFD84D" stroke="#1A1602" strokeWidth="1.4" />
      <text x={sx + 16} y={sy + 4} fill="#FFE9A8" fontSize="12.5" fontWeight="600">
        {locale === "en" ? "The Sun is here" : "Mặt Trời ở đây"}
      </text>
    </SceneSvg>
  );
});


/* Nhóm thiên hà: vài xoắn ốc nhỏ + thiên hà lùn mờ, nối bằng sợi mờ —
   cấu trúc đo được là vị trí tương đối, hình từng thiên hà là minh hoạ. */
const GROUP_GALAXIES = [
  { x: 205, y: 250, rx: 88, ry: 34, rot: -18, core: "#FFE3B3" },
  { x: 372, y: 178, rx: 104, ry: 40, rot: 24, core: "#DCE6FF" },
  { x: 330, y: 322, rx: 42, ry: 18, rot: -30, core: "#C4B5FD" },
  { x: 128, y: 128, rx: 34, ry: 15, rot: 12, core: "#B9C8FF" },
  { x: 452, y: 300, rx: 30, ry: 13, rot: 40, core: "#FFE3B3" },
  { x: 262, y: 96, rx: 24, ry: 11, rot: -8, core: "#FFFFFF" },
];

const GalaxyGroupScene = memo(function GalaxyGroupScene({
  locale,
}: {
  locale: string;
}) {
  return (
    <SceneSvg>
      <Stars stars={OUT_STARS} />
      <path
        d="M205 250 Q290 190 372 178 M205 250 Q270 300 330 322 M372 178 Q420 240 452 300"
        fill="none"
        stroke="rgba(129,140,248,.28)"
        strokeWidth="1.4"
        strokeDasharray="2 6"
      />
      {GROUP_GALAXIES.map((g, i) => (
        <g key={i} transform={`rotate(${g.rot} ${g.x} ${g.y})`}>
          <ellipse cx={g.x} cy={g.y} rx={g.rx} ry={g.ry} fill="rgba(148,163,255,.13)" />
          <ellipse cx={g.x} cy={g.y} rx={g.rx * 0.62} ry={g.ry * 0.62} fill="rgba(196,181,253,.20)" />
          <circle cx={g.x} cy={g.y} r={Math.max(g.ry * 0.34, 4)} fill={g.core} opacity="0.95" />
        </g>
      ))}
      <text x="205" y="322" fill="#FFE9A8" fontSize="12.5" fontWeight="600" textAnchor="middle">
        {locale === "en" ? "Milky Way" : "Ngân Hà"}
      </text>
      <text x="372" y="112" fill="#DCE6FF" fontSize="12.5" fontWeight="600" textAnchor="middle">
        Andromeda
      </text>
    </SceneSvg>
  );
});

const UNIVERSE_NODES: { x: number; y: number; r: number }[] = (() => {
  const R = rng(99);
  return Array.from({ length: 90 }, () => ({
    x: 30 + R() * 500,
    y: 26 + R() * 418,
    r: R() * 2.4 + 0.8,
  }));
})();

const UNIVERSE_LINKS: [number, number][] = (() => {
  const links: [number, number][] = [];
  UNIVERSE_NODES.forEach((a, i) => {
    const near = UNIVERSE_NODES.map((b, j) => ({
      j,
      d: Math.hypot(a.x - b.x, a.y - b.y),
    }))
      .filter((n) => n.j !== i && n.d < 118)
      .sort((p, q) => p.d - q.d)
      .slice(0, 2);
    for (const n of near) if (i < n.j) links.push([i, n.j]);
  });
  return links;
})();

const UniverseScene = memo(function UniverseScene() {
  return (
    <SceneSvg>
      <Stars stars={OUT_STARS} />
      {UNIVERSE_LINKS.map(([a, b], i) => (
        <line
          key={i}
          x1={UNIVERSE_NODES[a].x}
          y1={UNIVERSE_NODES[a].y}
          x2={UNIVERSE_NODES[b].x}
          y2={UNIVERSE_NODES[b].y}
          stroke="rgba(129,140,248,.32)"
          strokeWidth="1"
        />
      ))}
      {UNIVERSE_NODES.map((n, i) => (
        <g key={i}>
          <circle cx={n.x} cy={n.y} r={n.r * 2.6} fill="rgba(167,139,250,.16)" />
          <circle cx={n.x} cy={n.y} r={n.r} fill="#DDD6FE" opacity="0.9" />
        </g>
      ))}
    </SceneSvg>
  );
});

/* ------------------------------------------------------------------ */
/* Phía vào                                                            */
/* ------------------------------------------------------------------ */

const PalmScene = memo(function PalmScene() {
  return (
    <SceneSvg>
      <Stars stars={IN_STARS} />
      {/* lòng bàn tay cách điệu: mu bàn tay + năm ngón, đường chỉ tay */}
      <g fill="#1E3A5F" stroke="rgba(103,232,249,.55)" strokeWidth="2">
        <path d="M196 452 L200 300 Q198 252 216 214 L222 128 Q224 104 240 104 Q254 104 255 128 L258 196 L264 96 Q266 72 282 72 Q298 72 299 96 L301 194 L308 108 Q311 86 326 88 Q340 90 339 114 L334 206 L352 140 Q358 120 372 126 Q385 132 378 156 L352 250 Q372 226 392 238 Q408 248 394 276 L344 356 Q330 410 332 452 Z" />
      </g>
      <g fill="none" stroke="rgba(165,243,252,.5)" strokeWidth="1.6">
        <path d="M228 300 Q272 268 330 292" />
        <path d="M236 348 Q282 322 336 340" />
        <path d="M262 248 Q252 320 272 392" />
      </g>
      <circle cx="282" cy="318" r="52" fill="none" stroke="rgba(255,216,77,.5)" strokeDasharray="3 6" />
      <circle cx="282" cy="318" r="4" fill="#FFD84D" />
    </SceneSvg>
  );
});


/* Cơ quan: trái tim cách điệu với mạch lớn — sơ đồ minh hoạ, không
   phải hình giải phẫu theo tỉ lệ. */
const OrganScene = memo(function OrganScene() {
  return (
    <SceneSvg>
      <Stars stars={IN_STARS} />
      <defs>
        <radialGradient id="dz-heart" cx="42%" cy="34%" r="80%">
          <stop offset="0%" stopColor="#FCA5A5" />
          <stop offset="55%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </radialGradient>
      </defs>
      <g fill="none" stroke="#991B1B" strokeWidth="17" strokeLinecap="round">
        <path d="M252 158 Q238 104 282 84 Q326 66 340 112" />
        <path d="M318 150 L352 96" />
        <path d="M228 168 L196 118" />
      </g>
      <path
        d="M280 392 Q168 300 178 206 Q186 138 252 132 Q280 130 292 156 Q306 128 340 136 Q402 150 396 224 Q388 306 280 392Z"
        fill="url(#dz-heart)"
        stroke="rgba(254,202,202,.55)"
        strokeWidth="2"
      />
      <path
        d="M292 168 Q286 250 268 330"
        fill="none"
        stroke="rgba(127,29,29,.65)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <ellipse cx="238" cy="196" rx="30" ry="46" fill="rgba(255,255,255,.20)" transform="rotate(-18 238 196)" />
    </SceneSvg>
  );
});

/* Phân tử nước: mô hình bóng-và-que minh hoạ góc liên kết 104,5 độ —
   nguyên tử không phải quả bóng cứng có bề mặt như vậy. */
const MoleculeScene = memo(function MoleculeScene({
  locale,
}: {
  locale: string;
}) {
  const ox = 280, oy = 238;
  const ang = (104.5 / 2) * (Math.PI / 180);
  const len = 138;
  const h1 = { x: ox - Math.sin(ang) * len, y: oy + Math.cos(ang) * len };
  const h2 = { x: ox + Math.sin(ang) * len, y: oy + Math.cos(ang) * len };
  return (
    <SceneSvg>
      <Stars stars={IN_STARS} />
      <line x1={ox} y1={oy} x2={h1.x} y2={h1.y} stroke="rgba(165,243,252,.75)" strokeWidth="13" strokeLinecap="round" />
      <line x1={ox} y1={oy} x2={h2.x} y2={h2.y} stroke="rgba(165,243,252,.75)" strokeWidth="13" strokeLinecap="round" />
      <circle cx={ox} cy={oy} r="66" fill="#DC2626" opacity="0.94" />
      <circle cx={ox - 22} cy={oy - 24} r="18" fill="rgba(255,255,255,.45)" />
      <text x={ox} y={oy + 10} fill="#FFF" fontSize="34" fontWeight="800" textAnchor="middle">O</text>
      {[h1, h2].map((h, i) => (
        <g key={i}>
          <circle cx={h.x} cy={h.y} r="40" fill="#E2E8F0" opacity="0.96" />
          <circle cx={h.x - 13} cy={h.y - 14} r="11" fill="rgba(255,255,255,.8)" />
          <text x={h.x} y={h.y + 8} fill="#0B142E" fontSize="24" fontWeight="800" textAnchor="middle">H</text>
        </g>
      ))}
      <text x="280" y="112" fill="#A5F3FC" fontSize="13.5" fontWeight="600" textAnchor="middle">
        {locale === "en" ? "water molecule · bond angle 104.5°" : "phân tử nước · góc liên kết 104,5°"}
      </text>
    </SceneSvg>
  );
});

const CELL_ORGANELLES = [
  { x: 196, y: 168, rx: 30, ry: 15, rot: 24, fill: "#F59E0B" },
  { x: 372, y: 300, rx: 34, ry: 16, rot: -18, fill: "#F59E0B" },
  { x: 388, y: 158, rx: 24, ry: 12, rot: 40, fill: "#34D399" },
  { x: 176, y: 308, rx: 26, ry: 13, rot: -32, fill: "#34D399" },
  { x: 300, y: 120, rx: 20, ry: 10, rot: 8, fill: "#F472B6" },
];

const CellScene = memo(function CellScene() {
  return (
    <SceneSvg>
      <Stars stars={IN_STARS} />
      <defs>
        <radialGradient id="dz-cell" cx="45%" cy="42%" r="75%">
          <stop offset="0%" stopColor="rgba(45,212,191,.34)" />
          <stop offset="100%" stopColor="rgba(8,47,73,.55)" />
        </radialGradient>
      </defs>
      <path
        d="M280 62 Q420 66 470 176 Q512 272 452 362 Q392 448 268 446 Q146 444 92 356 Q42 272 84 172 Q128 66 280 62Z"
        fill="url(#dz-cell)"
        stroke="rgba(45,212,191,.75)"
        strokeWidth="3"
      />
      {CELL_ORGANELLES.map((o, i) => (
        <ellipse
          key={i}
          cx={o.x}
          cy={o.y}
          rx={o.rx}
          ry={o.ry}
          fill={o.fill}
          opacity="0.75"
          transform={`rotate(${o.rot} ${o.x} ${o.y})`}
        />
      ))}
      <circle cx="282" cy="238" r="74" fill="rgba(139,92,246,.5)" stroke="rgba(196,181,253,.8)" strokeWidth="2.5" />
      <circle cx="282" cy="238" r="30" fill="rgba(76,29,149,.75)" />
      <path
        d="M232 206 q26-18 52 0 q24 16 48-2 M228 262 q30 20 58 2 q24-14 46 4"
        fill="none"
        stroke="rgba(221,214,254,.65)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </SceneSvg>
  );
});

const DNA_RUNGS = Array.from({ length: 15 }, (_, i) => i);

const DnaScene = memo(function DnaScene() {
  const cx = 280;
  const top = 56;
  const step = 26;
  const amp = 74;
  const phase = (i: number) => (i / 14) * Math.PI * 2.6;
  const left = DNA_RUNGS.map((i) => ({
    x: cx + Math.sin(phase(i)) * amp,
    y: top + i * step,
  }));
  const right = DNA_RUNGS.map((i) => ({
    x: cx - Math.sin(phase(i)) * amp,
    y: top + i * step,
  }));
  const path = (pts: { x: number; y: number }[]) =>
    pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y}`).join(" ");
  return (
    <SceneSvg>
      <Stars stars={IN_STARS} />
      {DNA_RUNGS.map((i) => (
        <line
          key={i}
          x1={left[i].x}
          y1={left[i].y}
          x2={right[i].x}
          y2={right[i].y}
          stroke={i % 2 === 0 ? "rgba(52,211,153,.75)" : "rgba(103,232,249,.75)"}
          strokeWidth="5"
          strokeLinecap="round"
        />
      ))}
      <path d={path(left)} fill="none" stroke="#A7F3D0" strokeWidth="4" strokeLinecap="round" />
      <path d={path(right)} fill="none" stroke="#67E8F9" strokeWidth="4" strokeLinecap="round" />
      {left.map((p, i) => (
        <circle key={`l${i}`} cx={p.x} cy={p.y} r="5.5" fill="#ECFDF5" />
      ))}
      {right.map((p, i) => (
        <circle key={`r${i}`} cx={p.x} cy={p.y} r="5.5" fill="#ECFEFF" />
      ))}
    </SceneSvg>
  );
});

const ATOM_SHELLS = [
  { rx: 196, ry: 74, rot: 0, electrons: 2 },
  { rx: 196, ry: 74, rot: 60, electrons: 2 },
  { rx: 196, ry: 74, rot: 120, electrons: 2 },
  { rx: 128, ry: 48, rot: 30, electrons: 1 },
  { rx: 128, ry: 48, rot: 105, electrons: 1 },
];

const ATOM_ELECTRONS = (() => {
  const R = rng(7);
  const pts: { x: number; y: number }[] = [];
  for (const s of ATOM_SHELLS) {
    for (let k = 0; k < s.electrons; k += 1) {
      const a = R() * Math.PI * 2;
      const rad = (s.rot * Math.PI) / 180;
      const px = s.rx * Math.cos(a);
      const py = s.ry * Math.sin(a);
      pts.push({
        x: 280 + px * Math.cos(rad) - py * Math.sin(rad),
        y: 218 + px * Math.sin(rad) + py * Math.cos(rad),
      });
    }
  }
  return pts;
})();

const NUCLEON_CLUSTER = [
  { dx: -13, dy: -9, r: 13, fill: "#F87171" },
  { dx: 12, dy: -13, r: 12, fill: "#60A5FA" },
  { dx: -15, dy: 10, r: 12, fill: "#60A5FA" },
  { dx: 14, dy: 9, r: 13, fill: "#F87171" },
  { dx: 0, dy: -1, r: 14, fill: "#FCA5A5" },
  { dx: -2, dy: -18, r: 10, fill: "#93C5FD" },
  { dx: 1, dy: 17, r: 10, fill: "#F87171" },
];

function Nucleons({
  cx,
  cy,
  scale,
}: {
  cx: number;
  cy: number;
  scale: number;
}) {
  return (
    <g>
      {NUCLEON_CLUSTER.map((p, i) => (
        <g key={i}>
          <circle
            cx={cx + p.dx * scale}
            cy={cy + p.dy * scale}
            r={p.r * scale}
            fill={p.fill}
            opacity="0.94"
          />
          <circle
            cx={cx + (p.dx - p.r * 0.32) * scale}
            cy={cy + (p.dy - p.r * 0.36) * scale}
            r={p.r * 0.3 * scale}
            fill="rgba(255,255,255,.55)"
          />
        </g>
      ))}
    </g>
  );
}

const AtomScene = memo(function AtomScene({ locale }: { locale: string }) {
  return (
    <SceneSvg>
      <Stars stars={IN_STARS} />
      <defs>
        <radialGradient id="dz-atom-glow">
          <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="280" cy="218" r="205" fill="url(#dz-atom-glow)" />
      {ATOM_SHELLS.map((s, i) => (
        <ellipse
          key={i}
          cx="280"
          cy="218"
          rx={s.rx}
          ry={s.ry}
          fill="none"
          stroke={i < 3 ? "rgba(103,232,249,.5)" : "rgba(45,212,191,.42)"}
          strokeWidth="1.3"
          transform={`rotate(${s.rot} 280 218)`}
        />
      ))}
      {ATOM_ELECTRONS.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="9" fill="rgba(103,232,249,.25)" />
          <circle cx={p.x} cy={p.y} r="4.4" fill="#A5F3FC" />
        </g>
      ))}
      <Nucleons cx={280} cy={218} scale={1} />
      <text
        x="280"
        y="292"
        fill="#A5F3FC"
        fontSize="12.5"
        fontWeight="600"
        textAnchor="middle"
      >
        {locale === "en"
          ? "the nucleus at the centre — 10,000× smaller than the atom"
          : "hạt nhân ở tâm — nhỏ hơn nguyên tử 10.000 lần"}
      </text>
    </SceneSvg>
  );
});

const NucleusScene = memo(function NucleusScene() {
  return (
    <SceneSvg>
      <Stars stars={IN_STARS} />
      <circle cx="280" cy="228" r="178" fill="rgba(96,165,250,.08)" />
      <circle
        cx="280"
        cy="228"
        r="178"
        fill="none"
        stroke="rgba(147,197,253,.35)"
        strokeDasharray="4 7"
      />
      <Nucleons cx={280} cy={228} scale={5.4} />
    </SceneSvg>
  );
});

const ProtonScene = memo(function ProtonScene() {
  const quarks = [
    { x: 228, y: 268, fill: "#F87171", label: "u" },
    { x: 332, y: 268, fill: "#F87171", label: "u" },
    { x: 280, y: 178, fill: "#60A5FA", label: "d" },
  ];
  return (
    <SceneSvg>
      <Stars stars={IN_STARS} />
      <defs>
        <radialGradient id="dz-proton" cx="50%" cy="46%" r="65%">
          <stop offset="0%" stopColor="rgba(248,113,113,.30)" />
          <stop offset="78%" stopColor="rgba(248,113,113,.10)" />
          <stop offset="100%" stopColor="rgba(248,113,113,0)" />
        </radialGradient>
      </defs>
      <circle cx="280" cy="228" r="172" fill="url(#dz-proton)" />
      <circle
        cx="280"
        cy="228"
        r="150"
        fill="none"
        stroke="rgba(252,165,165,.45)"
        strokeWidth="2"
      />
      {/* dây gluon nối ba quark */}
      <path
        d="M228 268 Q280 300 332 268 Q306 214 280 178 Q254 214 228 268Z"
        fill="none"
        stroke="rgba(255,216,77,.65)"
        strokeWidth="3"
        strokeDasharray="2 7"
        strokeLinecap="round"
      />
      {quarks.map((q) => (
        <g key={q.label + q.x}>
          <circle cx={q.x} cy={q.y} r="34" fill={q.fill} opacity="0.92" />
          <circle cx={q.x - 11} cy={q.y - 12} r="10" fill="rgba(255,255,255,.5)" />
          <text
            x={q.x}
            y={q.y + 8}
            fill="#0B142E"
            fontSize="26"
            fontWeight="800"
            textAnchor="middle"
          >
            {q.label}
          </text>
        </g>
      ))}
    </SceneSvg>
  );
});

const QUARK_FIELD = (() => {
  const R = rng(31);
  return Array.from({ length: 90 }, () => {
    const a = R() * Math.PI * 2;
    const rad = Math.pow(R(), 1.6) * 118;
    return {
      x: 280 + Math.cos(a) * rad,
      y: 222 + Math.sin(a) * rad * 0.92,
      r: R() * 2 + 0.5,
      opacity: (1 - rad / 130) * 0.85 + 0.08,
    };
  });
})();

const QuarkLimitScene = memo(function QuarkLimitScene({
  locale,
}: {
  locale: string;
}) {
  return (
    <SceneSvg>
      <Stars stars={IN_STARS} />
      <circle cx="280" cy="222" r="168" fill="rgba(255,216,77,.05)" />
      <circle
        cx="280"
        cy="222"
        r="150"
        fill="none"
        stroke="rgba(255,216,77,.65)"
        strokeWidth="2.4"
        strokeDasharray="9 8"
      />
      {/* Trường điểm lấp lánh, không phải quả cầu đặc: quark chưa từng
          được đo thấy bề mặt hay cấu trúc bên trong. */}
      {QUARK_FIELD.map((pt, i) => (
        <circle key={i} cx={pt.x} cy={pt.y} r={pt.r} fill="#FFD84D" opacity={pt.opacity} />
      ))}
      <circle cx="280" cy="222" r="20" fill="none" stroke="rgba(255,216,77,.5)" strokeDasharray="3 5" />
      <text
        x="280"
        y="300"
        fill="#FFE9A8"
        fontSize="15"
        fontWeight="700"
        textAnchor="middle"
      >
        {locale === "en" ? "smaller than this," : "nhỏ hơn thế này,"}
      </text>
      <text
        x="280"
        y="324"
        fill="#9AA8C2"
        fontSize="13.5"
        textAnchor="middle"
      >
        {locale === "en"
          ? "physics has measured nothing yet"
          : "vật lý chưa đo được gì nữa"}
      </text>
    </SceneSvg>
  );
});


/**
 * Ảnh thật cho các trạm có sẵn tư liệu trên R2 (chủ sản phẩm yêu cầu
 * 2026-12-14: "ảnh đẹp hơn, giống mô hình thật hơn"). Nguồn gốc từng
 * trạm — toàn bộ là ảnh/render sẵn có của site, không nguồn mới:
 * human/organ/cell/dna: render mô hình thật của hub Thế giới vi mô và
 * Bản đồ cơ thể; earth/solar-system/milky-way/universe: ảnh bìa cũ
 * của công cụ tương ứng — chủ sản phẩm đã thử khung chụp thật `-v2`
 * (PR #392/#393, vẫn dùng cho thẻ khám phá trang chủ) rồi yêu cầu trả
 * về ảnh cũ 2026-12-14, vì chữ giao diện trong khung chụp đọc rối
 * khi nằm trong khung thu phóng; galaxy-group: ảnh thiên
 * hà Andromeda (sky/m31) của thư viện bầu trời sâu. Trạm không có ảnh thật (lòng bàn tay, phân
 * tử, nguyên tử, hạt nhân, proton, quark) giữ cảnh vẽ — phân tử và
 * nguyên tử là mô hình minh hoạ, quark không có bề mặt để chụp.
 */
export const DUAL_PHOTO_KEYS: Record<string, string> = {
  human: "explore/human-atlas-v2.jpg",
  earth: "explore/earth-live.jpg",
  "solar-system": "explore/solar-system.jpg",
  "milky-way": "explore/milky-way.jpg",
  "galaxy-group": "sky/m31.jpg",
  universe: "explore/cosmic-web.jpg",
  organ: "explore/cardiac-muscle.jpg",
  cell: "explore/micro-world.jpg",
  dna: "explore/dna.jpg",
};

const PhotoScene = memo(function PhotoScene({ assetKey }: { assetKey: string }) {
  return (
    <div className="absolute inset-0" aria-hidden>
      <AssetImage
        src={assetUrl(assetKey)}
        alt=""
        sizes="(min-width: 1024px) 45vw, 100vw"
        className="object-cover"
      />
      {/* Vignette giữ chữ chú thích đọc được trên ảnh sáng */}
      <div className="absolute inset-0 bg-[radial-gradient(90%_80%_at_50%_42%,transparent_55%,rgba(2,5,16,.55)_100%)]" />
    </div>
  );
});

/** Cảnh theo id trạm; id lạ trả null thay vì vẽ sai. */
export function DualStopScene({
  stopId,
  locale,
}: {
  stopId: string;
  locale: string;
}) {
  const photoKey = DUAL_PHOTO_KEYS[stopId];
  if (photoKey) return <PhotoScene assetKey={photoKey} />;
  switch (stopId) {
    case "human":
      return <HumanOutScene />;
    case "earth":
      return <EarthScene />;
    case "solar-system":
      return <SolarScene />;
    case "milky-way":
      return <MilkyWayScene locale={locale} />;
    case "galaxy-group":
      return <GalaxyGroupScene locale={locale} />;
    case "universe":
      return <UniverseScene />;
    case "palm":
      return <PalmScene />;
    case "organ":
      return <OrganScene />;
    case "cell":
      return <CellScene />;
    case "dna":
      return <DnaScene />;
    case "molecule":
      return <MoleculeScene locale={locale} />;
    case "atom":
      return <AtomScene locale={locale} />;
    case "nucleus":
      return <NucleusScene />;
    case "proton":
      return <ProtonScene />;
    case "quark-limit":
      return <QuarkLimitScene locale={locale} />;
    default:
      return null;
  }
}
