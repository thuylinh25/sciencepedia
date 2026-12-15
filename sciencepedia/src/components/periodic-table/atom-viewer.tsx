"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, Pause, Play, RotateCw } from "lucide-react";

import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import type { ChemElement } from "@/lib/periodic-table/elements";
import { WebGLGate } from "@/components/tools/shell-kit";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { AtomMode } from "./atom-scene";

const AtomScene = dynamic(
  () => import("./atom-scene").then((mod) => mod.AtomScene),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-full w-full place-items-center bg-[#020617]">
        <span className="flex items-center gap-3 text-sm text-white/70">
          <Loader2 className="size-4 animate-spin" />
          …
        </span>
      </div>
    ),
  },
);

/** Khung xem nguyên tử 3D: chuyển chế độ Bohr / lượng tử, tự xoay, tạm dừng. */
export function AtomViewer({ element }: { element: ChemElement }) {
  const t = useTranslations("periodicTable.atom");
  const locale = useLocale();
  const [mode, setMode] = useState<AtomMode>("bohr");
  const [playing, setPlaying] = useState(true);
  const [spin, setSpin] = useState(true);
  const reducedMotion = usePrefersReducedMotion();
  const neutrons = Math.max(0, Math.round(element.mass) - element.number);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-white/10">
        <WebGLGate unsupportedLabel={t("webglUnsupported")}>
          <AtomScene
            key={`${element.number}-${mode}`}
            element={element}
            mode={mode}
            playing={playing && !reducedMotion}
            spin={spin && !reducedMotion}
          />
          <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2.5 py-1 text-[11px] text-white/85 backdrop-blur">
            {element.number} {t("protons")} · {neutrons} {t("neutrons")} ·{" "}
            {element.shells.reduce((a, b) => a + b, 0)} {t("electrons")}
          </span>
        </WebGLGate>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          className="inline-flex rounded-full border p-0.5"
          role="group"
          aria-label={locale === "en" ? "Atom model mode" : "Chế độ mô hình nguyên tử"}
        >
          {(["bohr", "quantum"] as AtomMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={cn(
                "max-lg:min-h-11 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                mode === m
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m === "bohr" ? t("bohr") : t("quantum")}
            </button>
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
