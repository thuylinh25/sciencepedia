"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";

import { journeyThumb, JOURNEYS, type Journey, type JourneyId, type JourneyStep } from "@/lib/earth-explorer/journeys";
import { Button } from "@/components/ui/button";
import { StageIconButton } from "@/components/tools/shell-kit";
import { cn } from "@/lib/utils";
import { useEarthFormat } from "./format";
import { SourceLink } from "./ui";

export function JourneyList({ onStart }: { onStart: (id: JourneyId) => void }) {
  const t = useTranslations("earthExplorer.journey");
  const { locale } = useEarthFormat();
  return (
    <ul className="space-y-1.5">
      {JOURNEYS.map((journey) => (
        <li key={journey.id}>
          <button
            type="button"
            onClick={() => onStart(journey.id)}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-1.5 pr-3 text-left transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white/70"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- ảnh 4 KB dựng sẵn đúng cỡ, không cần srcset */}
            <img
              src={journeyThumb(journey.id)}
              alt=""
              width={72}
              height={52}
              loading="lazy"
              decoding="async"
              className="h-[52px] w-[72px] shrink-0 rounded-lg bg-white/10 object-cover"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm leading-snug font-semibold text-white">{journey.name[locale]}</span>
              <span className="mt-0.5 block truncate text-meta text-white/70">
                {t("steps", { count: journey.steps.length })} · {journey.tagline[locale]}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function JourneyPanel({
  journey,
  index,
  onIndex,
  onReplay,
  onExit,
  legend,
}: {
  journey: Journey;
  index: number;
  onIndex: (index: number) => void;
  /** Đưa camera về đúng góc của bước sau khi người xem tự xoay đi. */
  onReplay: () => void;
  onExit: () => void;
  /** Chú giải của cảnh, chỉ hiện dưới lg (màn hình rộng có cột trái). */
  legend?: ReactNode;
}) {
  const t = useTranslations("earthExplorer.journey");
  const tSheets = useTranslations("earthExplorer.sheets");
  const { locale } = useEarthFormat();
  const step = journey.steps[index];
  const last = index === journey.steps.length - 1;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // Trình đọc màn hình đọc bước mới; không cuộn trang theo.
    heading.current?.focus({ preventScroll: true });
  }, [journey.id, index]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-start justify-between gap-2 px-4 pt-3">
        <div className="min-w-0">
          <p className="truncate text-meta font-semibold text-stage-accent">{journey.name[locale]}</p>
          <p className="text-meta text-white/70 tabular-nums">
            {t("progress", { step: index + 1, total: journey.steps.length })}
          </p>
        </div>
        <StageIconButton label={t("exit")} onClick={onExit} className="-mt-1 -mr-1.5 border-transparent bg-transparent">
          <X className="size-4" aria-hidden />
        </StageIconButton>
      </header>
      <div
        role="progressbar"
        aria-label={journey.name[locale]}
        aria-valuemin={1}
        aria-valuemax={journey.steps.length}
        aria-valuenow={index + 1}
        className="mx-4 mt-2 h-1 overflow-hidden rounded-full bg-white/15"
      >
        <div
          className="h-full rounded-full bg-stage-accent transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${((index + 1) / journey.steps.length) * 100}%` }}
        />
      </div>

      <div key={`${journey.id}-${index}`} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        <h2 ref={heading} tabIndex={-1} className="font-display text-xl leading-snug font-bold outline-none">
          {step.title[locale]}
        </h2>
        <p className="text-sm leading-relaxed text-white/90">{step.body[locale]}</p>
        {step.more && (
          <details className="group rounded-xl border border-white/10 bg-white/[0.04] px-3">
            <summary className="flex min-h-11 cursor-pointer items-center text-xs font-semibold text-white/90 focus-visible:outline-2 focus-visible:outline-white/70 lg:min-h-9">
              {t("more")}
            </summary>
            <p className="pb-3 text-xs leading-relaxed text-white/80">{step.more[locale]}</p>
          </details>
        )}
        {legend && (
          <details className="rounded-xl border border-white/10 bg-white/[0.04] px-3 lg:hidden">
            <summary className="flex min-h-11 cursor-pointer items-center text-xs font-semibold text-white/90 focus-visible:outline-2 focus-visible:outline-white/70">
              {tSheets("info")}
            </summary>
            <div className="pb-3">{legend}</div>
          </details>
        )}
        {step.check && <Checkpoint check={step.check} />}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-meta text-white/70">
          {t("sources")}
          {step.sources.map((source) => (
            <SourceLink key={source.url} {...source} />
          ))}
        </div>
      </div>

      <footer className="flex items-center gap-2 border-t border-white/10 px-4 py-2.5">
        <Button
          type="button"
          variant="stage-ghost"
          size="sm"
          disabled={index === 0}
          onClick={() => onIndex(index - 1)}
          aria-label={t("previous")}
        >
          <ArrowLeft aria-hidden />
        </Button>
        <Button type="button" variant="stage-ghost" size="sm" onClick={onReplay}>
          {t("replay")}
        </Button>
        <Button
          type="button"
          variant="stage"
          size="sm"
          className="ml-auto"
          onClick={() => (last ? onExit() : onIndex(index + 1))}
        >
          {t(last ? "finish" : "next")}
          {!last && <ArrowRight aria-hidden />}
        </Button>
      </footer>
    </div>
  );
}

function Checkpoint({ check }: { check: NonNullable<JourneyStep["check"]> }) {
  const t = useTranslations("earthExplorer.journey");
  const { locale } = useEarthFormat();
  const [chosen, setChosen] = useState<number | null>(null);
  const done = chosen === check.answer;
  return (
    <fieldset className="rounded-xl border border-sky-300/30 bg-sky-300/[0.07] p-3">
      <legend className="sr-only">{t("check")}</legend>
      <p className="text-sm leading-snug font-semibold">{check.question[locale]}</p>
      <div className="mt-2 space-y-1.5">
        {check.options.map((option, i) => {
          const right = done && i === check.answer;
          const wrong = chosen === i && !done;
          return (
            <button
              key={i}
              type="button"
              disabled={done}
              onClick={() => setChosen(i)}
              className={cn(
                "flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left text-xs leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-white/70 lg:min-h-9",
                right
                  ? "border-emerald-300/70 bg-emerald-400/15 text-white"
                  : wrong
                    ? "border-rose-300/60 bg-rose-400/10 text-white"
                    : "border-white/15 text-white/90 enabled:hover:bg-white/10",
              )}
            >
              {option[locale]}
              {right && <Check className="size-4 shrink-0 text-emerald-300" aria-hidden />}
              {wrong && <X className="size-4 shrink-0 text-rose-300" aria-hidden />}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="text-xs leading-relaxed text-white/85 not-empty:mt-2">
        {done ? check.explain[locale] : chosen !== null ? t("tryAgain") : ""}
      </p>
    </fieldset>
  );
}
