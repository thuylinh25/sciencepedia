import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, ChevronRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import {
  INTERACTIVE_TOOL_COUNT,
  MODELS_VIEW_HREF,
  TOOL_FIELD_CATEGORIES,
} from "@/lib/site-tools";
import {
  LIVE_MICRO_MODEL_COUNT,
  MICRO_MODEL_LIBRARY,
  OTHER_TOOL_CARDS,
  SCALE_MODEL_CARDS,
  TOOL_GROUPS,
  parseToolsView,
  type ToolCardEntry,
  type ToolsView,
} from "@/lib/tools-index";
import type { MicroModel } from "@/lib/micro-world";
import { SectionHeading } from "@/components/section-heading";
import { OrganizationNote } from "@/components/organization-note";
import { AssetImage } from "@/components/ui/asset-image";
import { cn } from "@/lib/utils";

/**
 * Mục lục công cụ DUY NHẤT của site, hai chế độ xem (kiểm toán kiến
 * trúc 2026-12-14, P1-2 — gộp trang `/models` cũ vào đây, `/models`
 * 301 về `?view=models`):
 *
 * - Theo lĩnh vực (`/tools`, mặc định): đích của tab Công cụ trên
 *   thanh tab dưới đáy. Danh sách sinh từ `TOOL_GROUPS`
 *   (`lib/tools-index.ts`), nối registry `SITE_TOOLS` với thẻ trang
 *   chủ `CARDS`, test khoá mọi công cụ có mặt đúng một lần.
 * - Thư viện mô hình (`/tools?view=models`): nội dung cũ của
 *   `/models` — thẻ ảnh của mọi công cụ, ba mô hình quy mô vũ trụ
 *   đứng riêng có huy hiệu tỉ lệ — cộng mục lục 32 mô hình Thế giới
 *   vi mô suy từ `MICRO_MODELS`. Không danh sách chép tay nào ở đây:
 *   nguồn duy nhất là registry `SITE_TOOLS` (+ `CARDS` cho ảnh/mô tả)
 *   và `MICRO_MODELS`; danh sách thứ ba trong `lib/models.ts` đã xoá.
 *
 * Tên công cụ lấy từ namespace `nav`, mô tả một dòng dùng lại
 * `explore.cards.<cardId>.body` — ĐÚNG chuỗi trang chủ đã hiển thị,
 * không viết bản rút gọn thứ hai (hai bản mô tả cho cùng một thứ là
 * hai bản sẽ lệch nhau). Tên/mô tả mô hình vi mô song ngữ nằm ngay
 * trong registry `MICRO_MODELS` như trên hub `/micro-world`.
 *
 * Đọc `searchParams` trên server (tiền lệ `?view=` của
 * electron-configuration): chế độ xem đúng ngay từ HTML đầu tiên —
 * link 301 từ `/models` và link sâu `?view=models` không phải chờ
 * hydration mới đổi nội dung, và metadata/canonical của hai chế độ
 * xem tách được cho SEO.
 */

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ view?: string | string[] }>;
};

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const view = parseToolsView((await searchParams).view);
  const t = await getTranslations({ locale, namespace: "tools" });

  if (view === "models") {
    return buildMetadata({
      title: t("modelsTitle"),
      description: t("modelsSubtitle", {
        tools: INTERACTIVE_TOOL_COUNT,
        models: LIVE_MICRO_MODEL_COUNT,
      }),
      path: MODELS_VIEW_HREF,
      locale: locale as Locale,
    });
  }

  return buildMetadata({
    title: t("title"),
    description: t("subtitle", { count: INTERACTIVE_TOOL_COUNT }),
    path: "/tools",
    locale: locale as Locale,
  });
}

/**
 * Công tắc hai chế độ xem. Là hai liên kết thật (không phải nút
 * client): địa chỉ chia sẻ được, quay lại/tiến lên của trình duyệt
 * đúng, và không cần JavaScript. `min-h-11` = sàn chạm 44px.
 */
