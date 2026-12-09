"use client";

import { useLocale, useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import {
  buildContinueCards,
  type ContinueCard,
} from "@/lib/continue-explore";
import { SYSTEM_IDS } from "@/lib/human-atlas/anatomy";
import { microModelById } from "@/lib/micro-world";
import { findCatalogEntry } from "@/lib/night-sky/catalog";
import { LEARN_LESSONS } from "@/lib/night-sky/learn-content";
import { useProgressSnapshot } from "@/lib/progress";

/**
 * Rail "Tiếp tục khám phá" — đứng ngay dưới hero, trên thanh hành
 * trình kích thước (kiểm toán UX di động 2026-12-09, H-7 + §13.6 +
 * mockup khung A đã duyệt; Medium #6, phần UI).
 *
 * ## Trung thực về trạng thái
 *
 * Tiến độ chỉ nằm ở localStorage của chính máy người xem (kho tổng
 * quát ở `lib/progress.ts`), nên component này là client và tuân hai
 * quy tắc:
 *
 * - Chưa mount xong (snapshot `null`) hoặc chưa có bất kỳ tiến độ thật
 *   nào → KHÔNG render gì cả. Không khung giữ chỗ, không thẻ mẫu:
 *   người mới thấy trang chủ như cũ, người quay lại thấy đúng việc họ
 *   đang dở. Đây cũng là lý do rail không có mặt trong HTML tĩnh.
 * - Mọi con số trên thẻ đều tính từ dữ liệu thật qua
 *   `buildContinueCards` (tổng bài học của lộ trình, tổng hệ của bộ
 *   dữ liệu Atlas, tổng mô hình live) — không số nào viết tay ở đây.
 *
 * Thứ tự thẻ và trần 3 thẻ do `lib/continue-explore.ts` quyết (bài
 * đang dở → Atlas → mô hình → bài viết khi còn chỗ); component này
 * chỉ tra TÊN hiển thị từ đúng lib nội dung của từng loại: tên chòm
 * sao của bài học từ danh mục bầu trời, tên hệ từ `humanAtlas.
 * systemNames`, tên mô hình từ `MICRO_MODELS` — không bản sao nào.
 */

function ProgressBar({ ratio }: { ratio: number }) {
  return (
    <div
      aria-hidden
      className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10"
    >
      <div
        className="h-full rounded-full bg-primary"
        style={{ width: `${Math.round(ratio * 100)}%` }}
      />
    </div>
  );
}

function CardShell({
  href,
  title,
  line,
  ratio,
  cta,
}: {
  href: string;
  title: string;
  line: string;
  ratio: number | null;
  cta: string;
}) {
  return (
    <Link
      href={href}
      className="group w-[13.5rem] flex-none rounded-2xl border border-white/10 bg-white/[0.03] p-3 outline-none transition-colors hover:border-white/25 focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:w-[15rem]"
    >
      <span className="block text-[13.5px] leading-snug font-semibold text-white">
        {title}
      </span>
      <span className="mt-1 block text-xs leading-relaxed text-white/70">
        {line}
      </span>
      {ratio !== null && <ProgressBar ratio={ratio} />}
      <span className="mt-2.5 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#8fd0ff]">
        {cta}
        <ArrowRight
          aria-hidden
          className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
        />
      </span>
    </Link>
  );
}

export function ContinueExplore() {
  const t = useTranslations("home.continue");
  const tSystems = useTranslations("humanAtlas.systemNames");
  const locale = useLocale();
  const isEnglish = locale === "en";
  const snapshot = useProgressSnapshot();

  if (snapshot === null) return null;

  const cards = buildContinueCards(snapshot, (modelId) => {
    const model = microModelById(modelId);
    return model?.status === "live" ? (model.href ?? null) : null;
  });
  if (cards.length === 0) return null;

  const renderCard = (card: ContinueCard) => {
    switch (card.kind) {
      case "lessons": {
        const lesson = card.lessonId
          ? LEARN_LESSONS.find((item) => item.id === card.lessonId)
          : undefined;
        const name = lesson
          ? lesson.constellationIds
              .map((id) => findCatalogEntry(id))
              .filter((entry) => entry !== undefined)
              .map((entry) => (isEnglish ? entry.nameEn : entry.nameVi))
              .join(" · ")
          : "";
        const line = !lesson
          ? t("lessonsComplete", { total: card.total })
          : card.isCurrent
            ? lesson.number !== null
              ? t("lessonsProgress", {
                  n: lesson.number,
                  total: card.total,
                  name,
                })
              : t("lessonsIntro", { name })
            : t("lessonsNext", {
                done: card.done,
                total: card.total,
                name,
              });
        return (
          <CardShell
            key={card.kind}
            href={card.href}
            title={t("lessonsTitle")}
            line={line}
            ratio={card.ratio}
            cta={lesson ? t("lessonsCta") : t("lessonsCtaDone")}
          />
        );
      }
      case "atlas": {
        const known = (SYSTEM_IDS as readonly string[]).includes(
          card.systemId,
        );
        return (
          <CardShell
            key={card.kind}
            href={card.href}
            title={t("atlasTitle")}
            line={
              known
                ? t("atlasProgress", {
                    system: tSystems(
                      card.systemId as (typeof SYSTEM_IDS)[number],
                    ),
                    count: card.count,
                    total: card.total,
                  })
                : t("atlasProgressNoSystem", {
                    count: card.count,
                    total: card.total,
                  })
            }
            ratio={card.ratio}
            cta={t("atlasCta")}
          />
        );
      }
      case "models": {
        const model = microModelById(card.modelId);
        return (
          <CardShell
            key={card.kind}
            href={card.href}
            title={
              model ? (isEnglish ? model.nameEn : model.name) : card.modelId
            }
            line={t("modelsProgress", {
              count: card.count,
              total: card.total,
            })}
            ratio={card.ratio}
            cta={t("modelsCta")}
          />
        );
      }
      case "articles": {
        return (
          <CardShell
            key={card.kind}
            href={card.href}
            title={t("articlesTitle")}
            line={t("articlesProgress", { count: card.count })}
            ratio={null}
            cta={t("articlesCta")}
          />
        );
      }
    }
  };

  return (
    <section aria-label={t("title")} className="container-page mt-10">
      <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-tight sm:text-2xl">
        {t("title")}
        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary">
          {t("badge")}
        </span>
      </h2>
      <div className="mt-4 flex gap-2.5 overflow-x-auto pb-1">
        {cards.map(renderCard)}
      </div>
    </section>
  );
}
