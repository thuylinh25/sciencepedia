import { isValidElement, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { createHeadingIdDeduper, slugify } from "@/lib/utils";
import { ExternalLink } from "lucide-react";
import { remarkGlossary, type GlossaryMap } from "@/lib/glossary";
import { rehypeArticleHtml } from "@/lib/markdown-html";
import { defaultLocale, locales, type Locale } from "@/i18n/routing";
import { GlossaryTerm } from "@/components/glossary/glossary-term";
import { ScrollStrip } from "@/components/ui/scroll-strip";
import { AtlasEmbed } from "@/components/article/atlas-embed";

/**
 * Link `…#atlas-embed` là chỗ đặt khung Bản đồ cơ thể
 * người ngay trong bài, bấm mới tải. Link `#atlas-viewer` thường vẫn dẫn sang trang atlas.
 */
const ATLAS_EMBED = /^\/(?:[a-z]{2}\/)?human-atlas\?[^#]*#atlas-embed$/;

/**
 * Thêm tiền tố locale cho link nội bộ viết trong Markdown.
 *
 * Nội dung bài viết link tới bài khác bằng `/articles/<slug>` — cố ý KHÔNG
 * mang tiền tố ngôn ngữ, vì cùng một chuỗi Markdown phải dùng được cho cả
 * `content` (vi) lẫn `contentEn`. Nhét `/vi/` vào nội dung thì bản tiếng Anh
 * sẽ trỏ người đọc sang trang tiếng Việt.
 *
 * Nhưng `routing.localePrefix` là `"always"`, tức KHÔNG có route nào ở
 * `/articles/...` — mọi đường đều là `/vi/...` hoặc `/en/...`. Nên href thiếu
 * tiền tố trả về 404. Đó là lỗi đã gặp thật khi bấm vào link trong bài
 * "Năng lượng là gì".
 *
 * Chỗ đúng để vá là tầng render, không phải nội dung: nội dung giữ trung lập,
 * còn tiền tố sinh ra theo locale đang xem.
 *
 * Bỏ qua: link ngoài (http…), neo trong trang (#…), đường giao thức tương đối
 * (//host), và link đã mang sẵn tiền tố.
 */
const HAS_LOCALE = new RegExp(`^/(${locales.join("|")})(/|$)`);

export function localizeHref(href: string | undefined, locale: string) {
  if (!href) return href;
  if (!href.startsWith("/")) return href;
  if (href.startsWith("//")) return href;
  if (HAS_LOCALE.test(href)) return href;
  return `/${locale}${href}`;
}

/**
 * Gom toàn bộ chữ trong một cây ReactNode thành chuỗi phẳng.
 *
 * `String(children)` trước đây chỉ đúng khi tiêu đề là chữ trơn. Hễ tiêu đề có
 * định dạng nội tuyến — "## Định luật **Hubble**", "## Hằng số `c`", tiêu đề
 * chứa link — thì children là một mảng phần tử React và String() cho ra
 * "[object Object]". Kết quả: id sinh ra rác, không khớp với id mà
 * `extractHeadings` tính từ Markdown, và mọi mục lục có tiêu đề định dạng đều
 * trỏ vào hư không. Bài toán học và bài có thuật ngữ là nhóm dính nhiều nhất.
 */
function nodeToText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean")
    return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeToText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return nodeToText(node.props.children);
  }
  return "";
}

/** Id gốc của heading phải khớp với `extractHeadings`, vốn đã bỏ các ký
    tự định dạng; hậu tố khử trùng (CONT-03) do bộ đếm theo lượt render
    trong `buildComponents` gắn thêm, cùng quy ước với mục lục. */
