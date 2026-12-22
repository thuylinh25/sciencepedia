"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";

import { PLANETS, TEXTURE_CREDIT } from "@/lib/solar-data";
import type { PlanetPositions } from "@/lib/horizons";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PlanetPanel } from "@/components/solar/planet-panel";
import type { SceneSettings } from "@/components/solar/scene";
import {
  ContextLostGuard,
  GestureHint,
  SceneLoadOverlay,
  StageFullscreenButton,
  useWebGLSupport,
} from "@/components/tools/shell-kit";
import { useCompactStage, useLowPower } from "@/lib/hooks/use-low-power";
import { useObjectListbox } from "@/components/tools/object-listbox";
import { ToolBreadcrumb } from "@/components/tools/tool-breadcrumb";
import { cn } from "@/lib/utils";
import { useStageFullscreen } from "@/components/immersive/immersive-chrome";
import { SourceNote, StageFrame } from "@/components/immersive/stage-frame";

/** Màn hình chờ khi chunk cảnh 3D đang nạp: nhãn lấy từ khoá dịch
 * `loading` — bản cũ viết cứng tiếng Việt ngay trong fallback nên bản
 * tiếng Anh cũng hiện câu tiếng Việt. */
function SolarSceneFallback() {
  const t = useTranslations("solar");
  return (
    <div
      role="status"
      className="grid h-full w-full place-items-center bg-stage-space"
    >
      <span className="flex items-center gap-3 text-sm text-white/70">
        <Loader2 className="size-4 animate-spin" />
        {t("loading")}
      </span>
    </div>
  );
}

/**
 * Cảnh 3D chỉ chạy được ở trình duyệt (WebGL), nên phải nạp động với ssr: false.
 * `dynamic(..., { ssr: false })` chỉ hợp lệ trong Client Component, đó là lý do
 * lớp bọc này tồn tại thay vì gọi thẳng từ page.tsx.
 */
const SolarScene = dynamic(
  () => import("@/components/solar/scene").then((mod) => mod.SolarScene),
  {
    ssr: false,
    loading: () => <SolarSceneFallback />,
  },
);

