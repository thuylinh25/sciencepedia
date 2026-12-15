"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { ArrowRight, X } from "lucide-react";

import { Link } from "@/i18n/navigation";
import type { Planet } from "@/lib/solar-data";
import { Button } from "@/components/ui/button";
import { InfoSheet } from "@/components/tools/info-sheet";

function formatKm(value: number, locale: string) {
  return new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
    notation: value >= 1_000_000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}

export function PlanetPanel({
  planet,
  onClose,
  locale,
}: {
  planet: Planet | null;
  onClose: () => void;
  locale: string;
}) {
  const t = useTranslations("solar");
  const tCommon = useTranslations("common");

  const rows = planet
    ? [
        {
          label: t("diameter"),
          value: `${formatKm(planet.realRadiusKm * 2, locale)} km`,
        },
        {
          label: t("distance"),
          value: `${formatKm(planet.realDistanceKm, locale)} km`,
        },
        {
          label: t("orbitalPeriod"),
          value:
            planet.orbitalPeriodDays >= 365
              ? `${(planet.orbitalPeriodDays / 365.25).toFixed(1)} ${locale === "en" ? "years" : "năm"}`
              : `${planet.orbitalPeriodDays} ${locale === "en" ? "days" : "ngày"}`,
        },
        {
          label: t("dayLength"),
          value: `${planet.dayLengthHours.toLocaleString(locale === "vi" ? "vi-VN" : "en-US")} h`,
        },
        { label: t("moons"), value: String(planet.moons) },
        {
          label: t("temperature"),
          value: `${planet.temperatureC}°C`,
        },
        { label: t("gravity"), value: `${planet.gravity} m/s²` },
      ]
    : [];

  /**
   * Thân thẻ hành tinh đã chọn (tên phụ + mô tả + bảng số đo + nút đọc
   * bài viết), dùng NGUYÊN VĂN ở cả hai nơi hiển thị: panel nổi desktop
   * (từ lg) và InfoSheet di động (dưới lg) — một nội dung, hai khuôn,
   * không chép tay hai bản lệch nhau (di trú Medium #2 phần 2, kiểm
   * toán 2026-12-09 §4/§5/H-3).
   */
  const planetBody = planet ? (
    <>
      <p className="mt-0.5 text-xs text-white/70">
        {locale === "en" ? planet.name : planet.nameEn}
      </p>

      <p className="mt-3 text-sm leading-relaxed text-white/75">
        {locale === "en" ? planet.descriptionEn : planet.descriptionVi}
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-meta text-white/70">{row.label}</dt>
            <dd className="mt-0.5 font-medium">{row.value}</dd>
          </div>
        ))}
      </dl>

      <Button asChild size="sm" variant="accent" className="mt-5 w-full">
        <Link href={`/articles/${planet.articleSlug}`}>
          {t("readMore")}
          <ArrowRight className="size-4" />
        </Link>
      </Button>
    </>
  ) : null;

  /** Dòng dữ kiện chính cho nấc peek của InfoSheet: hàng số đo ĐẦU TIÊN
   * của panel (đường kính) — cùng quy ước với Dải Ngân Hà ở đợt 1, nơi
   * peek lấy facts[0]. Đường kính là con số định danh hành tinh mà
   * người xem so sánh đầu tiên, và nó đã đứng đầu bảng sẵn. */
  const peekFact =
    rows.length > 0 ? `${rows[0].label}: ${rows[0].value}` : null;

  return (
    <>
      <AnimatePresence>
        {planet && (
          <motion.aside
            key={planet.id}
            initial={{ opacity: 0, x: 32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 32 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            /* Desktop (từ lg): panel góc trên trái như cũ — đây là khuôn
               duy nhất panel nổi này còn phục vụ. Dưới lg panel ẩn hẳn
               (`max-lg:hidden`) và InfoSheet ngay dưới đảm nhiệm: tấm
               trượt đáy cũ ở mobile neo bằng một offset ma thuật bù cho
               thanh điều khiển của hai đời bố cục trước (kiểm toán L-4)
               và nút đóng ~28px của nó (H-1) biến mất cùng tấm trượt —
               sheet đóng bằng kéo xuống quá peek hoặc chọn rỗng. */
            className="absolute top-4 left-4 w-[min(22rem,calc(100%-2rem))] overflow-hidden rounded-2xl border border-white/10 bg-black/55 text-white backdrop-blur-glass-xl max-lg:hidden"
          >
            <div
              className="h-1.5 w-full"
              style={{ backgroundColor: planet.color }}
            />

            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  {locale === "en" ? planet.nameEn : planet.name}
                </h2>
                {/* Vùng chạm 40px bằng lớp giả -inset-1.5, hình nút giữ
                    nguyên (quét mobile 2026-12-09, H-1). Chỉ còn ở
                    desktop — bản di động đóng bằng cử chỉ của sheet. */}
                <button
                  type="button"
                  onClick={onClose}
                  className="relative rounded-full p-1.5 text-white/60 transition-colors after:absolute after:-inset-2.5 after:rounded-full after:content-[''] hover:bg-white/10 hover:text-white"
                  aria-label={tCommon("close")}
                >
                  <X className="size-4" />
                </button>
              </div>

              {planetBody}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Dưới lg: thẻ hành tinh đã chọn vào InfoSheet dùng chung —
          peek = tên hành tinh + đường kính, expanded = thân panel cũ
          đầy đủ; đổi hành tinh thì sheet về peek qua `resetKey`. */}
      <InfoSheet
        open={Boolean(planet)}
        onClose={onClose}
        resetKey={planet?.id}
        title={
          planet ? (locale === "en" ? planet.nameEn : planet.name) : ""
        }
        peekFact={peekFact}
        expandLabel={tCommon("expandDetails")}
        collapseLabel={tCommon("collapseDetails")}
      >
        {planetBody}
      </InfoSheet>
    </>
  );
}
