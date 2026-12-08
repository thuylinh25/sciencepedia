"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { ArrowLeft, Loader2, Pause, Play, RotateCcw } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { assetUrl } from "@/lib/asset";
import type { OrganelleArticle } from "@/lib/cell/organelles";
import { Button } from "@/components/ui/button";
import { CellLoaderOverlay } from "./cell-scene";
import { OrganellePanel } from "./organelle-panel";

const MODEL_URL = assetUrl("models/animal-cell.glb");

/**
 * Cảnh 3D chỉ chạy ở trình duyệt (WebGL) — nạp động với ssr: false, cùng
 * khuôn với `solar-system.tsx`.
 */
const CellScene = dynamic(
  () => import("./cell-scene").then((mod) => mod.CellScene),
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

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl") || canvas.getContext("experimental-webgl")),
    );
  } catch {
    return false;
  }
}

export function AnimalCell({
  articles,
}: {
  articles: Record<string, OrganelleArticle[]>;
}) {
  const t = useTranslations("cell");
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [homeSignal, setHomeSignal] = useState(0);

  useEffect(() => {
    setWebgl(supportsWebGL());
  }, []);

  const resetView = () => {
    setSelected(null);
    setHomeSignal((n) => n + 1);
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/micro-world">
            <ArrowLeft className="size-4" />
            {t("backToHub")}
          </Link>
        </Button>
        <div className="ms-auto flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAutoRotate((v) => !v)}
            aria-pressed={autoRotate}
          >
            {autoRotate ? (
              <Pause className="size-4" />
            ) : (
              <Play className="size-4" />
            )}
            {t("autoRotate")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={resetView}>
            <RotateCcw className="size-4" />
            {t("resetView")}
          </Button>
        </div>
      </div>

      <div className="lg:flex lg:items-stretch lg:gap-4">
        <div className="relative h-[62vh] min-h-[420px] flex-1 overflow-hidden rounded-3xl border bg-[#030817] lg:h-[640px]">
          {webgl === false ? (
            <div className="grid h-full place-items-center px-6 text-center text-sm text-white/70">
              {t("webglUnsupported")}
            </div>
          ) : webgl ? (
            <>
              <CellScene
                url={MODEL_URL}
                selected={selected}
                autoRotate={autoRotate}
                homeSignal={homeSignal}
                onSelect={setSelected}
              />
              <CellLoaderOverlay label={t("loadingModel")} />
            </>
          ) : null}
        </div>

        {/* Mobile: panel xếp DƯỚI khung 3D theo dòng chảy thường — bản cũ
            phủ absolute lên đáy canvas che mất phần dưới của tế bào (chủ
            sở hữu báo 2026-12-08). Desktop dùng cột phải bên dưới. */}
        <div className="mt-4 lg:hidden">
          <OrganellePanel
            selected={selected}
            articles={articles}
            onSelect={setSelected}
          />
        </div>

        <div className="hidden w-[364px] shrink-0 lg:block lg:h-[640px]">
          <OrganellePanel
            selected={selected}
            articles={articles}
            onSelect={setSelected}
          />
        </div>
      </div>

      <p className="mt-3 max-w-3xl text-xs leading-relaxed text-muted-foreground">
        {t("schematicNote")} {t("credit")}
      </p>
    </div>
  );
}
