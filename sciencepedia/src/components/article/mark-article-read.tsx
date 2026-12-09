"use client";

import { useEffect } from "react";

import { markArticleRead } from "@/lib/progress";

/**
 * Gắn dấu "đã đọc" cho bài viết đang mở vào kho tiến độ tổng quát
 * (`lib/progress.ts`, audit H-7/§13.6): chỉ ghi slug + thời gian trên
 * máy người đọc khi trang được mở, không render gì, không chữ mới.
 * Cùng khuôn với `MarkVisited` của Thế giới vi mô.
 */
export function MarkArticleRead({ slug }: { slug: string }) {
  useEffect(() => {
    markArticleRead(slug);
  }, [slug]);
  return null;
}
