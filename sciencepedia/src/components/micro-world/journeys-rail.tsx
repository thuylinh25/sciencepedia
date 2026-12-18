import { ArrowRight, BookOpen } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { MICRO_MODELS } from "@/lib/micro-world";
import { JOURNEYS, type JourneyStep } from "@/lib/journeys";
import { StemCellJourney } from "@/components/micro-world/stem-cell-journey";
import { cn } from "@/lib/utils";

type ResolvedStep = { href: string; label: string; isArticle: boolean };

function resolveStep(
  step: JourneyStep,
  locale: string,
  articleTitles: Map<string, string>,
  toolLabels: Map<string, string>,
): ResolvedStep | null {
  if (step.kind === "model") {
    const model = MICRO_MODELS.find((m) => m.id === step.modelId);
    if (!model || model.status !== "live" || !model.href) return null;
    return {
      href: model.href,
      label: locale === "en" ? model.nameEn : model.name,
      isArticle: false,
    };
  }
  if (step.kind === "article") {
    // Chỉ bài ĐÃ XUẤT BẢN mới thành bước: trang hub lọc slug qua
    // getPublishedArticleTitles trước khi truyền xuống đây.
    const title = articleTitles.get(step.slug);
    if (!title) return null;
    return { href: `/articles/${step.slug}`, label: title, isArticle: true };
  }
  const label = toolLabels.get(step.href);
  if (!label) return null;
  return { href: step.href, label, isArticle: false };
}


/**
 * Mục Hành trình khám phá của hub Thế giới vi mô (audit H5; tái cấu
 * trúc 2026-12-18): hành trình biệt hoá tế bào gốc nổi bật trước, rồi
 * các hành trình theo chủ đề — chuỗi bài viết → công cụ → mô hình như
 * một dải bước có mũi tên. Mục này LUÔN hiện, độc lập với tìm/lọc của
 * thư viện mô hình phía dưới. Bước nào không còn đích thật (mô hình
 * chưa có trang, bài đã gỡ) thì tự rơi khỏi chuỗi; hành trình còn
 * dưới 3 bước thì không hiện.
 */
export function JourneysRail({
  locale,
  heading,
  intro,
  thematicHeading,
  articleTitles,
  toolLabels,
}: {
  locale: string;
  heading: string;
  intro: string;
  thematicHeading: string;
  articleTitles: Map<string, string>;
  toolLabels: Map<string, string>;
}) {
  const journeys = JOURNEYS.map((journey) => ({
    journey,
    steps: journey.steps
      .map((s) => resolveStep(s, locale, articleTitles, toolLabels))
      .filter((s): s is ResolvedStep => s !== null),
  })).filter((j) => j.steps.length >= 3);
  if (journeys.length === 0) return null;

  return (
    <section id="journeys" className="mt-10 scroll-mt-24 lg:scroll-mt-28">
      <h2 className="font-display text-[1.625rem] leading-[1.15] font-bold tracking-tight sm:text-3xl">
        {heading}
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{intro}</p>
      <StemCellJourney locale={locale} />
      <h3 className="mt-10 font-display text-xl font-bold sm:text-2xl">
        {thematicHeading}
      </h3>
      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {journeys.map(({ journey, steps }) => (
          <div
            key={journey.id}
            className="rounded-3xl border bg-card p-5 shadow-raised"
          >
            <h4 className="font-display text-xl font-bold break-words">
              {locale === "en" ? journey.title.en : journey.title.vi}
            </h4>
            <ol className="mt-4 flex flex-col gap-2">
              {steps.map((step, i) => (
                <li key={step.href} className="flex items-center gap-2">
                  <Link
                    href={step.href}
                    className={cn(
                      "group flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border px-3 py-2 text-sm",
                      "transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    )}
                  >
                    {step.isArticle && (
                      <BookOpen
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    )}
                    <span className="min-w-0 truncate font-medium group-hover:underline">
                      {step.label}
                    </span>
                  </Link>
                  {i < steps.length - 1 && (
                    <ArrowRight
                      className="size-4 shrink-0 rotate-90 text-muted-foreground"
                      aria-hidden
                    />
                  )}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
