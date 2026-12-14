"use client";

import { useTranslations } from "next-intl";

import {
  AUFBAU_ORDER,
  SUBSHELL_COLORS,
  SUBSHELL_BY_ID,
  type SubshellLetter,
} from "@/lib/electron-configuration/config";

/**
 * Sơ đồ đường chéo Madelung: lưới n (hàng) × ℓ (cột s/p/d/f), các
 * đường chéo n + ℓ không đổi mang mũi tên chỉ hướng đọc — chính các
 * đường chéo ấy sinh ra thứ tự lấp đầy. Phân lớp nguyên tố đang chọn
 * đã chạm tới thì tô màu theo phân lớp; phân lớp cuối cùng viền vàng
 * kèm chấm "dừng ở đây". Đường chéo nào đã đi qua (n + ℓ nhỏ hơn hoặc
 * bằng đường chéo của phân lớp cuối) thì vàng, còn lại xám.
 */

const LETTERS: SubshellLetter[] = ["s", "p", "d", "f"];
const CELL_W = 64;
const CELL_H = 36;
const COL_STEP = 80;
const ROW_STEP = 48;
const X0 = 38;
const Y0 = 28;

function cellXY(n: number, letter: SubshellLetter) {
  return {
    x: X0 + LETTERS.indexOf(letter) * COL_STEP,
    y: Y0 + (n - 1) * ROW_STEP,
  };
}

/** Các ô có thật trên lưới: ℓ < n, và chỉ tới 7p như thứ tự lấp. */
const CELLS = AUFBAU_ORDER.map((sub) => ({
  sub,
  ...cellXY(sub.n, sub.letter),
}));

/**
 * Đường chéo n + ℓ = k chạy qua các ô (n, ℓ) với n + ℓ = k; vẽ một
 * đoạn thẳng từ phía trên-phải của ô đầu xuống phía dưới-trái của ô
 * cuối, mũi tên ở đầu dưới-trái — hướng đọc của sơ đồ.
 */
function diagonals() {
  const bySum = new Map<number, typeof CELLS>();
  for (const cell of CELLS) {
    const sum = cell.sub.n + LETTERS.indexOf(cell.sub.letter);
    bySum.set(sum, [...(bySum.get(sum) ?? []), cell]);
  }
  return [...bySum.entries()]
    .filter(([, cells]) => cells.length > 1)
    .map(([sum, cells]) => {
      const first = cells.reduce((a, b) => (a.x > b.x ? a : b));
      const last = cells.reduce((a, b) => (a.x < b.x ? a : b));
      return {
        sum,
        x1: first.x + CELL_W + 14,
        y1: first.y - 8,
        x2: last.x - 14,
        y2: last.y + CELL_H + 8,
      };
    });
}

const DIAGONALS = diagonals();

export function MadelungChart({
  occupiedIds,
  lastSubshellId,
  symbol,
}: {
  occupiedIds: ReadonlySet<string>;
  lastSubshellId: string;
  symbol: string;
}) {
  const t = useTranslations("electronConfig");
  const last = SUBSHELL_BY_ID.get(lastSubshellId)!;
  const lastSum = last.n + LETTERS.indexOf(last.letter);
  const lastCell = cellXY(last.n, last.letter);

  return (
    <div>
      <svg
        viewBox="0 0 420 364"
        role="img"
        aria-label={t("madelungTitle")}
        className="block h-auto w-full"
      >
        <defs>
          <marker
            id="madelung-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" fill="#7C8AA8" />
          </marker>
          <marker
            id="madelung-arrow-gold"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" fill="#F0BE2E" />
          </marker>
        </defs>

        {LETTERS.map((letter, i) => (
          <text
            key={letter}
            x={X0 + i * COL_STEP + CELL_W / 2}
            y={16}
            textAnchor="middle"
            fontSize={12}
            fontWeight={700}
            fill={SUBSHELL_COLORS[letter]}
          >
            {letter}
          </text>
        ))}

        {DIAGONALS.map((d) => (
          <line
            key={d.sum}
            x1={d.x1}
            y1={d.y1}
            x2={d.x2}
            y2={d.y2}
            stroke={d.sum <= lastSum ? "#F0BE2E" : "#3A4A6E"}
            strokeWidth={1.6}
            markerEnd={
              d.sum <= lastSum
                ? "url(#madelung-arrow-gold)"
                : "url(#madelung-arrow)"
            }
          />
        ))}

        {CELLS.map(({ sub, x, y }) => {
          const occupied = occupiedIds.has(sub.id);
          const isLast = sub.id === lastSubshellId;
          const color = SUBSHELL_COLORS[sub.letter];
          return (
            <g key={sub.id}>
              <rect
                x={x}
                y={y}
                width={CELL_W}
                height={CELL_H}
                rx={9}
                fill={occupied ? `${color}29` : "rgba(127,140,168,0.06)"}
                stroke={isLast ? "#F0BE2E" : occupied ? color : "rgba(127,140,168,0.35)"}
                strokeWidth={isLast ? 2.2 : 1}
              />
              <text
                x={x + CELL_W / 2}
                y={y + CELL_H / 2 + 5}
                textAnchor="middle"
                fontSize={15}
                fontWeight={700}
                fill={occupied ? color : "#7C8AA8"}
              >
                {sub.id}
              </text>
            </g>
          );
        })}

        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
          <text
            key={n}
            x={28}
            y={Y0 + (n - 1) * ROW_STEP + CELL_H / 2 + 4}
            textAnchor="end"
            fontSize={11}
            fill="#7C8AA8"
          >
            {n === 1 ? "n=1" : n}
          </text>
        ))}

        <circle cx={lastCell.x + CELL_W} cy={lastCell.y} r={5} fill="#F0BE2E" />
        <text
          x={lastCell.x + CELL_W + 10}
          y={lastCell.y - 4}
          fontSize={11.5}
          fontWeight={700}
          fill="#F0BE2E"
        >
          {t("stopsAt", { symbol, subshell: lastSubshellId })}
        </text>
      </svg>

      <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
        {t("fillingOrder")}{" "}
        {AUFBAU_ORDER.map((sub, i) => (
          <span key={sub.id}>
            {i > 0 ? " → " : ""}
            {occupiedIds.has(sub.id) ? (
              <b className="text-foreground">{sub.id}</b>
            ) : (
              sub.id
            )}
          </span>
        ))}
      </p>
    </div>
  );
}
