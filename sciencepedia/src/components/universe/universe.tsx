"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  SlidersHorizontal,
  Tags,
  X,
} from "lucide-react";

import {
  COSMIC_LANDMARKS,
  DISTANCE_UNITS,
  formatDistance,
  NODE_TIERS,
  SCALE_STEPS,
  UNIVERSE_FACTS,
  UNIVERSE_SCALES,
} from "@/lib/universe-data";
import { cn } from "@/lib/utils";
import {
  GlassPill,
  HideUiButton,
  PillButton,
  PillDivider,
  RestoreUiButton,
  useImmersiveChrome,
} from "@/components/immersive/immersive-chrome";
import { InfoSheet } from "@/components/tools/info-sheet";
import { ObjectListboxPanel } from "@/components/tools/object-listbox";
import { Button } from "@/components/ui/button";
import { useWebGLSupport } from "@/components/tools/shell-kit";
import { Link } from "@/i18n/navigation";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import type { DistanceUnit } from "@/lib/universe-data";
import {
  IDLE_JOURNEY,
  UNIVERSE_JOURNEY_STOPS,
  journeyReducer,
  type UniverseJourneyAction,
} from "@/lib/universe-journey";
import { Label } from "@/components/ui/label";
import type { UniverseSettings } from "@/components/universe/universe-scene";

const UniverseScene = dynamic(
  () =>
    import("@/components/universe/universe-scene").then(
      (mod) => mod.UniverseScene,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-full w-full place-items-center bg-[#02030a]">
        <span className="flex items-center gap-3 text-sm text-white/70">
          <Loader2 className="size-4 animate-spin" />
          Đang tải mô hình 3D…
        </span>
      </div>
    ),
  },
);

