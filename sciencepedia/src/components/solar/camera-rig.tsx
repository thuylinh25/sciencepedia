"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Sổ đăng ký thiên thể chọn được: PlanetBody/OuterWorlds ghi đối tượng
 * nhóm thân của mình vào đây để rig camera tìm vị trí thật mỗi khung hình.
 * `frameRadius` là bán kính cần lọt khung (vành đai Sao Thổ tính cả vành).
 */
export type BodyRegistry = Map<
  string,
  { object: THREE.Object3D; frameRadius: number }
>;

export type RegisterBody = (
  id: string,
  object: THREE.Object3D | null,
  frameRadius: number,
) => void;

const FLIGHT_SECONDS = 1.25;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Khoảng cách đóng khung: đĩa hành tinh chiếm ~45% chiều cao khung. */
export function framingDistance(frameRadius: number): number {
  return Math.max(3.2, frameRadius * 4.4);
}

type Flight = {
  startedAt: number;
  fromTarget: THREE.Vector3;
  /** Hướng từ điểm ngắm tới camera lúc bắt đầu bay, giữ nguyên suốt chuyến. */
  offsetDir: THREE.Vector3;
  fromDistance: number;
  toDistance: number;
  /** null = bay về góc nhìn toàn hệ. */
  bodyId: string | null;
};

/**
 * Bay camera tới hành tinh được chọn rồi bám theo nó trên quỹ đạo
 * (chủ sản phẩm, 2026-12-14: "khi chọn sao kim thì zoom vào sao kim").
 *
 * Ba trạng thái: bay tới (1,25 s, easeInOutCubic, điểm ngắm là vị trí
 * ĐANG di chuyển của hành tinh nên không cần đuổi theo sau), bám theo
 * (mỗi khung dịch cả camera lẫn điểm ngắm đúng đoạn hành tinh vừa đi —
 * người xem vẫn xoay/phóng quanh nó bằng OrbitControls), và bay về góc
 * toàn hệ khi bỏ chọn. Đổi hành tinh giữa chừng là một chuyến bay thẳng
 * từ vị trí hiện tại. `prefers-reduced-motion`: đặt camera ngay, không bay.
 *
 * Bám theo dùng hiệu vị trí thật của thân hành tinh — chuyển động quỹ đạo
 * là hàm giải tích trơn nên hiệu này không đưa rung lắc trở lại.
 */
