"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BookOpen, ExternalLink, Lightbulb } from "lucide-react";

import {
  CATEGORY_COLORS,
  elementName,
  formatMass,
  kelvinToCelsius,
  type ChemElement,
} from "@/lib/periodic-table/elements";
import { DISCOVERY_STORIES } from "@/lib/periodic-table/stories";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AtomViewer } from "./atom-viewer";
import { ShellDiagram } from "./shell-diagram";

/** "3d6" → 3d⁶ (dùng thẻ sup); "[Ar]" giữ nguyên. */
export function ConfigText({ config }: { config: string }) {
  const parts = config.split(" ");
  return (
    <span className="font-mono">
      {parts.map((tok, i) => {
        const m = tok.match(/^(\d+)([spdf])(\d+)$/);
        return (
          <span key={i}>
            {i > 0 ? " " : ""}
            {m ? (
              <>
                {m[1]}
                {m[2]}
                <sup>{m[3]}</sup>
              </>
            ) : (
              tok
            )}
          </span>
        );
      })}
    </span>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border bg-card/60 px-3 py-2.5">
      <dt className="text-label font-medium tracking-wide break-words text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm font-semibold break-words">{children}</dd>
    </div>
  );
}

/**
 * Nội dung panel chi tiết của một nguyên tố. Chỉ hiện trường dữ liệu nguồn
 * thật sự có — trường trống thì ẩn cả ô, không điền đoán.
 */
