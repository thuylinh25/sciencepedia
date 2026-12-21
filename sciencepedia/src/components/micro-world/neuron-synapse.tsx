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
 * Giọng đọc gắn với nút Phát (Linh 2026-12-18: không nút đọc riêng):
 * trang mở ở trạng thái chờ, bấm Phát chạy cả hình lẫn giọng.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";

import { useLowPower } from "@/lib/hooks/use-low-power";
import { STAGE_CAMERAS, stageOf, type Vec3 } from "@/lib/synapse-sim";
import {
  SynapseNarration,
  type NarrationAudio,
  type NarrationStatus,
  type NarrationSynth,
  type NarrationUtterance,
} from "@/lib/synapse-narration";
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

// 6 giây/giai đoạn ở 1×; nếu giọng đọc caption chưa xong, vòng lặp
// giữ ở cuối giai đoạn chờ đọc hết mới sang giai đoạn kế (không cắt
// câu giữa chừng như nhịp 3,6 giây trước đây).
const DUR = 30000;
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
  const [reducedMotion, setReducedMotion] = useState(false);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<NarrationStatus>("ok");
  const stateRef = useRef({ progress: 0, playing: false, speed: 1 });
  const progressRef = useRef(0);
  const stageRef = useRef(0);
  const lastInteractRef = useRef(0);
  const nonceRef = useRef(0);
  // Đọc đúng caption đang hiện bằng giọng trình duyệt, gắn thẳng vào
  // vòng đời Phát/Tạm dừng — không nút đọc riêng (Linh 2026-12-18).
  // Bấm Phát: đọc tiêu đề + chú thích của giai đoạn hiện tại; hoạt
  // hình giữ cuối giai đoạn chờ đọc xong mới chuyển; Tạm dừng/kéo
  // thanh/bước tay: cắt giọng. Phát lại đọc lại từ đầu giai đoạn.
  const narrationRef = useRef<SynapseNarration | null>(null);
  const narration = useCallback(() => {
    if (!narrationRef.current) {
      const synth =
        typeof window !== "undefined" && "speechSynthesis" in window
          ? (window.speechSynthesis as unknown as NarrationSynth)
          : null;
      narrationRef.current = new SynapseNarration({
        synth,
        createAudio: (url) => new Audio(url) as unknown as NarrationAudio,
        onStatus: setVoiceStatus,
        createUtterance: (text) =>
          new SpeechSynthesisUtterance(text) as unknown as NarrationUtterance,
      });
    }
    return narrationRef.current;
  }, []);
  const speakStage = useCallback(
    (stageIndex: number) => {
      if (!stateRef.current.playing) return;
      void narration().speakStage(
        stageIndex,
        t(`stage${stageIndex + 1}Title`),
        t(`stage${stageIndex + 1}Body`),
        locale === "vi" ? "vi" : "en",
        stateRef.current.speed,
      );
    },
    [locale, narration, t],
  );
  const stopNarration = useCallback(() => {
    narrationRef.current?.stop();
  }, []);
  useEffect(() => stopNarration, [stopNarration]);

  const flyTo = useCallback((position: Vec3, target: Vec3) => {
    nonceRef.current += 1;
    setCameraCommand({ position, target, nonce: nonceRef.current });
  }, []);

  // Không tự phát: chờ người xem bấm Phát để hình và giọng cùng bắt
  // đầu (giọng trình duyệt cũng cần cử chỉ người dùng). UI chỉ cập nhật
  // ~15 lần/giây (thanh kéo + thẻ giai đoạn), cảnh đọc progressRef
  // mỗi khung nên chuyển động vẫn mượt mà không re-render liên tục.
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReducedMotion(reduced);
    let raf = 0;
    let last = performance.now();
    let lastUi = 0;
    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      const s = stateRef.current;
      if (s.playing) {
        let next = s.progress + (dt * s.speed) / DUR;
        // Giọng đọc caption chưa xong thì giữ ở cuối giai đoạn, không
        // sang giai đoạn mới cắt câu giữa chừng.
        const boundary = (stageOf(s.progress) + 1) / 5;
        if (narrationRef.current?.isSpeaking() && next >= boundary) {
          next = boundary - 0.0005;
        }
        s.progress = next % 1;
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
    (value: number, pause = true, frameStage = false) => {
      stateRef.current.progress = value;
      progressRef.current = value;
      stageRef.current = stageOf(value);
      if (pause) {
        stateRef.current.playing = false;
        setPlaying(false);
      }
      setProgress(value);
      // Kéo thanh/bước tay: cắt câu đang đọc, không tự đọc giai đoạn
      // mới — giọng chỉ đi cùng trạng thái Phát.
      stopNarration();
      if (frameStage) {
        const cam = STAGE_CAMERAS[stageOf(value)];
        flyTo(cam.position, cam.target);
      }
    },
    [flyTo, stopNarration],
  );

  const togglePlay = () => {
    const next = !stateRef.current.playing;
    stateRef.current.playing = next;
    setPlaying(next);
    if (next) {
      // Trong cử chỉ bấm: gỡ paused của Chrome + hâm nóng giọng.
      narration().resume();
      speakStage(stageOf(stateRef.current.progress));
    }
    else stopNarration();
  };
  const nextStep = () =>
    seek(((Math.floor(progress * 5) + 1) % 5) / 5 + 0.001, true, true);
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
          className="relative h-[min(72svh,600px)] min-h-[380px] w-full touch-none"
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
              showLabels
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
        <div className={`pointer-events-none absolute bottom-3 left-3 z-10 max-w-[min(430px,calc(100%-1.5rem))] ${selected ? "max-sm:hidden" : ""} rounded-xl border border-[#2a3a6e] bg-[rgba(8,12,28,.82)] px-3.5 py-2.5 backdrop-blur-sm`}>
          <b className="text-base text-[#ffd94d]">{t(`stage${stage + 1}Title`)}</b>
          <p className="mt-0.5 hidden text-sm leading-normal text-[#dbe3f7] sm:block">
            {t(`stage${stage + 1}Body`)}
          </p>
        </div>
        <p aria-live="polite" className="sr-only">
          {t(`stage${stage + 1}Title`)}
        </p>

        {/* Panel cấu trúc đang chọn. */}
        {selected && (
          <div className="absolute right-3 bottom-3 z-10 max-h-[38%] max-w-[min(400px,calc(100%-1.5rem))] overflow-y-auto rounded-xl sm:max-h-none border border-[#ffd94d]/50 bg-[rgba(10,14,34,.88)] px-4 py-3 backdrop-blur-sm">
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

      {/* Chọn cấu trúc bằng bàn phím: ẩn khỏi giao diện thường
          (Linh 2026-12-18 bỏ hàng chip), chỉ hiện khi focus bằng
          phím Tab để người dùng bàn phím vẫn mở được giải thích. */}
      <div
        className="sr-only focus-within:not-sr-only focus-within:mt-3 focus-within:flex focus-within:flex-wrap focus-within:gap-2"
        role="group"
        aria-label={t("title")}
      >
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
      {voiceStatus !== "ok" && (
        <p role="status" className="mt-2 text-sm text-[#ffd94d]">
          {voiceStatus === "fallback-voice"
            ? t("voiceFallback")
            : t("voiceUnavailable")}
        </p>
      )}

    </section>
  );
}
