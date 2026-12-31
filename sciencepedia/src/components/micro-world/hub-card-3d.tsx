"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";

import { assetUrl } from "@/lib/asset";
import { modelAssetKey } from "@/lib/glb-assets";
import { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";
import { cn } from "@/lib/utils";

const HubCardScene = dynamic(
  () => import("./hub-card-scene").then((mod) => mod.HubCardScene),
  { ssr: false },
);

/**
 * Lớp 3D sống phủ lên ảnh tĩnh của thẻ hub (yêu cầu của Linh 2026-12-04:
 * thẻ phải kéo xoay được bằng chuột). Chiến lược bảo toàn: ảnh tĩnh vẫn là
 * lớp nền luôn hiển thị; khung 3D chỉ được dựng khi thẻ sắp vào tầm mắt
 * (IntersectionObserver), tải xong mới mờ dần phủ lên trên; lỗi WebGL/tải
 * thì ảnh tĩnh cứ thế ở lại. Kéo quá 6px thì cú click sau đó bị chặn để
 * không điều hướng nhầm; thả ra không kéo thì click mở trang như thường.
 * Trên cảm ứng, kéo xoay tắt hẳn — thẻ vẫn tự xoay chậm và chạm là mở
 * trang, tránh việc thẻ "nuốt" thao tác cuộn trang trên điện thoại.
 */
export function HubCard3D({
  modelId,
  initialRotationY,
}: {
  modelId: string;
  initialRotationY?: number;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [inView, setInView] = useState(false);
  const [ready, setReady] = useState(false);
  const [finePointer, setFinePointer] = useState(false);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    // TOOL-15: Save-Data thì giữ ảnh tĩnh, không nạp GLB sống cho
    // từng thẻ khi cuộn hub — chạm thẻ vẫn mở trang mô hình như cũ.
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (connection?.saveData) return;
    setFinePointer(window.matchMedia("(pointer: fine)").matches);
    const el = wrapRef.current;
    if (!el) return;
    /* Gỡ cảnh khi thẻ rời hẳn vùng quan sát (trễ 1,5s chống gỡ/lắp liên
       tục khi cuộn qua lại): trước đây `mounted` chốt true vĩnh viễn nên
       cuộn hết hub là 27 ngữ cảnh WebGL cùng sống — trình duyệt di động
       có giới hạn ngữ cảnh và sẽ giết các ngữ cảnh cũ nhất (audit 7.3,
       quét mobile 2026-12-08). Ảnh tĩnh ở dưới hiện lại trong lúc gỡ;
       GLB đã có trong cache của loader nên lắp lại nhanh. */
    let unmountTimer: number | undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) {
          window.clearTimeout(unmountTimer);
          setMounted(true);
        } else {
          window.clearTimeout(unmountTimer);
          unmountTimer = window.setTimeout(() => {
            setMounted(false);
            setReady(false);
          }, 1500);
        }
      },
      { rootMargin: "300px" },
    );
    io.observe(el);
    return () => {
      window.clearTimeout(unmountTimer);
      io.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      aria-hidden
      data-hub-layer={ready ? "ready" : "loading"}
      className={cn(
        // Nền đặc trùng màu nền vùng ảnh: khi lớp 3D hiện lên nó CHE HẲN
        // ảnh tĩnh bên dưới — trước đây nền trong suốt làm hai bản (tĩnh
        // + xoay) chồng bóng lên nhau (Linh báo 2026-12-04).
        // Mờ dần ngắn (300ms): lớp 3D đã khớp cỡ ảnh tĩnh và chỉ hiện
        // sau khi vẽ xong ở khung khớp, nên chuyển cảnh không còn đọc
        // thành mô hình thu nhỏ; reduced-motion thì hiện thẳng.
        "absolute inset-0 bg-stage-deep transition-opacity duration-300 motion-reduce:transition-none",
        ready ? "opacity-100" : "pointer-events-none opacity-0",
      )}
      // Nền gradient sâu + vignette bằng CSS (0 draw call ở thẻ —
      // canvas alpha trong suốt cho gradient xuyên qua, cùng tông
      // backdrop cầu của trang chi tiết).
      style={{
        background:
          "radial-gradient(120% 90% at 50% 38%, #0d1b3d 0%, #071228 52%, #030817 100%)",
      }}
      onPointerDown={(e) => {
        dragged.current = false;
        dragStart.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!dragStart.current) return;
        const dx = e.clientX - dragStart.current.x;
        const dy = e.clientY - dragStart.current.y;
        if (dx * dx + dy * dy > 36) dragged.current = true;
      }}
      onClickCapture={(e) => {
        if (dragged.current) {
          e.preventDefault();
          e.stopPropagation();
          dragged.current = false;
        }
      }}
    >
      {/* Boundary im lặng dùng chung (P1-6): bắt cả lỗi tải chunk
          cảnh lẫn lỗi render — ảnh tĩnh ở dưới cứ thế ở lại. */}
      {mounted && (
        <SceneErrorBoundary name="hub-card" silent>
          <HubCardScene
            url={assetUrl(modelAssetKey(modelId))}
            active={inView}
            interactive={finePointer}
            initialRotationY={initialRotationY}
            onReady={() => setReady(true)}
          />
        </SceneErrorBoundary>
      )}
    </div>
  );
}
