"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useProgress } from "@react-three/drei";
import { Loader2 } from "lucide-react";

const GlobeScene = dynamic(
  () => import("./globe-scene").then((mod) => mod.GlobeScene),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-full w-full place-items-center">
        <Loader2 className="size-6 animate-spin text-white/50" />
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

function LoadOverlay({ label }: { label: string }) {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
      <span className="flex items-center gap-2 rounded-full bg-black/55 px-3.5 py-1.5 text-xs text-white/75 backdrop-blur-md">
        <Loader2 className="size-3.5 animate-spin" />
        {label} {Math.round(progress)}%
      </span>
    </div>
  );
}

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
  loadingLabel: string;
  webglUnsupportedLabel: string;
}) {
  const [webgl, setWebgl] = useState<boolean | null>(null);
  useEffect(() => {
    setWebgl(supportsWebGL());
  }, []);

  if (webgl === false) {
    return (
      <div className="grid h-full place-items-center px-6 text-center text-sm text-white/65">
        {webglUnsupportedLabel}
      </div>
    );
  }
  return (
    <div className="relative h-full w-full">
      {webgl && <GlobeScene {...sceneProps} />}
      <LoadOverlay label={loadingLabel} />
    </div>
  );
}
