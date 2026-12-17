"use client";

/**
 * Hoạt hình tương tác "Hai nơron giao tiếp qua synapse" trên trang
 * nơron — mockup Linh duyệt 2026-12-17 (bản nét: nhãn lớn, khung
 * cắt gần khe, nét đậm). SVG chạy vòng 14 giây qua 5 giai đoạn:
 * xung điện dọc sợi trục → túi chứa hợp nhất → chất dẫn truyền qua
 * khe → gắn thụ thể → xung mới lan khắp cơ thể. Điều khiển
 * phát/tạm dừng, bước tiếp, thanh kéo, tốc độ; thẻ 5 bước bấm nhảy
 * tới từng giai đoạn. Giảm chuyển động: đứng yên, xem bằng nút bước.
 * Nhãn/chú thích song ngữ qua namespace `microWorld.synapse`.
 */

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

const DUR = 14000;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
const ease = (x: number) => x * x * (3 - 2 * x);

const VES: Array<[number, number]> = [
  [0.42, 0.3], [0.5, 0.22], [0.46, 0.42], [0.54, 0.36],
  [0.4, 0.52], [0.52, 0.52], [0.47, 0.64], [0.55, 0.62],
];
const RECEPTOR_Y = [180, 222, 264, 306];
const NT = Array.from({ length: 26 }, (_, i) => ({
  d: (i % 7) / 7,
  y: 190 + ((i * 37) % 130),
}));
const BODY_NODES: Array<[number, number]> = [
  [876, 80], [866, 130], [888, 150], [858, 200], [896, 215], [870, 250], [884, 262],
];

