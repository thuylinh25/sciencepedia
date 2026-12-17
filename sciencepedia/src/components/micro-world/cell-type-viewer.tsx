"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";

import type { Locale } from "@/i18n/routing";
import { assetUrl } from "@/lib/asset";
import type { CellType } from "@/lib/cell/cell-types";
import type { ModelFraming } from "@/components/model-viewer/model-scene";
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
 */
export function CellTypeViewer({
  type,
  detailAngle,
}: {
  type: CellType;
  /** Xoay Y ban đầu (rad) của mô hình — xem `detailAngle` trong registry hub */
  detailAngle?: number;
}) {
  const t = useTranslations("cellType");
  const locale = useLocale() as Locale;

  const partIds = useMemo(
    () => (type.parts.length > 0 ? type.parts.map((p) => p.id) : ["cell"]),
    [type],
  );
  const accentById = useMemo(
    () =>
      Object.fromEntries(
        type.parts.map((p) => [p.id, p.color ?? type.accent]),
      ),
    [type],
  );

  const txt = (f: { vi: string; en: string }) =>
    locale === "en" ? f.en : f.vi;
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
          surfaceMarkers={type.surfaceMarkers}
        />
      )}
      renderPanel={({ selected, onSelect }) => (
        <CellTypePanel type={type} selected={selected} onSelect={onSelect} />
      )}
      renderPeek={({ selected }) => {
        const part = type.parts.find((p) => p.id === selected);
        if (part) return { title: txt(part.name), summary: txt(part.note) };
        // Chưa chọn phần: peek hiện ghi chú trình bày (nếu có) để
        // công bố không bị chôn trong sheet đóng, không thì tagline.
        return {
          title: txt(type.name),
          summary: type.presentationNote
            ? txt(type.presentationNote)
            : txt(type.tagline),
        };
      }}
      footerNote={
        <>
          {type.presentationNote &&
            `${locale === "en" ? type.presentationNote.en : type.presentationNote.vi} `}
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
