import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { ChevronDown } from "lucide-react";

/**
 * Một mục của trang tĩnh dài.
 *
 * `id` KHÔNG đổi theo ngôn ngữ, dù tiêu đề thì có. Neo `#luu-tru` được chép
 * vào email, vào hồ sơ xét duyệt ứng dụng Facebook, vào tài liệu nội bộ — nếu
 * nó đổi theo locale thì cùng một đường dẫn sẽ hỏng khi người nhận đang xem
 * bản tiếng còn lại.
 */
export type PageSection = { id: string; title: string; body: ReactNode };

/** Khung dùng chung cho các trang tĩnh (chính sách, điều khoản, liên hệ). */
export async function StaticPage({
  title,
  updatedAt,
  intro,
  sections,
  children,
}: {
  title: string;
  updatedAt?: string;
  /** Đoạn dẫn, đặt trên mục lục — nói trang này là gì trước khi liệt kê mục */
  intro?: ReactNode;
  /**
   * Nội dung có cấu trúc. Truyền vào thì khung tự dựng mục lục từ chính danh
   * sách này, nên không có đường nào để mục lục lệch với nội dung — khác hẳn
   * việc viết tay hai danh sách song song rồi quên sửa một bên.
   */
  sections?: PageSection[];
  /** Nội dung tự do, cho trang ngắn không cần mục lục */
  children?: ReactNode;
}) {
  // Nhãn này từng bị ghim cứng tiếng Việt nên bản /en cũng hiện "Cập nhật lần cuối"
  const t = await getTranslations("common");
  // Dùng lại nhãn "Mục lục" của bài viết thay vì thêm một khoá thứ hai cùng
  // nghĩa: hai khoá đồng nghĩa thì sớm muộn hai bản dịch sẽ lệch nhau.
  const tArticle = await getTranslations("article");

  return (
    <div className="container-prose py-16">
      <h1 className="font-display text-4xl font-bold tracking-tight">
        {title}
      </h1>
      {updatedAt && (
        <p className="mt-2 text-sm text-muted-foreground">
          {t("lastUpdated", { date: updatedAt })}
        </p>
      )}

      {intro && (
        <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
          {intro}
        </p>
      )}

      {/* Mục lục hiện ở MỌI bề ngang, nhưng trên điện thoại thì gập được.

          Bản trước ẩn hẳn dưới md. Lý do khi đó: bảy dòng đặt đầu trang đẩy
          nội dung thật xuống gần hết một màn hình điện thoại. Lý do ấy đúng
          với một danh sách dọc bảy dòng, nhưng nó giải bài bằng cách lấy mất
          của người dùng di động đúng thứ họ cần nhất — trang chính sách là
          nơi người ta vào để tìm MỘT mục ("xoá dữ liệu", "liên hệ"), và trên
          điện thoại thì cuộn tìm tay còn tốn hơn trên máy tính.

          `<details>` giải được cả hai mà không cần một dòng JavaScript nào,
          cũng không cần biến khung này thành Client Component. Mặc định mở,
          lưới hai cột nên bảy mục chỉ cao bốn dòng; ai thấy vướng thì gập
          lại. Từ md trở lên, mũi tên ẩn đi và khối đọc ra như một hộp mục lục
          bình thường — dù nó vẫn gập được nếu bấm vào tiêu đề. */}
      {sections && sections.length > 0 && (
        <details
          open
          className="group mt-10 rounded-2xl border bg-muted/30 px-6 py-5"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-2.5 text-sm font-semibold text-foreground/80 [&::-webkit-details-marker]:hidden">
            {tArticle("tableOfContents")}
            <ChevronDown
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 md:hidden"
            />
          </summary>

          <nav aria-label={tArticle("tableOfContents")}>
            <ol className="mt-4 grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
              {sections.map((section, index) => (
                <li key={section.id} className="flex gap-2 text-sm leading-6">
                  <span
                    aria-hidden
                    className="w-4 shrink-0 pt-2 text-right font-mono text-xs text-muted-foreground/70"
                  >
                    {index + 1}
                  </span>
                  <a
                    href={`#${section.id}`}
                    className="inline-block py-2 text-muted-foreground underline-offset-4 transition-colors hover:text-primary-strong hover:underline"
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </details>
      )}

      <div className="article-prose mt-8">
        {sections?.map((section) => (
          <section key={section.id} aria-labelledby={section.id}>
            {/* `id` nằm trên chính thẻ h2: `.article-prose` đã đặt
                `scroll-mt-28` cho h2, nên neo dừng dưới thanh điều hướng dính
                thay vì bị nó che mất tiêu đề. */}
            <h2 id={section.id}>{section.title}</h2>
            {section.body}
          </section>
        ))}
        {children}
      </div>
    </div>
  );
}
