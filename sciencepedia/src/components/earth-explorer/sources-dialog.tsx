"use client";

import { useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";

import { BASE_SOURCES, LAYERS, type DataKind, type EarthLayer, type LayerSource } from "@/lib/earth-explorer/layers";
import { CESIUM_VERSION } from "@/lib/earth-explorer/cesium-loader";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useEarthFormat } from "./format";

/** Nguyên văn câu ghi công mà bộ Terrain Tiles bắt buộc (tilezen/joerd). */
const TERRAIN_CREDITS = [
  "ArcticDEM terrain data DEM(s) were created from DigitalGlobe, Inc., imagery and funded under National Science Foundation awards 1043681, 1559691, and 1542736",
  "Australia terrain data © Commonwealth of Australia (Geoscience Australia) 2017",
  "Austria terrain data © offene Daten Österreichs – Digitales Geländemodell (DGM) Österreich",
  "Canada terrain data contains information licensed under the Open Government Licence – Canada",
  "Europe terrain data produced using Copernicus data and information funded by the European Union - EU-DEM layers",
  "Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration",
  "Mexico terrain data source: INEGI, Continental relief, 2016",
  "New Zealand terrain data Copyright 2011 Crown copyright (c) Land Information New Zealand and the New Zealand Government (All rights reserved)",
  "Norway terrain data © Kartverket",
  "United Kingdom terrain data © Environment Agency copyright and/or database right 2015. All rights reserved",
  "United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey",
];

/** Dựng thẳng từ sổ lớp: thêm lớp mới là nó tự có mặt ở đây kèm giấy phép. */
export function SourcesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("earthExplorer");
  const { locale } = useEarthFormat();
  const rows: { key: string; role: string; kind: DataKind; source: LayerSource; limits?: string }[] = [
    ...BASE_SOURCES.map((s) => ({ key: s.name, role: s.role[locale], kind: s.kind, source: s })),
    ...(Object.values(LAYERS) as EarthLayer[]).map((l) => ({
      key: l.id,
      role: l.name[locale],
      kind: l.kind,
      source: l.source,
      limits: l.limits[locale],
    })),
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("sources.title")}</DialogTitle>
          <DialogDescription>{t("sources.intro")}</DialogDescription>
        </DialogHeader>
        <dl className="mt-2 grid gap-1.5 text-sm">
          {(["observed", "historical", "analysis", "model"] as const).map((kind) => (
            <div key={kind}>
              <dt className="inline font-semibold">{t(`kinds.${kind}.name`)}: </dt>
              <dd className="inline text-muted-foreground">{t(`kinds.${kind}.hint`)}</dd>
            </div>
          ))}
        </dl>
        <ul className="mt-3 space-y-4">
          {rows.map(({ key, role, kind, source, limits }) => (
            <li key={key} className="border-t border-border/60 pt-4">
              <h3 className="leading-snug font-semibold">{role}</h3>
              <p className="mt-1 text-sm">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline underline-offset-2 max-lg:min-h-11"
                >
                  {source.name}
                  <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                </a>
              </p>
              <p className="text-sm text-muted-foreground">
                {source.publisher} · {t(`kinds.${kind}.name`)} · {source.licence[locale]}
              </p>
              {limits && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{limits}</p>}
            </li>
          ))}
        </ul>
        <div className="border-t border-border/60 pt-4 text-sm leading-relaxed text-muted-foreground">
          <p>{t("sources.terrain")}</p>
          <p lang="en" className="mt-1">
            {TERRAIN_CREDITS.join("; ")}.
          </p>
        </div>
        <p className="border-t border-border/60 pt-4 text-sm leading-relaxed text-muted-foreground">
          {t("sources.engine", { version: CESIUM_VERSION })}
        </p>
      </DialogContent>
    </Dialog>
  );
}
