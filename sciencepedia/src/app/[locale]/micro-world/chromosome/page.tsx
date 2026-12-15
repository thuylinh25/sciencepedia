import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, ArrowRight } from "lucide-react";

import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { buildMetadata, toolJsonLd } from "@/lib/seo";
import { assetUrl } from "@/lib/asset";
import { absoluteUrl } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  CHROMOSOME_NEIGHBORS,
  CHROMOSOME_PAGE,
} from "@/lib/cell/chromosome";
import { JsonLd } from "@/components/json-ld";
import { DnaModeSwitch } from "@/components/micro-world/dna/dna-mode-switch";
import { ChromosomeExperience } from "@/components/micro-world/dna/chromosome-experience";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";

/**
 * Trang Nhiễm sắc thể — route TĨNH `micro-world/chromosome`, cố ý
 * KHÔNG qua `[type]`/`cell-types.json`: các mục trong registry đó bắt
 * buộc có mô hình GLB thật (`models/<id>.glb`) và credit của mô hình,
 * mà nhiễm sắc thể không có mô hình 3D nào đạt chuẩn — bịa một mục
 * registry sẽ dựng liên kết tới file không tồn tại. Đoạn tĩnh thắng
 * `[type]` trong định tuyến của Next nên URL sạch vẫn giữ nguyên.
 * Vì cùng lý do, hub Thế giới vi mô không có thẻ MICRO_MODELS cho
 * trang này (thẻ hub nào cũng phủ lớp xem trước 3D từ GLB).
 */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const en = locale === "en";

  return buildMetadata({
    title: en ? CHROMOSOME_PAGE.name.en : CHROMOSOME_PAGE.name.vi,
    description: en ? CHROMOSOME_PAGE.intro.en : CHROMOSOME_PAGE.intro.vi,
    path: "/micro-world/chromosome",
    // Ảnh chia sẻ là ảnh nucleosome THẬT (cấp 2 của trải nghiệm) —
    // không bịa ảnh nhiễm sắc thể riêng không tồn tại trên R2.
    image: assetUrl("explore/nucleosome.jpg"),
    locale: locale as Locale,
  });
}

/** Một đầu của thẻ hành trình cuối trang — cùng ngôn ngữ thị giác với
 * `components/journey-card.tsx` (StationLink), nhưng JourneyCard chỉ
 * đọc được các trạm trong SCALE_CHAIN (chuỗi 8 trạm đã khoá bởi test),
 * mà hai đầu của trang này (DNA → Nhân tế bào) không phải hai trạm kề
 * nhau trong chuỗi đó nên thẻ được dựng tại chỗ với cùng class. */
function NeighborLink({
  href,
  direction,
  label,
  name,
  scale,
}: {
  href: string;
  direction: "previous" | "next";
  label: string;
  name: string;
  scale: string;
}) {
  const isNext = direction === "next";
  const Arrow = isNext ? ArrowRight : ArrowLeft;
  return (
    <Link
      href={href}
      className={cn(
        "group flex min-h-11 items-center gap-3.5 rounded-2xl border bg-card/40 p-4 transition-colors hover:bg-card sm:p-5",
        isNext && "flex-row-reverse text-right",
      )}
    >
      <span
        aria-hidden
        className="grid size-11 shrink-0 place-items-center rounded-full bg-amber-400/15 text-[1.375rem] leading-none"
      >
        {isNext ? "🧫" : "🧬"}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {label}
        </span>
        <span className="mt-0.5 block truncate font-display text-lg font-semibold">
          {name}
        </span>
        <span className="block text-xs text-muted-foreground">{scale}</span>
      </span>
      <Arrow
        aria-hidden
        className={cn(
          "size-5 shrink-0 text-muted-foreground transition-transform",
          isNext ? "group-hover:translate-x-0.5" : "group-hover:-translate-x-0.5",
        )}
      />
    </Link>
  );
}

export default async function ChromosomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const en = locale === "en";
  const txt = (f: { vi: string; en: string }) => (en ? f.en : f.vi);

  const tHub = await getTranslations("microWorld");
  const tJourney = await getTranslations("journey");

  return (
    <div className="container-page py-8">
      {/* Cùng quy ước với các trang vệ tinh của hub: lượt xem tính cho
          công cụ Thế giới vi mô. */}
      <ToolViewTracker toolId="micro-world" />
      <JsonLd
        data={toolJsonLd({
          title: txt(CHROMOSOME_PAGE.name),
          description: txt(CHROMOSOME_PAGE.intro),
          url: absoluteUrl(`/${locale}/micro-world/chromosome`),
          locale: locale as Locale,
          breadcrumb: [
            { name: "Sciencepedia", url: absoluteUrl(`/${locale}`) },
            { name: tHub("title"), url: absoluteUrl(`/${locale}/micro-world`) },
            {
              name: txt(CHROMOSOME_PAGE.name),
              url: absoluteUrl(`/${locale}/micro-world/chromosome`),
            },
          ],
          learningResourceType: "Interactive simulation",
        })}
      />

      <header className="mb-5">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          {txt(CHROMOSOME_PAGE.title)}
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          {txt(CHROMOSOME_PAGE.intro)}
        </p>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {en ? "Source" : "Nguồn"}: {CHROMOSOME_PAGE.introSource}
        </p>
      </header>

      <DnaModeSwitch active="chromosome" />
      <ChromosomeExperience />

      {/* Cuối trang: thẻ hành trình riêng của chuỗi học DNA → … → Nhân
          (SCALE_CHAIN không đổi). Trước = DNA, sau = Nhân tế bào. */}
      <section aria-labelledby="chromosome-journey-heading" className="mt-12 border-t pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2
            id="chromosome-journey-heading"
            className="font-display text-2xl font-bold tracking-tight"
          >
            {tJourney("card.heading")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {txt(CHROMOSOME_PAGE.name)} · {txt(CHROMOSOME_NEIGHBORS.next.scale)}
          </p>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <NeighborLink
            href={CHROMOSOME_NEIGHBORS.previous.href}
            direction="previous"
            label={tJourney("card.previous")}
            name={txt(CHROMOSOME_NEIGHBORS.previous.name)}
            scale={txt(CHROMOSOME_NEIGHBORS.previous.scale)}
          />
          <NeighborLink
            href={CHROMOSOME_NEIGHBORS.next.href}
            direction="next"
            label={tJourney("card.next")}
            name={txt(CHROMOSOME_NEIGHBORS.next.name)}
            scale={txt(CHROMOSOME_NEIGHBORS.next.scale)}
          />
        </div>
      </section>
    </div>
  );
}
