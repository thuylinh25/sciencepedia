import type { MetadataRoute } from "next";

import { SITE_TOOLS } from "@/lib/site-tools";
import { MICRO_MODELS } from "@/lib/micro-world";

/**
 * Mục sitemap của các công cụ tương tác — SUY RA từ `SITE_TOOLS`, không viết
 * tay lần thứ hai.
 *
 * Vì sao phải suy ra: bản viết tay trong `sitemap.ts` đã từng bỏ sót chính
 * `/night-sky` (kiểm toán 2026-12-08, C4) trong khi comment ngay trên nó
 * khẳng định danh sách đầy đủ. Một danh sách thứ hai chép từ registry thì
 * sớm muộn cũng lệch; suy ra từ registry thì công cụ mới tự có mặt, và test
 * đi kèm (`sitemap-tools.test.ts`) giữ phép suy ra đó không bị ai "lọc bớt"
 * trong lúc sửa.
 *
 * Hai ngoại lệ so với mặc định (monthly · 0.7):
 *  - `/solar-system`: công cụ lâu đời và được liên kết nhiều nhất, 0.8.
 *  - `/earth-live`: nội dung đổi mỗi ngày theo dữ liệu NASA (ảnh EPIC),
 *    nên `changeFrequency` là daily dù bản thân trang là tĩnh.
 */
export const TOOL_SITEMAP_ENTRIES: readonly {
  href: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}[] = SITE_TOOLS.map((tool) => ({
  href: tool.href,
  changeFrequency: tool.href === "/earth-live" ? "daily" : "monthly",
  priority: tool.href === "/solar-system" ? 0.8 : 0.7,
}));

/**
 * Mục sitemap của 32 mô hình Thế giới vi mô — SUY RA từ `MICRO_MODELS`,
 * cùng lý do như công cụ ở trên. Danh sách chép tay cũ trong `sitemap.ts`
 * thiếu đúng 5 mô hình mới nhất (bacterium, chlorophyll-a, chloroplast,
 * herpes-simplex-virus, plant-cell) và thiếu cả `/tools`
 * (kiểm toán kiến trúc 2026-12-14, P1-1): mô hình thêm vào registry mà
 * sitemap không biết là lệch lặng lẽ kinh điển.
 *
 * Chỉ mô hình `live` và có `href` thật mới vào sitemap — mô hình "soon"
 * chưa có trang, mời Google vào URL không tồn tại còn tệ hơn thiếu.
 * `/animal-cell` là thẻ mở đầu của hub, giữ priority 0.7 như bản chép
 * tay cũ; các mô hình còn lại 0.6. `/micro-world/chromosome` KHÔNG nằm
 * trong `MICRO_MODELS` (route vệ tinh riêng) nên vẫn liệt kê tay trong
 * `sitemap.ts` cùng `/models`.
 */
export const MODEL_SITEMAP_ENTRIES: readonly {
  href: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}[] = MICRO_MODELS.filter(
  (model) => model.status === "live" && model.href,
).map((model) => ({
  href: model.href as string,
  changeFrequency: "monthly" as const,
  priority: model.id === "animal-cell" ? 0.7 : 0.6,
}));
