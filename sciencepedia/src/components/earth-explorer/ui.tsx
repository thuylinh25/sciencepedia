"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ExternalLink } from "lucide-react";

import { cn } from "@/lib/utils";

/** Mặt kính tối của các bảng nổi trên quả cầu. */
export const GLASS =
  "rounded-2xl border border-stage-border bg-stage-panel/80 text-white shadow-floating backdrop-blur-glass-xl";

/** Nút chọn trong bảng: sàn chạm 44px dưới lg, 36px từ lg. */
export function OptionButton({
  selected,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "flex min-h-11 items-center gap-2 rounded-xl border px-3 py-1.5 text-left text-xs leading-snug font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white/70 disabled:pointer-events-none disabled:opacity-40 lg:min-h-9",
        selected
          ? "border-stage-accent/70 bg-stage-accent/15 text-white"
          : "border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/10 hover:text-white",
        className,
      )}
      {...props}
    />
  );
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-meta font-semibold text-white/70">{title}</h3>
      {children}
    </section>
  );
}

/** `unavailable`: lý do ô tạm không có tác dụng; có thì ô mờ đi và hiện lý do. */
export function ToggleRow({
  checked,
  onChange,
  unavailable,
  children,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  unavailable?: string;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex min-h-11 items-center justify-between gap-3 text-xs text-white/85 lg:min-h-8",
        unavailable ? "cursor-not-allowed" : "cursor-pointer",
      )}
    >
      <span>
        <span className={cn(unavailable && "opacity-50")}>{children}</span>
        {unavailable && <span className="mt-0.5 block leading-snug text-white/70">{unavailable}</span>}
      </span>
      <input
        type="checkbox"
        checked={checked}
        disabled={Boolean(unavailable)}
        onChange={(event) => onChange(event.target.checked)}
        className="h-11 w-5 shrink-0 accent-stage-accent disabled:opacity-40 lg:size-4"
      />
    </label>
  );
}

export function SourceLink({ name, url }: { name: string; url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-xs text-white/80 underline decoration-white/30 underline-offset-2 hover:text-white max-lg:min-h-11"
    >
      {name}
      <ExternalLink className="size-3 shrink-0" aria-hidden />
    </a>
  );
}
