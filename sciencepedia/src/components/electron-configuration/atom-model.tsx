"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import { CATEGORY_COLORS, elementName, type ChemElement } from "@/lib/periodic-table/elements";
import { fillingSequence, shellCountsAt } from "@/lib/electron-configuration/config";
import { ConfigTokens, SemanticText } from "./config-text";

/**
 * Mô hình Bohr của nguyên tử đang chọn — tab mặc định của sân khấu
 * Cấu hình electron (Linh duyệt 2026-12-14 theo ảnh tham khảo reel
 * Proton Institute: hạt nhân phát sáng, vòng lớp, electron chạy
 * quanh, ô nguyên tố góc dưới trái).
 *
 * Đây là SƠ ĐỒ LỚP để minh hoạ, không phải hình dạng orbital — nhãn
 * trung thực dưới mô hình nói rõ điều đó, vì trang này dạy orbital.
 * Số electron từng lớp suy từ trình tự lấp (`shellCountsAt`) nên
 * phát lại/bước từng electron đồng bộ với sơ đồ ô: 4s có electron
 * trước khi 3d đầy, đúng như thứ tự Aufbau.
 *
 * Vẽ bằng SVG thuần (tối đa 118 chấm electron): mỗi lớp là một <g>
 * quay bằng CSS animation `atom-orbit`, lớp trong quay nhanh hơn.
 * Dừng quay khi tab orbital đang mở, khi tab trình duyệt ẩn, và khi
 * người dùng bật giảm chuyển động (cả JS lẫn media query trong
 * globals.css).
 */

const SIZE = 480;
const CENTER = SIZE / 2;

/** Bán kính vòng lớp thứ i (0-based) trong tổng số `shellCount` lớp. */
function ringRadius(i: number, shellCount: number): number {
  if (shellCount === 1) return 118;
  const rMin = shellCount <= 3 ? 72 : 46;
  const rMax = shellCount <= 2 ? 178 : 216;
  return rMin + (rMax - rMin) * Math.pow(i / (shellCount - 1), 0.7);
}

