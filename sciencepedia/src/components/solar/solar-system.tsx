"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  ExternalLink,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";

import {
  AU_KM,
  compressionAt,
  PLANETS,
  TEXTURE_CREDIT,
} from "@/lib/solar-data";
import type { PlanetPositions } from "@/lib/horizons";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PlanetPanel } from "@/components/solar/planet-panel";
import type { SceneSettings } from "@/components/solar/scene";
import {
  SceneLoadOverlay,
  useWebGLSupport,
} from "@/components/tools/shell-kit";
import { useObjectListbox } from "@/components/tools/object-listbox";
import { cn } from "@/lib/utils";

/** Màn hình chờ khi chunk cảnh 3D đang nạp: nhãn lấy từ khoá dịch
 * `loading` — bản cũ viết cứng tiếng Việt ngay trong fallback nên bản
 * tiếng Anh cũng hiện câu tiếng Việt. */
function SolarSceneFallback() {
  const t = useTranslations("solar");
  return (
    <div className="grid h-full w-full place-items-center bg-[#05070f]">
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
  const locale = useLocale();

  /* Cổng WebGL lấy từ shell kit (trước đây trang tự chép hàm kiểm tra
   * riêng — bản thứ tư trong repo). Khối báo lỗi bên dưới vẫn là của
   * riêng trang vì nó THAY cả bố cục (trang rút còn một thẻ báo lỗi,
   * không còn sân khấu lẫn thanh điều khiển), khác trường hợp sân khấu
   * vẫn đứng và chỉ cảnh bị thay của `WebGLGate`. */
  const webgl = useWebGLSupport();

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

  /*
   * Toàn màn hình thật trên chính khung sân khấu — đúng cơ chế
   * night-sky: `requestFullscreen` trên khung mô hình nên chip tiêu
   * đề, danh sách hành tinh và thanh điều khiển nổi đi theo, còn
   * header/thanh tab của site biến mất; Esc thoát theo mặc định của
   * trình duyệt. Trạng thái lấy từ sự kiện `fullscreenchange` chứ
   * không tự lật khi bấm, vì Esc/thao tác của trình duyệt cũng đổi
   * được trạng thái mà nút bấm không biết.
   */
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
  ) => setSettings((previous) => ({ ...previous, [key]: value }));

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
      <div
        ref={frameRef}
        className={cn(
          /* Sân khấu tràn viền (mockup Linh duyệt 2026-12-14): sát mép
             trái/phải/dưới dưới header dính, không khung bo góc, không
             hai dải trống — cùng mẫu night-sky. Chiều cao trừ header
             (h-16, lg:h-20) và, dưới lg, trừ thanh tab cố định 56px +
             vùng an toàn để đáy sân khấu (và thanh điều khiển nổi ở
             đáy) không chui xuống dưới thanh tab. Vào fullscreen thật
             thì chiều cao phải là trọn màn hình, không còn phép trừ
             nào đúng nữa. */
          "relative h-[calc(100dvh-4rem-3.5rem-env(safe-area-inset-bottom))] min-h-[30rem] w-full overflow-hidden bg-[#020617] text-slate-100 lg:h-[calc(100dvh-5rem)]",
          isFullscreen && "h-dvh min-h-0 lg:h-dvh",
        )}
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
            <div className="grid h-full place-items-center text-sm text-white/70">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : (
            <SolarScene
              key={sceneKey}
              settings={settings}
              selectedId={selectedId}
              onSelect={setSelectedId}
              locale={locale}
              longitudes={positions?.longitudes}
            />
          )}
        </div>

        <SceneLoadOverlay label={t("loading")} variant="pill" />

        {/* Chip tiêu đề góc trên-trái: tiêu đề trang cũ thu gọn vào
            sân khấu (H1 thật là sr-only ở page). Dòng hướng dẫn theo
            loại con trỏ như header cũ (quét mobile 2026-12-09, H-4)
            và ẩn dưới sm như mockup — điện thoại chỉ còn tên mô hình.
            Từ lg, khi một hành tinh đang chọn, bảng thông tin chiếm
            đúng góc này nên chip rút đi thay vì bị bảng đè. */}
        <div
          className={cn(
            "absolute top-3 left-3 z-10 rounded-2xl border border-white/10 bg-[#0f172a]/55 px-3.5 py-2 backdrop-blur-md sm:top-4 sm:left-4 sm:px-4 sm:py-2.5",
            selected && "lg:hidden",
          )}
        >
          <p className="font-display text-base font-bold text-white sm:text-xl">
            {t("stageTitle")}
          </p>
          <p className="mt-0.5 hidden text-xs text-slate-300 [@media(pointer:fine)]:sm:block">
            {t("subtitle")}
          </p>
          <p className="mt-0.5 hidden text-xs text-slate-300 [@media(pointer:coarse)]:sm:block">
            {t("subtitleTouch")}
          </p>
        </div>

        {/* Nút toàn màn hình góc trên-phải — đúng công thức night-sky
            (kính white/10, icon Maximize/Minimize). Kích thước theo
            cỡ `icon` dùng chung: 44px dưới lg (sàn chạm), 40px từ lg. */}
        <Button
          type="button"
          size="icon"
          variant="secondary"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? t("exitFullscreen") : t("fullscreen")}
          className="absolute top-3 right-3 z-10 bg-white/10 text-white backdrop-blur hover:bg-white/20"
        >
          {isFullscreen ? (
            <Minimize className="size-4" />
          ) : (
            <Maximize className="size-4" />
          )}
        </Button>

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
        <div className="absolute right-3 bottom-3 left-3 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[1.75rem] border border-white/10 bg-[#0f172a]/70 px-3.5 py-2 shadow-[0_12px_40px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:right-auto sm:bottom-4 sm:left-1/2 sm:max-w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:justify-center sm:gap-x-4 sm:px-5">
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
              className="sr-only text-xs whitespace-nowrap text-slate-300 sm:not-sr-only"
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
            <span className="w-9 shrink-0 font-mono text-xs text-slate-300">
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
              <Label htmlFor="orbits" className="text-xs text-slate-200">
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
              <Label htmlFor="labels" className="text-xs text-slate-200">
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
              <Label htmlFor="scale" className="text-xs text-slate-200">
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
                className="text-xs text-slate-200"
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
                className="text-xs text-slate-200"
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
        </div>
      </div>

      {/* --------------------------------------------- Nguồn và độ tin cậy
          Ở lại luồng cuộn dưới sân khấu tràn viền. Người xem cần biết
          mình đang nhìn cấu hình thật của hôm nay hay chỉ là bố cục
          minh hoạ — hai thứ đó nói lên những điều rất khác nhau. */}
      <div className="container-page">
        <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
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

          {/* Hệ số nén nói ra thay vì để người xem tự đoán.

              Ở chế độ giáo dục hệ số đổi theo khoảng cách, và chính vì thế nó
              cần được nói: hai hành tinh cách nhau gấp đôi trên màn hình thì
              thật ra cách nhau gấp bốn. Một mô hình nén tỉ lệ mà không ghi
              mình nén bao nhiêu thì người xem sẽ đọc khoảng cách trên màn hình
              như khoảng cách thật. */}
          <span>
            {settings.realScale ? t("scaleRealNote") : t("scaleEducationalNote")}{" "}
            {t("scaleNeptune", {
              factor: Math.round(
                compressionAt(PLANETS[PLANETS.length - 1].realDistanceKm / AU_KM),
              ),
            })}
          </span>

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
        </p>
      </div>
    </>
  );
}
