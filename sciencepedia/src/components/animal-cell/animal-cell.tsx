"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";

import { assetUrl } from "@/lib/asset";
import { modelAssetKey } from "@/lib/glb-assets";
import {
  ORGANELLES,
  ORGANELLE_IDS,
  type OrganelleArticle,
} from "@/lib/cell/organelles";
import type { ModelFraming } from "@/components/model-viewer/model-scene";
import {
  ModelLoaderOverlay,
  ModelViewerShell,
} from "@/components/model-viewer/model-viewer-shell";
import { OrganellePanel } from "./organelle-panel";

/**
 * Màn chờ khi chunk cảnh 3D đang tải: dùng đúng lớp phủ tải của vỏ xem
 * mô hình (khung xương + nhãn) với cùng nhãn `loadingModel` mà trang
 * truyền cho vỏ, thay cho spinner + "…" tự chế trước đây (audit H-8).
 * Cần là component riêng vì nhãn lấy qua hook bản địa hoá.
 */
function SceneLoadingFallback() {
  const t = useTranslations("cell");
  return <ModelLoaderOverlay label={t("loadingModel")} />;
}

const MODEL_URL = assetUrl(modelAssetKey("animal-cell"));

/**
 * Cảnh 3D chỉ chạy ở trình duyệt (WebGL) — nạp động với ssr: false, cùng
 * khuôn với `solar-system.tsx`. Cảnh và vỏ xem mô hình nay dùng chung với
 * các trang loại tế bào (thư mục `model-viewer/`); trang này chỉ khai báo
 * khung nhà cố định đã kiểm chứng và panel bào quan của mình.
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

/** Khung nhà cố định: vị trí/tâm đã kiểm chứng khi dựng ảnh thẻ mô hình. */
const FRAMING: ModelFraming = {
  homeView: { position: [5.7, 5.0, 8.2], target: [-0.28, -0.1, 0.3] },
  focusClamp: [1.6, 40],
  homeClamp: [3, 40],
  camera: { position: [5.7, 5.0, 8.2], fov: 38, near: 0.1, far: 120 },
  controls: { minDistance: 1.2, maxDistance: 40, target: [-0.28, -0.1, 0.3] },
};

export function AnimalCell({
  articles,
}: {
  articles: Record<string, OrganelleArticle[]>;
}) {
  const t = useTranslations("cell");
  const locale = useLocale();
  const accentById = useMemo(
    () => Object.fromEntries(ORGANELLES.map((o) => [o.id, o.color])),
    [],
  );

  return (
    <ModelViewerShell
      title={t("title")}
      scaleLabel="~10–30 µm"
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
          url={MODEL_URL}
          partIds={ORGANELLE_IDS}
          accentById={accentById}
          selected={selected}
          autoRotate={autoRotate}
          homeSignal={homeSignal}
          onSelect={onSelect}
          framing={FRAMING}
        />
      )}
      renderPanel={({ selected, onSelect }) => (
        <OrganellePanel
          selected={selected}
          articles={articles}
          onSelect={onSelect}
        />
      )}
      renderPeek={({ selected }) => {
        const organelle = ORGANELLES.find((o) => o.id === selected);
        const txt = (f: { vi: string; en: string }) =>
          locale === "en" ? f.en : f.vi;
        return organelle
          ? { title: txt(organelle.name), summary: txt(organelle.function) }
          : { title: t("panelTitle"), summary: t("selectHint") };
      }}
      footerNote={
        <>
          {t("schematicNote")} {t("credit")}
        </>
      }
    />
  );
}