export function FocusCameraRig({
  selectedId,
  registry,
  defaultPosition,
}: {
  selectedId: string | null;
  registry: React.RefObject<BodyRegistry>;
  defaultPosition: [number, number, number];
}) {
  const camera = useThree((state) => state.camera);
  const controls = useThree(
    (state) => state.controls,
  ) as unknown as {
    target: THREE.Vector3;
    enabled: boolean;
    minDistance: number;
    update: () => void;
  } | null;
  const size = useThree((state) => state.size);

  const flightRef = useRef<Flight | null>(null);
  const followRef = useRef<{ bodyId: string; lastPos: THREE.Vector3 } | null>(
    null,
  );
  const prevSelectedRef = useRef<string | null | undefined>(undefined);
  const viewOffsetRef = useRef("");

  // Khởi tạo chuyến bay khi lựa chọn đổi (kể cả lần đầu mount với ?body=).
  useEffect(() => {
    if (!controls) return;
    if (prevSelectedRef.current === selectedId) return;
    const first = prevSelectedRef.current === undefined;
    prevSelectedRef.current = selectedId;
    if (first && !selectedId) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const entry = selectedId ? registry.current?.get(selectedId) : undefined;
    const toDistance = entry
      ? framingDistance(entry.frameRadius) * (size.width < 640 ? 1.3 : 1)
      : new THREE.Vector3(...defaultPosition).length();
    const fromTarget = controls.target.clone();
    const offset = camera.position.clone().sub(fromTarget);
    const fromDistance = Math.max(offset.length(), 0.001);

    followRef.current = null;
    if (reduced) {
      flightRef.current = null;
      if (entry) {
        const pos = entry.object.getWorldPosition(new THREE.Vector3());
        const dir = offset.normalize();
        controls.target.copy(pos);
        camera.position.copy(pos).addScaledVector(dir, toDistance);
        followRef.current = { bodyId: selectedId!, lastPos: pos };
      } else {
        controls.target.set(0, 0, 0);
        camera.position.set(...defaultPosition);
      }
      controls.minDistance = entry ? 1.2 : 8;
      controls.update();
      return;
    }

    flightRef.current = {
      startedAt: performance.now() / 1000,
      fromTarget,
      offsetDir: offset.normalize(),
      fromDistance,
      toDistance,
      bodyId: entry ? selectedId : null,
    };
    controls.enabled = false;
    controls.minDistance = entry ? 1.2 : 8;
  }, [selectedId, controls, camera, registry, defaultPosition, size.width]);

  useFrame(() => {
    if (!controls) return;

    // Mobile: tấm thông tin chiếm đáy màn hình — dịch khung lên để hành
    // tinh nằm ở nửa trên, không bị tấm che.
    const wantOffset = Boolean(selectedId) && size.width < 640;
    const offsetKey = wantOffset ? `${size.width}x${size.height}` : "";
    if (offsetKey !== viewOffsetRef.current) {
      viewOffsetRef.current = offsetKey;
      const cam = camera as THREE.PerspectiveCamera;
      if (wantOffset) {
        // 0.2 (trước 0.14): đích nằm ở ~30% chiều cao khung, thẻ
        // chặng gọn ở đáy không còn chạm thân hành tinh (21:40).
        cam.setViewOffset(size.width, size.height, 0, -size.height * 0.2, size.width, size.height);
      } else {
        cam.clearViewOffset();
      }
    }

    const flight = flightRef.current;
    if (flight) {
      const t = Math.min(
        1,
        (performance.now() / 1000 - flight.startedAt) / FLIGHT_SECONDS,
      );
      const k = easeInOutCubic(t);
      const entry = flight.bodyId
        ? registry.current?.get(flight.bodyId)
        : undefined;
      const toTarget = entry
        ? entry.object.getWorldPosition(new THREE.Vector3())
        : new THREE.Vector3(0, 0, 0);
      const target = flight.fromTarget.clone().lerp(toTarget, k);
      const distance = THREE.MathUtils.lerp(
        flight.fromDistance,
        flight.toDistance,
        k,
      );
      // Bay về toàn hệ thì đích là đúng vị trí mặc định, không phải tia
      // từ gốc theo hướng cũ.
      if (!flight.bodyId) {
        const home = new THREE.Vector3(...defaultPosition);
        const fromPos = flight.fromTarget
          .clone()
          .addScaledVector(flight.offsetDir, flight.fromDistance);
        camera.position.copy(fromPos.lerp(home, k));
        controls.target.copy(target);
      } else {
        controls.target.copy(target);
        camera.position
          .copy(target)
          .addScaledVector(flight.offsetDir, distance);
      }
      camera.lookAt(controls.target);
      if (t >= 1) {
        flightRef.current = null;
        controls.enabled = true;
        if (flight.bodyId && entry) {
          followRef.current = {
            bodyId: flight.bodyId,
            lastPos: toTarget.clone(),
          };
        }
        controls.update();
      }
      return;
    }

    const follow = followRef.current;
    if (follow) {
      const entry = registry.current?.get(follow.bodyId);
      if (!entry) {
        followRef.current = null;
        return;
      }
      const pos = entry.object.getWorldPosition(new THREE.Vector3());
      const delta = pos.clone().sub(follow.lastPos);
      if (delta.lengthSq() > 0) {
        camera.position.add(delta);
        controls.target.copy(pos);
        follow.lastPos.copy(pos);
      }
    }
  });

  return null;
}
