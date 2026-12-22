"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";

import type { Locale } from "@/i18n/routing";
import { assetUrl } from "@/lib/asset";
import { cn } from "@/lib/utils";
import type { CellPart, CellType } from "@/lib/cell/cell-types";
import {
  isLymphocyteModeId,
  LYMPHOCYTE_BASE_PART_COLORS,
  LYMPHOCYTE_CD_TABLE,
  LYMPHOCYTE_CD_TABLE_HEADERS,
  LYMPHOCYTE_FACT_SOURCE,
  LYMPHOCYTE_MARKER_GROUPS,
  LYMPHOCYTE_MARKER_PARTS,
  LYMPHOCYTE_MODES,
  LYMPHOCYTE_MODE_IDS,
  LYMPHOCYTE_SWITCH_LABEL,
  type LymphocyteModeId,
} from "@/lib/cell/lymphocyte-modes";
import type { ModelFraming } from "@/components/model-viewer/model-scene";
import type { ModelMotionKind } from "@/components/model-viewer/presentation";
import type { SurfaceMarkersConfig } from "@/components/model-viewer/surface-receptors";
import {
  ModelLoaderOverlay,
  ModelViewerShell,
} from "@/components/model-viewer/model-viewer-shell";
import { CellTypePanel } from "./cell-type-panel";

/**
 * Màn chờ khi chunk cảnh 3D đang tải: dùng đúng lớp phủ tải của vỏ xem
 * mô hình (khung xương + nhãn) với cùng nhãn `loadingModel` mà trang
 * truyền cho vỏ, thay cho spinner + "…" tự chế trước đây (audit H-8).
 * Cần là component riêng vì nhãn lấy qua hook bản địa hoá.
 */
function SceneLoadingFallback() {
  const t = useTranslations("cellType");
  return <ModelLoaderOverlay label={t("loadingModel")} />;
}

/**
 * Cảnh 3D chỉ chạy ở trình duyệt (WebGL) — nạp động với ssr: false. Cảnh
 * và vỏ xem mô hình dùng chung với trang Tế bào động vật (thư mục
 * `model-viewer/`); trang này chỉ khai báo cách khớp khung theo hộp bao
 * và panel của mình.
 */
const ModelScene = dynamic(
  () =>
    import("@/components/model-viewer/model-scene").then(
      (mod) => mod.ModelScene,
    ),
  {
    ssr: false,
    loading: () => <SceneLoadingFallback />,
  },
);

/** Không khung nhà cố định: rig tính khung nhà từ hộp bao thật của mô
 * hình (các mô hình đã chuẩn hoá về tâm gốc, cạnh dài nhất = 8, nhưng tỉ
 * lệ các trục khác nhau hẳn). */
const FRAMING: ModelFraming = {
  focusClamp: [1.2, 44],
  homeClamp: [3.5, 44],
  camera: { position: [9, 6.5, 11.5], fov: 38, near: 0.1, far: 160 },
  controls: { minDistance: 1, maxDistance: 44 },
};

/**
 * Khung xem 3D dùng chung cho mọi loại tế bào người. Mô hình một khối
 * (hồng cầu, nơron) không có chip chọn phần; mô hình tách phần (ba loại
 * cơ) highlight được từng phần.
 *
 * Riêng tế bào lympho có ba chế độ B / T / NK (mockup duyệt
 * 2026-12-17): cùng một mô hình gốc, đổi nhóm dấu trình bày trên bề
 * mặt + nội dung panel theo dòng. Chế độ đọc từ `?mode=b|t|nk` phía
 * client (tránh useSearchParams làm trang tĩnh phải bọc Suspense) và
 * ghi lại bằng replaceState khi chuyển, giữ nguyên tham số khác.
 */
