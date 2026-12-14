"use client";


import { useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowRight,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Tags,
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
import { useWebGLSupport } from "@/components/tools/shell-kit";
import { Link } from "@/i18n/navigation";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import type { DistanceUnit } from "@/lib/universe-data";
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
   * của `WebGLGate` — cùng cách Hệ Mặt Trời đã di trú. */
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

  const update = <K extends keyof UniverseSettings>(
    key: K,
    value: UniverseSettings[K],
  ) => setSettings((previous) => ({ ...previous, [key]: value }));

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
      <div className="grid h-[70vh] place-items-center rounded-2xl border border-dashed bg-muted/30 px-6 text-center">
        <p className="max-w-md text-muted-foreground">{tSolar("webglError")}</p>
      </div>
    );
  }

  return (
    <div data-chrome-hidden={chrome.hidden || undefined}>
      {/* Dưới lg sân khấu thấp xuống 62dvh (quét mobile 2026-12-08, M3):
          ở 100dvh − 5rem nó cao 762px, đẩy toàn bộ thanh điều khiển xuống
          dưới fold. Desktop giữ nguyên khung lớn. */}
      <div className="relative h-[calc(100dvh-5rem)] min-h-[34rem] w-full overflow-hidden rounded-2xl border bg-[#02030a] max-lg:h-[62dvh] max-lg:min-h-[26rem]">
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
          />
        )}

        {/* --------------------------------------------- Đây là mô hình gì
            Câu hỏi đầu tiên người xem đặt ra là "đang nhìn cái gì đây". Không
            trả lời thì mọi thứ còn lại đều vô nghĩa. Ẩn trên màn hình hẹp. */}
        <div
          data-chrome
          className="pointer-events-none absolute top-4 left-4 hidden max-w-[15rem] rounded-2xl border border-white/10 bg-black/55 p-4 backdrop-blur-xl md:block"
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
              <dd className="text-right text-white/85">{t("kindSimulated")}</dd>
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

        {/* --------------------------------------------- Mốc đang chọn
            Desktop (từ lg): thẻ nổi đáy-phải như cũ, nút đóng của nó
            giữ nguyên ở khuôn này. Dưới lg thẻ ẩn — InfoSheet ngay
            dưới đảm nhiệm, và nút "✕" ~24px của thẻ cũ biến mất cùng
            thẻ (sheet đóng bằng kéo xuống quá peek hoặc chọn rỗng,
            kiểm toán §5/§13.5). */}
        {selected && (
          <div
            data-chrome
            className="absolute inset-x-4 bottom-20 rounded-2xl border border-white/10 bg-black/65 p-4 backdrop-blur-xl max-lg:hidden sm:inset-x-auto sm:right-4 sm:max-w-sm"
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

        {/* Pill kính nổi đáy sân khấu (mẫu nhập vai 2026-12-14):
            chạy/dừng, bật/tắt nhãn, đặt lại, ẩn giao diện. Khi
            InfoSheet mở ở di động, pill nhấc lên trên nấc peek. */}
        <GlassPill
          label={t("controlsLabel")}
          className={cn(
            "absolute bottom-3 left-1/2 z-20 max-w-[calc(100%-1.5rem)] -translate-x-1/2",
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
          <PillButton
            onClick={() => update("showLabels", !settings.showLabels)}
            pressed={settings.showLabels}
            aria-label={tSolar("showLabels")}
            title={tSolar("showLabels")}
          >
            <Tags className="size-4" aria-hidden />
          </PillButton>
          <PillButton
            onClick={() => setSceneKey((key) => key + 1)}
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

      {/* Thanh điều khiển phụ nằm dưới khung cảnh: tốc độ + công tắc
          phụ. Điều khiển chính đã lên pill kính (2026-12-14); thanh
          này vẫn là chrome nên mờ cùng khi ẩn giao diện. */}
      <div
        data-chrome
        className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border bg-card px-5 py-3.5"
      >

        <div className="flex items-center gap-2.5">
          <Label
            htmlFor="universe-speed"
            className="text-xs whitespace-nowrap text-muted-foreground"
          >
            {tSolar("speed")}
          </Label>
          <Slider
            id="universe-speed"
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
            id="universe-filaments"
            checked={settings.showFilaments}
            onCheckedChange={(value) => update("showFilaments", value)}
          />
          <Label
            htmlFor="universe-filaments"
            className="text-xs text-muted-foreground"
          >
            {t("showFilaments")}
          </Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="universe-scientific"
            checked={settings.scientific}
            onCheckedChange={(value) => update("scientific", value)}
          />
          <Label
            htmlFor="universe-scientific"
            className="text-xs text-muted-foreground"
          >
            {t("scientificMode")}
          </Label>
        </div>

        <div className="flex items-center gap-2">
          <Switch
            id="universe-scales"
            checked={settings.showScales}
            onCheckedChange={(value) => update("showScales", value)}
          />
          <Label
            htmlFor="universe-scales"
            className="text-xs text-muted-foreground"
          >
            {t("showScales")}
          </Label>
        </div>

      </div>

      {/* --------------------------------------------- Thanh tỉ lệ
          Nút "bậc thang kích thước" một mình không nói lên điều gì; thanh này
          cho biết ở mỗi tầm nhìn thì cấu trúc nào vừa khung. */}
      <div className="mt-3 rounded-2xl border bg-card px-5 py-4">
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
                    "rounded-full px-2 py-0.5 font-mono text-[11px] transition-colors max-lg:min-h-10 max-lg:px-2.5",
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

        {/* Chế độ du hành không dựng lại ở đây: /zoom đã có sẵn hành trình bốn
            cấp từ Trái Đất ra tới mạng vũ trụ, làm thêm một cái thứ hai là hai
            thứ cùng làm một việc và phải bảo trì song song. */}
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
  );
}
