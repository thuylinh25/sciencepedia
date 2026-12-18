"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import { CATEGORY_COLORS, elementName, type ChemElement } from "@/lib/periodic-table/elements";
import {
  fillingSequence,
  shellCountsAt,
  shellSlotAngle,
  shellSlotForIndex,
  type ElectronFlight,
} from "@/lib/electron-configuration/config";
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
 *
 * Khi lấp (phát lại / bước tới), electron mới BAY TỪ NGOÀI VÀO lần
 * lượt từng electron một (Linh, 2026-12-14), và TUẦN TỰ TUYỆT ĐỐI
 * (Linh, 2026-12-15): chuyến bay tới sớm phải xếp hàng — electron
 * trước bay xong, lắng xong (xung hạ cánh tắt) mới tới electron
 * sau, không hai chuyến chồng nhau kể cả khi bấm bước tay liên tục.
 * Một chấm overlay xoắn
 * từ ngoài vòng lớp ngoài cùng vào đúng vị trí của nó rồi nhập vào
 * vòng quay; bước lui thì electron bay ngược ra ngoài. Đích đến được
 * tính lại mỗi khung hình (pha quay đọc từ Web Animations API, số
 * electron trong lớp đọc từ ref mới nhất) nên chấm hạ cánh đúng chỗ
 * kể cả khi lớp đang giãn lại vì electron tiếp theo vừa vào. Kéo
 * nhảy nguyên tố không có chuyến bay — cha không gửi
 * `flight`, electron hiện ngay tại chỗ. Giảm chuyển động: đặt ngay,
 * không bay.
 */

const SIZE = 480;
const CENTER = SIZE / 2;
/** Bán kính điểm xuất phát/kết thúc chuyến bay — ngoài khung SVG. */
const ENTRY_RADIUS = CENTER + 115;
/** Góc quét của đường xoắn khi bay vào/ra (radian). */
const FLIGHT_SWEEP = 0.95;

interface Airborne {
  seq: number;
  direction: "in" | "out";
  shell: number;
  slot: number;
  /** Số electron trong lớp lúc bắt đầu bay (đích cho chuyến ra). */
  countAtStart: number;
  dotR: number;
  startAngle: number;
  startRadius: number;
  endRadius: number;
  startedAt: number;
  durationMs: number;
  /** Khoảng lắng sau hạ cánh — xung tắt trong khoảng này, chuyến kế chờ hết. */
  settleMs: number;
  history: { x: number; y: number; at: number }[];
}