function ViewToggle({
  view,
  label,
  toolsLabel,
  modelsLabel,
}: {
  view: ToolsView;
  label: string;
  toolsLabel: string;
  modelsLabel: string;
}) {
  const item = (active: boolean) =>
    cn(
      "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium transition-colors",
      active
        ? "bg-primary text-primary-foreground"
        : "text-muted-foreground hover:bg-muted hover:text-foreground",
    );

  return (
    <nav
      aria-label={label}
      className="mb-8 inline-flex flex-wrap gap-1 rounded-full border bg-card p-1"
    >
      <Link
        href="/tools"
        aria-current={view === "tools" ? "page" : undefined}
        className={item(view === "tools")}
      >
        {toolsLabel}
      </Link>
      <Link
        href={MODELS_VIEW_HREF}
        aria-current={view === "models" ? "page" : undefined}
        className={item(view === "models")}
      >
        {modelsLabel}
      </Link>
    </nav>
  );
}

function ToolCard({
  tool,
  title,
  body,
  openLabel,
  scaleBadge,
}: {
  tool: ToolCardEntry;
  title: string;
  body: string;
  openLabel: string;
  scaleBadge?: string;
}) {
  return (
    <Link
      href={tool.href}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-card shadow-raised transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-xl"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-space-900">
        <AssetImage
          src={tool.image}
          alt=""
          sizes="(max-width: 1024px) 100vw, 33vw"
          className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
        />
        {scaleBadge && (
          <span
            className="absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-glass"
            style={{ backgroundColor: `${tool.accent}cc` }}
          >
            {scaleBadge}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-xl font-bold group-hover:text-primary-strong">
          {title}
        </h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
          {body}
        </p>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary-strong">
          {openLabel}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}

function MicroModelRow({
  model,
  locale,
  soonLabel,
}: {
  model: MicroModel;
  locale: string;
  soonLabel: string;
}) {
  const name = locale === "en" ? model.nameEn : model.name;
  const scale = locale === "en" ? model.scaleEn : model.scale;
  const blurb = locale === "en" ? model.blurbEn : model.blurb;
  const live = model.status === "live" && model.href;

  const inner = (
    <>
      <span className="relative aspect-[8/5] w-24 shrink-0 overflow-hidden rounded-lg bg-space-900 sm:w-28">
        {model.image && (
          <AssetImage
            src={model.image}
            alt=""
            sizes="112px"
            className="object-cover"
          />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-sm font-semibold">{name}</span>
          <span
            className="rounded-full px-2 py-0.5 text-meta font-medium text-white"
            style={{ backgroundColor: `${model.color}cc` }}
          >
            {scale}
          </span>
          {!live && (
            <span className="text-meta font-medium text-muted-foreground">
              {soonLabel}
            </span>
          )}
        </span>
        <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-muted-foreground">
          {blurb}
        </span>
      </span>
      {live && (
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      )}
    </>
  );

  const className =
    "flex min-h-11 items-center gap-3 rounded-xl border bg-card p-3 transition-colors";

  // Mô hình chưa có trang thì hàng đứng yên — không bọc liên kết chết
  // (cùng quy tắc với hub Thế giới vi mô).
  return live ? (
    <Link
      href={model.href as string}
      className={cn(className, "hover:border-primary-strong/40")}
    >
      {inner}
    </Link>
  ) : (
    <div className={cn(className, "opacity-90")} aria-disabled="true">
      {inner}
    </div>
  );
}

export default async function ToolsPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const view = parseToolsView((await searchParams).view);

  const t = await getTranslations("tools");
  const tNav = await getTranslations("nav");
  const tExplore = await getTranslations("explore");
  const tMicro = await getTranslations("microWorld");
  const tOrg = await getTranslations("organization");

  const toggle = (
    <ViewToggle
      view={view}
      label={t("viewLabel")}
      toolsLabel={t("viewTools")}
      modelsLabel={t("viewModels")}
    />
  );

  if (view === "models") {
    return (
      <div className="container-page page-pad">
        <SectionHeading
          as="h1"
          title={t("modelsTitle")}
          subtitle={t("modelsSubtitle", {
            tools: INTERACTIVE_TOOL_COUNT,
            models: LIVE_MICRO_MODEL_COUNT,
          })}
        />
        {toggle}

        {/* Ba mô hình quy mô vũ trụ có thứ tự thật — nhỏ tới lớn — nên
            `<ol>` và huy hiệu đánh số kèm tỉ lệ, như trang /models cũ. */}
        <h2 className="font-display text-xl font-bold">{t("scaleGroup")}</h2>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">
          {t("scaleGroupNote")}
        </p>
        <ol className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {SCALE_MODEL_CARDS.map((tool, index) => (
            <li key={tool.href}>
              <ToolCard
                tool={tool}
                title={tNav(tool.navKey)}
                body={tExplore(`cards.${tool.cardId}.body`)}
                openLabel={t("open")}
                scaleBadge={`${index + 1}. ${tExplore(`cards.${tool.cardId}.scale`)}`}
              />
            </li>
          ))}
        </ol>

        <h2 className="mt-14 font-display text-xl font-bold">
          {t("otherGroup")}
        </h2>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">
          {t("otherGroupNote")}
        </p>
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {OTHER_TOOL_CARDS.map((tool) => (
            <li key={tool.href}>
              <ToolCard
                tool={tool}
                title={tNav(tool.navKey)}
                body={tExplore(`cards.${tool.cardId}.body`)}
                openLabel={t("openTool")}
              />
            </li>
          ))}
        </ul>

        <h2 className="mt-14 font-display text-xl font-bold">
          {t("microGroup")}
        </h2>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">
          {t("microGroupNote")}
        </p>
        <div className="space-y-10">
          {MICRO_MODEL_LIBRARY.map((section) => {
            const groupName = section.group
              ? locale === "en"
                ? section.group.nameEn
                : section.group.name
              : t("microLead");
            const groupNote = section.group
              ? locale === "en"
                ? section.group.descriptionEn
                : section.group.description
              : null;
            const headingId = `tools-micro-${section.group?.id ?? "lead"}`;
            return (
              <section key={headingId} aria-labelledby={headingId}>
                <h3
                  id={headingId}
                  className="text-label font-bold tracking-[0.1em] text-primary-strong uppercase"
                >
                  {groupName}
                </h3>
                {groupNote && (
                  <p className="mt-1 mb-3 text-sm text-muted-foreground">
                    {groupNote}
                  </p>
                )}
                <ul className="mt-3 grid grid-cols-1 gap-2 lg:grid-cols-2">
                  {section.models.map((model) => (
                    <li key={model.id}>
                      <MicroModelRow
                        model={model}
                        locale={locale}
                        soonLabel={tMicro("comingSoon")}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="container-page page-pad">
      <SectionHeading
        as="h1"
        title={t("title")}
        subtitle={t("subtitle", { count: INTERACTIVE_TOOL_COUNT })}
      />
      {toggle}
      {/* IA-02: bốn trục tổ chức liên hệ ra sao + link chéo. */}
      <OrganizationNote
        text={tOrg("toolsNote")}
        links={[
          { href: "/categories", label: tOrg("browseCategories") },
          { href: "/series", label: tOrg("browseSeries") },
        ]}
      />
      <div className="space-y-10">
        {TOOL_GROUPS.map((group) => (
          <section key={group.field} aria-labelledby={`tools-field-${group.field}`}>
            <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
              <h2
                id={`tools-field-${group.field}`}
                className="scroll-mt-24 text-label font-bold tracking-[0.1em] text-primary-strong uppercase"
              >
                {tNav(group.labelKey)}
              </h2>
              {/* IA-02: link chéo lĩnh vực công cụ → danh mục bài viết,
                  suy từ TOOL_FIELD_CATEGORIES (life phủ hai danh mục). */}
              {TOOL_FIELD_CATEGORIES[group.field].map((slug) => (
                <Link
                  key={slug}
                  href={`/categories/${slug}`}
                  className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-primary-strong"
                >
                  {tOrg("articlesInCategory", {
                    name: tOrg(`categoryNames.${slug}`),
                  })}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              ))}
            </div>
            {/* `grid-cols-1` (= minmax(0,1fr)) là bắt buộc: thiếu nó, cột
                implicit `auto` phình theo max-content của dòng `truncate`
                (nowrap) — thẻ rộng 811px, tràn ngang dưới 640px (MOB-01). */}
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {group.tools.map((tool) => (
                <li key={tool.href}>
                  <Link
                    href={tool.href}
                    className="flex min-h-14 items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary-strong/40"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary-strong">
                      <tool.icon className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {tNav(tool.navKey)}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {tExplore(`cards.${tool.cardId}.body`)}
                      </span>
                    </span>
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
