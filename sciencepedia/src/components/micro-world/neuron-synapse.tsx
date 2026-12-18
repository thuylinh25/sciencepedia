"use client";

/**
 * "Hai nơron giao tiếp qua synapse" trên trang nơron — bản 3D nhập
 * vai (brief Linh 2026-12-18) thay hoạt hình SVG phẳng trước đây.
 * Giữ nguyên luồng học 5 giai đoạn, điều khiển phát/tạm dừng, bước
 * tiếp, thanh kéo, tốc độ và thẻ 5 bước; thêm camera bay theo giai
 * đoạn, chọn cấu trúc để xem giải thích, đặt lại góc nhìn, bật/tắt
 * nhãn. Cảnh three.js nạp động (chunk riêng, ssr: false) trong
 * `synapse-scene.tsx`; toán mô phỏng ở `lib/synapse-sim.ts`.
 * Giảm chuyển động: đứng yên, xem bằng nút bước, camera nhảy thẳng.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";

import { useLowPower } from "@/lib/hooks/use-low-power";
import { HOME_CAMERA, STAGE_CAMERAS, stageOf, type Vec3 } from "@/lib/synapse-sim";
import { ContextLostGuard, WebGLGate } from "@/components/tools/shell-kit";
import type {
  CameraCommand,
  SynapseStructure,
} from "@/components/micro-world/synapse-scene";

const SynapseScene = dynamic(
  () =>
    import("@/components/micro-world/synapse-scene").then(
      (mod) => mod.SynapseScene,
    ),
  { ssr: false },
);

const DUR = 18000;
const STRUCTURES: SynapseStructure[] = [
  "axon",
  "bouton",
  "vesicle",
  "cleft",
  "receptor",
  "spine",
];
const STRUCTURE_CAMERAS: Record<SynapseStructure, { position: Vec3; target: Vec3 }> = {
  axon: { position: [-6.5, 3.6, 10], target: [-5.2, 1.6, -0.6] },
  bouton: { position: [1.6, 2.4, 9], target: [-2.2, 0.3, 0] },
  vesicle: { position: [0.8, 1.8, 7.2], target: [-1.8, 0.2, 0] },
  cleft: { position: [0.4, 1.2, 6.8], target: [0, 0, 0] },
  receptor: { position: [2.6, 1.5, 7.4], target: [0.8, -0.1, 0] },
  spine: { position: [3.6, 2.2, 9.6], target: [2.2, -0.3, 0] },
};
const STRUCTURE_KEYS: Record<SynapseStructure, string> = {
  axon: "Axon",
  bouton: "Bouton",
  vesicle: "Vesicle",
  cleft: "Cleft",
  receptor: "Receptor",
  spine: "Spine",
};

export function NeuronSynapse() {
  const locale = useLocale();
  const t = useTranslations("microWorld.synapse");
  const tMicro = useTranslations("microWorld");
  const lowPower = useLowPower();
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selected, setSelected] = useState<SynapseStructure | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const stateRef = useRef({ progress: 0, playing: false, speed: 1 });
  const progressRef = useRef(0);
  const stageRef = useRef(0);
  const lastInteractRef = useRef(0);
  const nonceRef = useRef(0);
  // Đọc giải thích bằng giọng trình duyệt (speechSynthesis): chỉ bắt
  // đầu sau khi người xem tự bấm Phát (cử chỉ người dùng), đọc câu
  // dẫn ngắn của từng giai đoạn, sang giai đoạn mới thì cắt câu cũ
  // để luôn khớp hình. Tắt tiếng bằng nút riêng.
  const [narration, setNarration] = useState(true);
  const narrationRef = useRef({ enabled: true, started: false, stage: -1 });
  const speakStage = useCallback(
    (stageIndex: number) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      const n = narrationRef.current;
      if (!n.enabled || !n.started) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(t(`narration${stageIndex + 1}`));
      utter.lang = locale === "vi" ? "vi-VN" : "en-US";
      const voice = window.speechSynthesis
        .getVoices()
        .find((v) => v.lang.toLowerCase().startsWith(locale));
      if (voice) utter.voice = voice;
      utter.rate = Math.min(1.6, Math.max(0.8, stateRef.current.speed));
      n.stage = stageIndex;
      window.speechSynthesis.speak(utter);
    },
    [locale, t],
  );
  const stopNarration = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    narrationRef.current.stage = -1;
  }, []);
  useEffect(() => stopNarration, [stopNarration]);

  const flyTo = useCallback((position: Vec3, target: Vec3) => {
    nonceRef.current += 1;
    setCameraCommand({ position, target, nonce: nonceRef.current });
  }, []);

  // Tự phát trừ khi người dùng bật giảm chuyển động. UI chỉ cập nhật
  // ~15 lần/giây (thanh kéo + thẻ giai đoạn), cảnh đọc progressRef
  // mỗi khung nên chuyển động vẫn mượt mà không re-render liên tục.
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReducedMotion(reduced);
    if (!reduced) {
      stateRef.current.playing = true;
      setPlaying(true);
    }
    let raf = 0;
    let last = performance.now();
    let lastUi = 0;
    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      const s = stateRef.current;
      if (s.playing) {
        s.progress = (s.progress + (dt * s.speed) / DUR) % 1;
        progressRef.current = s.progress;
        const stage = stageOf(s.progress);
        if (stage !== stageRef.current) {
          stageRef.current = stage;
          speakStage(stage);
          setProgress(s.progress);
          // Camera bay theo giai đoạn, trừ khi người xem vừa tự kéo
          // xoay — quyền điều khiển của họ luôn thắng.
          if (now - lastInteractRef.current > 6000) {
            const cam = STAGE_CAMERAS[stage];
            flyTo(cam.position, cam.target);
          }
        } else if (now - lastUi > 66) {
          lastUi = now;
          setProgress(s.progress);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [flyTo, speakStage]);

  const seek = useCallback(
    (value: number, pause = true, frameStage = false, readStage = false) => {
      stateRef.current.progress = value;
      progressRef.current = value;
      stageRef.current = stageOf(value);
      if (pause) {
        stateRef.current.playing = false;
        setPlaying(false);
      }
      setProgress(value);
      // Kéo thanh/bấm thẻ: cắt câu đang đọc; chỉ đọc giai đoạn mới
      // khi người xem chủ động bấm bước/thẻ (readStage).
      stopNarration();
      if (readStage) {
        narrationRef.current.started = true;
        speakStage(stageOf(value));
      }
      if (frameStage) {
        const cam = STAGE_CAMERAS[stageOf(value)];
        flyTo(cam.position, cam.target);
      }
    },
    [flyTo, speakStage, stopNarration],
  );

  const togglePlay = () => {
    const next = !stateRef.current.playing;
    stateRef.current.playing = next;
    setPlaying(next);
    narrationRef.current.started = true;
    if (next) speakStage(stageOf(stateRef.current.progress));
    else stopNarration();
  };
  const toggleNarration = () => {
    const next = !narration;
    setNarration(next);
    narrationRef.current.enabled = next;
    if (!next) stopNarration();
    else if (stateRef.current.playing) {
      narrationRef.current.started = true;
      speakStage(stageOf(stateRef.current.progress));
    }
  };
  const nextStep = () =>
    seek(((Math.floor(progress * 5) + 1) % 5) / 5 + 0.001, true, true, true);
  const chooseSpeed = (value: number) => {
    stateRef.current.speed = value;
    setSpeed(value);
    if (stateRef.current.playing) speakStage(stageOf(stateRef.current.progress));
  };
  const selectStructure = useCallback(
    (s: SynapseStructure | null) => {
      setSelected(s);
      if (s) {
        const cam = STRUCTURE_CAMERAS[s];
        flyTo(cam.position, cam.target);
      }
    },
    [flyTo],
  );

  const stage = stageOf(progress);

  return (
    <section
      aria-label={t("title")}
      className="mt-10 rounded-[20px] border border-[#24335f] bg-gradient-to-b from-[#0d1430] to-[#0a1026] p-5 text-[#e8ecf6] sm:p-[22px]"
    >
      <h2 className="text-[1.375rem] font-bold">{t("title")}</h2>
      <p className="mb-4 mt-1.5 max-w-[820px] leading-relaxed text-[#aab4cf]">{t("lead")}</p>

      <div
        className="relative overflow-hidden rounded-2xl border border-[#1e2a4d] bg-[#060a18]"
        onPointerDown={() => {
          lastInteractRef.current = performance.now();
        }}
      >
        {/* Sân khấu 3D: cao theo viewport, không tràn ngang mobile. */}
        <div
          className="relative h-[min(68svh,560px)] min-h-[380px] w-full touch-none"
          role="img"
          aria-label={t("svgLabel")}
        >
          <WebGLGate unsupportedLabel={tMicro("webglUnsupported")}>
            <ContextLostGuard>
            <SynapseScene
              progressRef={progressRef}
              stage={stage}
              selected={selected}
              onSelect={selectStructure}
              labels={{
                axon: t("axonLabel"),
                bouton: t("boutonLabel"),
                cleft: t("cleftLabel"),
                receptor: t("receptorLabel"),
                spine: t("postLabel"),
              }}
              showLabels={showLabels}
              lowPower={lowPower}
              reducedMotion={reducedMotion}
              cameraCommand={cameraCommand}
            />
            </ContextLostGuard>
          </WebGLGate>
          {/* Vignette điện ảnh, không chặn tương tác. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at center, transparent 55%, rgba(3,5,14,0.55) 100%)",
            }}
          />
        </div>

        {/* Thẻ giai đoạn nổi (desktop) / dưới sân khấu (mobile hẹp vẫn đọc được). */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 max-w-[min(430px,calc(100%-1.5rem))] rounded-xl border border-[#2a3a6e] bg-[rgba(8,12,28,.82)] px-3.5 py-2.5 backdrop-blur-sm">
          <b className="text-base text-[#ffd94d]">{t(`stage${stage + 1}Title`)}</b>
          <p className="mt-0.5 hidden text-sm leading-normal text-[#dbe3f7] sm:block">
            {t(`stage${stage + 1}Body`)}
          </p>
        </div>
        <p aria-live="polite" className="sr-only">
          {t(`stage${stage + 1}Title`)}
        </p>

        {/* Điều khiển góc nhìn nổi góc phải. */}
        <div className="absolute right-3 top-3 z-10 flex gap-2">
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            aria-pressed={showLabels}
            className={`min-h-11 rounded-full border px-4 py-2 text-sm backdrop-blur-sm ${
              showLabels
                ? "border-[#ffd94d] bg-[#2c3d78]/85 text-white"
                : "border-[#2c3d78] bg-[#0a1026]/75 text-[#c6cfe6]"
            }`}
          >
            {t("labelsToggle")}
          </button>
          <button
            type="button"
            onClick={() => flyTo(HOME_CAMERA.position, HOME_CAMERA.target)}
            className="min-h-11 rounded-full border border-[#2c3d78] bg-[#0a1026]/75 px-4 py-2 text-sm text-[#c6cfe6] backdrop-blur-sm"
          >
            {t("resetView")}
          </button>
        </div>

        {/* Panel cấu trúc đang chọn. */}
        {selected && (
          <div className="absolute bottom-3 right-3 z-10 max-w-[min(400px,calc(100%-1.5rem))] rounded-xl border border-[#ffd94d]/50 bg-[rgba(10,14,34,.88)] px-4 py-3 backdrop-blur-sm">
            <div className="flex items-start justify-between gap-3">
              <b className="text-base text-[#ffd94d]">
                {t(`structure${STRUCTURE_KEYS[selected]}Name`)}
              </b>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label={t("close")}
                className="-mr-1 -mt-1 grid min-h-11 min-w-11 place-items-center rounded-full text-lg text-[#c6cfe6]"
              >
                ×
              </button>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-[#dbe3f7]">
              {t(`structure${STRUCTURE_KEYS[selected]}Body`)}
            </p>
          </div>
        )}
      </div>

      <p className="mt-2.5 text-sm text-[#8b96b8]">{t("hint")}</p>

      {/* Chip chọn cấu trúc — đường vào bằng bàn phím/chạm thay cho bấm 3D. */}
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t("hint")}>
        {STRUCTURES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => selectStructure(selected === s ? null : s)}
            aria-pressed={selected === s}
            className={`min-h-11 rounded-full border px-4 py-2 text-sm ${
              selected === s
                ? "border-[#ffd94d] bg-[#2c3d78] text-white"
                : "border-[#2c3d78] bg-[#16224a] text-[#e8ecf6]"
            }`}
          >
            {t(`structure${STRUCTURE_KEYS[s]}Name`)}
          </button>
        ))}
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
          onClick={toggleNarration}
          aria-pressed={narration}
          className={`min-h-11 rounded-full border px-[18px] py-2.5 text-sm ${
            narration
              ? "border-[#ffd94d] bg-[#2c3d78] text-white"
              : "border-[#2c3d78] bg-[#16224a] text-[#c6cfe6]"
          }`}
        >
          {narration ? "🔊" : "🔇"} {t("narrationToggle")}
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

      <p className="mt-4 border-t border-[#1e2a4d] pt-3 text-panel leading-relaxed text-[#8b96b8]">
        {t("note")}
      </p>
    </section>
  );
}
