"use client";

import { useTranslations } from "next-intl";

import type { Legend as LegendSpec } from "@/lib/earth-explorer/layers";
import {
  DEPTH_BANDS,
  PLATE_STYLES,
  quakeSize,
  SEAFLOOR_MAX_DEPTH,
  SEAFLOOR_RAMP,
  VOLCANO_COLOR,
  type Scene,
} from "@/lib/earth-explorer/scene";
import { useEarthFormat } from "./format";

/** Tên tiếng Việt cho 17 lớp phủ IGBP (GIBS chỉ phát tên tiếng Anh). */
const LAND_COVER_VI: Record<string, string> = {
  "Evergreen Needleleaf Forests": "Rừng lá kim thường xanh",
  "Evergreen Broadleaf Forests": "Rừng lá rộng thường xanh",
  "Deciduous Needleleaf Forests": "Rừng lá kim rụng lá",
  "Deciduous Broadleaf Forests": "Rừng lá rộng rụng lá",
  "Mixed Forests": "Rừng hỗn giao",
  "Closed Shrublands": "Cây bụi dày",
  "Open Shrublands": "Cây bụi thưa",
  "Woody Savannas": "Savan nhiều cây",
  Savannas: "Savan",
  Grasslands: "Đồng cỏ",
  "Permanent Wetlands": "Đất ngập nước thường xuyên",
  Croplands: "Đất trồng trọt",
  "Urban and Built-up Lands": "Đô thị, khu xây dựng",
  "Cropland/Natural Vegetation Mosaics": "Trồng trọt xen cây tự nhiên",
  "Permanent Snow and Ice": "Tuyết và băng vĩnh cửu",
  Barren: "Đất trống, hoang mạc",
  "Water Bodies": "Mặt nước",
  Unclassified: "Chưa phân loại",
};

function Ramp({ colors, labels, unit }: { colors: readonly string[]; labels: string[]; unit: string }) {
  return (
    <div>
      <div
        aria-hidden
        className="h-2.5 rounded-full border border-white/15"
        style={{ backgroundImage: `linear-gradient(90deg, ${colors.join(", ")})` }}
      />
      <div className="mt-1 flex justify-between text-meta text-white/75 tabular-nums">
        {labels.map((label, i) => (
          <span key={i}>
            {label}
            {i === labels.length - 1 && ` ${unit}`}
          </span>
        ))}
      </div>
    </div>
  );
}

export function LayerLegend({ legend }: { legend: LegendSpec }) {
  const { locale, num } = useEarthFormat();
  if ("classes" in legend) {
    return (
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-meta text-white/80">
        {legend.classes.map(([color, name]) => (
          <li key={name} className="flex items-start gap-1.5">
            <span aria-hidden className="mt-0.5 size-3 shrink-0 rounded-sm border border-white/20" style={{ background: color }} />
            {locale === "vi" ? (LAND_COVER_VI[name] ?? name) : name}
          </li>
        ))}
      </ul>
    );
  }
  return <Ramp colors={legend.colors} labels={legend.ticks.map((v) => num(v, 1))} unit={legend.unit} />;
}

export function SeafloorLegend() {
  const { num } = useEarthFormat();
  const steps = [SEAFLOOR_MAX_DEPTH, 8250, 5500, 2750, 0];
  return <Ramp colors={SEAFLOOR_RAMP} labels={steps.map((d) => (d ? `−${num(d)}` : "0"))} unit="m" />;
}

/** Chú giải cho động đất, núi lửa, ranh giới mảng — chỉ phần đang bật. */
export function EventLegend({ scene }: { scene: Scene }) {
  const t = useTranslations("earthExplorer.legend");
  const { locale } = useEarthFormat();
  return (
    <div className="space-y-3 text-meta text-white/80">
      {scene.quakes && (
        <div>
          <p className="font-semibold text-white">{t("quakeDepth")}</p>
          <ul className="mt-1 space-y-1">
            {DEPTH_BANDS.map((band) => (
              <li key={band.color} className="flex items-center gap-2">
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: band.color }} />
                {band.name[locale]}
              </li>
            ))}
          </ul>
          <p className="mt-2 font-semibold text-white">{t("quakeSize")}</p>
          <div className="mt-1 flex items-end gap-3">
            {[3, 5, 7, 9].map((mag) => (
              <span key={mag} className="flex flex-col items-center gap-1 tabular-nums">
                <span aria-hidden className="rounded-full bg-white/80" style={{ width: quakeSize(mag), height: quakeSize(mag) }} />
                {mag}
              </span>
            ))}
          </div>
        </div>
      )}
      {scene.volcanoes !== "off" && (
        <p className="flex items-center gap-2">
          <span aria-hidden className="size-2.5 rounded-full" style={{ background: VOLCANO_COLOR }} />
          {t("volcano")}
        </p>
      )}
      {scene.plates && (
        <div>
          <p className="font-semibold text-white">{t("plates")}</p>
          <ul className="mt-1 space-y-1">
            {Object.values(PLATE_STYLES).map((style) => (
              <li key={style.color} className="flex items-center gap-2">
                <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: style.color }} />
                {style.name[locale]}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
