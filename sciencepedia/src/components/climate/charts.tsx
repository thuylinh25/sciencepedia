"use client";

/**
 * Biểu đồ SVG viết tay cho trang khí hậu (đúng khuôn của site: không thêm
 * thư viện biểu đồ). Mọi biểu đồ dùng chung một "đồng hồ" — năm hiện tại
 * của thanh thời gian — nên đường tiến triển và điểm đọc chạy đồng bộ ở
 * mọi chương: đó là cơ chế "crosshair" của trải nghiệm này.
 */
import type { YearValue } from "@/lib/climate";

export type ChartSeries = {
  data: YearValue[];
  color: string;
  width?: number;
  dashed?: boolean;
  /** Vẽ đầy đủ nhưng mờ — phần "chưa tới" của đồng hồ hoặc đường so sánh. */
  ghostOpacity?: number;
  /** Tô nền từ đường cong xuống đường 0. */
  area?: boolean;
};

const W = 560;
const H = 240;
const PAD = { l: 46, r: 12, t: 12, b: 26 };

/**
 * Bảng dữ liệu ẩn trực quan đi kèm mỗi biểu đồ (kiểm toán H6): cùng một
 * gói dữ liệu với đường cong SVG, trình bày dạng bảng để trình đọc màn
 * hình đọc được từng giá trị năm — biểu đồ SVG chỉ có một câu aria-label
 * tóm tắt.
 *
 * `sr-only` KHÔNG được đặt thẳng lên <table> (quét mobile 2026-12-08,
 * H1): bề ngang thật của bảng (tới 953px) không co được theo hộp 1px của
 * sr-only — hộp bảng tự phình và đội scrollWidth của cả tài liệu thêm
 * ~620px trên điện thoại. Bọc bảng trong một div sr-only: div là hộp
 * block thường, overflow:hidden cắt bảng bên trong nên bảng không còn
 * ảnh hưởng layout, trình đọc màn hình vẫn đọc được nguyên bảng.
 */