export function CellTypeViewer({
  type,
  detailAngle,
  motion,
}: {
  type: CellType;
  /** Xoay Y ban đầu (rad) của mô hình — xem `detailAngle` trong registry hub */
  detailAngle?: number;
  /** Tính cách chuyển động nhẹ — xem `motion` trong registry hub
   *  (micro-world.ts); không khai thì lõi render mặc định "breathing" */
  motion?: ModelMotionKind;
}) {
  const t = useTranslations("cellType");
  const locale = useLocale() as Locale;
  const isLymphocyte = type.id === "lymphocyte";
  const [mode, setMode] = useState<LymphocyteModeId>("b");

  useEffect(() => {
    if (!isLymphocyte) return;
    const param = new URLSearchParams(window.location.search).get("mode");
    if (isLymphocyteModeId(param)) setMode(param);
  }, [isLymphocyte]);

  const modeData = LYMPHOCYTE_MODES[mode];

  // Phần của chế độ hiện tại: nhân/vành bào tương lấy tên + mô tả từ
  // cell-types.json (chỉ đổi màu chip theo mockup), phần dấu lấy từ
  // lymphocyte-modes.ts.
  const modeParts = useMemo<CellPart[]>(() => {
    if (!isLymphocyte) return type.parts;
    const byId = new Map<string, CellPart>();
    for (const part of type.parts) {
      byId.set(part.id, {
        ...part,
        color: LYMPHOCYTE_BASE_PART_COLORS[part.id] ?? part.color,
      });
    }
    for (const part of LYMPHOCYTE_MARKER_PARTS) byId.set(part.id, part);
    return modeData.partIds
      .map((id) => byId.get(id))
      .filter((part): part is CellPart => Boolean(part));
  }, [isLymphocyte, type, modeData]);

  // Cảnh 3D cần hợp của mọi phần (mesh gốc + mọi nhóm dấu của ba chế
  // độ dựng một lần); chế độ chỉ quyết định nhóm dấu nào hiện và phần
  // nào bấm chọn được.
  const partIds = useMemo(() => {
    if (!isLymphocyte) {
      return type.parts.length > 0 ? type.parts.map((p) => p.id) : ["cell"];
    }
    return [
      ...type.parts.map((p) => p.id),
      ...LYMPHOCYTE_MARKER_PARTS.map((p) => p.id),
    ];
  }, [isLymphocyte, type]);

  const accentById = useMemo(() => {
    if (!isLymphocyte) {
      return Object.fromEntries(
        type.parts.map((p) => [p.id, p.color ?? type.accent]),
      );
    }
    return Object.fromEntries([
      ...type.parts.map((p) => [
        p.id,
        LYMPHOCYTE_BASE_PART_COLORS[p.id] ?? p.color ?? type.accent,
      ]),
      ...LYMPHOCYTE_MARKER_PARTS.map((p) => [p.id, p.color ?? type.accent]),
    ]);
  }, [isLymphocyte, type]);

  const surfaceMarkers = useMemo<SurfaceMarkersConfig | undefined>(() => {
    if (!isLymphocyte || !type.surfaceMarkers) return undefined;
    return {
      hostPartId: type.surfaceMarkers.hostPartId,
      groups: LYMPHOCYTE_MARKER_GROUPS,
    };
  }, [isLymphocyte, type]);

  // NK: vành bào tương trong mờ hơn để thấy hạt độc bên trong vành.
  const partOpacity = useMemo(
    () =>
      isLymphocyte && mode === "nk" ? { cytoplasm: 0.35 } : undefined,
    [isLymphocyte, mode],
  );

  const effectiveType = useMemo<CellType>(() => {
    if (!isLymphocyte) return type;
    return {
      ...type,
      name: modeData.name,
      role: modeData.body,
      parts: modeParts,
      facts: [
        { text: modeData.fact, source: LYMPHOCYTE_FACT_SOURCE },
        ...type.facts,
      ],
    };
  }, [isLymphocyte, type, modeData, modeParts]);

  const txt = (f: { vi: string; en: string }) =>
    locale === "en" ? f.en : f.vi;

  const switchMode = (
    next: LymphocyteModeId,
    selected: string | null,
    onSelect: (id: string | null) => void,
  ) => {
    setMode(next);
    // Phần đang chọn không còn ở chế độ mới (vd BCR → T) thì bỏ chọn
    // để panel/camera không trỏ vào phần đã ẩn.
    if (selected && !LYMPHOCYTE_MODES[next].partIds.includes(selected)) {
      onSelect(null);
    }
    const url = new URL(window.location.href);
    url.searchParams.set("mode", next);
    window.history.replaceState(null, "", url);
  };

  return (
    <ModelViewerShell
      title={txt(type.name)}
      scaleLabel={txt(type.size)}
      backHref="/micro-world"
      labels={{
        back: t("backToHub"),
        autoRotate: t("autoRotate"),
        resetView: t("resetView"),
        webglUnsupported: t("webglUnsupported"),
        loadingModel: t("loadingModel"),
      }}
      renderScene={({ selected, autoRotate, homeSignal, onSelect }) => (
        <ModelScene
          url={assetUrl(type.model)}
          partIds={partIds}
          accentById={accentById}
          selected={selected}
          autoRotate={autoRotate}
          homeSignal={homeSignal}
          onSelect={onSelect}
          modelRotationY={detailAngle}
          framing={FRAMING}
          presentation={{ motion, accent: type.accent }}
          surfaceMarkers={surfaceMarkers}
          activeMarkerPartIds={
            isLymphocyte ? modeData.markerPartIds : undefined
          }
          partOpacity={partOpacity}
          selectablePartIds={
            isLymphocyte ? modeParts.map((p) => p.id) : undefined
          }
          partLabels={Object.fromEntries(
            modeParts.map((p) => [p.id, txt(p.name)]),
          )}
        />
      )}
      mobileCanvasTopClass={isLymphocyte ? "top-[108px]" : undefined}
      renderTitleExtra={
        isLymphocyte
          ? ({ selected, onSelect }) => (
              <div
                role="group"
                aria-label={txt(LYMPHOCYTE_SWITCH_LABEL)}
                className="mt-2 flex w-[calc(100vw-1.5rem)] gap-1 rounded-full border border-white/10 bg-stage-panel/55 p-1 backdrop-blur-glass-md sm:w-[calc(100vw-2rem)] lg:w-auto"
              >
                {LYMPHOCYTE_MODE_IDS.map((id) => {
                  const active = id === mode;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => switchMode(id, selected, onSelect)}
                      className={cn(
                        "min-h-11 flex-1 rounded-full px-4 text-sm font-bold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD84D] lg:flex-none",
                        active
                          ? "bg-[#FFD84D] text-[#1a1400]"
                          : "text-white/70 hover:text-white",
                      )}
                    >
                      {txt(LYMPHOCYTE_MODES[id].switchLabel)}
                    </button>
                  );
                })}
              </div>
            )
          : undefined
      }
      renderStageOverlay={
        isLymphocyte
          ? () => (
              <div className="flex max-w-[72vw] flex-wrap gap-1.5 lg:max-w-sm">
                {modeData.legend.map((item) => (
                  <span
                    key={item.color + item.label.vi}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-stage-panel/70 px-2.5 py-1 text-xs text-white/90 backdrop-blur-glass-md"
                  >
                    <span
                      aria-hidden
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    {txt(item.label)}
                  </span>
                ))}
              </div>
            )
          : undefined
      }
      renderPanel={({ selected, onSelect }) => (
        <CellTypePanel
          type={effectiveType}
          selected={selected}
          onSelect={onSelect}
          extraAfterChips={
            isLymphocyte ? (
              <div className="mt-3">
                <p className="text-xs text-muted-foreground">
                  {txt(modeData.subtitle)}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {modeData.cdBadges.map((badge) => (
                    <span
                      key={badge.vi}
                      className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-xs font-bold tracking-wide text-amber-700 dark:text-amber-300"
                    >
                      {txt(badge)}
                    </span>
                  ))}
                </div>
              </div>
            ) : undefined
          }
          extraFooter={
            isLymphocyte ? (
              <div className="border-t px-4 py-4">
                <table className="w-full border-collapse text-xs leading-snug">
                  <thead>
                    <tr className="text-left text-muted-foreground">
                      <th scope="col" className="border-b py-1.5 pr-2 font-medium">
                        {txt(LYMPHOCYTE_CD_TABLE_HEADERS.line)}
                      </th>
                      <th scope="col" className="border-b py-1.5 pr-2 font-medium">
                        {txt(LYMPHOCYTE_CD_TABLE_HEADERS.receptor)}
                      </th>
                      <th scope="col" className="border-b py-1.5 pr-2 font-medium">
                        {txt(LYMPHOCYTE_CD_TABLE_HEADERS.cd)}
                      </th>
                      <th scope="col" className="border-b py-1.5 font-medium">
                        {txt(LYMPHOCYTE_CD_TABLE_HEADERS.job)}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {LYMPHOCYTE_CD_TABLE.map((row) => (
                      <tr
                        key={row.mode}
                        aria-current={row.mode === mode || undefined}
                        className={cn(
                          row.mode === mode && "bg-amber-500/10 font-medium",
                        )}
                      >
                        <th scope="row" className="border-b py-1.5 pr-2 text-left align-top">
                          {txt(row.line)}
                        </th>
                        <td className="border-b py-1.5 pr-2 align-top">
                          {txt(row.receptor)}
                        </td>
                        <td className="border-b py-1.5 pr-2 align-top whitespace-nowrap">
                          {txt(row.cd)}
                        </td>
                        <td className="border-b py-1.5 align-top">
                          {txt(row.job)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : undefined
          }
        />
      )}
      renderPeek={({ selected }) => {
        const part = effectiveType.parts.find((p) => p.id === selected);
        if (part) return { title: txt(part.name), summary: txt(part.note) };
        if (isLymphocyte) {
          const row = LYMPHOCYTE_CD_TABLE.find((r) => r.mode === mode);
          return {
            title: txt(modeData.name),
            summary: `${modeData.cdBadges.map(txt).join(" · ")} — ${row ? txt(row.job) : txt(modeData.subtitle)}`,
          };
        }
        // Chưa chọn phần: peek hiện tagline (khung cuối panel chỉ
        // còn dòng ghi công — quyết định chủ trang 2026-12-18).
        return { title: txt(type.name), summary: txt(type.tagline) };
      }}
      footerNote={
        <>
          {t("creditBy")}{" "}
          <a
            href={type.credit.url}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-foreground"
          >
            “{type.credit.title}” — {type.credit.author}
          </a>{" "}
          ({type.credit.license},{" "}
          {type.credit.url.includes("sketchfab.com")
            ? "Sketchfab"
            : type.credit.url.includes("3d.nih.gov")
              ? "NIH 3D"
              : type.credit.url.includes("rcsb.org")
                ? "RCSB PDB"
                : type.credit.url.includes("neuromorpho.org")
                  ? "NeuroMorpho.Org"
                  : type.credit.url.includes("sciencepedia")
                    ? "Sciencepedia"
                    : "Tactiles"})
          .
        </>
      }
    />
  );
}
