"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Maximize,
  Minimize,
  PanelRight,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useAutoRotate } from "@/lib/hooks/use-auto-rotate";
import {
  ContextLostGuard,
  SceneLoadOverlay,
  WebGLGate,
} from "@/components/tools/shell-kit";
import {
  GlassPill,
  HideUiButton,
  PillButton,
  PillDivider,
  RestoreUiButton,
  useCompactDefaultHidden,
  useImmersiveChrome,
  useStageFullscreen,
} from "@/components/immersive/immersive-chrome";
import { SourceNote, StageFrame } from "@/components/immersive/stage-frame";

/**
 * Tên cũ của lớp phủ tải trang mô hình — giữ làm bí danh của biến thể
 * skeleton trong shell kit để các trang đã quen dùng (DNA) không phải
 * đổi; bản thân vỏ xem mô hình dùng thẳng `SceneLoadOverlay`.
 */
export function ModelLoaderOverlay({ label }: { label: string }) {
  return <SceneLoadOverlay label={label} variant="skeleton" />;
}

export type ModelViewerLabels = {
  back: string;
  autoRotate: string;
  resetView: string;
  webglUnsupported: string;
  loadingModel: string;
};

export type ModelViewerSceneState = {
  selected: string | null;
  autoRotate: boolean;
  homeSignal: number;
  onSelect: (id: string | null) => void;
};

export type ModelViewerPanelState = {
  selected: string | null;
  onSelect: (id: string | null) => void;
};

/** Dòng tóm tắt hiện trên thanh peek của sheet (mobile) khi sheet đóng. */
export type ModelPeek = {
  title: string;
  summary?: string;
};

/**
 * Khung sân khấu tràn viền dùng chung cho 32 trang mô hình Thế giới vi
 * mô (Linh duyệt 2026-12-14, mẫu Hệ Mặt Trời PR #388 + pill kính
 * PR #389): cảnh sát mép trái/phải/dưới dưới header dính, chip tiêu đề
 * góc trên-trái, pill kính nổi ở đáy (điều khiển của trang + panel +
 * toàn màn hình + ẩn giao diện), panel thông tin thành lớp phủ —
 * desktop cột kính bên phải thu gọn được, mobile sheet dưới với thanh
 * peek (tên phần đang chọn + một dòng tóm tắt) kéo/chạm để mở.
 *
 * Vùng vẽ chừa chỗ cho panel desktop (mép phải lùi 396px khi panel mở)
 * và cho pill trên mobile (đáy lùi 72px, panel thu gọn mặc định) để tâm mô hình không
 * bao giờ nằm dưới chrome; khớp khung camera theo tỉ lệ thật
 * (`camera-fit.ts`, PR #298) vì thế vẫn đúng ở hình học sân khấu mới.
 * Ghi chú trình bày + ghi công (`footerNote`) nằm cuối panel dưới
 * dạng SourceNote NGOÀI chrome (ẩn giao diện không ẩn ghi công) và
 * dòng tóm tắt peek ưu tiên hiện nó khi chưa chọn phần.
 */
