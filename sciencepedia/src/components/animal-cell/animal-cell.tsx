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
 * khuôn với `solar-system.tsx`. Trang này có sân khấu riêng
 * (`animal-cell-scene.tsx`: rig đèn/phản xạ môi trường/khí quyển theo
 * chuẩn Synapse, khung nhà cố định đã kiểm chứng giữ nguyên) trên cùng
 * `PartModel` dùng chung; vỏ xem mô hình vẫn dùng chung với các trang
 * loại tế bào.
 */
const AnimalCellScene = dynamic(
  () => import("./animal-cell-scene").then((mod) => mod.AnimalCellScene),
  {
    ssr: false,
    loading: () => <SceneLoadingFallback />,
  },
);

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
      renderScene={({ selected, autoRotate, homeSignal, onSelect }) => {
        const organelle = ORGANELLES.find((o) => o.id === selected);
        return (
          <AnimalCellScene
            url={MODEL_URL}
            partIds={ORGANELLE_IDS}
            accentById={accentById}
            selected={selected}
            selectedLabel={
              organelle
                ? locale === "en"
                  ? organelle.name.en
                  : organelle.name.vi
                : null
            }
            autoRotate={autoRotate}
            homeSignal={homeSignal}
            onSelect={onSelect}
          />
        );
      }}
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
      footerNote={<>{t("credit")}</>}
    />
  );
}
