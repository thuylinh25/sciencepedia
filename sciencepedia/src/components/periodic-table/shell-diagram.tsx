"use client";

import { useReducedMotion } from "framer-motion";

import type { ChemElement } from "@/lib/periodic-table/elements";
import { CATEGORY_COLORS } from "@/lib/periodic-table/elements";
import { cn } from "@/lib/utils";

const SHELL_NAMES = ["K", "L", "M", "N", "O", "P", "Q"];

/**
 * Sơ đồ lớp electron 2D (SVG): vòng tròn đồng tâm theo số lớp thật của
 * nguyên tố, electron đặt đều trên mỗi vòng. Vòng quay rất chậm bằng CSS
 * và tắt hẳn khi người dùng chọn giảm chuyển động.
 */
export function ShellDiagram({
  element,
  size = 240,
}: {
  element: ChemElement;
  size?: number;
}) {
  const reduced = useReducedMotion();
  const color = CATEGORY_COLORS[element.category];
  const cx = size / 2;
  const maxR = size / 2 - 14;
  const shells = element.shells;
  const step = shells.length > 1 ? (maxR - 26) / (shells.length - 1) : 0;

  return (
    <div className="flex flex-col items-center gap-3">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`${element.symbol}: ${shells.join(", ")}`}
        className="max-w-full"
      >
        {/* Hạt nhân */}
        <circle cx={cx} cy={cx} r={17} fill={color} opacity={0.9} />
        <text
          x={cx}
          y={cx}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-white text-[11px] font-bold"
        >
          {element.symbol}
        </text>
        {shells.map((count, i) => {
          const r = 26 + i * step;
          const duration = 24 + i * 14;
          return (
            <g key={i}>
              <circle
                cx={cx}
                cy={cx}
                r={r}
                fill="none"
                stroke={color}
                strokeOpacity={0.35}
                strokeWidth={1}
              />
              <g
                style={{
                  transformOrigin: `${cx}px ${cx}px`,
                  animation: reduced
                    ? undefined
                    : `ptable-spin ${duration}s linear infinite`,
                }}
              >
                {Array.from({ length: count }).map((_, j) => {
                  const a = (2 * Math.PI * j) / count - Math.PI / 2;
                  return (
                    <circle
                      key={j}
                      cx={cx + r * Math.cos(a)}
                      cy={cx + r * Math.sin(a)}
                      r={3.4}
                      fill="#38bdf8"
                      stroke="#0f172a"
                      strokeWidth={0.75}
                    />
                  );
                })}
              </g>
            </g>
          );
        })}
      </svg>
      <p className="text-center text-xs text-muted-foreground">
        {shells
          .map((n, i) => `${SHELL_NAMES[i]}: ${n}`)
          .join("  ·  ")}
      </p>
      <style>{`@keyframes ptable-spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export function ShellLegend({ className }: { className?: string }) {
  return (
    <span className={cn("text-xs text-muted-foreground", className)}>
      {SHELL_NAMES.join(" · ")}
    </span>
  );
}
