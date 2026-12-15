"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";

import {
  ContextLostGuard,
  SceneLoadOverlay,
  WebGLGate,
} from "@/components/tools/shell-kit";

function GlobeLoadingFallback() {
  const t = useTranslations("common");
  return (
    <div role="status" className="grid h-full w-full place-items-center">
      <Loader2 className="size-6 animate-spin text-white/50" aria-hidden />
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}

const GlobeScene = dynamic(
  () => import("./globe-scene").then((mod) => mod.GlobeScene),
  {
    ssr: false,
    loading: () => <GlobeLoadingFallback />,
  },
);

export function GlobeViewer({
  loadingLabel,
  webglUnsupportedLabel,
  ...sceneProps
}: {
  tempVsPI: number | null;
  showTemp: boolean;
  showKoppen: boolean;
  showIce: boolean;
  capNorthTheta: number;
  capSouthTheta: number;
  autoRotate: boolean;
  resetSignal?: number;
  loadingLabel: string;
  webglUnsupportedLabel: string;
}) {
  return (
    <WebGLGate
      unsupportedLabel={webglUnsupportedLabel}
      fallbackClassName="grid h-full place-items-center px-6 text-center text-sm text-white/70"
    >
      <div className="relative h-full w-full">
        <ContextLostGuard>
          <GlobeScene {...sceneProps} />
        </ContextLostGuard>
        <SceneLoadOverlay label={loadingLabel} variant="pill" />
      </div>
    </WebGLGate>
  );
}