export function ChartDataTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: (string | number)[][];
}) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) =>
                j === 0 ? (
                  <th key={j} scope="row">
                    {v}
                  </th>
                ) : (
                  <td key={j}>{v}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function pathFrom(data: YearValue[], sx: (x: number) => number, sy: (y: number) => number): string {
  return data.map(([x, y], i) => `${i === 0 ? "M" : "L"}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(" ");
}

export function SeriesChart({
  series,
  band,
  xDomain,
  yDomain,
  progressYear,
  markerYear,
  markerColor = "#e2e8f0",
  yTicks,
  xTicks,
  formatY = (v) => String(v),
  zeroLine = false,
  height = 220,
  ariaLabel,
}: {
  series: ChartSeries[];
  /** Vùng tô giữa hai đường cùng lưới năm (khoảng cách hai kịch bản, Chương 5). */
  band?: { upper: YearValue[]; lower: YearValue[]; color: string; opacity?: number };
  xDomain: [number, number];
  yDomain: [number, number];
  /** Vẽ đậm phần dữ liệu tới năm này; phần còn lại (nếu có) hiện mờ. */
  progressYear?: number;
  /** Vạch đứng đánh dấu (năm sinh của người xem ở biểu đồ CO₂). */
  markerYear?: number | null;
  markerColor?: string;
  yTicks: number[];
  xTicks: number[];
  formatY?: (v: number) => string;
  zeroLine?: boolean;
  height?: number;
  ariaLabel: string;
}) {
  const [x0, x1] = xDomain;
  const [y0, y1] = yDomain;
  const sx = (x: number) => PAD.l + ((x - x0) / (x1 - x0)) * (W - PAD.l - PAD.r);
  const sy = (y: number) => PAD.t + ((y1 - y) / (y1 - y0)) * (H - PAD.t - PAD.b);
  const progressX = progressYear !== undefined ? sx(Math.min(Math.max(progressYear, x0), x1)) : null;

  const markerPoint =
    markerYear !== null && markerYear !== undefined
      ? (() => {
          for (const s of series) {
            const hit = s.data.find(([x]) => x === markerYear);
            if (hit) return { x: sx(hit[0]), y: sy(hit[1]) };
          }
          return null;
        })()
      : null;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{ height }}
      className="w-full"
      role="img"
      aria-label={ariaLabel}
    >
      {yTicks.map((v) => (
        <g key={v}>
          <line
            x1={PAD.l}
            x2={W - PAD.r}
            y1={sy(v)}
            y2={sy(v)}
            stroke="rgba(255,255,255,0.07)"
            strokeWidth={1}
          />
          <text x={PAD.l - 6} y={sy(v) + 3} textAnchor="end" fontSize={10} fill="rgba(235,240,255,0.7)">
            {formatY(v)}
          </text>
        </g>
      ))}
      {zeroLine && y0 < 0 && y1 > 0 && (
        <line
          x1={PAD.l}
          x2={W - PAD.r}
          y1={sy(0)}
          y2={sy(0)}
          stroke="rgba(255,255,255,0.25)"
          strokeDasharray="3 4"
        />
      )}
      {xTicks.map((v) => (
        <text
          key={v}
          x={sx(v)}
          y={H - 6}
          textAnchor="middle"
          fontSize={10}
          fill="rgba(235,240,255,0.7)"
        >
          {v}
        </text>
      ))}

      {band &&
        (() => {
          const lowerByYear = new Map(band.lower);
          const upperPts = band.upper.filter(([x]) => lowerByYear.has(x));
          if (upperPts.length < 2) return null;
          const top = upperPts.map(
            ([x, y]) => `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`,
          );
          const bottom = [...upperPts]
            .reverse()
            .map(
              ([x]) =>
                `${sx(x).toFixed(1)},${sy(lowerByYear.get(x) as number).toFixed(1)}`,
            );
          return (
            <polygon
              points={[...top, ...bottom].join(" ")}
              fill={band.color}
              opacity={band.opacity ?? 0.16}
              stroke="none"
            />
          );
        })()}

      {series.map((s, i) => {
        const d = pathFrom(s.data, sx, sy);
        const areaD = s.area
          ? `${d} L${sx(s.data[s.data.length - 1][0]).toFixed(1)},${sy(0)} L${sx(s.data[0][0]).toFixed(1)},${sy(0)} Z`
          : null;
        return (
          <g key={i} opacity={s.ghostOpacity ?? 1}>
            {areaD && <path d={areaD} fill={s.color} opacity={0.14} stroke="none" />}
            <path
              d={d}
              fill="none"
              stroke={s.color}
              strokeWidth={s.width ?? 2}
              strokeDasharray={s.dashed ? "5 4" : undefined}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {progressX !== null &&
        series.map((s, i) => {
          if (s.ghostOpacity !== undefined && s.ghostOpacity < 1) return null;
          const upto = s.data.filter(([x]) => x <= (progressYear as number));
          if (upto.length < 2) return null;
          const d = pathFrom(upto, sx, sy);
          const last = upto[upto.length - 1];
          return (
            <g key={`p${i}`}>
              <path
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth={(s.width ?? 2) + 0.6}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <circle cx={sx(last[0])} cy={sy(last[1])} r={3.6} fill={s.color} stroke="#020617" strokeWidth={1.4} />
            </g>
          );
        })}

      {markerPoint && markerYear != null && (
        <g>
          <line
            x1={markerPoint.x}
            x2={markerPoint.x}
            y1={PAD.t}
            y2={H - PAD.b}
            stroke={markerColor}
            strokeWidth={1.2}
            strokeDasharray="2 3"
            opacity={0.8}
          />
          <circle cx={markerPoint.x} cy={markerPoint.y} r={4} fill={markerColor} stroke="#020617" strokeWidth={1.4} />
        </g>
      )}
    </svg>
  );
}
