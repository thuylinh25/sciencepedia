"use client";

import { useState } from "react";
import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * Ảnh tĩnh của thẻ hub. Khi ảnh hỏng (CDN lỗi, mạng rớt), `next/image`
 * chỉ còn chữ alt trần trên nền đen — quét mobile 2026-12-08, M6. Ở đây
 * lỗi tải đổi thẻ sang đúng hình dự phòng của nhánh "chưa có ảnh":
 * nền gradient theo màu mô hình + tên mô hình, nên thẻ hỏng vẫn đọc
 * được là thẻ gì.
 */
export function CardImage({
  src,
  name,
  color,
  live,
}: {
  src: string;
  name: string;
  color: string;
  live?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className="grid h-full place-items-center"
        style={{
          background: `radial-gradient(circle at 50% 60%, ${color}33, #030817 70%)`,
        }}
      >
        <span
          className="font-display text-5xl font-bold"
          style={{ color }}
        >
          {name}
        </span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={name}
      fill
      sizes="(max-width: 768px) 100vw, 560px"
      className={cn(
        "object-cover",
        live && "transition-transform duration-500 group-hover:scale-105",
      )}
      onError={() => setFailed(true)}
    />
  );
}
