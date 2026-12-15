"use client";

import { useCallback, useEffect, useState } from "react";

import {
  isGridNavKey,
  nextElementNumber,
} from "@/lib/periodic-table/grid-nav";

/**
 * Roving tabindex cho lưới bảng tuần hoàn (A11Y-04): toàn lưới là MỘT
 * điểm dừng Tab duy nhất — ô đang giữ `tabIndex=0` — thay vì 118 điểm
 * dừng như trước. Phím mũi tên/Home/End di chuyển focus theo hình học
 * thật (`lib/periodic-table/grid-nav.ts`); focus tới ô nào (kể cả bấm
 * chuột) thì ô đó thành điểm dừng Tab tiếp theo, để Tab ra rồi quay
 * lại là về đúng chỗ vừa đứng.
 *
 * Dùng chung cho lưới fluid (xl) và chế độ bản đồ (sm→xl): mỗi chế độ
 * một trạng thái riêng vì chỉ một chế độ hiển thị tại một bề ngang
 * (chế độ còn lại `display:none` nên không lọt vào thứ tự Tab).
 */
export function useRovingGrid(selectedNumber: number | null) {
  const [activeNumber, setActiveNumber] = useState(selectedNumber ?? 1);

  // Nguyên tố được chọn từ ngoài lưới (tìm kiếm, khay so sánh…) thành
  // điểm dừng Tab, để vào lưới bằng Tab là tới đúng ô đang xem.
  useEffect(() => {
    if (selectedNumber != null) setActiveNumber(selectedNumber);
  }, [selectedNumber]);

  const onKeyDown = useCallback(
    (ev: React.KeyboardEvent, container: HTMLElement | null) => {
      if (!isGridNavKey(ev.key)) return;
      const num = Number((ev.target as HTMLElement).dataset?.number);
      if (!num) return;
      ev.preventDefault();
      const next = nextElementNumber(num, ev.key, ev.ctrlKey || ev.metaKey);
      setActiveNumber(next);
      container
        ?.querySelector<HTMLElement>(`[data-number="${next}"]`)
        ?.focus();
    },
    [],
  );

  const onFocus = useCallback((ev: React.FocusEvent) => {
    const num = Number((ev.target as HTMLElement).dataset?.number);
    if (num) setActiveNumber(num);
  }, []);

  return { activeNumber, onKeyDown, onFocus };
}
