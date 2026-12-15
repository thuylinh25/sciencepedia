import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";

/**
 * Ghi chú định hướng bốn trục tổ chức (IA-02, audit UX 2026-12-15):
 * công cụ theo 4 lĩnh vực, bài viết theo 7 danh mục, trang chủ theo
 * 3 thế giới kích thước, Series theo lộ trình đọc. Mỗi trang đầu trục
 * (/tools, /categories, /series) đặt một ghi chú ngắn nói trục của
 * mình liên hệ với ba trục còn lại ra sao, kèm link chéo — không thêm
 * cấp điều hướng mới, không đụng trang chủ/header.
 */
export function OrganizationNote({
  text,
  links,
}: {
  text: string;
  links: { href: string; label: string }[];
}) {
  return (
    <div className="mb-10 max-w-3xl rounded-2xl border bg-card p-5">
      <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors hover:border-primary-strong/40 hover:text-primary-strong"
          >
            {link.label}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        ))}
      </div>
    </div>
  );
}