export function ElementDetail({ element }: { element: ChemElement }) {
  const t = useTranslations("periodicTable");
  const locale = useLocale();
  const color = CATEGORY_COLORS[element.category];
  const name = elementName(element, locale);
  const summary = locale === "en" ? element.summaryEn : element.summaryVi;
  const uses = element.uses
    ? locale === "en"
      ? element.uses.en
      : element.uses.vi
    : null;
  const bio = element.bioRole
    ? locale === "en"
      ? element.bioRole.en
      : element.bioRole.vi
    : null;
  const hasApplications = Boolean(uses?.length || bio);
  const story = DISCOVERY_STORIES.find((s) => s.symbol === element.symbol);

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {/* Đầu panel: ký hiệu lớn + tên + nhãn nhóm */}
      <div className="flex items-start gap-4">
        <div
          className="grid size-20 flex-none place-items-center rounded-2xl border-2"
          style={{
            borderColor: color,
            background: `linear-gradient(150deg, ${color}30, transparent 65%)`,
            boxShadow: `0 0 32px -6px ${color}66`,
          }}
        >
          <span className="font-display text-3xl font-bold">{element.symbol}</span>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            Z = {element.number} · {formatMass(element.mass)} u
          </p>
          <h2 className="font-display text-2xl leading-tight font-bold">{name}</h2>
          <p className="text-sm text-muted-foreground">
            {locale === "en" ? element.nameVi : element.name}
          </p>
          <Badge
            variant="outline"
            className="mt-2"
            style={{ borderColor: `${color}88`, color }}
          >
            {t(`categories.${element.category}`)}
          </Badge>
        </div>
      </div>

      <Tabs defaultValue="overview">
        {/* Ở 360px ba nhãn tab bị ép/truncate (quét mobile 2026-12-08, L1):
            dưới sm thu đệm ngang + cỡ chữ một bậc để nhãn nằm trọn trong ô. */}
        <TabsList className="w-full">
          <TabsTrigger value="overview" className="min-w-0 flex-1 truncate max-sm:px-1.5 max-sm:text-xs">
            {t("detail.overview")}
          </TabsTrigger>
          <TabsTrigger value="atom" className="min-w-0 flex-1 truncate max-sm:px-1.5 max-sm:text-xs">
            {t("detail.atomTab")}
          </TabsTrigger>
          {hasApplications && (
            <TabsTrigger value="uses" className="min-w-0 flex-1 truncate max-sm:px-1.5 max-sm:text-xs">
              {t("detail.uses")}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="overview" className="flex flex-col gap-5 pt-4">
          <p className="text-sm leading-relaxed">{summary}</p>

          {story && (
            <section
              aria-label={t("stories.title")}
              className="rounded-2xl border bg-card/60 p-4"
              style={{ borderColor: `${color}55` }}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  <BookOpen className="size-4 text-sky-400" aria-hidden />
                  {t("stories.title")}
                </h3>
                <span className="rounded-full border px-2.5 py-1 text-meta font-semibold text-muted-foreground">
                  {story.year}
                </span>
              </div>
              <h4 className="mt-2.5 font-display text-lg leading-snug font-bold">
                {locale === "en" ? story.titleEn : story.titleVi}
              </h4>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {locale === "en" ? story.bodyEn : story.bodyVi}
              </p>
              <p className="mt-3 flex items-start gap-2 border-t pt-3 text-panel leading-relaxed">
                <Lightbulb className="mt-0.5 size-4 flex-none text-amber-400" aria-hidden />
                <span>
                  <span className="font-medium text-amber-500 dark:text-amber-300">
                    {t("stories.funFact")}:{" "}
                  </span>
                  {locale === "en" ? story.factEn : story.factVi}
                </span>
              </p>
            </section>
          )}

          <dl className="grid grid-cols-2 gap-2">
            <Fact label={t("detail.atomicMass")}>{formatMass(element.mass)} u</Fact>
            <Fact label={t("detail.phase")}>{t(`states.${element.phase}`)}</Fact>
            <Fact label={t("detail.group")}>{element.group}</Fact>
            <Fact label={t("detail.period")}>{element.period}</Fact>
            {element.density != null && (
              <Fact label={t("detail.density")}>
                {element.density} {element.densityUnit}
              </Fact>
            )}
            {element.meltK != null && (
              <Fact label={t("detail.meltingPoint")}>
                {kelvinToCelsius(element.meltK)} °C
              </Fact>
            )}
            {element.boilK != null && (
              <Fact label={t("detail.boilingPoint")}>
                {kelvinToCelsius(element.boilK)} °C
              </Fact>
            )}
            {element.electronegativity != null && (
              <Fact label={t("detail.electronegativity")}>
                {element.electronegativity}
              </Fact>
            )}
            {element.radiusPm != null && (
              <Fact label={t("detail.atomicRadius")}>{element.radiusPm} pm</Fact>
            )}
            {element.discoveredBy && (
              <Fact label={t("detail.discovery")}>{element.discoveredBy}</Fact>
            )}
          </dl>

          <div className="flex flex-col gap-3">
            <div>
              <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {t("detail.electronConfigShort")}
              </h3>
              <p className="mt-1 text-base">
                <ConfigText config={element.configSemantic} />
              </p>
              {element.configPredicted && (
                <p className="mt-1 text-xs text-amber-500/90">
                  {t("detail.predictedNote")}
                </p>
              )}
            </div>
            <div>
              <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {t("detail.electronConfig")}
              </h3>
              <p className="mt-1 text-sm break-words">
                <ConfigText config={element.config} />
              </p>
              <Link
                href={`/electron-configuration?z=${element.number}`}
                className="mt-1.5 inline-block text-sm font-semibold text-cyan-700 hover:underline dark:text-cyan-200"
              >
                {t("detail.viewElectronConfig")}
              </Link>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t("detail.shellDistribution")}
            </h3>
            <ShellDiagram element={element} />
          </div>
        </TabsContent>

        <TabsContent value="atom" className="pt-4">
          <AtomViewer element={element} />
        </TabsContent>

        {hasApplications && (
          <TabsContent value="uses" className="flex flex-col gap-4 pt-4">
            {uses && uses.length > 0 && (
              <ul className="flex flex-col gap-2">
                {uses.map((u) => (
                  <li
                    key={u}
                    className="flex items-start gap-2.5 rounded-xl border bg-card/60 px-3.5 py-2.5 text-sm"
                  >
                    <span
                      className="mt-[7px] size-1.5 flex-none rounded-full"
                      style={{ background: color }}
                      aria-hidden
                    />
                    {u}
                  </li>
                ))}
              </ul>
            )}
            {bio && (
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3.5 py-3">
                <h3 className="text-xs font-medium tracking-wide text-emerald-600 uppercase dark:text-emerald-400">
                  {t("detail.biologicalRole")}
                </h3>
                <p className="mt-1 text-sm leading-relaxed">{bio}</p>
              </div>
            )}
          </TabsContent>
        )}
      </Tabs>

      <div className="flex flex-col gap-2.5 border-t pt-4">
        <a
          href={element.source}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          {t("detail.source")}: Wikipedia — {element.name}
          <ExternalLink className="size-3" />
        </a>
      </div>
    </div>
  );
}
