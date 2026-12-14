import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ChevronRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import { INTERACTIVE_TOOL_COUNT } from "@/lib/site-tools";
import { TOOL_GROUPS } from "@/lib/tools-index";
import { SectionHeading } from "@/components/section-heading";

/**
 * Trang mục lục Công cụ — đích của tab Công cụ trên thanh tab dưới đáy
 * (kiểm toán UX di động 2026-12-09, Medium #1 / §13.3; mockup đã duyệt
 * `medium-tabbar-home.html` khung B).
 *
 * Danh sách KHÔNG viết tay ở đây: nó sinh từ `TOOL_GROUPS`
 * (`lib/tools-index.ts`), vốn nối registry `SITE_TOOLS` (nhóm theo lĩnh
 * vực khoa học, chốt 2026-12-14) với thẻ trang chủ trong `CARDS`, và có
 * test khoá mọi công cụ của registry phải có mặt đúng một lần. Thêm
 * công cụ mới vào registry là trang này tự có thêm một hàng — đúng ghi
 * chú dưới khung B của mockup.
 *
 * Tên công cụ và tiêu đề nhóm lĩnh vực đều lấy từ namespace `nav`
 * (`nav.fields.*`) — cùng nhãn menu Công cụ ở header dùng, để hai lối
 * vào đọc giống hệt nhau. Mô tả một dòng lấy lại
 * `explore.cards.<cardId>.body` — ĐÚNG chuỗi trang chủ đã hiển thị cho
 * công cụ đó, không viết bản rút gọn thứ hai (hai bản mô tả cho cùng
 * một thứ là hai bản sẽ lệch nhau).
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "tools" });

  return buildMetadata({
    title: t("title"),
    description: t("subtitle", { count: INTERACTIVE_TOOL_COUNT }),
    path: "/tools",
    locale: locale as Locale,
  });
}

export default async function ToolsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("tools");
  const tNav = await getTranslations("nav");
  const tExplore = await getTranslations("explore");

  return (
    <div className="container-page page-pad">
      <SectionHeading
        as="h1"
        title={t("title")}
        subtitle={t("subtitle", { count: INTERACTIVE_TOOL_COUNT })}
      />
      <div className="space-y-10">
        {TOOL_GROUPS.map((group) => (
          <section key={group.field} aria-labelledby={`tools-field-${group.field}`}>
            <h2
              id={`tools-field-${group.field}`}
              className="mb-3 text-label font-bold tracking-[0.1em] text-primary-strong uppercase"
            >
              {tNav(group.labelKey)}
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2">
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
