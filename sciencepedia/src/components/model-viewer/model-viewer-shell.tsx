"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useProgress } from "@react-three/drei";
import { ArrowLeft, Loader2, Pause, Play, RotateCcw } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

/** Lớp phủ tiến độ tải — skeleton theo đúng cam kết giao diện đã duyệt. */
export function ModelLoaderOverlay({ label }: { label: string }) {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-[#030817]">
      <div className="w-56 space-y-3">
        <div className="h-3 w-3/4 animate-pulse rounded bg-white/15" />
        <div className="h-3 w-full animate-pulse rounded bg-white/10" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-white/10" />
        <p className="flex items-center gap-2 pt-2 text-sm text-white/60">
          <Loader2 className="size-4 animate-spin" />
          {label} {Math.round(progress)}%
        </p>
      </div>
    </div>
  );
}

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

/**
 * Vỏ trang xem mô hình dùng chung (Tế bào động vật + các loại tế bào):
 * thanh công cụ (về hub, tự xoay, đặt lại góc nhìn), khung canvas, kiểm
 * tra WebGL, lớp phủ tiến độ tải và panel thông tin (sheet dưới trên
 * mobile, cột phải trên desktop). Trạng thái chọn/tự xoay/về nhà do vỏ
 * giữ; trang cụ thể chỉ cắm cảnh 3D và panel qua hai hàm render — kể cả
 * các khác biệt nhỏ như cổng chuyển động giảm (trang loại tế bào tự áp
 * trong hàm render cảnh của mình).
 */
export function ModelViewerShell({
  backHref,
  labels,
  renderScene,
  renderPanel,
  footerNote,
}: {
  backHref: string;
  labels: ModelViewerLabels;
  renderScene: (state: ModelViewerSceneState) => ReactNode;
  renderPanel: (state: ModelViewerPanelState) => ReactNode;
  footerNote?: ReactNode;
}) {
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
          <Link href={backHref}>
            <ArrowLeft className="size-4" />
            {labels.back}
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
            {labels.autoRotate}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={resetView}>
            <RotateCcw className="size-4" />
            {labels.resetView}
          </Button>
        </div>
      </div>

      <div className="lg:flex lg:items-stretch lg:gap-4">
        <div className="relative h-[62vh] min-h-[420px] flex-1 overflow-hidden rounded-3xl border bg-[#030817] lg:h-[640px]">
          {webgl === false ? (
            <div className="grid h-full place-items-center px-6 text-center text-sm text-white/70">
              {labels.webglUnsupported}
            </div>
          ) : webgl ? (
            <>
              {renderScene({ selected, autoRotate, homeSignal, onSelect: setSelected })}
              <ModelLoaderOverlay label={labels.loadingModel} />
            </>
          ) : null}
        </div>

        {/* Mobile: panel xếp DƯỚI khung 3D theo dòng chảy thường — bản cũ
            phủ absolute lên đáy canvas che mất phần dưới của mô hình
            (chủ sở hữu báo 2026-12-08). Desktop dùng cột phải. */}
        <div className="mt-4 lg:hidden">
          {renderPanel({ selected, onSelect: setSelected })}
        </div>

        <div className="hidden w-[364px] shrink-0 lg:block lg:h-[640px]">
          {renderPanel({ selected, onSelect: setSelected })}
        </div>
      </div>

      {footerNote ? (
        <p className="mt-3 max-w-3xl text-xs leading-relaxed text-muted-foreground">
          {footerNote}
        </p>
      ) : null}
    </div>
  );
}
