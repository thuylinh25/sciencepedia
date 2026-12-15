"use client";

import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

import { labelTranslate } from "@/lib/three/scene-label-math";

/**
 * Nhãn HTML neo vào một điểm trong cảnh 3D — thay `<Html distanceFactor>`
 * của drei ở các cảnh có nhãn co giãn theo khoảng cách (Ngân Hà, Hệ Mặt
 * Trời, Vũ Trụ).
 *
 * Nhãn căn giữa neo, ẩn khi neo ra sau camera, z-index theo khoảng cách.
 * Cỡ nhãn CỐ ĐỊNH trên màn hình (`scale` không đổi theo khoảng cách) và
 * vị trí liên tục dưới điểm ảnh — co giãn theo khoảng cách, dù liên tục
 * hay lượng tử hoá, đều làm chữ rung (lịch sử ba vòng ở scene-label-math).
 *
 * Không dùng cho nhãn cần `transform`/`occlude` của drei; các cảnh đó
 * (Reaction Lab, DNA) giữ nguyên `<Html>` cỡ cố định.
 *
 * Nội dung nhãn render bằng một React root DOM riêng (đúng cách drei
 * `<Html>` làm), KHÔNG dùng `createPortal` trong cây R3F: reconciler của
 * R3F sẽ hiểu thẻ DOM (`<span>`, `<div>`) là đối tượng THREE và ném
 * "Span is not part of the THREE namespace", làm sập cả cảnh vào
 * SceneErrorBoundary — lỗi thật trên Cloudflare 2026-12-15 ở Vũ Trụ
 * (và cùng họ ở Ngân Hà/Hệ Mặt Trời).
 */
export function SceneLabel({
  position,
  scale = 1,
  zIndexRange = [20, 0],
  wrapperClass,
  children,
}: {
  position?: [number, number, number];
  /** Cỡ nhãn cố định trên màn hình, không đổi theo khoảng cách camera. */
  scale?: number;
  zIndexRange?: [number, number];
  wrapperClass?: string;
  children: ReactNode;
}) {
  const gl = useThree((state) => state.gl);
  const events = useThree((state) => state.events);
  const anchor = useRef<THREE.Group>(null);
  const last = useRef("");

  const { outer, inner } = useMemo(() => {
    const outerEl = document.createElement("div");
    outerEl.style.cssText =
      "position:absolute;top:0;left:0;display:none;transform-origin:0 0;will-change:transform;";
    const innerEl = document.createElement("div");
    // Cỡ cố định đặt một lần ở phần tử trong; phần tử ngoài chỉ tịnh tiến
    // liên tục nên chữ raster một lần rồi trôi mượt theo lớp hợp thành.
    innerEl.style.cssText = `transform:translate(-50%,-50%) scale(${scale});`;
    outerEl.appendChild(innerEl);
    return { outer: outerEl, inner: innerEl };
  }, [scale]);

  useLayoutEffect(() => {
    if (wrapperClass) outer.className = wrapperClass;
    const target =
      (events.connected as HTMLElement | undefined) ??
      gl.domElement.parentNode;
    if (!target) return;
    target.appendChild(outer);
    return () => {
      target.removeChild(outer);
    };
  }, [events.connected, gl, outer, wrapperClass]);

  // Root DOM riêng cho nội dung nhãn — xem ghi chú đầu tệp. Tạo một lần,
  // render lại khi children đổi, gỡ khi nhãn unmount (hoãn một microtask
  // để không unmount giữa lúc React đang render cây cha).
  const labelRoot = useRef<Root | null>(null);
  useLayoutEffect(() => {
    if (!labelRoot.current) labelRoot.current = createRoot(inner);
    labelRoot.current.render(children);
  }, [children, inner]);
  useLayoutEffect(
    () => () => {
      const root = labelRoot.current;
      labelRoot.current = null;
      if (root) queueMicrotask(() => root.unmount());
    },
    [],
  );

  const scratch = useMemo(
    () => ({
      world: new THREE.Vector3(),
      projected: new THREE.Vector3(),
      cameraPos: new THREE.Vector3(),
      camDir: new THREE.Vector3(),
      toAnchor: new THREE.Vector3(),
    }),
    [],
  );

  useFrame(({ camera, size }) => {
    const group = anchor.current;
    if (!group) return;
    group.updateWorldMatrix(true, false);
    scratch.world.setFromMatrixPosition(group.matrixWorld);
    scratch.cameraPos.setFromMatrixPosition(camera.matrixWorld);
    scratch.toAnchor.copy(scratch.world).sub(scratch.cameraPos);
    camera.getWorldDirection(scratch.camDir);
    const behind =
      scratch.toAnchor.angleTo(scratch.camDir) > Math.PI / 2;

    if (behind) {
      if (last.current !== "hidden") {
        last.current = "hidden";
        outer.style.display = "none";
      }
      return;
    }

    scratch.projected.copy(scratch.world).project(camera);
    const screenX = (scratch.projected.x * 0.5 + 0.5) * size.width;
    const screenY = (-scratch.projected.y * 0.5 + 0.5) * size.height;
    const distance = scratch.world.distanceTo(scratch.cameraPos);
    const t = labelTranslate(screenX, screenY);

    // z-index theo khoảng cách, cùng công thức drei dùng.
    const [zMax, zMin] = zIndexRange;
    const zIndex = Math.round(
      ((zMin - zMax) / (camera.far - camera.near)) * distance +
        (zMin -
          ((zMin - zMax) / (camera.far - camera.near)) * camera.far),
    );

    const key = `${t.x}|${t.y}|${zIndex}`;
    if (key === last.current) return;
    last.current = key;
    outer.style.display = "block";
    outer.style.zIndex = `${zIndex}`;
    outer.style.transform = `translate3d(${t.x}px,${t.y}px,0)`;
  });

  return <group ref={anchor} position={position} />;
}
