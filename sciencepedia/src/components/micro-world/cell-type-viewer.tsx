"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Loader2, Pause, Play, RotateCcw } from "lucide-react";

import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { assetUrl } from "@/lib/asset";
import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import type { CellType } from "@/lib/cell/cell-types";
import { Button } from "@/components/ui/button";
import { CellLoaderOverlay } from "@/components/animal-cell/cell-scene";
import { CellTypePanel } from "./cell-type-panel";

const CellTypeScene = dynamic(
  () => import("./cell-type-scene").then((mod) => mod.CellTypeScene),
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

/**
 * Khung xem 3D dùng chung cho mọi loại tế bào người: thanh công cụ (về hub,
 * tự xoay, đặt lại góc nhìn), khung canvas và panel thông tin. Mô hình một
 * khối (hồng cầu, nơron) không có chip chọn phần; mô hình tách phần (ba loại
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
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const [homeSignal, setHomeSignal] = useState(0);

  useEffect(() => {
    setWebgl(supportsWebGL());
  }, []);

  const partIds = useMemo(
    () =>
      type.parts.length > 0 ? type.parts.map((p) => p.id) : ["cell"],
    [type],
  );
  const accentById = useMemo(
    () => Object.fromEntries(type.parts.map((p) => [p.id, type.accent])),
    [type],
  );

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
              <CellTypeScene
                url={assetUrl(type.model)}
                partIds={partIds}
                accentById={accentById}
                selected={selected}
                autoRotate={autoRotate && !reducedMotion}
                homeSignal={homeSignal}
                onSelect={setSelected}
                modelRotationY={detailAngle}
              />
              <CellLoaderOverlay label={t("loadingModel")} />
            </>
          ) : null}
        </div>

        {/* Mobile: panel xếp DƯỚI khung 3D theo dòng chảy thường — bản cũ
            phủ absolute lên đáy canvas che mất nửa dưới mô hình (chủ sở
            hữu báo 2026-12-08 trên trang DNA). Desktop dùng cột phải. */}
        <div className="mt-4 lg:hidden">
          <CellTypePanel
            type={type}
            selected={selected}
            onSelect={setSelected}
          />
        </div>

        <div className="hidden w-[364px] shrink-0 lg:block lg:h-[640px]">
          <CellTypePanel
            type={type}
            selected={selected}
            onSelect={setSelected}
          />
        </div>
      </div>

      <p className="mt-3 max-w-3xl text-xs leading-relaxed text-muted-foreground">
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
                : "Tactiles"}).
      </p>
    </div>
  );
}
