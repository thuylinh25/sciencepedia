"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  Loader2,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";

import {
  GALAXY_FACTS,
  GALAXY_FEATURES,
  GALAXY_OBJECTS,
  SUN_LY_FROM_CENTRE,
  TOUR_STOPS,
  SUN_ORBIT_PERIOD_MYR,
  SUN_VERTICAL_AMPLITUDE_LY,
  VERTICAL_CYCLES_PER_LAP,
  VERTICAL_EXAGGERATION,
} from "@/lib/galaxy-data";
import { cn } from "@/lib/utils";
import {
  GlassPill,
  HideUiButton,
  JourneyFab,
  PillButton,
  PillDivider,
  RestoreUiButton,
  useCompactDefaultHidden,
  useImmersiveChrome,
  useStageFullscreen,
} from "@/components/immersive/immersive-chrome";
import { SourceNote, StageFrame } from "@/components/immersive/stage-frame";
import { InfoSheet } from "@/components/tools/info-sheet";
import { ObjectListboxPanel } from "@/components/tools/object-listbox";
import {
  ContextLostGuard,
  GestureHint,
  StageFullscreenButton,
  useWebGLSupport,
} from "@/components/tools/shell-kit";
import { useCompactStage, useLowPower } from "@/lib/hooks/use-low-power";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import type {
  CameraView,
  GalaxySettings,
} from "@/components/galaxy/galaxy-scene";

/**
 * Giống trang Hệ Mặt Trời: cảnh 3D chỉ chạy được ở trình duyệt nên phải nạp
 * động với ssr: false, và `dynamic(..., { ssr: false })` chỉ hợp lệ trong
 * Client Component — đó là lý do lớp bọc này tồn tại.
 */
function GalaxySceneFallback() {
  const t = useTranslations("solar");
  const tGalaxy = useTranslations("galaxy");
  return (
    <div
      role="status"
      className="grid h-full w-full place-items-center bg-stage-void"
    >
      {/* Khung chờ có hình: đĩa xoắn ốc mờ quay chậm bằng CSS thuần,
          thay màn đen trống + một dòng chữ (Linh 2026-12-21: mô hình
          tải lâu, sân khấu đen không biết đang chờ gì). */}
      <span className="flex flex-col items-center gap-4">
        <span aria-hidden className="relative block size-36">
          <span className="absolute inset-0 animate-[spin_9s_linear_infinite] rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,rgba(147,197,253,0.35)_60deg,transparent_130deg,rgba(253,224,171,0.3)_210deg,transparent_290deg,rgba(147,197,253,0.2)_340deg,transparent_360deg)] blur-[2px]" />
          <span className="absolute inset-[30%] rounded-full bg-[radial-gradient(circle,rgba(255,236,200,0.85),rgba(255,200,120,0.25)_55%,transparent_72%)]" />
          <span className="absolute inset-[12%] animate-[spin_14s_linear_infinite_reverse] rounded-full border border-dashed border-white/15" />
        </span>
        <span className="flex items-center gap-2.5 text-sm text-white/70">
          <Loader2 className="size-4 animate-spin" />
          {tGalaxy("title")} · {t("loading")}
        </span>
      </span>
    </div>
  );
}

const GalaxyScene = dynamic(
  () =>
    import("@/components/galaxy/galaxy-scene").then((mod) => mod.GalaxyScene),
  {
    ssr: false,
    loading: () => <GalaxySceneFallback />,
  },
);