interface ArrivalPulse {
  seq: number;
  x: number;
  y: number;
  startedAt: number;
  durationMs: number;
}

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
  flight,
  flightDurationMs,
  flightSettleMs,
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
  /**
   * Chuyến bay của electron vừa đặt/gỡ — cha chỉ gửi khi phát lại
   * hoặc bước từng electron; nhảy nguyên tố là null.
   */
  flight: ElectronFlight | null;
  flightDurationMs: number;
  /** Lắng sau hạ cánh trước khi chuyến kế được bắt đầu (xếp hàng). */
  flightSettleMs: number;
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

  // ---- Chuyến bay electron vào/ra -------------------------------------
  const [airborne, setAirborne] = useState<Airborne[]>([]);
  const [pulses, setPulses] = useState<ArrivalPulse[]>([]);
  const shellGroupRefs = useRef<(SVGGElement | null)[]>([]);
  const flightNodeRefs = useRef(new Map<number, SVGGElement>());
  const ghostNodeRefs = useRef(new Map<string, SVGCircleElement>());
  const pulseNodeRefs = useRef(new Map<number, SVGCircleElement>());
  const airborneRef = useRef<Airborne[]>([]);
  /** Mốc sớm nhất chuyến bay kế được bắt đầu — hàng đợi tuần tự. */
  const nextFlightStartRef = useRef(0);
  const pulsesRef = useRef<ArrivalPulse[]>([]);
  const rafRef = useRef<number | null>(null);
  const shellCountsRef = useRef(shellCounts);
  shellCountsRef.current = shellCounts;
  const spinningRef = useRef(spinning);
  spinningRef.current = spinning;

  /** Pha quay hiện tại (radian) của lớp — đọc thẳng từ CSS animation. */
  const shellPhase = useCallback((shell: number) => {
    const node = shellGroupRefs.current[shell];
    const anim = node?.getAnimations().find(
      (a) => (a as CSSAnimation).animationName === "atom-orbit",
    );
    const currentTime = typeof anim?.currentTime === "number" ? anim.currentTime : 0;
    const sign = shell % 2 === 1 ? -1 : 1;
    return sign * ((currentTime / 1000 / (7 + shell * 5)) % 1) * Math.PI * 2;
  }, []);

  const runFlightLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    const tick = (now: number) => {
      rafRef.current = null;
      let alive = false;

      for (const f of airborneRef.current) {
        const node = flightNodeRefs.current.get(f.seq);
        if (!node) continue;
        if (now < f.startedAt) {
          // Đang xếp hàng chờ electron trước bay+lắng xong: ẩn hoàn
          // toàn, chưa xuất phát.
          node.style.opacity = "0";
          alive = true;
          continue;
        }
        const t = Math.min(1, (now - f.startedAt) / f.durationMs);
        const sign = f.shell % 2 === 1 ? -1 : 1;
        let x: number, y: number, opacity: number, scale: number;
        if (f.direction === "in") {
          // Đích di động: góc vị trí theo số electron MỚI NHẤT trong
          // lớp + pha quay hiện tại — hạ cánh đúng chỗ đang quay.
          const countNow = Math.max(
            f.countAtStart,
            shellCountsRef.current[f.shell] ?? f.countAtStart,
          );
          const targetAngle =
            shellSlotAngle(f.shell, f.slot, countNow) + shellPhase(f.shell);
          const eased = 1 - Math.pow(1 - t, 3);
          const angle = f.startAngle + (targetAngle - f.startAngle) * eased;
          const radius = f.startRadius + (f.endRadius - f.startRadius) * eased;
          x = CENTER + radius * Math.cos(angle);
          y = CENTER + radius * Math.sin(angle);
          opacity = Math.min(1, t / 0.15);
          scale = 1.55 - 0.55 * eased;
        } else {
          const eased = t * t;
          const angle = f.startAngle + sign * FLIGHT_SWEEP * eased;
          const radius = f.startRadius + (f.endRadius - f.startRadius) * eased;
          x = CENTER + radius * Math.cos(angle);
          y = CENTER + radius * Math.sin(angle);
          opacity = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45;
          scale = 1 + 0.4 * eased;
        }
        node.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
        node.style.opacity = String(opacity);
        f.history.push({ x, y, at: now });
        if (f.history.length > 14) f.history.shift();
        // Vệt sáng: hai bóng ma ở vị trí 55ms và 115ms trước.
        for (const [k, lag] of [55, 115].entries()) {
          const ghost = ghostNodeRefs.current.get(`${f.seq}-${k}`);
          if (!ghost) continue;
          const past = [...f.history].reverse().find((h) => now - h.at >= lag);
          if (past && t > 0.05 && t < 0.98) {
            ghost.style.transform = `translate(${past.x}px, ${past.y}px)`;
            ghost.style.opacity = String(opacity * (k === 0 ? 0.35 : 0.16));
          } else {
            ghost.style.opacity = "0";
          }
        }
        if (t < 1) {
          alive = true;
        } else if (f.direction === "in") {
          const pulse: ArrivalPulse = { seq: f.seq, x, y, startedAt: now, durationMs: f.settleMs };
          pulsesRef.current = [...pulsesRef.current, pulse];
          setPulses(pulsesRef.current);
        }
      }
      const stillFlying = airborneRef.current.filter(
        (f) => now - f.startedAt < f.durationMs,
      );
      if (stillFlying.length !== airborneRef.current.length) {
        airborneRef.current = stillFlying;
        setAirborne(stillFlying);
      }

      for (const p of pulsesRef.current) {
        const node = pulseNodeRefs.current.get(p.seq);
        const t = Math.min(1, (now - p.startedAt) / p.durationMs);
        if (node) {
          node.setAttribute("r", String(7 + 17 * t));
          node.style.opacity = String(0.75 * (1 - t));
        }
        if (t < 1) alive = true;
      }
      const stillPulsing = pulsesRef.current.filter(
        (p) => now - p.startedAt < p.durationMs,
      );
      if (stillPulsing.length !== pulsesRef.current.length) {
        pulsesRef.current = stillPulsing;
        setPulses(stillPulsing);
      }

      if (alive || airborneRef.current.length > 0 || pulsesRef.current.length > 0) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [shellPhase]);

  // Nhận chuyến bay mới từ cha. Giảm chuyển động / tab ẩn / tab
  // orbital đang mở: đặt ngay tại chỗ, không bay.
  const handledFlightSeq = useRef(0);
  useEffect(() => {
    if (!flight || flight.seq === handledFlightSeq.current) return;
    handledFlightSeq.current = flight.seq;
    if (reducedMotion || !active || document.hidden) return;
    const { shell, slot, countInShell } = shellSlotForIndex(element, flight.index);
    const radius = ringRadius(shell, shellCount);
    const sign = shell % 2 === 1 ? -1 : 1;
    const slotAngleNow =
      shellSlotAngle(shell, slot, countInShell) + shellPhase(shell);
    const dotR = countInShell > 24 ? 3.4 : countInShell > 12 ? 4.2 : 5.2;
    // Xếp hàng tuần tự: chuyến này chỉ bắt đầu khi chuyến trước đã
    // bay xong VÀ lắng xong, dù cha gửi tới sớm (bấm bước tay nhanh).
    const startedAt = Math.max(performance.now(), nextFlightStartRef.current);
    nextFlightStartRef.current = startedAt + flightDurationMs + flightSettleMs;
    const entry: Airborne = {
      seq: flight.seq,
      direction: flight.direction,
      shell,
      slot,
      countAtStart: countInShell,
      dotR,
      startAngle:
        flight.direction === "in"
          ? slotAngleNow - sign * FLIGHT_SWEEP
          : slotAngleNow,
      startRadius: flight.direction === "in" ? ENTRY_RADIUS : radius,
      endRadius: flight.direction === "in" ? radius : ENTRY_RADIUS,
      startedAt,
      durationMs: flightDurationMs,
      settleMs: flightSettleMs,
      history: [],
    };
    airborneRef.current = [...airborneRef.current, entry];
    setAirborne(airborneRef.current);
    runFlightLoop();
    // element/shellCount cố ý đọc tại thời điểm chuyến bay bắt đầu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight, reducedMotion, active, flightDurationMs, flightSettleMs, runFlightLoop, shellPhase]);

  // Đổi nguyên tố (nhảy): huỷ mọi chuyến đang bay.
  useEffect(() => {
    airborneRef.current = [];
    pulsesRef.current = [];
    nextFlightStartRef.current = 0;
    setAirborne([]);
    setPulses([]);
  }, [element.number]);

  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  /** Chấm đang bay vào thì ẩn tại vị trí đích cho tới khi hạ cánh. */
  const hiddenSlots = new Set(
    airborne
      .filter((f) => f.direction === "in")
      .map((f) => `${f.shell}:${f.slot}`),
  );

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
    <div className="overflow-hidden rounded-xl border border-white/10 bg-[#04070f] text-stage-fg">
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
              {/* DELTA-B17: nhãn lớp n= ở fontSize 11 trong viewBox
                  480 hiển thị ~320px trên điện thoại chỉ còn ~7px
                  hiệu dụng. 15 đơn vị ≈ 10px ở 320px, kèm viền tối
                  (paintOrder stroke) để đọc được khi electron chạy
                  qua. */}
              <text
                x={CENTER}
                y={CENTER - ringRadius(i, shellCount) - 6}
                textAnchor="middle"
                fontSize={15}
                fontWeight={700}
                fill="rgba(125,211,252,0.9)"
                stroke="rgba(4,7,15,0.85)"
                strokeWidth={3}
                paintOrder="stroke"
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
                ref={(node) => {
                  shellGroupRefs.current[i] = node;
                }}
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
                  const angle = shellSlotAngle(i, j, count);
                  const x = CENTER + r * Math.cos(angle);
                  const y = CENTER + r * Math.sin(angle);
                  const isLast = i === lastShell && j === count - 1 && placed > 0;
                  const inFlight = hiddenSlots.has(`${i}:${j}`);
                  return (
                    <g
                      key={j}
                      style={{
                        transform: `translate(${x}px, ${y}px)`,
                        transition: reducedMotion ? undefined : "transform 0.35s ease",
                        opacity: inFlight ? 0 : 1,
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

          {/* Electron đang bay vào/ra + vệt sáng + xung hạ cánh.
              Vị trí do vòng rAF đặt trực tiếp lên DOM (transform/
              opacity) — không re-render React mỗi khung hình. */}
          {airborne.map((f) => (
            <g
              key={`flight-${f.seq}`}
              data-electron-flight={f.direction}
              pointerEvents="none"
            >
              {[0, 1].map((k) => (
                <circle
                  key={k}
                  ref={(node) => {
                    if (node) ghostNodeRefs.current.set(`${f.seq}-${k}`, node);
                    else ghostNodeRefs.current.delete(`${f.seq}-${k}`);
                  }}
                  r={f.dotR * (k === 0 ? 0.85 : 0.65)}
                  fill="#7DD3FC"
                  style={{ opacity: 0 }}
                />
              ))}
              <g
                ref={(node) => {
                  if (node) flightNodeRefs.current.set(f.seq, node);
                  else flightNodeRefs.current.delete(f.seq);
                }}
                style={{ opacity: 0 }}
              >
                <circle r={f.dotR * 3.1} fill="rgba(56,189,248,0.22)" />
                <circle
                  r={f.dotR + 4.5}
                  fill="none"
                  stroke="#F0BE2E"
                  strokeWidth={1.5}
                  opacity={0.9}
                />
                <circle r={f.dotR} fill="url(#atom-electron)" />
              </g>
            </g>
          ))}
          {pulses.map((p) => (
            <circle
              key={`pulse-${p.seq}`}
              ref={(node) => {
                if (node) pulseNodeRefs.current.set(p.seq, node);
                else pulseNodeRefs.current.delete(p.seq);
              }}
              cx={p.x}
              cy={p.y}
              r={7}
              fill="none"
              stroke="#F0BE2E"
              strokeWidth={1.6}
              pointerEvents="none"
              style={{ opacity: 0 }}
            />
          ))}
        </svg>

        {/* Chú thích màu hạt: cầu vàng = hạt nhân, chấm xanh = electron. */}
        <ul
          aria-label={t("legendLabel")}
          className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-black/55 px-3 py-1.5 text-meta text-white/90 backdrop-blur-glass"
        >
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2.5 flex-none rounded-full"
              style={{ backgroundColor: "#F59E0B" }}
            />
            {t("legendNucleus", { z: element.number })}
          </li>
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2.5 flex-none rounded-full"
              style={{ backgroundColor: "#38BDF8" }}
            />
            {t("legendElectron", { placed, total: element.number })}
          </li>
        </ul>
      </div>

      {/* Ô nguyên tố góc dưới trái + số đọc, như ảnh tham khảo. */}
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4 border-t border-white/10 px-4 py-4 sm:px-5">
        <div
          className="relative grid size-[104px] flex-none place-items-center rounded-2xl border-2 bg-black/40"
          style={{ borderColor: categoryColor }}
        >
          <span className="absolute top-2 left-2.5 text-sm leading-none font-bold text-stage-soft">
            {element.number}
          </span>
          <span className="text-5xl leading-none font-extrabold text-white">{element.symbol}</span>
          <span
            className="absolute bottom-2 text-panel leading-none font-semibold"
            style={{ color: categoryColor }}
          >
            {elementName(element, locale)}
          </span>
        </div>

        <dl className="flex min-w-52 flex-1 flex-wrap gap-x-8 gap-y-3">
          <div className="min-w-44">
            <dt className="text-xs font-bold tracking-[0.14em] text-stage-faint uppercase">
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
                <span className="text-xl font-extrabold text-stage-ghost">—</span>
              )}
              {predicted && (
                <span className="rounded-full border border-amber-400/50 bg-amber-400/10 px-2.5 py-0.5 text-meta font-bold text-amber-300">
                  {t("predictedBadge")}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold tracking-[0.14em] text-stage-faint uppercase">
              {t("shellsLabel")}
            </dt>
            <dd className="mt-1 text-xl font-extrabold text-sky-200">
              {placed > 0 ? shownShells.join(" · ") : "—"}
            </dd>
          </div>
          {complete && (
            <>
              <div>
                <dt className="text-xs font-bold tracking-[0.14em] text-stage-faint uppercase">
                  {t("semanticLabel")}
                </dt>
                <dd className="mt-1 text-base font-bold">
                  <SemanticText semantic={semantic} onDark />
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold tracking-[0.14em] text-stage-faint uppercase">
                  {t("unpairedLabel")}
                </dt>
                <dd className="mt-1 text-base font-bold text-stage-fg">{unpaired}</dd>
              </div>
            </>
          )}
        </dl>
      </div>

      <p className="border-t border-white/10 px-4 py-3 text-xs leading-relaxed text-stage-faint sm:px-5">
        {t("bohrNote")} {t("nucleusLabel", { z: element.number })}.
        {predicted ? ` ${t("predictedNote")}` : ""}
      </p>
    </div>
  );
}
