import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Thẻ dùng chung (DS-03, kiểm toán UX 2026-12-15).
 *
 * Bản shadcn cũ (py-6/px-6, dùng 0 lần) không khớp thẻ ảnh tràn khung
 * của Sciencepedia nên mọi nơi tự dựng div riêng. Nay Card định nghĩa
 * theo đúng ba mẫu thật đang dùng, hình thức giữ nguyên như các thẻ
 * tự dựng trước đây:
 *
 * - `media`: thẻ ảnh tràn khung (bài viết, series, danh mục) — bo 2xl,
 *   viền, nền card, overflow hidden, hover nâng + viền accent.
 * - `panel`: khối nội dung có đệm (hồ sơ, tiến độ, khối thông tin).
 * - `stage`: panel trên sân khấu tối của công cụ, token --stage-*.
 *
 * Quy ước link thẻ (CONT-01): MỘT link chính ở tiêu đề + stretched-link
 * phủ toàn thẻ (`after:absolute after:inset-0`), một điểm dừng Tab,
 * tên link = tiêu đề. Hành động phụ (Đọc tiếp…) là link riêng
 * `relative z-10` nằm trên lớp phủ. Không bọc toàn thẻ trong một Link
 * (tên link cho trình đọc màn hình thành cả thẻ) và không hai link
 * cùng đích trong một thẻ.
 */
function Card({
  className,
  variant = "panel",
  ...props
}: React.ComponentProps<"div"> & {
  variant?: "media" | "panel" | "stage";
}) {
  return (
    <div
      data-slot="card"
      data-variant={variant}
      className={cn(
        variant === "media" &&
          "group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-raised transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-accent/60 hover:shadow-xl",
        variant === "panel" &&
          "flex flex-col gap-6 rounded-2xl border bg-card py-6 text-card-foreground shadow-raised",
        variant === "stage" &&
          "flex flex-col gap-4 rounded-2xl border border-stage-border bg-stage-panel text-stage-fg",
        className,
      )}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn("flex flex-col gap-1.5 px-6", className)}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn(
        "font-display text-lg leading-tight font-semibold tracking-tight",
        className,
      )}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="card-content" className={cn("px-6", className)} {...props} />
  );
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-6", className)}
      {...props}
    />
  );
}

export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
};