export function MilkyWay() {
  const t = useTranslations("galaxy");
  const tSolar = useTranslations("solar");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  /* Cổng WebGL lấy từ shell kit (trước đây trang tự chép hàm kiểm tra
   * riêng). Khối báo lỗi bên dưới vẫn là của riêng trang vì nó THAY cả
   * bố cục (trang rút còn một thẻ báo lỗi, không còn sân khấu lẫn thanh
   * điều khiển), khác trường hợp sân khấu vẫn đứng và chỉ cảnh bị thay
   * của `WebGLGate`. Hệ Mặt Trời cũng giữ khối báo lỗi riêng theo đúng
   * cách này (cùng lấy `useWebGLSupport` từ shell kit). */
  const webgl = useWebGLSupport();
  // TOOL-05: máy yếu thưa hạt + hạ DPR ở trang chính.
  const lowPower = useLowPower();
  const compact = useCompactStage();
  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  const [settings, setSettings] = useState<GalaxySettings>({
    playing: true,
    speed: 1,
    showLabels: true,
    showSun: true,
    showObjects: true,
    view: "free",
    tour: false,
    scientific: false,
  });
  const [tourStep, setTourStep] = useState(0);
  /* Mẫu "pill kính + ẩn giao diện" (Linh duyệt 2026-12-14): điều
   * khiển chính (chạy/dừng, góc máy, chuyến bay, đặt lại) gom vào
   * pill kính nổi đáy sân khấu; nút ẩn làm mờ mọi chrome. Thanh dưới
   * sân khấu còn lại tốc độ + các công tắc phụ. */
  const chrome = useImmersiveChrome();
  useCompactDefaultHidden(chrome);
  // Đổi key để dựng lại Canvas — vừa để đặt lại góc nhìn, vừa để đổi vị trí
  // camera khi bật/tắt chế độ nhìn ngang đĩa.
  const [sceneKey, setSceneKey] = useState(0);
  /* Công tắc phụ gập sau nút tuỳ chọn dưới `sm` (mẫu thanh kính Hệ
   * Mặt Trời): thanh nổi đáy sân khấu chứa cả điều khiển chính lẫn
   * tốc độ + công tắc, ở 390px bày hết ra thì thanh cao ba hàng che
   * thiên hà. Mặc định đóng như Hệ Mặt Trời. */
  const [optionsOpen, setOptionsOpen] = useState(false);

  /* Toàn màn hình thật trên khung sân khấu — bản dùng chung trong
   * immersive-chrome (P2-3). */
  const { frameRef, isFullscreen, toggleFullscreen } = useStageFullscreen();

  /** Nhãn bấm được gồm cả mốc thiên hà lẫn tinh vân/cụm sao, nên tra cả hai */
  const selected = useMemo(() => {
    const feature = GALAXY_FEATURES.find((item) => item.id === selectedId);
    if (feature) {
      return {
        name: feature.name,
        nameEn: feature.nameEn,
        color: feature.color,
        text: feature.description,
        textEn: feature.descriptionEn,
        facts: feature.facts,
      };
    }
    const object = GALAXY_OBJECTS.find((item) => item.id === selectedId);
    if (!object) return null;
    return {
      name: object.name,
      nameEn: object.nameEn,
      color: object.color,
      facts: undefined,
      text: `${object.note} Cách Mặt Trời khoảng ${object.distanceLy.toLocaleString("vi")} năm ánh sáng.`,
      textEn: `${object.noteEn} About ${object.distanceLy.toLocaleString("en")} light-years from the Sun.`,
    };
  }, [selectedId]);

  const update = <K extends keyof GalaxySettings>(
    key: K,
    value: GalaxySettings[K],
  ) => setSettings((previous) => ({ ...previous, [key]: value }));

  /* Mobile mặc định TẮT tinh vân & cụm sao (Linh 2026-12-21): lớp phụ
   * này gây chồng nhãn giữa mô hình ở khung dọc; người dùng bật thủ
   * công trong tuỳ chọn mới hiện. Chỉ áp mặc định một lần khi biết
   * compact và người dùng chưa chạm công tắc — không ghi đè lựa chọn
   * tay khi xoay màn hình/đổi bề ngang. Desktop giữ mặc định hiện. */
  const objectsTouched = useRef(false);
  useEffect(() => {
    if (compact && !objectsTouched.current) {
      setSettings((previous) =>
        previous.showObjects ? { ...previous, showObjects: false } : previous,
      );
    }
  }, [compact]);

  /**
   * Thân thẻ vật thể đã chọn (mô tả + bảng số đo), dùng NGUYÊN VĂN ở cả
   * hai nơi hiển thị: thẻ nổi desktop (từ lg) và InfoSheet di động
   * (dưới lg) — một nội dung, hai khuôn, không chép tay hai bản lệch
   * nhau (di trú Medium #2, kiểm toán 2026-12-09 §5/H-3).
   */
  const selectedBody = selected ? (
    <>
      <p className="mt-2.5 text-sm leading-relaxed text-white/75">
        {locale === "en" ? selected.textEn : selected.text}
      </p>

      {/* Số đo đứng tách khỏi câu mô tả: đọc một bảng nhanh hơn đọc
          một câu có bốn con số nhét vào giữa. */}
      {selected.facts && (
        <dl className="mt-3 space-y-1 border-t border-white/10 pt-3 text-xs">
          {selected.facts.map((fact) => (
            <div
              key={fact.labelEn}
              className="flex items-baseline justify-between gap-4"
            >
              <dt className="text-white/70">
                {locale === "en" ? fact.labelEn : fact.label}
              </dt>
              <dd className="text-right font-mono text-white/90">
                {locale === "en" ? fact.valueEn : fact.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </>
  ) : null;

  /** Dòng dữ kiện chính cho nấc peek của InfoSheet: số đo đầu tiên nếu
   * có, không thì chính câu mô tả (CSS cắt đúng một dòng). */
  const selectedPeekFact = selected
    ? selected.facts?.[0]
      ? `${locale === "en" ? selected.facts[0].labelEn : selected.facts[0].label}: ${locale === "en" ? selected.facts[0].valueEn : selected.facts[0].value}`
      : locale === "en"
        ? selected.textEn
        : selected.text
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
        <StageFrame
          ref={frameRef}
          isFullscreen={isFullscreen}
          className="bg-stage-void text-stage-fg"
        >
          {webgl === null ? (
            <div
              role="status"
              className="grid h-full place-items-center text-sm text-white/70"
            >
              <Loader2 className="size-5 animate-spin" aria-hidden />
              <span className="sr-only">{t("loading")}</span>
            </div>
          ) : (
            <ContextLostGuard>
              <GalaxyScene
                key={sceneKey}
                settings={settings}
                onSelect={setSelectedId}
                locale={locale}
                onTourStep={setTourStep}
                onTourEnd={() => update("tour", false)}
                lowPower={lowPower}
                compact={compact}
              />
            </ContextLostGuard>
          )}

          {/* Chip tiêu đề góc trên-trái: chỉ còn tên trang (Linh
              2026-12-18 bỏ dòng hướng dẫn kéo/xoay và dòng vàng "Dữ
              liệu giả lập" dưới tiêu đề; ghi chú trung thực đầy đủ
              vẫn ở cuối trang). */}
          <div className="absolute top-3 left-3 z-10 rounded-2xl border border-white/10 bg-stage-panel/55 px-3.5 py-2 backdrop-blur-glass-md sm:top-4 sm:left-4 sm:px-4 sm:py-2.5">
            <p className="font-display text-base font-bold text-white sm:text-xl">
              {t("title")}
            </p>
          </div>

          {/* Chú thích chế độ khoa học ngay trên sân khấu: bật công
              tắc là thấy mặt phẳng thiên hà + hai mặt biên độ trong
              cảnh, chú thích này gọi tên chúng (trước đây chỉ có vòng
              mảnh gần như vô hình + bảng số dưới fold, Linh 2026-12-18
              nhận xét bật/tắt không khác gì). */}
          {settings.scientific && (
            <div
              data-chrome
              className="pointer-events-none absolute bottom-[8.5rem] left-3 z-10 max-w-[16rem] rounded-2xl border border-white/10 bg-black/60 px-3.5 py-2.5 text-xs leading-relaxed backdrop-blur-glass-xl sm:bottom-28 sm:left-4"
            >
              <p className="font-semibold text-sky-300">
                {t("scientificLegendPlane")}
              </p>
              <p className="mt-1 text-pink-300">
                {t("scientificLegendAmplitude", {
                  amplitude: SUN_VERTICAL_AMPLITUDE_LY,
                  exaggeration: VERTICAL_EXAGGERATION,
                })}
              </p>
            </div>
          )}

          {/* Nút toàn màn hình góc trên-phải — đúng công thức Hệ Mặt
            Trời (kính white/10, 44px dưới lg). Bảng số liệu và thẻ
            vật thể dời xuống dưới nút này để không bao giờ đè nhau. */}
          <StageFullscreenButton
            isFullscreen={isFullscreen}
            onToggle={toggleFullscreen}
            className="absolute top-3 right-3 z-10 sm:top-4 sm:right-4"
          />
          <GestureHint storageKey="galaxy" className="bottom-[8.5rem]" />

          {/* Chọn cấu trúc bằng bàn phím (audit P2-6): đối tượng Ngân Hà
              trước đây chỉ bấm được trên canvas. Bảng listbox này hiện
              khi Tab tới — mũi tên di chuyển, Enter mở thẻ thông tin
              như bấm trên cảnh. */}
          <ObjectListboxPanel
            label={t("objectListLabel")}
            items={[...GALAXY_FEATURES, ...GALAXY_OBJECTS].map((item) => ({
              id: item.id,
              label: locale === "en" ? item.nameEn : item.name,
              color: item.color,
            }))}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />

          {/* ------------------------------------------------ Bảng số liệu
            Ẩn trên màn hình hẹp: ở đó nó che mất chính mô hình. */}
          {!selected && !settings.tour && (
            <dl
              data-chrome
              className="pointer-events-none absolute top-[4.25rem] right-4 hidden rounded-2xl border border-white/10 bg-black/45 px-4 py-3 text-xs backdrop-blur-glass-xl sm:block"
            >
              <div className="flex items-baseline justify-between gap-6">
                <dt className="text-white/70">{t("dashStars")}</dt>
                <dd className="font-mono text-white/90">
                  100–400 {t("billion")}
                </dd>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-6">
                <dt className="text-white/70">{t("dashPlanets")}</dt>
                <dd className="font-mono text-white/90">~1 {t("trillion")}</dd>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-6">
                <dt className="text-white/70">{t("scaleSunLabel")}</dt>
                <dd className="font-mono text-yellow-300">
                  {SUN_LY_FROM_CENTRE.toLocaleString(locale)} ly
                </dd>
              </div>
            </dl>
          )}

          {/* ------------------------------------------------ Lời dẫn chuyến bay
            Cùng khuôn thẻ gọn mép sân khấu như trang Vũ Trụ (Linh
            2026-12-15: thẻ giữa-trên che mô hình): desktop mép phải
            giữa chiều cao, tablet dưới-trái trên thanh kính, điện
            thoại tấm gọn đáy trên thanh kính; nền đen 70% để nhãn
            cảnh không ló sau chữ. Bảng số liệu nhường chỗ khi bay. */}
          {settings.tour && TOUR_STOPS[tourStep] && (
            <div
              className="absolute inset-x-3 bottom-16 max-h-[32dvh] overflow-y-auto rounded-2xl border border-white/10 bg-black/70 p-3.5 backdrop-blur-glass-xl sm:inset-x-auto sm:bottom-28 sm:left-4 sm:w-80 sm:max-w-[calc(100%-2rem)] lg:top-1/2 lg:right-4 lg:bottom-auto lg:left-auto lg:max-h-[70dvh] lg:-translate-y-1/2"
            >
              <p className="text-meta text-white/70">
                {t("tourProgress", {
                  step: tourStep + 1,
                  total: TOUR_STOPS.length,
                })}
              </p>
              <h2 className="mt-0.5 font-display text-base font-bold text-white">
                {locale === "en"
                  ? TOUR_STOPS[tourStep].nameEn
                  : TOUR_STOPS[tourStep].name}
              </h2>
              <p className="mt-1 text-sm leading-snug text-white/75">
                {locale === "en"
                  ? TOUR_STOPS[tourStep].captionEn
                  : TOUR_STOPS[tourStep].caption}
              </p>
            </div>
          )}

          {/* ------------------------------------------------ Bảng thông tin
            Desktop (từ lg): thẻ nổi góc trên-phải như cũ. Dưới lg thẻ
            nổi này ẩn — InfoSheet ở ngay dưới đảm nhiệm (trước đây thẻ
            trải gần hết bề ngang sân khấu ở phía trên, che mô hình và
            mỗi trang một vị trí khác nhau; kiểm toán §5). */}
          {selected && (
            <div
              data-chrome
              className="absolute top-[4.25rem] right-4 left-4 max-w-sm rounded-2xl border border-white/10 bg-black/60 p-5 backdrop-blur-glass-xl max-lg:hidden sm:left-auto"
            >
              <div className="flex items-start justify-between gap-3">
                <h2
                  className="font-display text-xl font-bold"
                  style={{ color: selected.color }}
                >
                  {locale === "en" ? selected.nameEn : selected.name}
                </h2>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label={t("close")}
                  className="-m-2 grid size-11 shrink-0 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="size-4" />
                </button>
              </div>
              {selectedBody}
            </div>
          )}

          {/* Dưới lg: thẻ vật thể đã chọn vào InfoSheet dùng chung —
            peek = tên + dữ kiện chính, expanded = thân thẻ cũ đầy đủ;
            đóng bằng kéo xuống quá peek hoặc chọn rỗng. */}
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
            titleStyle={selected ? { color: selected.color } : undefined}
            peekFact={selectedPeekFact}
            expandLabel={tCommon("expandDetails")}
            collapseLabel={tCommon("collapseDetails")}
          >
            {selectedBody}
          </InfoSheet>

          {/* Thanh kính nổi đáy sân khấu (mẫu Hệ Mặt Trời, Linh duyệt
            full-bleed 2026-12-14): điều khiển chính (chạy/dừng, góc
            máy, chuyến bay, đặt lại, ẩn giao diện) cùng tốc độ + công
            tắc phụ gom vào MỘT thanh — thanh phụ dưới khung cũ biến
            mất. Dưới sm công tắc gập sau nút tuỳ chọn và mở thành
            lưới 2 cột phía trên hàng chính trong cùng tấm kính (neo
            đáy nên tấm lớn lên phía trên); tốc độ ở lại hàng dưới
            cùng nút tuỳ chọn + ẩn giao diện. Khi InfoSheet mở ở di
            động, thanh nhấc lên trên nấc peek của sheet. */}
          <GlassPill
            label={t("controlsLabel")}
            className={cn(
              "absolute right-3 bottom-3 left-3 z-20 flex flex-wrap items-center justify-center lg:flex-nowrap gap-x-1.5 gap-y-2 rounded-[1.75rem] border border-white/15 bg-stage-bar/70 px-3 py-2 text-white shadow-floating backdrop-blur-glass-xl sm:right-auto sm:bottom-4 sm:left-1/2 sm:max-w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:gap-x-2 sm:px-4",
              selected && "max-lg:bottom-[5.25rem]",
            )}
          >
            <PillButton
              onClick={() => update("playing", !settings.playing)}
              aria-label={settings.playing ? tSolar("pause") : tSolar("play")}
              title={settings.playing ? tSolar("pause") : tSolar("play")}
              className="order-1 sm:order-none"
            >
              {settings.playing ? (
                <Pause className="size-4" aria-hidden />
              ) : (
                <Play className="size-4" aria-hidden />
              )}
            </PillButton>
            <span className="order-1 hidden sm:order-none sm:contents">
              <PillDivider />
            </span>
            <div
              role="group"
              aria-label={t("viewLabel")}
              className="order-2 flex shrink-0 items-center gap-0.5 rounded-full bg-black/30 p-0.5 sm:order-none"
            >
              {(["top", "side", "free"] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => update("view", view as CameraView)}
                  aria-pressed={settings.view === view}
                  className={cn(
                    "inline-flex h-11 items-center rounded-full px-2 text-meta font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-white/70 sm:px-2.5 sm:text-xs",
                    settings.view === view
                      ? "bg-white/15 text-white"
                      : "text-white/70 hover:text-white",
                  )}
                >
                  {t(`view.${view}`)}
                </button>
              ))}
            </div>
            <span className="order-2 hidden sm:order-none sm:contents">
              <PillDivider />
            </span>
            <PillButton
              onClick={() => {
                setSelectedId(null);
                // Tour bám theo mốc cố định nên phải dừng thiên hà lại
                setSettings((previous) => ({
                  ...previous,
                  tour: !previous.tour,
                  playing: previous.tour,
                }));
              }}
              aria-pressed={settings.tour}
              aria-label={settings.tour ? t("tourStop") : t("tourStart")}
              title={settings.tour ? t("tourStop") : t("tourStart")}
              className={`${optionsOpen ? "order-5" : "max-sm:hidden"} sm:order-none`}
            >
              <Rocket className="size-4 shrink-0" aria-hidden />
              <span className="hidden md:inline">
                {settings.tour ? t("tourStop") : t("tourStart")}
              </span>
            </PillButton>
            <PillButton
              onClick={() => {
                setSelectedId(null);
                setSceneKey((key) => key + 1);
              }}
              aria-label={tSolar("reset")}
              title={tSolar("reset")}
              className={`${optionsOpen ? "order-5" : "max-sm:hidden"} sm:order-none`}
            >
              <RotateCcw className="size-4" aria-hidden />
            </PillButton>
            <span className="order-4 hidden sm:order-none sm:contents">
              <PillDivider />
            </span>

            {/* Tốc độ: nhãn sr-only dưới sm chứ KHÔNG xoá (thanh trượt
              vẫn cần nhãn cho trình đọc màn hình, như Hệ Mặt Trời). */}
            <div
              className={`${optionsOpen ? "order-6 flex w-full" : "max-sm:hidden"} min-w-[8rem] flex-1 items-center gap-2.5 sm:order-none sm:flex sm:w-auto sm:flex-none`}
            >
              <Label
                htmlFor="galaxy-speed"
                className="sr-only text-xs whitespace-nowrap text-stage-dim sm:not-sr-only"
              >
                {tSolar("speed")}
              </Label>
              <Slider
                id="galaxy-speed"
                min={0.1}
                max={5}
                step={0.1}
                value={settings.speed}
                onChange={(event) =>
                  update("speed", Number(event.target.value))
                }
                className="h-1 w-full min-w-0 cursor-pointer appearance-none rounded-full bg-white/20 accent-[var(--color-accent)] sm:w-24 sm:min-w-24"
              />
              <span className="w-9 shrink-0 font-mono text-xs text-stage-dim">
                {settings.speed.toFixed(1)}×
              </span>
            </div>

            {/* Nút gập công tắc, chỉ dưới sm — từ sm công tắc luôn hiện
              nên nút này ẩn hẳn (mẫu Hệ Mặt Trời). */}
            <PillButton
              onClick={() => setOptionsOpen((open) => !open)}
              aria-expanded={optionsOpen}
              aria-controls="galaxy-options"
              aria-label={tSolar("options")}
              title={tSolar("options")}
              pressed={optionsOpen}
              className="order-3 sm:hidden"
            >
              <SlidersHorizontal className="size-4" aria-hidden />
            </PillButton>

            {/* Gập bằng LỚP chứ không thuộc tính `hidden`: lớp `grid`
              của Tailwind thắng `[hidden]` của trình duyệt (bài học
              ghi ở Hệ Mặt Trời). `sm:contents` để từ sm các công tắc
              thành con trực tiếp của thanh. */}
            <div
              id="galaxy-options"
              className={`${optionsOpen ? "grid" : "hidden"} order-7 w-full grid-cols-2 gap-x-4 gap-y-1 pb-1 sm:contents`}
            >
              <div className="flex items-center gap-2">
                <Switch
                  id="galaxy-labels"
                  checked={settings.showLabels}
                  onCheckedChange={(value) => update("showLabels", value)}
                  className="data-[state=unchecked]:bg-white/25"
                />
                <Label
                  htmlFor="galaxy-labels"
                  className="text-xs whitespace-nowrap text-stage-soft"
                >
                  {tSolar("showLabels")}
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="galaxy-sun"
                  checked={settings.showSun}
                  onCheckedChange={(value) => update("showSun", value)}
                  className="data-[state=unchecked]:bg-white/25"
                />
                <Label htmlFor="galaxy-sun" className="text-xs whitespace-nowrap text-stage-soft">
                  {t("showSun")}
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="galaxy-scientific"
                  checked={settings.scientific}
                  onCheckedChange={(value) => update("scientific", value)}
                  className="data-[state=unchecked]:bg-white/25"
                />
                <Label
                  htmlFor="galaxy-scientific"
                  className="text-xs whitespace-nowrap text-stage-soft"
                >
                  {t("scientificMode")}
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="galaxy-objects"
                  checked={settings.showObjects}
                  onCheckedChange={(value) => {
                    objectsTouched.current = true;
                    update("showObjects", value);
                  }}
                  className="data-[state=unchecked]:bg-white/25"
                />
                <Label
                  htmlFor="galaxy-objects"
                  className="text-xs whitespace-nowrap text-stage-soft"
                >
                  {t("showObjects")}
                </Label>
              </div>
            </div>

            <span className="order-7 hidden sm:order-none sm:contents">
              <PillDivider />
            </span>
            <HideUiButton
              onHide={chrome.hide}
              className="order-4 sm:order-none"
            />
          </GlassPill>

          {chrome.hidden && (
            <>
              <JourneyFab
                label={t("tourStart")}
                onStart={() => {
                  setSelectedId(null);
                  setSettings((previous) => ({
                    ...previous,
                    tour: true,
                    playing: false,
                  }));
                  // Mobile: panel điều khiển KHÔNG tự hiện khi chạy
                  // hành trình (Linh 2026-12-21) — chỉ thẻ chặng +
                  // nút mắt/tàu ở mép; bấm mắt mới mở panel.
                  if (!compact) chrome.show();
                }}
              />
              <RestoreUiButton onShow={chrome.show} />
            </>
          )}
        </StageFrame>
      </div>

      {/* Nội dung đọc ở lại luồng cuộn trong container dưới sân khấu
          tràn viền — đúng mẫu Hệ Mặt Trời. */}
      <div className="container-page">
        {/* ------------------------------------------------ Thang đo
          Nằm ngay dưới khung cảnh chứ không nổi lên trên nó: đặt chồng lên
          cảnh thì che mất chính thứ nó đang mô tả. */}
        <dl className="mt-4 flex flex-wrap items-baseline gap-x-8 gap-y-2 text-xs text-muted-foreground">
          <div className="flex items-baseline gap-2">
            <dt>{t("scaleSunLabel")}</dt>
            <dd className="font-mono font-medium text-foreground">
              {SUN_LY_FROM_CENTRE.toLocaleString(locale)} {t("lightYears")}
            </dd>
          </div>
          <div className="flex items-baseline gap-2">
            <dt>{t("scaleDiameterLabel")}</dt>
            <dd className="font-mono font-medium text-foreground">
              ~105.000 {t("lightYears")}
            </dd>
          </div>
        </dl>

        {/* ------------------------------------ Số liệu quỹ đạo, chế độ khoa học
          Hệ số phóng đại nằm NGAY CẠNH biên độ chứ không nằm trong một chú
          thích cuối trang. Một con số đã bị phóng đại mà người đọc phải đi tìm
          mới biết là đã phóng đại thì tốt hơn hết là đừng hiện. */}
        {settings.scientific && (
          <section className="mt-4 rounded-2xl border bg-muted/30 p-4">
            <h3 className="font-display text-sm font-semibold">
              {t("orbitTitle")}
            </h3>
            <p className="mt-2 max-w-3xl text-xs leading-relaxed text-muted-foreground">
              {t("orbitBody")}
            </p>

            <dl className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex items-baseline justify-between gap-3 border-b py-1.5">
                <dt className="text-muted-foreground">{t("orbitRadius")}</dt>
                <dd className="font-mono font-medium">
                  {SUN_LY_FROM_CENTRE.toLocaleString(locale)} {t("lightYears")}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b py-1.5">
                <dt className="text-muted-foreground">{t("orbitPeriod")}</dt>
                <dd className="font-mono font-medium">
                  ~{SUN_ORBIT_PERIOD_MYR} {t("millionYears")}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b py-1.5">
                <dt className="text-muted-foreground">{t("orbitAmplitude")}</dt>
                <dd className="font-mono font-medium">
                  ±{SUN_VERTICAL_AMPLITUDE_LY} {t("lightYears")}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b py-1.5">
                <dt className="text-muted-foreground">
                  {t("orbitVerticalPeriod")}
                </dt>
                <dd className="font-mono font-medium">
                  ~{Math.round(SUN_ORBIT_PERIOD_MYR / VERTICAL_CYCLES_PER_LAP)}{" "}
                  {t("millionYears")}
                </dd>
              </div>
            </dl>

            <p className="mt-3 text-xs leading-relaxed text-amber-600 dark:text-amber-400">
              {t("orbitExaggeration")}: ×{VERTICAL_EXAGGERATION}
            </p>
            <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-muted-foreground">
              {t("orbitNotClosed")}
            </p>
          </section>
        )}

        {/* ------------------------------------------------ Số liệu */}
        <section className="mt-8">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {t("factsTitle")}
          </h2>
          <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
            {GALAXY_FACTS.map((fact) => (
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
          <SourceNote className="mt-5">{t("disclaimer")}</SourceNote>
        </section>
      </div>
    </>
  );
}