export function Universe() {
  const t = useTranslations("universe");
  const tSolar = useTranslations("solar");
  const tZoom = useTranslations("zoom");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  /* Cổng WebGL lấy từ shell kit (trước đây trang tự chép hàm kiểm tra
   * riêng). Khối báo lỗi bên dưới vẫn là của riêng trang vì nó THAY cả
   * bố cục (trang rút còn một thẻ báo lỗi, không còn sân khấu lẫn thanh
   * điều khiển), khác trường hợp sân khấu vẫn đứng và chỉ cảnh bị thay
   * của `WebGLGate`. Hệ Mặt Trời cũng giữ khối báo lỗi riêng theo đúng
   * cách này (cùng lấy `useWebGLSupport` từ shell kit). */
  const webgl = useWebGLSupport();
  /**
   * Mô hình LUÔN mở ra ở trạng thái đang chạy, kể cả khi người dùng bật
   * `prefers-reduced-motion`. Quyết định của chủ sản phẩm, ghi lại vì nó đi
   * ngược mặc định của web.
   *
   * Lập luận: trang này có nút tạm dừng ngay trên thanh điều khiển, nên người
   * cần dừng vẫn dừng được bằng một cú bấm. Bản trước mở ra ở trạng thái dừng
   * để tôn trọng thiết lập, nhưng như thế người chủ động vào xem một mô hình
   * động lại gặp một mô hình đứng yên, và không có gì nói cho họ biết vì sao.
   *
   * Đánh đổi đã chấp nhận: người bật giảm chuyển động phải tự bấm dừng. Muốn
   * lùi lại thì đặt `playing` thành `!useReducedMotion()`.
   */

  const [settings, setSettings] = useState<UniverseSettings>({
    playing: true,
    speed: 1,
    showFilaments: true,
    scientific: false,
    showScales: false,
    showLabels: true,
    distance: SCALE_STEPS[4].distance,
  });
  const [scaleIndex, setScaleIndex] = useState(4);
  const [unit, setUnit] = useState<DistanceUnit>("mly");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected =
    COSMIC_LANDMARKS.find((item) => item.id === selectedId) ?? null;
  const [sceneKey, setSceneKey] = useState(0);
  /* Mẫu "pill kính + ẩn giao diện" (Linh duyệt 2026-12-14): điều
   * khiển chính (chạy/dừng, nhãn, đặt lại) gom vào pill kính nổi đáy
   * sân khấu; thanh dưới sân khấu còn tốc độ + công tắc phụ, thẻ tỉ
   * lệ và số liệu ở dưới là nội dung đọc nên không mờ theo. */
  const chrome = useImmersiveChrome();
  /* Công tắc phụ gập sau nút tuỳ chọn dưới `sm` (mẫu thanh kính Hệ
   * Mặt Trời): thanh nổi đáy sân khấu chứa cả điều khiển chính lẫn
   * tốc độ + công tắc. Mặc định đóng như Hệ Mặt Trời. */
  const [optionsOpen, setOptionsOpen] = useState(false);

  /* Toàn màn hình thật trên khung sân khấu — đúng cơ chế Hệ Mặt
   * Trời/bầu trời đêm; trạng thái lấy từ sự kiện `fullscreenchange`
   * vì Esc của trình duyệt cũng đổi được nó. */
  const frameRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void frameRef.current?.requestFullscreen?.();
    }
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const update = <K extends keyof UniverseSettings>(
    key: K,
    value: UniverseSettings[K],
  ) => setSettings((previous) => ({ ...previous, [key]: value }));

  /* Chuyến du hành qua vũ trụ (Linh yêu cầu 2026-12-14, giống trang
   * Ngân Hà): máy trạng thái thuần ở `@/lib/universe-journey`, rig
   * camera trong scene. Trong lúc bay mạng vũ trụ đứng yên (mốc đích
   * không tự trôi), thoát/kết thúc thì khôi phục trạng thái quay và
   * camera như trước chuyến bay. */
  const [journey, dispatchJourneyRaw] = useReducer(
    (state: typeof IDLE_JOURNEY, action: UniverseJourneyAction) =>
      journeyReducer(state, action),
    IDLE_JOURNEY,
  );
  const reducedMotion = useReducedMotion() ?? false;

  const dispatchJourney = useCallback((action: UniverseJourneyAction) => {
    dispatchJourneyRaw(action);
  }, []);

  const startJourney = () => {
    setSelectedId(null);
    dispatchJourney({ type: "start", playingBefore: settings.playing });
    update("playing", false);
  };

  const endJourney = useCallback(() => {
    dispatchJourney({ type: "exit" });
  }, [dispatchJourney]);

  /* Khôi phục vòng quay khi chuyến bay kết thúc bằng bất kỳ đường nào
   * (thoát, Esc, hết chặng cuối): theo dõi cạnh active true → false. */
  const [wasJourneyActive, setWasJourneyActive] = useState(false);
  useEffect(() => {
    if (journey.active) {
      setWasJourneyActive(true);
    } else if (wasJourneyActive) {
      setWasJourneyActive(false);
      update("playing", journey.playingBefore);
    }
    // update ổn định theo render; chỉ cạnh active mới là tín hiệu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journey.active, journey.playingBefore, wasJourneyActive]);

  /* Esc thoát du hành — nhưng khi chrome đang ẩn, Esc thuộc về mẫu ẩn
   * giao diện (hiện lại trước), Esc lần hai mới thoát chuyến bay. */
  useEffect(() => {
    if (!journey.active || chrome.hidden) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") endJourney();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [journey.active, chrome.hidden, endJourney]);

  const journeyStop = journey.active
    ? UNIVERSE_JOURNEY_STOPS[journey.step]
    : null;

  /**
   * Thân thẻ mốc đang chọn (khoảng cách + ghi chú), dùng NGUYÊN VĂN ở
   * cả thẻ nổi desktop (từ lg) lẫn InfoSheet di động (dưới lg) — một
   * nội dung, hai khuôn (di trú Medium #2, kiểm toán 2026-12-09 §5/H-3).
   */
  const selectedBody = selected ? (
    <>
      {selected.distanceMly > 0 && (
        <p className="mt-1 font-mono text-xs text-white/70">
          {formatDistance(selected.distanceMly, unit, locale)}
        </p>
      )}
      <p className="mt-2 text-sm leading-relaxed text-white/75">
        {locale === "en" ? selected.noteEn : selected.note}
      </p>
    </>
  ) : null;

  /** Dòng dữ kiện chính cho nấc peek: khoảng cách là con số người xem
   * tìm đầu tiên; mốc tại gốc (0 Mly) thì dùng chính câu ghi chú. */
  const selectedPeekFact = selected
    ? selected.distanceMly > 0
      ? formatDistance(selected.distanceMly, unit, locale)
      : locale === "en"
        ? selected.noteEn
        : selected.note
    : null;

  if (webgl === false) {
    return (
      <div className="container-page py-8">
        <div className="grid h-[70vh] place-items-center rounded-2xl border border-dashed bg-muted/30 px-6 text-center">
          <p className="max-w-md text-muted-foreground">
            {tSolar("webglError")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div data-chrome-hidden={chrome.hidden || undefined}>
        {/* Sân khấu tràn viền (Linh duyệt 2026-12-14, sao chép mẫu Hệ
            Mặt Trời PR #388): sát mép trái/phải/dưới dưới header dính,
            không khung bo góc, không header chữ phía trên. Chiều cao
            trừ header (h-16, lg:h-20) và, dưới lg, trừ thanh tab cố
            định 56px + vùng an toàn để đáy sân khấu (thanh điều khiển
            nổi, InfoSheet) không chui xuống dưới thanh tab — thay cho
            khung hộp 62dvh cũ. Vào fullscreen thật thì trọn màn hình. */}
        <div
          ref={frameRef}
          className={cn(
            "relative h-[calc(100dvh-4rem-3.5rem-env(safe-area-inset-bottom))] min-h-[30rem] w-full overflow-hidden bg-[#02030a] text-slate-100 lg:h-[calc(100dvh-5rem)]",
            isFullscreen && "h-dvh min-h-0 lg:h-dvh",
          )}
        >
          {webgl === null ? (
            <div className="grid h-full place-items-center text-sm text-white/70">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : (
            <UniverseScene
              key={sceneKey}
              settings={settings}
              locale={locale}
              onSelect={setSelectedId}
              journey={{
                active: journey.active,
                step: journey.step,
                paused: journey.paused,
                reducedMotion,
                onAdvance: () => dispatchJourney({ type: "advance" }),
                onUserDrag: () => dispatchJourney({ type: "user-drag" }),
              }}
            />
          )}

          {/* Chip tiêu đề góc trên-trái: tiêu đề trang cũ thu gọn vào
            sân khấu (H1 thật là sr-only ở page), dòng hướng dẫn theo
            loại con trỏ và ẩn dưới sm như mẫu Hệ Mặt Trời. Chip KHÔNG
            mang `data-chrome` và mang luôn dòng "Dữ liệu giả lập":
            nhãn trung thực phải còn nhìn thấy cả khi ẩn giao diện và
            cả trên điện thoại (trước đây nó nằm trong thẻ mô hình bị
            ẩn dưới md và mờ theo chrome). */}
          <div className="absolute top-3 left-3 z-10 rounded-2xl border border-white/10 bg-[#0f172a]/55 px-3.5 py-2 backdrop-blur-md sm:top-4 sm:left-4 sm:px-4 sm:py-2.5">
            <p className="font-display text-base font-bold text-white sm:text-xl">
              {t("title")}
            </p>
            <p className="mt-0.5 hidden text-xs text-slate-300 [@media(pointer:fine)]:sm:block">
              {t("subtitle")}
            </p>
            <p className="mt-0.5 hidden text-xs text-slate-300 [@media(pointer:coarse)]:sm:block">
              {t("subtitleTouch")}
            </p>
            <p className="mt-1 text-xs font-medium text-amber-300">
              {t("kindSimulated")}
            </p>
          </div>

          {/* Chọn mốc vũ trụ bằng bàn phím (audit P2-6): mốc trước đây
              chỉ bấm được trên canvas. Bảng listbox hiện khi Tab tới —
              mũi tên di chuyển, Enter mở thẻ thông tin như bấm trên
              cảnh. */}
          <ObjectListboxPanel
            label={t("objectListLabel")}
            items={COSMIC_LANDMARKS.map((item) => ({
              id: item.id,
              label: locale === "en" ? item.nameEn : item.name,
            }))}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />

          {/* Nút toàn màn hình góc trên-phải — đúng công thức Hệ Mặt
            Trời (kính white/10, 44px dưới lg). */}
          <Button
            type="button"
            size="icon"
            variant="secondary"
            onClick={toggleFullscreen}
            aria-label={
              isFullscreen ? tSolar("exitFullscreen") : tSolar("fullscreen")
            }
            className="absolute top-3 right-3 z-10 bg-white/10 text-white backdrop-blur hover:bg-white/20 sm:top-4 sm:right-4"
          >
            {isFullscreen ? (
              <Minimize className="size-4" />
            ) : (
              <Maximize className="size-4" />
            )}
          </Button>

          {/* --------------------------------------------- Đây là mô hình gì
            Câu hỏi đầu tiên người xem đặt ra là "đang nhìn cái gì đây". Không
            trả lời thì mọi thứ còn lại đều vô nghĩa. Ẩn trên màn hình hẹp. */}
          {/* Trong lúc du hành thẻ lời dẫn chiếm phía trên sân khấu và tự
            mang dòng nhắc giả lập, nên thẻ chú giải nhường chỗ. */}
          {!journey.active && (
          <div
            data-chrome
            className="pointer-events-none absolute top-[8.5rem] left-4 hidden max-w-[15rem] rounded-2xl border border-white/10 bg-black/55 p-4 backdrop-blur-xl md:block"
          >
            <h2 className="font-display text-sm font-bold text-white">
              {t("modelName")}
            </h2>
            <dl className="mt-2 space-y-1 text-[11px]">
              <div className="flex justify-between gap-3">
                <dt className="text-white/70">{t("fieldRadius")}</dt>
                <dd className="font-mono text-white/85">480 Mly</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-white/70">{t("fieldKind")}</dt>
                <dd className="text-right text-white/85">
                  {t("kindSimulated")}
                </dd>
              </div>
            </dl>

            <ul className="mt-3 space-y-1 border-t border-white/10 pt-2 text-[11px]">
              {(["supercluster", "cluster", "galaxy"] as const).map((tier) => (
                <li key={tier} className="flex items-center gap-2">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: NODE_TIERS[tier].color }}
                  />
                  <span className="text-white/75">
                    {locale === "en"
                      ? NODE_TIERS[tier].labelEn
                      : NODE_TIERS[tier].label}
                  </span>
                </li>
              ))}

              {/* Sợi không phải một hạng nút nên không nằm trong NODE_TIERS,
                nhưng nó chiếm phần lớn diện tích hình — thiếu nó thì chú giải
                giải thích được các chấm mà không giải thích được cái nền. */}
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-3 shrink-0 rounded-full bg-gradient-to-r from-[#41527d] to-[#8fa6e8]" />
                <span className="text-white/75">{t("legendFilament")}</span>
              </li>

              {settings.scientific && (
                <li className="flex items-center gap-2">
                  <span className="size-2 shrink-0 rounded-full border border-slate-400/70" />
                  <span className="text-white/75">{t("legendVoid")}</span>
                </li>
              )}
            </ul>
          </div>
          )}

          {/* --------------------------------------------- Lời dẫn du hành
            Cùng khuôn thẻ của trang Ngân Hà (nổi phía trên, giữa sân
            khấu), thêm hàng điều khiển: lùi/tạm dừng/tiếp, chấm chặng,
            thoát. Dòng nhắc giả lập luôn hiện trong chuyến bay. Thẻ
            nằm dưới chip tiêu đề (chip mang nhãn giả lập không mờ
            theo ẩn giao diện nên không rút đi như trang Ngân Hà) cho
            tới lg, nơi đủ bề ngang để thẻ ra giữa. */}
          {journeyStop && (
            <div
              data-chrome
              className="absolute inset-x-4 top-[6.5rem] rounded-2xl border border-white/10 bg-black/60 p-4 backdrop-blur-xl sm:inset-x-auto sm:left-1/2 sm:w-[26rem] sm:max-w-[calc(100%-2rem)] sm:-translate-x-1/2 lg:top-4"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-[11px] text-white/70">
                  {t("tourProgress", {
                    step: journey.step + 1,
                    total: UNIVERSE_JOURNEY_STOPS.length,
                  })}
                </p>
                <button
                  type="button"
                  onClick={endJourney}
                  aria-label={t("tourExit")}
                  title={t("tourExit")}
                  className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              <h2 className="font-display text-lg font-bold text-white">
                {locale === "en" ? journeyStop.nameEn : journeyStop.name}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-white/75">
                {locale === "en" ? journeyStop.captionEn : journeyStop.caption}
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-amber-200/80">
                {t("tourSimulated")}
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => dispatchJourney({ type: "prev" })}
                    disabled={journey.step === 0}
                    aria-label={t("tourPrev")}
                    title={t("tourPrev")}
                    className="grid size-11 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70 disabled:pointer-events-none disabled:opacity-30"
                  >
                    <ChevronLeft className="size-5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatchJourney({ type: "toggle-pause" })}
                    aria-label={journey.paused ? t("tourResume") : t("tourPause")}
                    title={journey.paused ? t("tourResume") : t("tourPause")}
                    aria-pressed={journey.paused}
                    className="grid size-11 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70"
                  >
                    {journey.paused ? (
                      <Play className="size-5" aria-hidden />
                    ) : (
                      <Pause className="size-5" aria-hidden />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatchJourney({ type: "next" })}
                    aria-label={t("tourNext")}
                    title={t("tourNext")}
                    className="grid size-11 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70"
                  >
                    <ChevronRight className="size-5" aria-hidden />
                  </button>
                </div>
                <div className="flex items-center">
                  {UNIVERSE_JOURNEY_STOPS.map((stop, index) => (
                    <button
                      key={stop.id}
                      type="button"
                      onClick={() =>
                        dispatchJourney({ type: "goto", step: index })
                      }
                      aria-label={locale === "en" ? stop.nameEn : stop.name}
                      aria-current={index === journey.step || undefined}
                      className="grid h-11 w-6 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-white/70"
                    >
                      <span
                        className={cn(
                          "size-2 rounded-full transition-colors",
                          index === journey.step
                            ? "bg-amber-300"
                            : "bg-white/35 hover:bg-white/60",
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* --------------------------------------------- Mốc đang chọn
            Desktop (từ lg): thẻ nổi đáy-phải như cũ, nút đóng của nó
            giữ nguyên ở khuôn này. Dưới lg thẻ ẩn — InfoSheet ngay
            dưới đảm nhiệm, và nút "✕" ~24px của thẻ cũ biến mất cùng
            thẻ (sheet đóng bằng kéo xuống quá peek hoặc chọn rỗng,
            kiểm toán §5/§13.5). */}
          {selected && (
            <div
              data-chrome
              className="absolute inset-x-4 bottom-24 rounded-2xl border border-white/10 bg-black/65 p-4 backdrop-blur-xl max-lg:hidden sm:inset-x-auto sm:right-4 sm:max-w-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-base font-bold text-white">
                  {locale === "en" ? selected.nameEn : selected.name}
                </h3>
                {/* Vùng chạm 40px bằng lớp giả -inset-2, hình nút giữ
                  nguyên (quét mobile 2026-12-09, H-1). */}
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label={tSolar("reset")}
                  className="relative shrink-0 rounded-full p-1 text-white/60 after:absolute after:-inset-2 after:rounded-full after:content-[''] hover:bg-white/10 hover:text-white"
                >
                  ✕
                </button>
              </div>
              {selectedBody}
            </div>
          )}

          {/* Dưới lg: mốc đang chọn vào InfoSheet dùng chung — peek =
            tên + khoảng cách, expanded = thân thẻ cũ đầy đủ. */}
          <InfoSheet
            dataChrome
            open={Boolean(selected)}
            onClose={() => setSelectedId(null)}
            resetKey={selectedId}
            title={
              selected
                ? locale === "en"
                  ? selected.nameEn
                  : selected.name
                : ""
            }
            peekFact={selectedPeekFact}
            expandLabel={tCommon("expandDetails")}
            collapseLabel={tCommon("collapseDetails")}
          >
            {selectedBody}
          </InfoSheet>

          {/* Thanh kính nổi đáy sân khấu (mẫu Hệ Mặt Trời, Linh duyệt
            full-bleed 2026-12-14): điều khiển chính (chạy/dừng, nhãn,
            đặt lại, ẩn giao diện) cùng tốc độ + công tắc phụ gom vào
            MỘT thanh — thanh phụ dưới khung cũ biến mất. Dưới sm công
            tắc gập sau nút tuỳ chọn, mở thành lưới 2 cột phía trên
            hàng chính trong cùng tấm kính. Khi InfoSheet mở ở di
            động, thanh nhấc lên trên nấc peek của sheet. */}
          <GlassPill
            label={t("controlsLabel")}
            className={cn(
              "absolute right-3 bottom-3 left-3 z-20 flex flex-wrap items-center justify-center lg:flex-nowrap gap-x-1.5 gap-y-2 rounded-[1.75rem] border border-white/15 bg-[#0D1730]/70 px-3 py-2 text-white shadow-[0_14px_34px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:right-auto sm:bottom-4 sm:left-1/2 sm:max-w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:gap-x-2 sm:px-4",
              selected && "max-lg:bottom-[5.25rem]",
            )}
          >
            {/* Trong lúc du hành mạng vũ trụ phải đứng yên để mốc đích
              không trôi khỏi điểm ngắm — khoá nút quay, khôi phục khi
              chuyến bay kết thúc. */}
            <PillButton
              onClick={() => update("playing", !settings.playing)}
              disabled={journey.active}
              aria-label={settings.playing ? tSolar("pause") : tSolar("play")}
              title={settings.playing ? tSolar("pause") : tSolar("play")}
            >
              {settings.playing ? (
                <Pause className="size-4" aria-hidden />
              ) : (
                <Play className="size-4" aria-hidden />
              )}
            </PillButton>
            <PillButton
              onClick={() => update("showLabels", !settings.showLabels)}
              pressed={settings.showLabels}
              aria-label={tSolar("showLabels")}
              title={tSolar("showLabels")}
            >
              <Tags className="size-4" aria-hidden />
            </PillButton>
            <PillButton
              onClick={() => (journey.active ? endJourney() : startJourney())}
              pressed={journey.active}
              aria-label={journey.active ? t("tourStop") : t("tourStart")}
              title={journey.active ? t("tourStop") : t("tourStart")}
            >
              <Rocket className="size-4 shrink-0" aria-hidden />
              <span className="hidden md:inline">
                {journey.active ? t("tourStop") : t("tourStart")}
              </span>
            </PillButton>
            <PillButton
              onClick={() => {
                endJourney();
                setSceneKey((key) => key + 1);
              }}
              aria-label={tSolar("reset")}
              title={tSolar("reset")}
            >
              <RotateCcw className="size-4" aria-hidden />
            </PillButton>
            <span className="hidden sm:contents">
              <PillDivider />
            </span>

            {/* Tốc độ: nhãn sr-only dưới sm chứ KHÔNG xoá (thanh trượt
              vẫn cần nhãn cho trình đọc màn hình, như Hệ Mặt Trời). */}
            <div className="flex min-w-[7rem] flex-1 items-center gap-2.5 sm:flex-none">
              <Label
                htmlFor="universe-speed"
                className="sr-only text-xs whitespace-nowrap text-slate-300 sm:not-sr-only"
              >
                {tSolar("speed")}
              </Label>
              <Slider
                id="universe-speed"
                min={0.1}
                max={5}
                step={0.1}
                value={settings.speed}
                onChange={(event) =>
                  update("speed", Number(event.target.value))
                }
                className="h-1 w-full min-w-0 cursor-pointer appearance-none rounded-full bg-white/20 accent-[var(--color-accent)] sm:w-24 sm:min-w-24"
              />
              <span className="w-9 shrink-0 font-mono text-xs text-slate-300">
                {settings.speed.toFixed(1)}×
              </span>
            </div>

            {/* Nút gập công tắc, chỉ dưới sm — từ sm công tắc luôn hiện
              nên nút này ẩn hẳn (mẫu Hệ Mặt Trời). */}
            <PillButton
              onClick={() => setOptionsOpen((open) => !open)}
              aria-expanded={optionsOpen}
              aria-controls="universe-options"
              aria-label={tSolar("options")}
              title={tSolar("options")}
              pressed={optionsOpen}
              className="sm:hidden"
            >
              <SlidersHorizontal className="size-4" aria-hidden />
            </PillButton>

            {/* Gập bằng LỚP chứ không thuộc tính `hidden`: lớp `grid`
              của Tailwind thắng `[hidden]` của trình duyệt (bài học
              ghi ở Hệ Mặt Trời). `sm:contents` để từ sm các công tắc
              thành con trực tiếp của thanh. */}
            <div
              id="universe-options"
              className={`${optionsOpen ? "grid" : "hidden"} order-first w-full grid-cols-2 gap-x-4 gap-y-1 pb-1 sm:contents`}
            >
              <div className="flex items-center gap-2">
                <Switch
                  id="universe-filaments"
                  checked={settings.showFilaments}
                  onCheckedChange={(value) => update("showFilaments", value)}
                  className="data-[state=unchecked]:bg-white/25"
                />
                <Label
                  htmlFor="universe-filaments"
                  className="text-xs whitespace-nowrap text-slate-200"
                >
                  {t("showFilaments")}
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="universe-scientific"
                  checked={settings.scientific}
                  onCheckedChange={(value) => update("scientific", value)}
                  className="data-[state=unchecked]:bg-white/25"
                />
                <Label
                  htmlFor="universe-scientific"
                  className="text-xs whitespace-nowrap text-slate-200"
                >
                  {t("scientificMode")}
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="universe-scales"
                  checked={settings.showScales}
                  onCheckedChange={(value) => update("showScales", value)}
                  className="data-[state=unchecked]:bg-white/25"
                />
                <Label
                  htmlFor="universe-scales"
                  className="text-xs whitespace-nowrap text-slate-200"
                >
                  {t("showScales")}
                </Label>
              </div>
            </div>

            <span className="hidden sm:contents">
              <PillDivider />
            </span>
            <HideUiButton onHide={chrome.hide} />
          </GlassPill>

          {chrome.hidden && <RestoreUiButton onShow={chrome.show} />}
        </div>
      </div>

      {/* Nội dung đọc ở lại luồng cuộn trong container dưới sân khấu
          tràn viền — đúng mẫu Hệ Mặt Trời. */}
      <div className="container-page">
        {/* --------------------------------------------- Thanh tỉ lệ
          Nút "bậc thang kích thước" một mình không nói lên điều gì; thanh này
          cho biết ở mỗi tầm nhìn thì cấu trúc nào vừa khung. */}
        <div className="mt-4 rounded-2xl border bg-card px-5 py-4">
          <div className="flex items-baseline justify-between gap-4">
            <label
              htmlFor="universe-scale"
              className="text-xs text-muted-foreground"
            >
              {t("scaleSlider")}
            </label>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-medium">
                {formatDistance(SCALE_STEPS[scaleIndex].mly, unit, locale)}
              </span>

              {/* Đổi đơn vị ngay cạnh con số chứ không giấu trong cài đặt: đây
                là thứ người đọc muốn đổi đúng lúc đang nhìn con số đó. */}
              <div className="flex items-center gap-0.5 rounded-full border bg-muted/40 p-0.5">
                {(Object.keys(DISTANCE_UNITS) as DistanceUnit[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setUnit(key)}
                    className={cn(
                      "max-lg:min-h-11 rounded-full px-2 py-0.5 font-mono text-[11px] transition-colors max-lg:min-h-10 max-lg:px-2.5",
                      unit === key
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {DISTANCE_UNITS[key].suffix}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Slider
            id="universe-scale"
            min={0}
            max={SCALE_STEPS.length - 1}
            step={1}
            value={scaleIndex}
            onChange={(event) => {
              const next = Number(event.target.value);
              setScaleIndex(next);
              update("distance", SCALE_STEPS[next].distance);
            }}
            className="mt-3 h-1 w-full cursor-pointer appearance-none rounded-full bg-muted accent-[var(--color-accent)]"
          />

          <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
            {SCALE_STEPS.map((step, i) => (
              <span
                key={step.mly}
                className={cn(
                  i === scaleIndex && "font-semibold text-foreground",
                )}
              >
                {step.mly >= 1000 ? "1 Gly" : `${step.mly}`}
              </span>
            ))}
          </div>

          <p className="mt-3 text-sm">
            <span className="text-muted-foreground">{t("fitsInView")} </span>
            <span className="font-medium">
              {locale === "en"
                ? SCALE_STEPS[scaleIndex].structureEn
                : SCALE_STEPS[scaleIndex].structure}
            </span>
          </p>

          {/* Điều mô hình này muốn nói, viết thành câu. Một người chỉ nhìn
            hình sẽ thấy "đẹp" chứ chưa chắc thấy "không ngẫu nhiên", mà
            không ngẫu nhiên mới là phát hiện. */}
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            {t("webIntro")}
          </p>

          {/* Chuyến du hành trong trang này bay giữa các mốc của mạng vũ
            trụ; hành trình /zoom là chuyến khác — từ Trái Đất ra tới
            đây — nên vẫn giữ lối dẫn sang. */}
          <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">
            {t("tourHint")}{" "}
            <Link
              href="/zoom"
              className="inline-flex items-center gap-1.5 font-medium text-primary-strong hover:underline"
            >
              {tZoom("title")}
              <ArrowRight className="size-4" />
            </Link>
          </p>
        </div>

        {/* ------------------------------------------------ Bậc thang kích thước */}
        <section className="mt-10">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {t("scalesTitle")}
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            {t("scalesIntro")}
          </p>

          <ol className="mt-6 space-y-4">
            {UNIVERSE_SCALES.map((scale, index) => (
              <li
                key={scale.id}
                className="flex gap-4 rounded-2xl border p-5 transition-colors hover:border-accent/60"
              >
                <span
                  className="mt-1 grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold"
                  style={{
                    backgroundColor: `${scale.color}22`,
                    color: scale.color,
                  }}
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="font-display text-lg font-semibold">
                    {locale === "en" ? scale.nameEn : scale.name}
                    <span className="ml-2 font-sans text-sm font-normal text-muted-foreground">
                      {locale === "en" ? scale.sizeEn : scale.size}
                    </span>
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {locale === "en" ? scale.descriptionEn : scale.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* ------------------------------------------------ Số liệu */}
        <section className="mt-10">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {t("factsTitle")}
          </h2>
          <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {UNIVERSE_FACTS.map((fact) => (
              <div
                key={fact.labelEn}
                className="flex items-baseline justify-between gap-4 border-b py-2"
              >
                <dt className="text-sm text-muted-foreground">
                  {locale === "en" ? fact.labelEn : fact.labelVi}
                </dt>
                <dd className="text-right text-sm font-medium">
                  {locale === "en" ? fact.valueEn : fact.value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
            {t("disclaimer")}
          </p>
        </section>
      </div>
    </>
  );
}