export function AtomModel({
  element,
  placed,
  active,
  configTokens,
  semantic,
  unpaired,
  complete,
  predicted,
}: {
  element: ChemElement;
  placed: number;
  /** Tab mô hình đang mở — tắt thì dừng quay để khỏi tốn pin. */
  active: boolean;
  configTokens: { id: string; count: number }[];
  semantic: string;
  unpaired: number;
  complete: boolean;
  predicted: boolean;
}) {
  const t = useTranslations("electronConfig");
  const locale = useLocale();
  const [docHidden, setDocHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const onVisibility = () => setDocHidden(document.hidden);
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotion = () => setReducedMotion(mq.matches);
    onMotion();
    mq.addEventListener("change", onMotion);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      mq.removeEventListener("change", onMotion);
    };
  }, []);

  const shellCounts = useMemo(() => shellCountsAt(element, placed), [element, placed]);
  const shellCount = element.shells.length;
  const categoryColor = CATEGORY_COLORS[element.category];
  const spinning = active && !docHidden && !reducedMotion;

  // Electron vừa đặt: lớp của nó + thứ tự trong lớp, để viền vàng
  // giống ô chứa electron cuối ở sơ đồ ô orbital.
  const lastShell = useMemo(() => {
    if (placed <= 0) return null;
    const seq = fillingSequence(element);
    return Number(seq[placed - 1][0]) - 1;
  }, [element, placed]);

  const shownShells = shellCounts.slice();
  while (shownShells.length > 1 && shownShells[shownShells.length - 1] === 0) {
    shownShells.pop();
  }

  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-[#04070f] text-slate-100">
      <div
        className="relative"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 70% 60% at 50% 46%, rgba(56,89,199,0.20), transparent 70%)," +
            "radial-gradient(1px 1px at 12% 22%, rgba(255,255,255,0.7), transparent 60%)," +
            "radial-gradient(1px 1px at 84% 14%, rgba(255,255,255,0.55), transparent 60%)," +
            "radial-gradient(1.5px 1.5px at 68% 82%, rgba(255,255,255,0.5), transparent 60%)," +
            "radial-gradient(1px 1px at 26% 88%, rgba(255,255,255,0.45), transparent 60%)," +
            "radial-gradient(1px 1px at 92% 58%, rgba(255,255,255,0.4), transparent 60%)",
        }}
      >
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={t("atomAria", {
            name: elementName(element, locale),
            shells: shellCounts.join(" · "),
          })}
          className="mx-auto block aspect-square w-full max-w-[520px]"
        >
          <defs>
            <radialGradient id="atom-nucleus" cx="38%" cy="34%" r="75%">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="45%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#C2410C" />
            </radialGradient>
            <radialGradient id="atom-electron" cx="38%" cy="34%" r="75%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#38BDF8" />
            </radialGradient>
            <radialGradient id="atom-nucleus-halo">
              <stop offset="0%" stopColor="rgba(245,158,11,0.35)" />
              <stop offset="100%" stopColor="rgba(245,158,11,0)" />
            </radialGradient>
          </defs>

          {/* Vòng lớp */}
          {shellCounts.map((count, i) => (
            <g key={`ring-${i}`}>
              <circle
                cx={CENTER}
                cy={CENTER}
                r={ringRadius(i, shellCount)}
                fill="none"
                stroke="rgba(147,197,253,0.38)"
                strokeWidth={1.2}
                strokeDasharray={count === 0 ? "3 6" : undefined}
                opacity={count === 0 ? 0.45 : 1}
              />
              <text
                x={CENTER}
                y={CENTER - ringRadius(i, shellCount) - 5}
                textAnchor="middle"
                fontSize={11}
                fontWeight={700}
                fill="rgba(125,211,252,0.75)"
              >
                n={i + 1}
              </text>
            </g>
          ))}

          {/* Electron từng lớp — cả lớp quay, lớp trong nhanh hơn,
              chiều quay xen kẽ để các lớp không "khoá" vào nhau. */}
          {shellCounts.map((count, i) => {
            const r = ringRadius(i, shellCount);
            const dotR = count > 24 ? 3.4 : count > 12 ? 4.2 : 5.2;
            const duration = 7 + i * 5;
            return (
              <g
                key={`shell-${i}`}
                className="atom-shell"
                style={{
                  transformOrigin: `${CENTER}px ${CENTER}px`,
                  animation: `atom-orbit ${duration}s linear infinite ${
                    i % 2 === 1 ? "reverse" : ""
                  }`,
                  animationPlayState: spinning ? "running" : "paused",
                }}
              >
                {Array.from({ length: count }, (_, j) => {
                  const angle = (j / count) * Math.PI * 2 - Math.PI / 2 + i * 0.7;
                  const x = CENTER + r * Math.cos(angle);
                  const y = CENTER + r * Math.sin(angle);
                  const isLast = i === lastShell && j === count - 1 && placed > 0;
                  return (
                    <g
                      key={j}
                      style={{
                        transform: `translate(${x}px, ${y}px)`,
                        transition: reducedMotion ? undefined : "transform 0.35s ease",
                      }}
                    >
                      <circle r={dotR * 2.7} fill="rgba(56,189,248,0.16)" />
                      {isLast && (
                        <circle r={dotR + 5} fill="none" stroke="#F0BE2E" strokeWidth={1.6} />
                      )}
                      <circle r={dotR} fill="url(#atom-electron)" />
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Hạt nhân — vẽ không theo tỉ lệ (nhãn dưới mô hình nói rõ). */}
          <circle cx={CENTER} cy={CENTER} r={58} fill="url(#atom-nucleus-halo)" />
          <circle
            cx={CENTER}
            cy={CENTER}
            r={20 + Math.min(9, element.number / 14)}
            fill="url(#atom-nucleus)"
          >
            <title>{t("nucleusLabel", { z: element.number })}</title>
          </circle>
        </svg>
      </div>

      {/* Ô nguyên tố góc dưới trái + số đọc, như ảnh tham khảo. */}
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4 border-t border-white/10 px-4 py-4 sm:px-5">
        <div
          className="relative grid size-[104px] flex-none place-items-center rounded-2xl border-2 bg-black/40"
          style={{ borderColor: categoryColor }}
        >
          <span className="absolute top-2 left-2.5 text-sm leading-none font-bold text-slate-200">
            {element.number}
          </span>
          <span className="text-5xl leading-none font-extrabold text-white">{element.symbol}</span>
          <span
            className="absolute bottom-2 text-[13px] leading-none font-semibold"
            style={{ color: categoryColor }}
          >
            {elementName(element, locale)}
          </span>
        </div>

        <dl className="flex min-w-52 flex-1 flex-wrap gap-x-8 gap-y-3">
          <div className="min-w-44">
            <dt className="text-xs font-bold tracking-[0.14em] text-slate-400 uppercase">
              {t("configurationLabel")}
            </dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2">
              {configTokens.length > 0 ? (
                <ConfigTokens
                  tokens={configTokens}
                  onDark
                  className="text-xl font-extrabold tracking-wide break-words"
                />
              ) : (
                <span className="text-xl font-extrabold text-slate-500">—</span>
              )}
              {predicted && (
                <span className="rounded-full border border-amber-400/50 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  {t("predictedBadge")}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold tracking-[0.14em] text-slate-400 uppercase">
              {t("shellsLabel")}
            </dt>
            <dd className="mt-1 text-xl font-extrabold text-sky-200">
              {placed > 0 ? shownShells.join(" · ") : "—"}
            </dd>
          </div>
          {complete && (
            <>
              <div>
                <dt className="text-xs font-bold tracking-[0.14em] text-slate-400 uppercase">
                  {t("semanticLabel")}
                </dt>
                <dd className="mt-1 text-base font-bold">
                  <SemanticText semantic={semantic} onDark />
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold tracking-[0.14em] text-slate-400 uppercase">
                  {t("unpairedLabel")}
                </dt>
                <dd className="mt-1 text-base font-bold text-slate-100">{unpaired}</dd>
              </div>
            </>
          )}
        </dl>
      </div>

      <p className="border-t border-white/10 px-4 py-3 text-xs leading-relaxed text-slate-400 sm:px-5">
        {t("bohrNote")} {t("nucleusLabel", { z: element.number })}.
        {predicted ? ` ${t("predictedNote")}` : ""}
      </p>
    </div>
  );
}
