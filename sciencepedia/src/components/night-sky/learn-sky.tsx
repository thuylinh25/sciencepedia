"use client";

import { useEffect, useState } from "react";

import {
  starRadiusForMag,
  type ProjectedFigure,
} from "@/lib/night-sky/learn-geometry";
import { LEARN_STARS } from "@/lib/night-sky/learn-stars-data";

/**
 * Sân khấu sơ đồ của chế độ "Học chòm sao" (PR-G): một lớp phủ chiếm
 * trọn vùng trời — nền trời ảnh thật mờ xuống 16% sau nền sơ đồ (như
 * mockup đã duyệt) — và hình nối của chòm đang học vẽ bằng SVG từ
 * phép chiếu gnomonic của `learn-geometry.ts`. Tọa độ sao lấy từ dữ
 * liệu engine nên hình không bao giờ lệch với bầu trời thật. Bài gộp
 * (Tam giác mùa hè) được trang chiếu GỘP ba chòm vào một khung chung
 * trước khi đưa xuống đây, nên component chỉ biết một hình duy nhất.
 *
 * Trạng thái hiển thị theo nhịp học do trang quyết (props), component
 * này chỉ vẽ và báo cú chạm sao lên:
 * - Nhịp vẽ: các đoạn hiện dần theo thứ tự `traceOrder`, đoạn sắp vẽ
 *   là nét đứt vàng, đoạn chưa vẽ mờ.
 * - Nhịp sao neo: sao neo được khoanh vòng + gắn tên.
 * - Nhịp kiểm tra: một lớp bắt chạm phủ toàn hình quy cú chạm về
 *   sao gần nhất (xem handleSkyTap); sao đã tìm đúng phát sáng
 *   vàng, cú chạm sai đỏ lên.
 */
