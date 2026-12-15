import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { LoaderCircle } from "lucide-react";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium outline-none transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-raised hover:bg-primary/90 hover:shadow-md",
        accent:
          "bg-accent text-accent-foreground shadow-raised hover:bg-accent/90 hover:shadow-md",
        destructive:
          "bg-destructive-surface text-destructive-foreground shadow-raised hover:bg-destructive-surface/90",
        outline:
          "border bg-background shadow-xs hover:border-accent/60 hover:bg-accent/10",
        secondary:
          "bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80",
        ghost: "hover:bg-muted hover:text-foreground",
        link: "text-primary-strong underline-offset-4 hover:underline",
        glass:
          "glass text-foreground shadow-raised hover:bg-white/80 dark:hover:bg-white/10",
        /* Tông sân khấu tối cho vùng công cụ (DS-02): dùng token
           --stage-* thay hex tự chế; giá trị bằng đúng màu các nút
           thô ở night-sky/reaction-lab đang mang. */
        stage:
          "bg-stage-accent text-stage-accent-ink shadow-raised hover:bg-stage-accent/90",
        "stage-ghost":
          "text-stage-fg hover:bg-white/[0.07] hover:text-white",
      },
      size: {
        /* Tầng chạm (kiểm toán UX di động 2026-12-09, H-1/Medium #4):
           dưới lg mọi cỡ nút đều cao tối thiểu 44px — sàn Apple HIG /
           WCAG 2.5.5 — thay sàn 40px của đợt quét 2026-12-08; từ lg giữ
           nguyên mật độ desktop cũ (default/icon = 40px, sm/icon-sm =
           32px). lg/xl vốn đã ≥44px ở mọi bề rộng nên không đổi. */
        default: "h-11 px-5 py-2 has-[>svg]:px-4 lg:h-10",
        sm: "h-11 gap-1.5 px-3.5 text-xs has-[>svg]:px-3 lg:h-8",
        lg: "h-12 px-8 text-base has-[>svg]:px-6",
        xl: "h-14 px-10 text-base has-[>svg]:px-8",
        icon: "size-11 lg:size-10",
        "icon-sm": "size-11 lg:size-8",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** INT-01: trạng thái đang xử lý dùng chung — spinner + aria-busy + khoá bấm. */
    loading?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? "default"}
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      disabled={disabled || loading || undefined}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {loading && !asChild ? (
        <>
          <LoaderCircle aria-hidden className="animate-spin" />
          {children}
        </>
      ) : (
        children
      )}
    </Comp>
  );
}

export { Button, buttonVariants };