export function SolarSystem({
  positions,
}: {
  positions: PlanetPositions | null;
}) {
  const t = useTranslations("solar");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  /* Cổng WebGL lấy từ shell kit (trước đây trang tự chép hàm kiểm tra
   * riêng — bản thứ tư trong repo). Khối báo lỗi bên dưới vẫn là của
   * riêng trang vì nó THAY cả bố cục (trang rút còn một thẻ báo lỗi,
   * không còn sân khấu lẫn thanh điều khiển), khác trường hợp sân khấu
   * vẫn đứng và chỉ cảnh bị thay của `WebGLGate`. */
  const webgl = useWebGLSupport();
  // TOOL-05: máy yếu hạ DPR/thưa sao ở chính trang flagship, không
  // chỉ ở khối xem trước trang chủ như trước.
  const lowPower = useLowPower();

  /**
   * Thiên thể được chọn sẵn qua `?body=<id>`.
   *
   * Đây là đích của nút "Xem trong Hệ Mặt Trời" trong bảng thông tin ở thư
   * viện ảnh: bấm từ Sao Kim thì phải tới đây với Sao Kim đã mở sẵn bảng, chứ
   * không phải tới một mô hình chưa chọn gì và bắt tìm lại hành tinh vừa xem.
   *
   * Đọc bằng `useSearchParams` chứ không nhận qua prop từ page: trang này là
   * static, còn `searchParams` trong Server Component sẽ ép nó thành dynamic
   * và mất cả phần prerender. Ở phía client thì query chỉ là một giá trị đọc
   * được, không ảnh hưởng gì tới cách trang được dựng.
   *
   * Lọc qua `PLANETS` trước khi nhận: `?body=` là dữ liệu từ URL, ai cũng gõ
   * được, và một id lạ phải cho ra "không chọn gì" chứ không phải một bảng
   * trống.
   */
  const searchParams = useSearchParams();
  const requestedBody = searchParams.get("body");
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    requestedBody && PLANETS.some((planet) => planet.id === requestedBody)
      ? requestedBody
      : null,
  );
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

  const [settings, setSettings] = useState<SceneSettings>({
    playing: true,
    speed: 1,
    showOrbits: true,
    showLabels: true,
    realScale: false,
    showMoons: true,
    showDwarfs: true,
  });
  // Đổi key để buộc Canvas dựng lại — cách đơn giản nhất để "đặt lại góc nhìn"
  const [sceneKey, setSceneKey] = useState(0);

  /*
   * Sáu công tắc có gập lại hay không — chỉ có tác dụng dưới `sm`.
   *
   * Bảng điều khiển là một hàng `flex-wrap`. Trên màn hình rộng nó nằm gọn
   * một tới hai hàng, nhưng ở 360px thì chín phần tử xuống NĂM hàng và bảng
   * cao chừng 300px, tức gần nửa khung nhìn — nó không còn là bảng điều khiển
   * nữa mà là một tấm chắn đặt trước mô hình.
   *
   * Mặc định ĐÓNG. Người mở trang lần đầu trên điện thoại đến để xem Hệ Mặt
   * Trời chứ không để chỉnh sáu tuỳ chọn; hai thứ họ cần ngay là dừng/chạy và
   * tốc độ, và hai thứ đó ở lại ngoài.
   */
  const [optionsOpen, setOptionsOpen] = useState(false);

  /* Mobile mặc định ẩn panel điều khiển (Linh 2026-12-21, cùng chuẩn
   * Ngân Hà/Vũ Trụ): mở trang thấy mô hình sạch, nút mắt góc dưới
   * gọi panel lại. Hệ Mặt Trời không có hành trình tàu vũ trụ nên
   * không có nút tàu. Áp một lần khi biết compact. */
  const compact = useCompactStage();
  const [panelHidden, setPanelHidden] = useState(false);
  const panelDefaultApplied = useRef(false);
  useEffect(() => {
    if (compact && !panelDefaultApplied.current) {
      panelDefaultApplied.current = true;
      setPanelHidden(true);
    }
  }, [compact]);

  /* Mobile mặc định TẮT vệ tinh + hành tinh lùn (Linh 2026-12-21):
   * lớp phụ này gây rối nhãn giữa mô hình ở khung dọc, cùng chuẩn
   * tinh vân/cụm sao ở Ngân Hà. Chỉ áp mặc định khi compact và
   * người dùng chưa chạm hai công tắc; desktop giữ mặc định hiện. */
  const secondaryTouched = useRef(false);
  useEffect(() => {
    if (compact && !secondaryTouched.current) {
      setSettings((previous) =>
        previous.showMoons || previous.showDwarfs
          ? { ...previous, showMoons: false, showDwarfs: false }
          : previous,
      );
    }
  }, [compact]);

  /* Toàn màn hình thật trên chính khung sân khấu — bản dùng chung
   * trong immersive-chrome (P2-3): chip tiêu đề, danh sách hành tinh
   * và thanh điều khiển nổi đi theo, header/thanh tab biến mất. */
  const { frameRef, isFullscreen, toggleFullscreen } = useStageFullscreen();

  /*
   * Giá trị khởi tạo của useState chỉ chạy một lần. Đi từ /solar-system?body=mars
   * sang ?body=venus bằng điều hướng phía client thì component không mount
   * lại, nên nếu chỉ đặt ở khởi tạo thì lần chuyển thứ hai sẽ không đổi gì.
   */
  useEffect(() => {
    if (
      requestedBody &&
      PLANETS.some((planet) => planet.id === requestedBody)
    ) {
      setSelectedId(requestedBody);
    }
  }, [requestedBody]);

  const selected = useMemo(
    () => PLANETS.find((planet) => planet.id === selectedId) ?? null,
    [selectedId],
  );

  // Chọn thiên thể bằng bàn phím (audit P2-6): danh sách nhanh bên phải
  // là listbox — một điểm dừng Tab, mũi tên di chuyển, Enter mở.
  const planetListbox = useObjectListbox({
    count: PLANETS.length,
    selectedIndex: PLANETS.findIndex((planet) => planet.id === selectedId),
  });

  const update = <K extends keyof SceneSettings>(
    key: K,
    value: SceneSettings[K],
  ) => {
    if (key === "showMoons" || key === "showDwarfs") {
      secondaryTouched.current = true;
    }
    setSettings((previous) => ({ ...previous, [key]: value }));
  };

  if (webgl === false) {
    return (
      <div className="container-page py-8">
        <div className="grid h-[70vh] place-items-center rounded-2xl border border-dashed bg-muted/30 px-6 text-center">
          <p className="max-w-md text-muted-foreground">{t("webglError")}</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Sân khấu tràn viền (mockup Linh duyệt 2026-12-14) — khung +
          công thức chiều cao dùng chung StageFrame (P2-3). */}
      <StageFrame
        ref={frameRef}
        isFullscreen={isFullscreen}
        className="bg-stage-bg text-stage-fg"
      >
        {/* Vùng vẽ chiếm TRỌN khung.

            Lịch sử thanh điều khiển, ghi lại để không ai "sửa" ngược
            một cách vô thức: ba lượt sửa lỗi "bảng nổi che vành đai
            tiểu hành tinh + quỹ đạo trong" kết thúc bằng việc đưa bảng
            ra HẲN ngoài khung, nằm dưới sân khấu. Ngày 2026-12-14 Linh
            duyệt mockup full-bleed đưa thanh trở lại nổi trên cảnh —
            một hàng kính mỏng, mờ — với đánh đổi đã nói rõ: mép dưới
            vành đai/quỹ đạo vẫn có thể bị thanh che một phần khi xoay
            cảnh xuống thấp. Đó là quyết định của chủ sản phẩm, không
            phải lỗi sót lại. */}
        <div className="absolute inset-0">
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
              <SolarScene
                key={sceneKey}
                settings={settings}
                selectedId={selectedId}
                onSelect={setSelectedId}
                locale={locale}
                longitudes={positions?.longitudes}
                lowPower={lowPower}
              />
            </ContextLostGuard>
          )}
        </div>

        <SceneLoadOverlay label={t("loading")} variant="pill" />
        <GestureHint storageKey="solar" />

        {/* Chip tiêu đề góc trên-trái: tiêu đề trang cũ thu gọn vào
            sân khấu (H1 thật là sr-only ở page). Dòng hướng dẫn theo
            loại con trỏ như header cũ (quét mobile 2026-12-09, H-4)
            và ẩn dưới sm như mockup — điện thoại chỉ còn tên mô hình.
            Từ lg, khi một hành tinh đang chọn, bảng thông tin chiếm
            đúng góc này nên chip rút đi thay vì bị bảng đè. */}
        <div
          className={cn(
            "absolute top-3 left-3 z-10 rounded-2xl border border-white/10 bg-stage-panel/55 px-3.5 py-2 backdrop-blur-glass-md sm:top-4 sm:left-4 sm:px-4 sm:py-2.5",
            selected && "lg:hidden",
          )}
        >
          <ToolBreadcrumb href="/solar-system" variant="chip" />
          <p className="font-display text-base font-bold text-white sm:text-xl">
            {t("stageTitle")}
          </p>
          <p className="mt-0.5 hidden text-xs text-stage-dim [@media(pointer:fine)]:sm:block">
            {t("subtitle")}
          </p>
          <p className="mt-0.5 hidden text-xs text-stage-dim [@media(pointer:coarse)]:sm:block">
            {t("subtitleTouch")}
          </p>
        </div>

        {/* Nút toàn màn hình góc trên-phải — đúng công thức night-sky
            (kính white/10, icon Maximize/Minimize). Kích thước theo
            cỡ `icon` dùng chung: 44px dưới lg (sàn chạm), 40px từ lg. */}
        <StageFullscreenButton
          isFullscreen={isFullscreen}
          onToggle={toggleFullscreen}
          className="absolute top-3 right-3 z-10"
        />

        {/* ------------------------------------------------ Bảng thông tin */}
        <PlanetPanel
          planet={selected}
          onClose={() => setSelectedId(null)}
          locale={locale}
        />

        {/* Danh sách chọn nhanh hành tinh — dời xuống dưới nút toàn
            màn hình (top 60px) để hai thứ không bao giờ đè nhau. */}
        <div
          {...planetListbox.containerProps}
          aria-label={t("objectListLabel")}
          className="absolute top-[3.75rem] right-4 hidden max-w-[9rem] flex-col gap-1 lg:flex"
        >
          {PLANETS.map((planet, index) => (
            <button
              key={planet.id}
              type="button"
              {...planetListbox.getItemProps(index, selectedId === planet.id)}
              onClick={() => setSelectedId(planet.id)}
              className={`max-lg:min-h-11 flex items-center gap-2 rounded-full px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                selectedId === planet.id
                  ? "bg-white/20 text-white"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: planet.color }}
              />
              {locale === "en" ? planet.nameEn : planet.name}
            </button>
          ))}
        </div>

        {/* ------------------------------------------- Bảng điều khiển

            Thanh kính nổi ở đáy sân khấu (mockup Linh duyệt
            2026-12-14 — xem lịch sử đánh đổi ở chú thích vùng vẽ).
            Desktop một hàng căn giữa; dưới sm một hàng mỏng
            dừng/phát · tốc độ co giãn · tuỳ chọn · đặt lại, sáu công
            tắc gập sau nút tuỳ chọn và mở thành lưới 2 cột ngay phía
            trên hàng đó trong cùng tấm kính (neo đáy nên tấm lớn lên
            phía trên, tâm cảnh không bị che).

            Nhãn "Tốc độ" sr-only dưới sm chứ KHÔNG xoá: thanh trượt
            vẫn cần nhãn cho trình đọc màn hình. */}
        <div
          className={cn(
            "absolute right-3 bottom-3 left-3 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[1.75rem] border border-white/10 bg-stage-panel/70 px-3.5 py-2 shadow-[0_12px_40px_rgba(0,0,0,0.5)] backdrop-blur-glass-xl sm:right-auto sm:bottom-4 sm:left-1/2 sm:max-w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:justify-center sm:gap-x-4 sm:px-5",
            selected && "max-sm:bottom-[5.25rem]",
            panelHidden && "hidden",
          )}
        >
          <Button
            size="icon-sm"
            variant="outline"
            onClick={() => update("playing", !settings.playing)}
            aria-label={settings.playing ? t("pause") : t("play")}
            className="border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"
          >
            {settings.playing ? (
              <Pause className="size-4" />
            ) : (
              <Play className="size-4" />
            )}
          </Button>

          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:flex-none">
            <Label
              htmlFor="speed"
              className="sr-only text-xs whitespace-nowrap text-stage-dim sm:not-sr-only"
            >
              {t("speed")}
            </Label>
            <Slider
              id="speed"
              min={0.1}
              max={5}
              step={0.1}
              value={settings.speed}
              onChange={(event) => update("speed", Number(event.target.value))}
              className="h-1 w-full min-w-0 cursor-pointer appearance-none rounded-full bg-white/20 accent-[var(--color-accent)] sm:w-24 sm:min-w-24"
            />
            <span className="w-9 shrink-0 font-mono text-xs text-stage-dim">
              {settings.speed.toFixed(1)}×
            </span>
          </div>

          {/* Nút gập, chỉ có dưới `sm`. Từ `sm` trở lên các công tắc luôn hiện
              nên nút này không còn việc gì để làm và bị ẩn hẳn — để lại một nút
              không đổi được gì là tệ hơn không có nút. */}
          <Button
            size="icon-sm"
            variant="outline"
            onClick={() => setOptionsOpen((open) => !open)}
            aria-expanded={optionsOpen}
            aria-controls="solar-options"
            aria-label={t("options")}
            className={cn(
              "border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white sm:hidden",
              optionsOpen &&
                "border-yellow-400/50 bg-yellow-400/15 text-yellow-300 hover:bg-yellow-400/20 hover:text-yellow-200",
            )}
          >
            <SlidersHorizontal className="size-4" />
          </Button>

          {/* Khi mở dưới `sm`: nhóm công tắc là lưới 2 cột `order-first`
              `w-full` — nằm trọn phía trên hàng tốc độ trong cùng tấm
              kính, không chen tiếp vào hàng đó.

              `sm:contents` chứ không phải `sm:flex`: từ `sm` trở lên nhóm này
              phải BIẾN MẤT khỏi cây bố cục để sáu công tắc trở thành con trực
              tiếp của bảng, đúng như bản cũ. Bọc chúng trong một flex lồng sẽ
              đổi cách `flex-wrap` của bảng ngắt hàng, và hàng điều khiển trên
              desktop sẽ gãy khác đi. */}
          {/* Gập bằng LỚP, không bằng thuộc tính `hidden`.

              `[hidden]{display:none}` nằm trong stylesheet của trình duyệt, mà
              một lớp `flex` của Tailwind là khai báo của tác giả nên thắng
              nó. Đặt `hidden` cạnh `flex` thì nhóm vẫn hiện, và lỗi chỉ lộ ra
              trên máy thật. */}
          <div
            id="solar-options"
            className={`${optionsOpen ? "grid" : "hidden"} order-first w-full grid-cols-2 gap-x-4 gap-y-1 pb-1 sm:contents`}
          >
            <div className="flex items-center gap-2">
              <Switch
                id="orbits"
                checked={settings.showOrbits}
                onCheckedChange={(value) => update("showOrbits", value)}
                className="data-[state=unchecked]:bg-white/25"
              />
              <Label htmlFor="orbits" className="text-xs text-stage-soft">
                {t("showOrbits")}
              </Label>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                id="labels"
                checked={settings.showLabels}
                onCheckedChange={(value) => update("showLabels", value)}
                className="data-[state=unchecked]:bg-white/25"
              />
              <Label htmlFor="labels" className="text-xs text-stage-soft">
                {t("showLabels")}
              </Label>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                id="scale"
                checked={settings.realScale}
                onCheckedChange={(value) => update("realScale", value)}
                className="data-[state=unchecked]:bg-white/25"
              />
              <Label htmlFor="scale" className="text-xs text-stage-soft">
                {t("realScale")}
              </Label>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                id="solar-moons"
                checked={settings.showMoons}
                onCheckedChange={(value) => update("showMoons", value)}
                className="data-[state=unchecked]:bg-white/25"
              />
              <Label
                htmlFor="solar-moons"
                className="text-xs text-stage-soft"
              >
                {t("showMoons")}
              </Label>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                id="solar-dwarfs"
                checked={settings.showDwarfs}
                onCheckedChange={(value) => update("showDwarfs", value)}
                className="data-[state=unchecked]:bg-white/25"
              />
              <Label
                htmlFor="solar-dwarfs"
                className="text-xs text-stage-soft"
              >
                {t("showDwarfs")}
              </Label>
            </div>

          </div>

          <Button
            size="icon-sm"
            variant="outline"
            onClick={() => {
              setSelectedId(null);
              setSceneKey((key) => key + 1);
            }}
            aria-label={t("reset")}
            className="border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="size-4" />
          </Button>
          <Button
            size="icon-sm"
            variant="outline"
            onClick={() => setPanelHidden(true)}
            aria-label={tCommon("hideUi")}
            title={tCommon("hideUi")}
            className="border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white"
          >
            <EyeOff className="size-4" />
          </Button>
        </div>
        {panelHidden && (
          <button
            type="button"
            onClick={() => setPanelHidden(false)}
            aria-label={tCommon("showUi")}
            title={tCommon("showUi")}
            className="absolute right-3 bottom-3 z-50 grid size-11 place-items-center rounded-full border border-white/15 bg-black/45 text-white/80 opacity-45 shadow-lg backdrop-blur-glass-md transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white/70"
          >
            <Eye className="size-5" aria-hidden />
          </button>
        )}
      </StageFrame>

      {/* --------------------------------------------- Nguồn và độ tin cậy
          Ở lại luồng cuộn dưới sân khấu tràn viền. Người xem cần biết
          mình đang nhìn cấu hình thật của hôm nay hay chỉ là bố cục
          minh hoạ — hai thứ đó nói lên những điều rất khác nhau. */}
      <div className="container-page">
        <SourceNote className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          {positions ? (
            <span>
              {t("positionsReal", { date: positions.epoch })}{" "}
              <a
                href="https://ssd.jpl.nasa.gov/horizons/"
                target="_blank"
                rel="noreferrer noopener"
                className="underline underline-offset-2"
              >
                JPL Horizons
              </a>
            </span>
          ) : (
            <span>{t("positionsSchematic")}</span>
          )}


          <span>
            {t("texturesFrom")}{" "}
            <a
              href={TEXTURE_CREDIT.url}
              target="_blank"
              rel="noreferrer noopener"
              className="underline underline-offset-2"
            >
              {TEXTURE_CREDIT.name}
            </a>{" "}
            ({TEXTURE_CREDIT.license})
          </span>

          <a
            href="https://eyes.nasa.gov/apps/solar-system/"
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 font-medium text-primary-strong hover:underline"
          >
            {t("nasaEyes")}
            <ExternalLink className="size-3.5" />
          </a>
        </SourceNote>
      </div>
    </>
  );
}
