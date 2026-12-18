"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, Pause, Play, RotateCw } from "lucide-react";

import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import type { ChemElement } from "@/lib/periodic-table/elements";
import {
  ContextLostGuard,
  GestureHint,
  StageFullscreenButton,
  StageResetButton,
  WebGLGate,
} from "@/components/tools/shell-kit";
import { useStageFullscreen } from "@/components/immersive/immersive-chrome";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { AtomMode } from "./atom-scene";
import { ELECTRON_COLOR, NEUTRON_COLOR, PROTON_COLOR } from "./atom-colors";

const AtomScene = dynamic(
  () => import("./atom-scene").then((mod) => mod.AtomScene),
  {
    ssr: false,
    loading: () => <AtomSceneFallback />,
  },
);

function AtomSceneFallback() {
  const t = useTranslations("periodicTable.atom");
  return (
    <div
      role="status"
      className="grid h-full w-full place-items-center bg-stage-bg"
    >
      <span className="flex items-center gap-3 text-sm text-white/70">
        <Loader2 className="size-4 animate-spin" />
        {t("loading")}
      </span>
    </div>
  );
}

/** Khung xem nguyên tử 3D: chuyển chế độ Bohr / lượng tử, tự xoay, tạm dừng. */
export function AtomViewer({ element }: { element: ChemElement }) {
  const t = useTranslations("periodicTable.atom");
  const locale = useLocale();
  const [mode, setMode] = useState<AtomMode>("bohr");
  const [playing, setPlaying] = useState(true);
  const [spin, setSpin] = useState(true);
  const reducedMotion = usePrefersReducedMotion();
  const [resetSignal, setResetSignal] = useState(0);
  const { frameRef, isFullscreen, toggleFullscreen } =
    useStageFullscreen<HTMLDivElement>();
  const neutrons = Math.max(0, Math.round(element.mass) - element.number);

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={frameRef}
        className={cn(
          "relative aspect-square w-full overflow-hidden rounded-2xl border border-white/10",
          isFullscreen && "aspect-auto h-full rounded-none bg-stage-bg",
        )}
      >
        <WebGLGate unsupportedLabel={t("webglUnsupported")}>
          <ContextLostGuard>
            <AtomScene
              key={`${element.number}-${mode}-${resetSignal}`}
              element={element}
              mode={mode}
              playing={playing && !reducedMotion}
              spin={spin && !reducedMotion}
            />
          </ContextLostGuard>
          <div className="absolute top-2 right-2 z-10 flex gap-1.5">
            <StageResetButton onReset={() => setResetSignal((n) => n + 1)} />
            <StageFullscreenButton
              isFullscreen={isFullscreen}
              onToggle={toggleFullscreen}
            />
          </div>
          <GestureHint
            storageKey="atom"
            variant="rotate"
            className="bottom-12"
          />
          <ul
            aria-label={t("legendLabel")}
            className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-black/55 px-3 py-1.5 text-meta text-white/90 backdrop-blur-glass"
          >
            {(
              [
                [PROTON_COLOR, t("protons", { count: element.number })],
                [NEUTRON_COLOR, t("neutrons", { count: neutrons })],
                [
                  ELECTRON_COLOR,
                  t("electrons", {
                    count: element.shells.reduce((a, b) => a + b, 0),
                  }),
                ],
              ] as const
            ).map(([color, label]) => (
              <li key={label} className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-2.5 flex-none rounded-full"
                  style={{ backgroundColor: color }}
                />
                {label}
              </li>
            ))}
          </ul>
        </WebGLGate>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          className="inline-flex gap-1.5"
          role="group"
          aria-label={locale === "en" ? "Atom model mode" : "Chế độ mô hình nguyên tử"}
        >
          {(["bohr", "quantum"] as AtomMode[]).map((m) => (
            <Chip
              key={m}
              selected={mode === m}
              onClick={() => setMode(m)}
              className="px-3"
            >
              {m === "bohr" ? t("bohr") : t("quantum")}
            </Chip>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setPlaying((v) => !v)}
          className="gap-1.5"
        >
          {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          {playing ? t("pause") : t("play")}
        </Button>
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
          <RotateCw className="size-3.5" />
          {t("spin")}
          <Switch checked={spin} onCheckedChange={setSpin} />
        </label>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        {t("nucleusNote", { p: element.number, n: neutrons })}
        {mode === "quantum" ? ` ${t("quantumNote")}` : ""}
      </p>
    </div>
  );
}
