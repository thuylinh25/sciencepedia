"use client";


import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, Pause, Play, Rocket, RotateCcw, X } from "lucide-react";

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
  PillButton,
  PillDivider,
  RestoreUiButton,
  useImmersiveChrome,
} from "@/components/immersive/immersive-chrome";
import { InfoSheet } from "@/components/tools/info-sheet";
import { useWebGLSupport } from "@/components/tools/shell-kit";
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
const GalaxyScene = dynamic(
  () =>
    import("@/components/galaxy/galaxy-scene").then((mod) => mod.GalaxyScene),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-full w-full place-items-center bg-[#04060e]">
        <span className="flex items-center gap-3 text-sm text-white/70">
          <Loader2 className="size-4 animate-spin" />
          Đang tải mô hình 3D…
        </span>
      </div>
    ),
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
   * của `WebGLGate` — cùng cách Hệ Mặt Trời đã di trú. */
  const webgl = useWebGLSupport();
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
  // Đổi key để dựng lại Canvas — vừa để đặt lại góc nhìn, vừa để đổi vị trí
  // camera khi bật/tắt chế độ nhìn ngang đĩa.
  const [sceneKey, setSceneKey] = useState(0);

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
      <div className="grid h-[70vh] place-items-center rounded-2xl border border-dashed bg-muted/30 px-6 text-center">
        <p className="max-w-md text-muted-foreground">{tSolar("webglError")}</p>
      </div>
    );
  }

  return (
    <div data-chrome-hidden={chrome.hidden || undefined}>
      {/* Dưới lg sân khấu thấp xuống 62dvh (quét mobile 2026-12-08, M3):
          ở 100dvh − 5rem nó cao 762px, đẩy toàn bộ thanh điều khiển xuống
          dưới fold — phải cuộn qua gần hết mô hình mới chạm được nút của
          chính nó. Desktop giữ nguyên khung lớn. */}
      <div className="relative h-[calc(100dvh-5rem)] min-h-[34rem] w-full overflow-hidden rounded-2xl border bg-[#04060e] max-lg:h-[62dvh] max-lg:min-h-[26rem]">
        {webgl === null ? (
          <div className="grid h-full place-items-center text-sm text-white/70">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : (
          <GalaxyScene
            key={sceneKey}
            settings={settings}
            onSelect={setSelectedId}
            locale={locale}
            onTourStep={setTourStep}
            onTourEnd={() => update("tour", false)}
          />
        )}

        {/* ------------------------------------------------ Bảng số liệu
            Ẩn trên màn hình hẹp: ở đó nó che mất chính mô hình. */}
        {!selected && (
          <dl
            data-chrome
            className="pointer-events-none absolute top-4 right-4 hidden rounded-2xl border border-white/10 bg-black/45 px-4 py-3 text-xs backdrop-blur-xl sm:block"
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

        {/* ------------------------------------------------ Lời dẫn chuyến bay */}
        {settings.tour && TOUR_STOPS[tourStep] && (
          <div
            data-chrome
            className="absolute inset-x-4 top-4 rounded-2xl border border-white/10 bg-black/60 p-4 backdrop-blur-xl sm:inset-x-auto sm:left-1/2 sm:w-[26rem] sm:-translate-x-1/2"
          >
            <p className="text-[11px] text-white/70">
              {t("tourProgress", {
                step: tourStep + 1,
                total: TOUR_STOPS.length,
              })}
            </p>
            <h2 className="mt-1 font-display text-lg font-bold text-white">
              {locale === "en"
                ? TOUR_STOPS[tourStep].nameEn
                : TOUR_STOPS[tourStep].name}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-white/75">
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
            className="absolute top-4 right-4 left-4 max-w-sm rounded-2xl border border-white/10 bg-black/60 p-5 backdrop-blur-xl max-lg:hidden sm:left-auto"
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
                className="shrink-0 rounded-full p-1 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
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

        {/* Pill kính nổi đáy sân khấu (mẫu nhập vai 2026-12-14): điều
            khiển CHÍNH ở đây — chạy/dừng, góc máy, chuyến bay, đặt
            lại, ẩn giao diện. Tốc độ + công tắc phụ ở thanh dưới
            sân khấu: nhồi cả chúng vào pill thì pill che thiên hà
            trên điện thoại, đúng lỗi thanh cũ đã tránh. Khi InfoSheet
            mở ở di động, pill nhấc lên trên nấc peek của sheet. */}
        <GlassPill
          label={t("controlsLabel")}
          className={cn(
            "absolute bottom-3 left-1/2 z-20 max-w-[calc(100%-1.5rem)] -translate-x-1/2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            selected && "max-lg:bottom-[5.25rem]",
          )}
        >
          <PillButton
            onClick={() => update("playing", !settings.playing)}
            aria-label={settings.playing ? tSolar("pause") : tSolar("play")}
            title={settings.playing ? tSolar("pause") : tSolar("play")}
          >
            {settings.playing ? (
              <Pause className="size-4" aria-hidden />
            ) : (
              <Play className="size-4" aria-hidden />
            )}
          </PillButton>
          <PillDivider />
          <div
            role="group"
            aria-label={t("viewLabel")}
            className="flex shrink-0 items-center gap-0.5 rounded-full bg-black/30 p-0.5"
          >
            {(["top", "side", "free"] as const).map((view) => (
              <button
                key={view}
                type="button"
                onClick={() => update("view", view as CameraView)}
                aria-pressed={settings.view === view}
                className={cn(
                  "inline-flex h-10 items-center rounded-full px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-white/70",
                  settings.view === view
                    ? "bg-white/15 text-white"
                    : "text-white/70 hover:text-white",
                )}
              >
                {t(`view.${view}`)}
              </button>
            ))}
          </div>
          <PillDivider />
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
          >
            <RotateCcw className="size-4" aria-hidden />
          </PillButton>
          <PillDivider />
          <HideUiButton onHide={chrome.hide} />
        </GlassPill>

        {chrome.hidden && <RestoreUiButton onShow={chrome.show} />}
      </div>

      {/* Thanh điều khiển phụ nằm dưới khung cảnh: tốc độ + công tắc.
          Điều khiển chính đã lên pill kính trong sân khấu (2026-12-14);
          thanh này vẫn là chrome nên mờ cùng khi ẩn giao diện. */}
      {/* ------------------------------------------------ Bảng điều khiển */}
      <div
        data-chrome
        className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border bg-card px-5 py-3.5"
      >
        <div className="flex items-center gap-2.5">
          <Label
            htmlFor="galaxy-speed"
            className="text-xs whitespace-nowrap text-muted-foreground"
          >
            {tSolar("speed")}
          </Label>
          <Slider
            id="galaxy-speed"
            min={0.1}
            max={5}
            step={0.1}
            value={settings.speed}
            onChange={(event) => update("speed", Number(event.target.value))}
            className="h-1 w-24 cursor-pointer appearance-none rounded-full bg-muted accent-[var(--color-accent)]"
          />
          <span className="w-9 font-mono text-xs text-muted-foreground">
            {settings.speed.toFixed(1)}×
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="galaxy-labels"
            checked={settings.showLabels}
            onCheckedChange={(value) => update("showLabels", value)}
          />
          <Label
            htmlFor="galaxy-labels"
            className="text-xs text-muted-foreground"
          >
            {tSolar("showLabels")}
          </Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="galaxy-sun"
            checked={settings.showSun}
            onCheckedChange={(value) => update("showSun", value)}
          />
          <Label htmlFor="galaxy-sun" className="text-xs text-muted-foreground">
            {t("showSun")}
          </Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="galaxy-scientific"
            checked={settings.scientific}
            onCheckedChange={(value) => update("scientific", value)}
          />
          <Label
            htmlFor="galaxy-scientific"
            className="text-xs text-muted-foreground"
          >
            {t("scientificMode")}
          </Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="galaxy-objects"
            checked={settings.showObjects}
            onCheckedChange={(value) => update("showObjects", value)}
          />
          <Label
            htmlFor="galaxy-objects"
            className="text-xs text-muted-foreground"
          >
            {t("showObjects")}
          </Label>
        </div>
      </div>

      {/* ------------------------------------------------ Thang đo
          Nằm ngay dưới khung cảnh chứ không nổi lên trên nó: đặt chồng lên
          cảnh thì che mất chính thứ nó đang mô tả. */}
      <dl className="mt-3 flex flex-wrap items-baseline gap-x-8 gap-y-2 text-xs text-muted-foreground">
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

          <dl className="mt-3 grid gap-x-8 gap-y-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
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
        <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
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
        <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
          {t("disclaimer")}
        </p>
      </section>
    </div>
  );
}
