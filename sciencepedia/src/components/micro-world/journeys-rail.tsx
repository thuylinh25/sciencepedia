import { ArrowRight, BookOpen } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { MICRO_MODELS } from "@/lib/micro-world";
import { JOURNEYS, STEM_CELL_JOURNEY, type JourneyStep } from "@/lib/journeys";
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
 * Thẻ nổi bật hành trình biệt hoá tế bào gốc (2026-12-17): sơ đồ vẽ
 * tay ghi nhãn rõ (tế bào gốc không có hình dạng riêng để dựng mô
 * hình đơn), ba mức tiềm năng, rồi các nhánh rẽ tới mô hình thật.
 * Đích chưa live tự ẩn — không link chết.
 */
function StemCellJourneyCard({ locale }: { locale: string }) {
  const en = locale === "en";
  const branches = STEM_CELL_JOURNEY.branches
    .map((branch) => ({
      branch,
      models: branch.modelIds
        .map((id) => MICRO_MODELS.find((m) => m.id === id))
        .filter((m) => m && m.status === "live" && m.href),
    }))
    .filter((b) => b.models.length > 0);
  if (branches.length === 0) return null;
  return (
    <article className="mt-6 rounded-3xl border bg-card p-5 shadow-raised sm:p-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div>
          <h3 className="font-display text-xl font-bold sm:text-2xl">
            {en ? STEM_CELL_JOURNEY.title.en : STEM_CELL_JOURNEY.title.vi}
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">
            {en ? STEM_CELL_JOURNEY.intro.en : STEM_CELL_JOURNEY.intro.vi}
          </p>
          {/* Sơ đồ minh hoạ: nhân lớn, ít bào quan — ghi nhãn rõ. */}
          <figure className="mt-4 flex items-center gap-4">
            <svg
              viewBox="0 0 120 120"
              className="size-28 shrink-0"
              role="img"
              aria-label={
                en
                  ? "Schematic of an undifferentiated stem cell: large nucleus, few organelles"
                  : "Sơ đồ tế bào gốc chưa biệt hoá: nhân lớn, ít bào quan"
              }
            >
              <circle cx="60" cy="60" r="52" className="fill-violet-500/15 stroke-violet-400/60" strokeWidth="2" />
              <circle cx="60" cy="60" r="30" className="fill-violet-500/40 stroke-violet-300/70" strokeWidth="2" />
              <circle cx="52" cy="52" r="8" className="fill-violet-300/50" />
              <ellipse cx="96" cy="38" rx="7" ry="4" className="fill-amber-400/60" transform="rotate(30 96 38)" />
              <ellipse cx="26" cy="88" rx="7" ry="4" className="fill-amber-400/60" transform="rotate(-20 26 88)" />
              <circle cx="92" cy="90" r="3" className="fill-sky-400/70" />
              <circle cx="30" cy="34" r="3" className="fill-sky-400/70" />
            </svg>
            <figcaption className="text-xs text-muted-foreground">
              {en
                ? "Schematic — large nucleus, few organelles. Not a model of one specific cell."
                : "Sơ đồ minh hoạ — nhân lớn, ít bào quan. Không phải mô hình một tế bào cụ thể."}
            </figcaption>
          </figure>
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            {STEM_CELL_JOURNEY.potency.map((level) => (
              <li key={level.term.en} className="rounded-xl border px-3 py-2">
                <span className="font-semibold">
                  {en ? level.term.en : level.term.vi}
                </span>
                <span className="text-muted-foreground">
                  {" — "}
                  {en ? level.text.en : level.text.vi}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="grid content-start gap-4 sm:grid-cols-2">
          {branches.map(({ branch, models }) => (
            <section key={branch.id} className="rounded-2xl border p-4">
              <h4 className="font-display text-base font-bold">
                {en ? branch.title.en : branch.title.vi}
              </h4>
              <p className="mt-1 text-xs text-muted-foreground">
                {en ? branch.source.en : branch.source.vi}
              </p>
              <ul className="mt-3 flex flex-col gap-2">
                {models.map(
                  (model) =>
                    model && (
                      <li key={model.id}>
                        <Link
                          href={model.href as string}
                          className="group flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors hover:bg-accent"
                        >
                          <span className="min-w-0 truncate font-medium group-hover:underline">
                            {en ? model.nameEn : model.name}
                          </span>
                          <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground" aria-hidden />
                        </Link>
                      </li>
                    ),
                )}
              </ul>
            </section>
          ))}
        </div>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        {en ? STEM_CELL_JOURNEY.sourceNote.en : STEM_CELL_JOURNEY.sourceNote.vi}
      </p>
    </article>
  );
}

/**
 * Các hành trình tuyển chọn của hub Thế giới vi mô (audit H5): chuỗi
 * bài viết → công cụ → mô hình hiển thị như một dải bước có mũi tên.
 * Bước nào không còn đích thật (mô hình chưa có trang, bài đã gỡ) thì
 * tự rơi khỏi chuỗi; hành trình còn dưới 3 bước thì không hiện.
 */
export function JourneysRail({
  locale,
  heading,
  articleTitles,
  toolLabels,
}: {
  locale: string;
  heading: string;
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
    <section className="mt-14">
      <h2 className="font-display text-[1.625rem] leading-[1.15] font-bold tracking-tight sm:text-3xl">
        {heading}
      </h2>
      <StemCellJourneyCard locale={locale} />
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {journeys.map(({ journey, steps }) => (
          <div
            key={journey.id}
            className="rounded-3xl border bg-card p-5 shadow-raised"
          >
            <h3 className="font-display text-xl font-bold">
              {locale === "en" ? journey.title.en : journey.title.vi}
            </h3>
            <ol className="mt-4 flex flex-col gap-2">
              {steps.map((step, i) => (
                <li key={step.href} className="flex items-center gap-2">
                  <Link
                    href={step.href}
                    className={cn(
                      "group flex min-w-0 flex-1 items-center gap-2 rounded-xl border px-3 py-2 text-sm",
                      "transition-colors hover:bg-accent",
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
