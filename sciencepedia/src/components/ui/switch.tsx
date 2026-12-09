"use client";

import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        /* Tầng chạm: dưới lg công tắc nở thành 56×44 với núm 20px
           (hành trình 32px) — sàn chạm 44px theo kiểm toán 2026-12-09
           H-1/Medium #4 (đợt 2026-12-08 là 56×40); từ lg giữ nguyên
           kích thước desktop 36×20, núm 16px. */
        "peer inline-flex h-11 w-14 shrink-0 items-center rounded-full border-2 border-transparent shadow-xs transition-[background-color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input lg:h-5 lg:w-9",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-5 rounded-full bg-background ring-0 shadow-lg transition-transform data-[state=checked]:translate-x-8 data-[state=unchecked]:translate-x-0 lg:size-4 lg:data-[state=checked]:translate-x-4"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
