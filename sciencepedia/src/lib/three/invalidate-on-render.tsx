"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";

/**
 * Cầu nối cho Canvas `frameloop="demand"` (kiểm toán §14 P2-7): mỗi
 * lần React render lại cây cảnh (đổi prop/trạng thái từ trang cha —
 * chọn phần, đổi chế độ, tín hiệu đặt lại góc nhìn…) thì yêu cầu vẽ
 * một khung. Tương tác trực tiếp với OrbitControls tự nó đã gọi
 * invalidate qua sự kiện `change` của drei; hoạt cảnh nội bộ chạy
 * bằng ref (rig camera bay tới đích, morph) tự gọi `invalidate()`
 * trong `useFrame` chừng nào chúng còn đang chuyển động.
 *
 * Đặt BÊN TRONG Canvas của cảnh dùng demand. Ở chế độ `always` nó vô
 * hại (invalidate là no-op về mặt lịch vẽ), nên cảnh bật/tắt demand
 * theo trạng thái không cần gắn/tháo component này.
 */
export function InvalidateOnRender() {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
  });
  return null;
}
