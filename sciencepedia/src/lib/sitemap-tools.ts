import type { MetadataRoute } from "next";

import { SITE_TOOLS } from "@/lib/site-tools";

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