export function ModelStageFrame({
  title,
  scaleLabel,
  backHref,
  backLabel,
  controls,
  peek,
  panel,
  footerNote,
  titleExtra,
  mobileCanvasTopClass = "top-[64px]",
  stageOverlay,
  panelHidden = false,
  children,
}: {
  title: string;
  /** Chip thang kích thước cạnh tiêu đề, vd "~10–30 µm". */
  scaleLabel?: string;
  backHref: string;
  backLabel: string;
  /** Nút điều khiển riêng của trang, đặt đầu pill kính. */
  controls?: ReactNode;
  peek: ModelPeek;
  panel: ReactNode;
  footerNote?: ReactNode;
  /** Khối phụ dưới chip tiêu đề (DNA: chuyển chế độ, nút bắt đầu;
   *  lympho: nút chuyển B/T/NK). Nằm trong khối tiêu đề `data-chrome`
   *  nên ẩn giao diện là ẩn theo. */
  titleExtra?: ReactNode;
  /** Chừa đỉnh vùng vẽ trên mobile cho chip tiêu đề + titleExtra để
   *  chữ không đè mô hình (Linh 21/12/2026, ảnh thật Facebook):
   *  mặc định 72px cho chip một hàng (px cố định, rem phình theo
   *  phóng chữ hệ thống làm mô hình nhỏ lại — 2026-12-22); trang có hàng chip phụ
   *  (DNA, lympho) truyền giá trị lớn hơn. Desktop không chừa. */
  mobileCanvasTopClass?: string;
  /** Lớp phủ góc dưới-trái sân khấu (chú thích dấu lympho): trên pill
   *  kính, dưới sheet mobile khi sheet mở, không che panel desktop.
   *  Mang `data-chrome` — ẩn giao diện thì ẩn theo. */
  stageOverlay?: ReactNode;
  /** Ẩn panel + peek (DNA lúc intro điện ảnh chạy). */
  panelHidden?: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("common");
  const chrome = useImmersiveChrome();
  /* Mobile mặc định chỉ icon mắt (Linh 20:56 22/12/2026): mở trang
     mô hình là thấy mô hình đầy khung, bấm mắt mới ra khung điều
     hướng/panel, bấm mắt gạch trong pill để ẩn lại. Desktop hiện
     sẵn như cũ. */
  useCompactDefaultHidden(chrome);
  const { frameRef, isFullscreen, toggleFullscreen } =
    useStageFullscreen<HTMLElement>();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const dragRef = useRef<{ y: number; dragged: boolean } | null>(null);

  const togglePanel = useCallback(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      setPanelOpen((v) => !v);
    } else {
      setSheetOpen((v) => !v);
    }
  }, []);

  return (
    <StageFrame
      as="section"
      ref={frameRef}
      isFullscreen={isFullscreen}
      data-model-stage
      data-chrome-hidden={chrome.hidden || undefined}
      aria-label={title}
      className="bg-stage-deep text-white"
    >
      {/* Vùng vẽ: chừa đáy cho peek + pill (mobile), đáy 5rem cho
          pill kính + mép phải cho panel (desktop) để tâm mô hình nằm
          giữa vùng trống thật, không thấp xuống dưới pill (Linh
          2026-12-22: Tế bào thực vật hiển thị thấp quá). */}
      <div
        className={cn(
          "absolute inset-x-0 bottom-[72px] lg:top-0 lg:bottom-20",
          mobileCanvasTopClass,
          chrome.hidden && "max-lg:top-0 max-lg:bottom-0",
          panelOpen && !panelHidden && "lg:right-[396px]",
        )}
      >
        {children}
        {/* Vignette CSS phủ cảnh (0 draw call): tối dần về mép để mắt
            neo vào mô hình ở tâm, chrome kính nổi rõ hơn trên nền.
            Không bắt sự kiện — kéo xoay/chạm xuyên qua như thường. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(115% 90% at 50% 42%, transparent 55%, rgba(2,6,20,0.5) 100%)",
          }}
        />
      </div>

      {/* Chip tiêu đề góc trên-trái: đường về hub + tên mô hình + chip
          thang kích thước. H1 thật là sr-only ở trang. */}
      <div data-chrome className="absolute top-3 left-3 z-30 sm:top-4 sm:left-4">
        <div className="flex min-h-[44px] w-fit max-w-[calc(100vw-24px)] flex-nowrap items-center gap-x-2.5 rounded-2xl border border-white/10 bg-stage-panel/55 px-2.5 py-1 backdrop-blur-glass-md sm:px-4 lg:block lg:min-h-0 lg:py-2.5">
          <Link
            href={backHref}
            className="max-lg:min-h-[44px] inline-flex min-h-6 items-center gap-1 text-chrome-label font-medium text-white/70 transition-colors hover:text-white lg:text-xs"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            {backLabel}
          </Link>
          <p className="flex min-w-0 flex-nowrap items-center gap-2 lg:mt-0.5">
            <span className="truncate font-display text-[14px] leading-[18px] font-bold whitespace-nowrap text-white sm:text-xl">
              {title}
            </span>
            {scaleLabel ? (
              <span className="shrink-0 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[11px] leading-[14px] font-medium whitespace-nowrap text-white/85">
                {scaleLabel}
              </span>
            ) : null}
          </p>
        </div>
        {titleExtra}
      </div>

      {/* Lớp phủ góc dưới-trái (chú thích dấu): mobile nằm trên thanh
          peek của sheet, desktop trên pill kính; z dưới panel nên
          sheet mở là che nó thay vì chồng lên nội dung panel. */}
      {stageOverlay ? (
        <div
          data-chrome
          className="pointer-events-none absolute bottom-[80px] left-3 z-20 sm:left-4 lg:bottom-20"
        >
          {stageOverlay}
        </div>
      ) : null}

      {/* Panel thông tin: sheet dưới (mobile) / cột phải (desktop).
          Một bản duy nhất, CSS đổi vị trí theo bề rộng. */}
      {/* Lớp bọc panel không bắt sự kiện: khi ẩn giao diện, peek/panel
          mờ đi nhưng SourceNote ở lại — vùng trống của lớp bọc không
          được chặn chạm lên cảnh. Con của nó tự bật lại. */}
      {!panelHidden && (
        <div className="pointer-events-none absolute inset-x-3 bottom-[72px] z-30 flex max-h-[min(48dvh,272px)] flex-col lg:inset-x-auto lg:top-4 lg:right-4 lg:bottom-24 lg:max-h-none lg:w-[364px]">
          <button
            data-chrome
            type="button"
            aria-expanded={sheetOpen}
            aria-label={t(sheetOpen ? "collapseDetails" : "expandDetails")}
            onClick={() => {
              if (!dragRef.current?.dragged) setSheetOpen((v) => !v);
              dragRef.current = null;
            }}
            onPointerDown={(e) => {
              dragRef.current = { y: e.clientY, dragged: false };
            }}
            onPointerUp={(e) => {
              const start = dragRef.current;
              if (!start) return;
              const dy = e.clientY - start.y;
              if (Math.abs(dy) > 36) {
                start.dragged = true;
                setSheetOpen(dy < 0);
              }
            }}
            className={cn(
              /* Mobile (Linh 20:51 22/12/2026): panel thu gọn mặc
                 định — không còn thanh peek thường trực che mô hình;
                 mở panel bằng nút panel trong pill điều khiển một
                 hàng ở đáy. Thanh này chỉ là đầu sheet khi đang mở. */
              "pointer-events-auto min-h-[44px] w-full shrink-0 touch-none items-center gap-2 rounded-t-2xl border border-b-0 border-white/15 bg-stage-bar/85 px-3.5 py-2 text-left shadow-floating backdrop-blur-glass-xl lg:hidden",
              sheetOpen ? "flex" : "hidden",
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] leading-[16px] font-semibold">
                {peek.title}
              </span>
              {peek.summary ? (
                <span className="hidden truncate text-xs text-white/70 sm:block">
                  {peek.summary}
                </span>
              ) : null}
            </span>
            {sheetOpen ? (
              <ChevronDown className="size-5 shrink-0 text-white/70" aria-hidden />
            ) : (
              <ChevronUp className="size-5 shrink-0 text-white/70" aria-hidden />
            )}
          </button>

          <div
            data-chrome
            className={cn(
              "pointer-events-auto min-h-0 flex-1 flex-col [&>div:first-child>*:first-child]:rounded-t-none lg:[&>div:first-child>*:first-child]:rounded-2xl",
              sheetOpen ? "flex" : "hidden",
              panelOpen ? "lg:flex" : "lg:hidden",
            )}
          >
            <div className="flex min-h-0 flex-1 flex-col [&>*]:min-h-0 [&>*]:flex-1">
              {panel}
            </div>
          </div>
          {/* Ghi công + ghi chú trình bày: SourceNote nằm NGOÀI
              data-chrome nên "Ẩn giao diện" không ẩn mất ghi công bắt
              buộc (P2-3); ẩn/hiện theo sheet/panel như trước. */}
          {footerNote ? (
            <SourceNote
              variant="panel"
              className={cn(
                "pointer-events-auto mt-2 shrink-0 px-3 py-2 text-[11px] leading-[15px] max-lg:line-clamp-2",
                sheetOpen ? "block" : "hidden",
                panelOpen ? "lg:block" : "lg:hidden",
              )}
            >
              {footerNote}
            </SourceNote>
          ) : null}
        </div>
      )}

      {/* Pill kính đáy sân khấu. */}
      <div className="absolute inset-x-0 bottom-3 z-40 flex justify-center px-3 sm:bottom-4">
        <GlassPill label={title} className="max-w-full">
          {controls}
          {controls ? <PillDivider /> : null}
          <PillButton
            onClick={togglePanel}
            pressed={panelOpen || sheetOpen}
            aria-label={t("modelPanel")}
            title={t("modelPanel")}
          >
            <PanelRight className="size-4 shrink-0" aria-hidden />
            <span className="hidden sm:inline">{t("modelPanel")}</span>
          </PillButton>
          <PillButton
            className="hidden sm:inline-flex"
            onClick={toggleFullscreen}
            aria-label={t(isFullscreen ? "exitFullscreen" : "fullscreen")}
            title={t(isFullscreen ? "exitFullscreen" : "fullscreen")}
          >
            {isFullscreen ? (
              <Minimize className="size-4 shrink-0" aria-hidden />
            ) : (
              <Maximize className="size-4 shrink-0" aria-hidden />
            )}
          </PillButton>
          <HideUiButton onHide={chrome.hide} />
        </GlassPill>
      </div>

      {chrome.hidden && <RestoreUiButton onShow={chrome.show} />}
    </StageFrame>
  );
}

