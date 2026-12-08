"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";

import { assetUrl } from "@/lib/asset";
import {
  ORGANELLES,
  ORGANELLE_IDS,
  type OrganelleArticle,
} from "@/lib/cell/organelles";
import type { ModelFraming } from "@/components/model-viewer/model-scene";
import { ModelViewerShell } from "@/components/model-viewer/model-viewer-shell";
import { OrganellePanel } from "./organelle-panel";

const MODEL_URL = assetUrl("models/animal-cell.glb");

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
    loading: () => (
      <div className="grid h-full w-full place-items-center bg-[#030817]">
        <span className="flex items-center gap-3 text-sm text-white/60">
          <Loader2 className="size-4 animate-spin" />
          …
        </span>
      </div>
    ),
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
  const accentById = useMemo(
    () => Object.fromEntries(ORGANELLES.map((o) => [o.id, o.color])),
    [],
  );

  return (
    <ModelViewerShell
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
      footerNote={
        <>
          {t("schematicNote")} {t("credit")}
        </>
      }
    />
  );
}