export function NeuronSynapse() {
  const t = useTranslations("microWorld.synapse");
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const stateRef = useRef({ progress: 0, playing: false, speed: 1 });

  // Tự phát trừ khi người dùng bật giảm chuyển động.
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      stateRef.current.playing = true;
      setPlaying(true);
    }
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      const s = stateRef.current;
      if (s.playing) {
        s.progress = (s.progress + (dt * s.speed) / DUR) % 1;
        setProgress(s.progress);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const seek = (value: number, pause = true) => {
    stateRef.current.progress = value;
    if (pause) {
      stateRef.current.playing = false;
      setPlaying(false);
    }
    setProgress(value);
  };
  const togglePlay = () => {
    stateRef.current.playing = !stateRef.current.playing;
    setPlaying(stateRef.current.playing);
  };
  const nextStep = () => seek(((Math.floor(progress * 5) + 1) % 5) / 5 + 0.001);
  const chooseSpeed = (value: number) => {
    stateRef.current.speed = value;
    setSpeed(value);
  };

  const stage = Math.min(4, Math.floor(progress * 5));
  const p1 = ease(seg(progress, 0, 0.2));
  const p5 = ease(seg(progress, 0.82, 1));

  return (
    <section
      aria-label={t("title")}
      className="mt-10 rounded-[20px] border border-[#24335f] bg-gradient-to-b from-[#0d1430] to-[#0a1026] p-5 text-[#e8ecf6] sm:p-[22px]"
    >
      <h2 className="text-[22px] font-bold">{t("title")}</h2>
      <p className="mb-4 mt-1.5 max-w-[820px] leading-relaxed text-[#aab4cf]">{t("lead")}</p>

      <div className="relative overflow-hidden rounded-2xl border border-[#1e2a4d] bg-[#080d1e]">
        <div className="border-b border-[#2a3a6e] bg-[rgba(8,12,28,.82)] px-3.5 py-2.5 backdrop-blur-sm sm:absolute sm:left-3.5 sm:top-3 sm:z-10 sm:max-w-[430px] sm:rounded-xl sm:border">
          <b className="text-base text-[#ffd94d]">{t(`stage${stage + 1}Title`)}</b>
          <p className="mt-0.5 text-[14.5px] leading-normal text-[#dbe3f7]">
            {t(`stage${stage + 1}Body`)}
          </p>
        </div>
        <p aria-live="polite" className="sr-only">
          {t(`stage${stage + 1}Title`)}
        </p>

        <svg
          viewBox="0 34 1000 398"
          role="img"
          aria-label={t("svgLabel")}
          className="block h-auto w-full [shape-rendering:geometricPrecision] [text-rendering:optimizeLegibility] [&_text]:font-[650] [&_text]:[paint-order:stroke] [&_text]:[stroke-linejoin:round] [&_text]:[stroke-width:4px] [&_text]:[stroke:#080d1e] max-sm:[&_text]:text-[21px] max-sm:[&_text]:[stroke-width:5px]"
        >
          <defs>
            <radialGradient id="synapse-glow">
              <stop offset="0%" stopColor="#ffe98a" />
              <stop offset="100%" stopColor="#ffe98a" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Bản đồ cơ thể (giai đoạn 5) */}
          <g opacity={seg(progress, 0.8, 0.92)}>
            <path
              d="M858 60 q14-26 34 0 q6 40-4 78 l10 96 q2 30-14 30 l-8-70 -8 70 q-16 0-14-30 l10-96 q-10-38-6-78z"
              fill="#101a3d"
              stroke="#2c3d78"
            />
            <g fill="#ffd94d">
              {BODY_NODES.map(([x, y], i) => (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r="6.5"
                  stroke="#7a5b00"
                  strokeWidth="1.5"
                  opacity={seg(progress, 0.84 + i * 0.02, 0.9 + i * 0.02)}
                />
              ))}
            </g>
            <text x="876" y="292" fill="#8b96b8" fontSize="16" textAnchor="middle">
              {t("bodyLabel")}
            </text>
          </g>

          {/* Sợi trục trước synapse */}
          <path d="M-10 150 C 180 150, 300 170, 408 205" fill="none" stroke="#8f3a63" strokeWidth="38" strokeLinecap="round" />
          <path d="M-10 150 C 180 150, 300 170, 408 205" fill="none" stroke="#e58bb1" strokeWidth="32" strokeLinecap="round" />
          <path d="M-10 150 C 180 150, 300 170, 408 205" fill="none" stroke="#f3b8d0" strokeWidth="20" strokeLinecap="round" opacity=".55" />
          <g fill="#f6d365" stroke="#9a7414" strokeWidth="3">
            <rect x="60" y="128" width="52" height="46" rx="20" transform="rotate(2 86 151)" />
            <rect x="150" y="132" width="52" height="46" rx="20" transform="rotate(4 176 155)" />
            <rect x="240" y="142" width="52" height="46" rx="20" transform="rotate(7 266 165)" />
          </g>

          {/* Đầu tận cùng + túi chứa */}
          <ellipse cx="470" cy="230" rx="86" ry="92" fill="#e58bb1" stroke="#8f3a63" strokeWidth="4" />
          <ellipse cx="470" cy="230" rx="72" ry="78" fill="#f0a8c4" />
          {VES.map(([x, y], i) => {
            const p = ease(seg(progress, 0.2 + i * 0.012, 0.4));
            const dx = p * (90 - (i % 3) * 14);
            const dy = p * ((230 - y * 460) * 0.55);
            return (
              <g
                key={i}
                transform={`translate(${dx} ${dy})`}
                opacity={1 - seg(progress, 0.36, 0.44) * 0.85}
              >
                <circle cx={x * 1000} cy={y * 460} r="18" fill="#ffffff" stroke="#a63d6e" strokeWidth="3.5" />
                <circle cx={x * 1000 - 5} cy={y * 460 - 4} r="4.6" fill="#12a150" stroke="#063d1e" />
                <circle cx={x * 1000 + 5} cy={y * 460 + 3} r="4.6" fill="#12a150" stroke="#063d1e" />
                <circle cx={x * 1000} cy={y * 460 + 7} r="4.6" fill="#12a150" stroke="#063d1e" />
              </g>
            );
          })}

          {/* Khe synapse */}
          <rect x="556" y="120" width="26" height="220" fill="#0e2a4a" opacity=".9" />
          <line x1="556" y1="120" x2="556" y2="340" stroke="#7fb2e5" strokeWidth="2.5" />
          <line x1="582" y1="120" x2="582" y2="340" stroke="#7fb2e5" strokeWidth="2.5" />

          {/* Đuôi gai nơron kế tiếp + thụ thể */}
          <path d="M1010 300 C 860 300, 720 285, 640 262" fill="none" stroke="#2c5a8f" strokeWidth="45" strokeLinecap="round" />
          <path d="M1010 300 C 860 300, 720 285, 640 262" fill="none" stroke="#7fb2e5" strokeWidth="38" strokeLinecap="round" />
          <ellipse cx="618" cy="258" rx="42" ry="104" fill="#7fb2e5" stroke="#2c5a8f" strokeWidth="4" />
          <ellipse cx="612" cy="258" rx="30" ry="90" fill="#a8cdf0" />
          <g stroke="#ffd94d" strokeWidth="8" strokeLinecap="round">
            {RECEPTOR_Y.map((y) => (
              <path key={y} d={`M592 ${y} l-14 -10 M592 ${y} l-14 10`} />
            ))}
          </g>

          {/* Chất dẫn truyền thần kinh */}
          <g fill="#4dff88" stroke="#063d1e" strokeWidth="1.6">
            {NT.map((sd, i) => {
              const p = ease(seg(progress, 0.4 + sd.d * 0.08, 0.62 + sd.d * 0.06));
              const q = ease(seg(progress, 0.62 + sd.d * 0.05, 0.8));
              const x = 545 + p * 30 + q * 8;
              const y =
                sd.y + Math.sin(p * 6 + i) * 8 * (1 - q) + (RECEPTOR_Y[i % 4] - sd.y) * q;
              return (
                <circle
                  key={i}
                  r="6.5"
                  cx={x}
                  cy={y}
                  opacity={progress < 0.4 ? 0 : 1 - seg(progress, 0.86, 0.95)}
                />
              );
            })}
          </g>

          {/* Vệt sáng xung điện */}
          <circle cx={-10 + p1 * 460} cy={150 + p1 * 75} r="46" fill="url(#synapse-glow)" opacity={progress < 0.22 ? 0.95 : 0} />
          <circle cx={640 + p5 * 370} cy={262 + p5 * 38} r="46" fill="url(#synapse-glow)" opacity={progress > 0.8 ? 0.95 : 0} />

          <g fontSize="18" fill="#eef2ff">
            <text x="70" y="105">{t("axonLabel")}</text>
            <text x="408" y="105">{t("boutonLabel")}</text>
            <text x="398" y="392">{t("cleftLabel")}</text>
            <text x="716" y="392">{t("postLabel")}</text>
            <text x="640" y="150" fill="#ffd94d">{t("receptorLabel")}</text>
          </g>
        </svg>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={togglePlay}
          aria-pressed={playing}
          className="min-h-11 rounded-full border border-[#f5c518] bg-[#f5c518] px-[18px] py-2.5 text-sm font-bold text-[#141414]"
        >
          {playing ? `⏸ ${t("pause")}` : `▶ ${t("play")}`}
        </button>
        <button
          type="button"
          onClick={nextStep}
          className="min-h-11 rounded-full border border-[#2c3d78] bg-[#16224a] px-[18px] py-2.5 text-sm text-[#e8ecf6]"
        >
          {t("nextStep")} →
        </button>
        <input
          type="range"
          min={0}
          max={1000}
          value={Math.round(progress * 1000)}
          onChange={(e) => seek(Number(e.target.value) / 1000)}
          aria-label={t("scrubLabel")}
          className="h-11 min-w-[140px] flex-1 accent-[#f5c518]"
        />
        {[0.5, 1, 2].map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => chooseSpeed(value)}
            aria-pressed={speed === value}
            className={`min-h-11 rounded-full border px-[18px] py-2.5 text-sm text-[#e8ecf6] ${
              speed === value
                ? "border-[#ffd94d] bg-[#2c3d78]"
                : "border-[#2c3d78] bg-[#16224a]"
            }`}
          >
            {value}×
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-5">
        {[0, 1, 2, 3, 4].map((i) => (
          <button
            key={i}
            type="button"
            onClick={() => seek(i / 5 + 0.001)}
            aria-current={stage === i ? "step" : undefined}
            className={`min-h-11 rounded-xl border p-3 text-left text-[13px] leading-[1.45] text-[#c6cfe6] ${
              stage === i ? "border-[#ffd94d] bg-[#141d42]" : "border-[#22315f] bg-[#0b1229]"
            }`}
          >
            <b className="mb-[3px] block text-[13.5px] text-white">{t(`stage${i + 1}Title`)}</b>
            {t(`stage${i + 1}Body`)}
          </button>
        ))}
      </div>

      <p className="mt-4 border-t border-[#1e2a4d] pt-3 text-[13px] leading-relaxed text-[#8b96b8]">
        {t("note")}
      </p>
    </section>
  );
}