/**
 * Vỏ trang xem mô hình dùng chung (Tế bào động vật + 30 loại tế bào/
 * phân tử): sân khấu tràn viền `ModelStageFrame`, trạng thái chọn/tự
 * xoay/về nhà do vỏ giữ; trang cụ thể chỉ cắm cảnh 3D, panel và dòng
 * peek qua các hàm render.
 */
export function ModelViewerShell({
  title,
  scaleLabel,
  backHref,
  labels,
  renderScene,
  renderPanel,
  renderPeek,
  renderTitleExtra,
  mobileCanvasTopClass,
  renderStageOverlay,
  footerNote,
}: {
  title: string;
  scaleLabel?: string;
  backHref: string;
  labels: ModelViewerLabels;
  renderScene: (state: ModelViewerSceneState) => ReactNode;
  renderPanel: (state: ModelViewerPanelState) => ReactNode;
  renderPeek?: (state: ModelViewerPanelState) => ModelPeek;
  /** Khối phụ dưới chip tiêu đề, nhận trạng thái chọn để trang tự
   *  dọn lựa chọn khi chuyển chế độ (lympho B/T/NK). */
  renderTitleExtra?: (state: ModelViewerPanelState) => ReactNode;
  mobileCanvasTopClass?: string;
  /** Lớp phủ góc dưới-trái sân khấu (chú thích dấu lympho). */
  renderStageOverlay?: (state: ModelViewerPanelState) => ReactNode;
  footerNote?: ReactNode;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  // Mặc định TỰ XOAY (Linh 2026-12-15); giảm chuyển động/Save-Data
  // thì mặc định tắt nhưng bấm tay ghi đè được, quay quá 55s tự dừng
  // — ngữ nghĩa chung ở useAutoRotate (DELTA-C1/C4).
  const { spinning: effectiveAutoRotate, toggle: toggleAutoRotate } =
    useAutoRotate();
  const [homeSignal, setHomeSignal] = useState(0);

  const resetView = () => {
    setSelected(null);
    setHomeSignal((n) => n + 1);
  };

  return (
    <ModelStageFrame
      title={title}
      scaleLabel={scaleLabel}
      backHref={backHref}
      backLabel={labels.back}
      peek={
        renderPeek?.({ selected, onSelect: setSelected }) ?? { title }
      }
      panel={renderPanel({ selected, onSelect: setSelected })}
      titleExtra={renderTitleExtra?.({ selected, onSelect: setSelected })}
      mobileCanvasTopClass={mobileCanvasTopClass}
      stageOverlay={renderStageOverlay?.({ selected, onSelect: setSelected })}
      footerNote={footerNote}
      controls={
        <>
          <PillButton
            onClick={toggleAutoRotate}
            pressed={effectiveAutoRotate}
            aria-label={labels.autoRotate}
            title={labels.autoRotate}
          >
            {effectiveAutoRotate ? (
              <Pause className="size-4 shrink-0" aria-hidden />
            ) : (
              <Play className="size-4 shrink-0" aria-hidden />
            )}
            {/* DELTA-C6: nhãn chữ hiện cả trên mobile — icon Play/Pause
                trơ trọi không nói rõ trạng thái hay hành động. */}
            <span>{labels.autoRotate}</span>
          </PillButton>
          <PillButton
            onClick={resetView}
            aria-label={labels.resetView}
            title={labels.resetView}
          >
            <RotateCcw className="size-4 shrink-0" aria-hidden />
            <span className="hidden sm:inline">{labels.resetView}</span>
          </PillButton>
        </>
      }
    >
      <WebGLGate unsupportedLabel={labels.webglUnsupported}>
        <ContextLostGuard>
          {renderScene({
            selected,
            autoRotate: effectiveAutoRotate,
            homeSignal,
            onSelect: setSelected,
          })}
        </ContextLostGuard>
        <SceneLoadOverlay label={labels.loadingModel} variant="skeleton" />
      </WebGLGate>
    </ModelStageFrame>
  );
}
