"use client";

import { useState } from "react";
import Image from "next/image";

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
}: {
  src: string;
  name: string;
  color: string;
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
          className="px-4 text-center font-display text-2xl leading-tight font-bold break-words sm:text-4xl"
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
      // Không phóng ảnh khi hover: cuộn trang đưa thẻ vào dưới con trỏ
      // đứng yên cũng kích hoạt hover, ảnh tĩnh to lên 5% rồi lớp 3D
      // phủ lên ở cỡ thường — đọc thành "vừa scroll đến thì to" rồi
      // thu nhỏ (Linh báo 2026-12-18). Thẻ vào khung ở đúng cỡ cuối;
      // hover chỉ còn bóng đổ ở khung thẻ.
      className="object-cover"
      onError={() => setFailed(true)}
    />
  );
}