export function LearnSky({
  projected,
  label,
  drawBeat,
  replayKey,
  anchorHips,
  anchorLabels,
  taskActive,
  foundHips,
  wrongHip,
  onTapStar,
}: {
  projected: ProjectedFigure;
  /** Tên hiển thị của (các) chòm trong hình — nhãn dưới hình. */
  label: string;
  /** Đang ở nhịp vẽ hình: đoạn hiện dần + có đoạn "sắp vẽ". */
  drawBeat: boolean;
  /** Tăng để phát lại hoạt cảnh vẽ từ đầu. */
  replayKey: number;
  /** Sao neo cần khoanh vòng (nhịp sao neo); rỗng ở các nhịp khác. */
  anchorHips: ReadonlySet<number>;
  /** Nhãn tên sao neo: hip → tên hiển thị. */
  anchorLabels: ReadonlyMap<number, string>;
  /** Nhịp kiểm tra: sao nhận cú chạm. */
  taskActive: boolean;
  /** Các đích đã chạm đúng. */
  foundHips: readonly number[];
  /** Sao vừa chạm sai (trang tự xoá sau một nhịp ngắn). */
  wrongHip: number | null;
  onTapStar?: (hip: number) => void;
}) {
  const totalSegments = projected.orderedSegments.length;
  const [drawnCount, setDrawnCount] = useState(0);

  // Hoạt cảnh vẽ: ở nhịp vẽ, cứ ~420ms hiện thêm một đoạn; rời nhịp
  // vẽ thì hiện đủ. Tôn trọng prefers-reduced-motion: hiện đủ ngay.
  useEffect(() => {
    if (!drawBeat) {
      setDrawnCount(totalSegments);
      return;
    }
    setDrawnCount(0);
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      setDrawnCount(totalSegments);
      return;
    }
    const id = window.setInterval(() => {
      setDrawnCount((count) => {
        if (count >= totalSegments) {
          window.clearInterval(id);
          return count;
        }
        return count + 1;
      });
    }, 420);
    return () => window.clearInterval(id);
  }, [drawBeat, replayKey, totalSegments]);

  /** Chạm ở nhịp kiểm tra: một lớp bắt chạm phủ toàn hình, quy điểm
      chạm về sao GẦN NHẤT trong bán kính chạm. Cần cách này vì hai
      sao có thể gần nhau hơn bán kính chạm (Vega và Sheliak cách
      nhau 4,2 đơn vị so với bán kính 4,6): vòng chạm riêng của sao
      mờ hơn vẽ sau sẽ che đúng tâm sao đích và cú chạm chuẩn nhất
      lại bị tính là sai. */
  const handleSkyTap = (event: React.MouseEvent<SVGRectElement>) => {
    if (!onTapStar) return;
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(
      rect.width / projected.width,
      rect.height / projected.height,
    );
    if (scale <= 0) return;
    const x =
      (event.clientX -
        rect.left -
        (rect.width - projected.width * scale) / 2) /
      scale;
    const y =
      (event.clientY -
        rect.top -
        (rect.height - projected.height * scale) / 2) /
      scale;
    let bestHip: number | null = null;
    let bestDist = 4.6;
    for (const [hip, point] of projected.points) {
      const dist = Math.hypot(point.x - x, point.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        bestHip = hip;
      }
    }
    if (bestHip !== null) onTapStar(bestHip);
  };

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Nền sơ đồ + ảnh trời thật mờ xuống (mockup đã duyệt: ảnh
          không tắt hẳn để người học biết mình vẫn đang ở trên bầu
          trời thật). */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(90% 90% at 60% 20%, #0A1430 0%, var(--stage-ink-deep) 60%, #02040C 100%)",
        }}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        aria-hidden
        src="/night-sky/milkyway-eso.jpg"
        alt=""
        width={3840}
        height={1920}
        className="absolute inset-0 h-full w-full object-cover opacity-[0.16] saturate-[0.7]"
        style={{ filter: "brightness(0.6)" }}
      />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 90% at 50% 30%, transparent 55%, rgba(2,5,14,0.55) 100%)",
        }}
      />

      <svg
        viewBox={`0 0 ${projected.width} ${projected.height}`}
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label={label}
      >
        {/* Các đoạn nối: đã vẽ (tím), sắp vẽ (đứt vàng, chỉ ở nhịp
            vẽ), chưa vẽ (mờ). */}
        {projected.orderedSegments.map(([a, b], index) => {
          const pa = projected.points.get(a);
          const pb = projected.points.get(b);
          if (!pa || !pb) return null;
          const isDrawn = index < drawnCount;
          const isNext = drawBeat && index === drawnCount;
          return (
            <line
              key={`${a}-${b}-${index}`}
              x1={pa.x}
              y1={pa.y}
              x2={pb.x}
              y2={pb.y}
              stroke={
                isNext
                  ? "rgba(255,216,77,0.85)"
                  : isDrawn
                    ? "rgba(167,139,250,0.9)"
                    : "rgba(150,180,255,0.20)"
              }
              strokeWidth={isDrawn || isNext ? 0.55 : 0.45}
              strokeDasharray={isNext ? "1.8 1.8" : undefined}
              strokeLinecap="round"
            />
          );
        })}

        {/* Sao: chấm theo cấp sao; sao neo có vòng + tên; đích chạm
            có vùng chạm rộng vô hình; sao tìm đúng phát sáng. Chỉ
            sao mới là đích chạm (đúng thiết kế nhịp kiểm tra: chạm
            sao, không chạm vùng trống). */}
        {[...projected.points.entries()].map(([hip, point]) => {
          const star = LEARN_STARS[hip];
          if (!star) return null;
          const radius = starRadiusForMag(star.magnitude);
          const isAnchor = anchorHips.has(hip);
          const isFound = foundHips.includes(hip);
          const isWrong = wrongHip === hip;
          const anchorLabel = anchorLabels.get(hip);
          return (
            <g key={hip}>
              {isAnchor && (
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={radius + 1.7}
                  fill="none"
                  stroke="rgba(167,139,250,0.95)"
                  strokeWidth={0.45}
                />
              )}
              {isFound && (
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={radius + 2.1}
                  fill="none"
                  stroke="rgba(255,216,77,0.95)"
                  strokeWidth={0.55}
                  className="animate-pulse"
                />
              )}
              <circle
                cx={point.x}
                cy={point.y}
                r={radius}
                fill={isWrong ? "#F87171" : isFound ? "#FFD84D" : "#FFFFFF"}
                opacity={isWrong || isFound ? 1 : 0.92}
              />
              {anchorLabel && (
                <text
                  x={point.x + radius + 2.4}
                  y={point.y + 1.1}
                  fontSize={3.4}
                  fontWeight={600}
                  fill="rgba(235,242,255,0.95)"
                >
                  {anchorLabel}
                </text>
              )}
            </g>
          );
        })}

        {/* Tên chòm ở đáy hình (như mockup). */}
        <text
          x={projected.width / 2}
          y={projected.height - 3.5}
          textAnchor="middle"
          fontSize={3.8}
          fontWeight={600}
          fill="rgba(217,207,255,0.9)"
        >
          {label}
        </text>

        {/* Lớp bắt chạm của nhịp kiểm tra (vẽ cuối để nằm trên cùng):
            xem handleSkyTap — quy về sao gần nhất. */}
        {taskActive && onTapStar && (
          <rect
            x={0}
            y={0}
            width={projected.width}
            height={projected.height}
            fill="transparent"
            className="cursor-pointer"
            onClick={handleSkyTap}
          />
        )}
      </svg>
    </div>
  );
}