const headingBaseId = (children: ReactNode) =>
  slugify(nodeToText(children).replace(/[*_`]/g, "").trim());

/**
 * Trình bày nội dung Markdown của bài viết.
 *
 * Id của heading được sinh bằng chính `slugify` mà mục lục dùng, nên hai bên
 * luôn khớp nhau (rehype-slug giữ nguyên dấu tiếng Việt nên sẽ lệch).
 * HTML thô trong Markdown được cho qua một tập con đã lọc (`rehypeArticleHtml`):
 * hiển thị được khối căn giữa, cỡ chữ… mà vẫn không chèn được script — xem
 * `@/lib/markdown-html` và docs/architecture.md, mục "HTML thô trong bài".
 */
function buildComponents(locale: string, glossary: GlossaryMap): Components {
  /* Một bộ đếm cho cả bài, đếm theo thứ tự tài liệu (h1 hạ cấp cũng đếm,
     khớp dãy extractHeadings đã đếm) — hai mục trùng tên nhận id khác
     nhau và mục lục trỏ đúng mục. */
  const dedupeId = createHeadingIdDeduper();
  const headingId = (children: ReactNode) => dedupeId(headingBaseId(children));
  const components: Components & {
    "glossary-term": (props: { children?: ReactNode; "data-key"?: string }) => ReactNode;
  } = {
    /**
     * `[[thuật ngữ]]` — xem `remarkGlossary`. Khoá không có mục từ thì hiện
     * như chữ thường: bài được viết trước từ điển là chuyện bình thường, và
     * một tooltip rỗng tệ hơn không có tooltip. `npm run glossary:check` liệt
     * kê các khoá đang thiếu.
     */
    "glossary-term": ({ children, "data-key": key }) => {
      const entry = key ? glossary[key] : undefined;
      if (!entry) return <>{children}</>;
      return (
        <GlossaryTerm slug={entry.slug} term={entry.term} definition={entry.definition}>
          {children}
        </GlossaryTerm>
      );
    },
    // `# ` trong thân bài hạ xuống h2: trang đã có h1 là tiêu đề bài, và hai
    // h1 làm máy tìm kiếm không biết đâu là chủ đề chính.
    h1: ({ children }) => <h2 id={headingId(children)}>{children}</h2>,
    h2: ({ children }) => <h2 id={headingId(children)}>{children}</h2>,
    h3: ({ children }) => <h3 id={headingId(children)}>{children}</h3>,
    p: ({ node, children }) => {
      // Đoạn chỉ có đúng một link nhúng atlas: thành khối, vì khung atlas là div và
      // div trong p là HTML hỏng (trình duyệt tự đóng thẻ p, React báo lỗi hydrate).
      const only = node?.children.length === 1 ? node.children[0] : null;
      const href = only?.type === "element" && only.tagName === "a" ? String(only.properties.href ?? "") : "";
      if (ATLAS_EMBED.test(href)) return <div>{children}</div>;
      return <p>{children}</p>;
    },
    a: ({ href, children }) => {
      if (href && ATLAS_EMBED.test(href)) {
        return <AtlasEmbed href={href} label={nodeToText(children)} />;
      }
      const external = href?.startsWith("http");
      return (
        <a
          href={localizeHref(href, locale)}
          {...(external
            ? { target: "_blank", rel: "noreferrer noopener" }
            : {})}
        >
          {children}
          {/* CONT-04 (audit UX 2026-12-15): link ngoài mở tab mới phải
              báo trước — icon nhỏ cho mắt, chữ sr-only cho trình đọc
              màn hình, thay vì đổi ngữ cảnh bất ngờ. */}
          {external && (
            <>
              <ExternalLink
                aria-hidden
                className="ms-0.5 inline size-3.5 align-[-0.125em]"
              />
              <span className="sr-only">
                {locale === "en" ? " (opens in a new tab)" : " (mở tab mới)"}
              </span>
            </>
          )}
        </a>
      );
    },
    img: ({ src, alt }) =>
      typeof src === "string" ? (
        <figure className="my-8">
          {/*
            PERF-06 (kiểm toán UX 2026-12-15): kích thước ảnh Markdown
            không biết trước nên không khai được width/height thật —
            khung chờ giữ sẵn chiều cao tối thiểu trên nền muted để
            chữ dưới ảnh không nhảy toàn bộ quãng ảnh khi tải xong.
            Ảnh hiện đúng tỉ lệ tự nhiên như cũ (không cắt, không kéo
            giãn); ảnh thấp hơn khung chờ thì còn một dải nền trống
            dưới ảnh thay vì chữ bị đẩy. `img-cls.test.ts` khoá mẫu
            này: img thô mới phải có width/height hoặc khung cha khoá.
          */}
          <div className="min-h-48 overflow-hidden rounded-2xl bg-muted shadow-lg sm:min-h-64">
            {/* eslint-disable-next-line @next/next/no-img-element -- kích thước ảnh trong Markdown không biết trước, xem khung chờ ở trên */}
            <img
              src={src}
              alt={alt ?? ""}
              loading="lazy"
              decoding="async"
              className="w-full"
            />
          </div>
          {alt && (
            <figcaption className="mt-3 text-center text-sm text-muted-foreground">
              {alt}
            </figcaption>
          )}
        </figure>
      ) : null,
    table: ({ children }) => (
      // Vùng cuộn ngang phải nhận được focus, nếu không người dùng bàn phím không
      // có cách nào xem phần bảng nằm ngoài khung (WCAG 2.1.1).
      //
      // ĐỪNG thêm `[&_td]:px-4` hay biến thể first/last vào đây để trị chuyện ô
      // dính sát viền. Đã thử hai lần và cả hai đều không ăn: utility của Tailwind
      // nằm trong `@layer utilities`, còn `.article-prose` không nằm trong layer
      // nào, mà lớp cascade đứng trên độ ưu tiên. Luật đệm ô nằm ở globals.css,
      // ngay dưới định nghĩa `.article-prose`.
      <ScrollStrip
        rootClassName="my-8"
        className="rounded-2xl border"
        trackClassName="-mt-1"
        tabIndex={0}
      >
        <table className="my-0 w-full">{children}</table>
      </ScrollStrip>
    ),
    /**
     * Blockquote có NỀN, nên phải tự lo cả bốn phía — nhưng phần đệm nằm ở
     * globals.css, cùng lý do layer như bảng ở trên. Ở đây chỉ còn màu và bo góc,
     * hai thứ typography không đụng tới nên utility vẫn ăn.
     */
    blockquote: ({ children }) => (
      <blockquote className="rounded-r-xl border-l-4 border-accent bg-accent/5">
        {children}
      </blockquote>
    ),
  };
  // react-markdown chỉ khai kiểu cho thẻ HTML chuẩn; thẻ tự đặt đi qua ép kiểu
  return components as Components;
}

export function ArticleContent({
  markdown,
  locale = defaultLocale,
  glossary = {},
}: {
  markdown: string;
  /** Locale đang xem — quyết định tiền tố của link nội bộ. */
  locale?: Locale;
  /**
   * Mục từ cho `[[...]]`, tra sẵn trên server bằng `getGlossaryForMarkdown`.
   * Không truyền (form quản trị xem trước) thì thuật ngữ hiện như chữ thường.
   */
  glossary?: GlossaryMap;
}) {
  return (
    <div className="article-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkGlossary]}
        rehypePlugins={rehypeArticleHtml}
        components={buildComponents(locale, glossary)}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
