"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

/**
 * Chọn đối tượng bằng bàn phím cho các công cụ canvas (audit P2-6).
 *
 * Solar/galaxy/universe/reaction chọn đối tượng bằng chuột/chạm trên
 * canvas; đường bàn phím duy nhất trước đây là Tab qua từng nút DOM
 * (nơi có danh sách) hoặc không có gì cả (galaxy/universe: chỉ canvas).
 * Hook này biến một danh sách nút sẵn có thành listbox đúng mẫu ARIA:
 *
 *  - container `role="listbox"` + `aria-label` song ngữ do nơi gọi cấp;
 *  - mỗi mục `role="option"` + `aria-selected`, roving tabindex (cả
 *    danh sách là MỘT điểm dừng Tab);
 *  - ↑/↓ (và ←/→ cho danh sách ngang) di chuyển tiêu điểm, Home/End
 *    về đầu/cuối, Enter/Space kích hoạt — nút thật nên Enter/Space là
 *    hành vi native, không tự chế;
 *  - tiêu điểm KHÔNG tự chọn: chọn chỉ khi Enter/Space/bấm, đúng mẫu
 *    "arrow + enter" của kiểm toán, tránh cảnh 3D bay theo mỗi phím.
 *
 * Nơi gọi giữ nguyên markup/nút của mình; hook chỉ cấp props. Mục đang
 * chọn đổi từ bên ngoài (bấm trên canvas) thì điểm dừng Tab dời theo,
 * nhưng tiêu điểm không bị cướp.
 */

/** Chỉ số kế tiếp cho một phím điều hướng; `null` = phím không thuộc mẫu. */
export function nextListboxIndex(
  key: string,
  current: number,
  count: number,
): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowDown":
    case "ArrowRight":
      return (current + 1) % count;
    case "ArrowUp":
    case "ArrowLeft":
      return (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

export function useObjectListbox({
  count,
  selectedIndex,
}: {
  count: number;
  /** Chỉ số mục đang chọn, -1 khi chưa chọn gì. */
  selectedIndex: number;
}) {
  const [focusIndex, setFocusIndex] = useState(() =>
    selectedIndex >= 0 ? selectedIndex : 0,
  );
  const itemRefs = useRef<Array<HTMLElement | null>>([]);

  // Chọn từ canvas → điểm dừng Tab theo mục đang chọn (không cướp focus).
  useEffect(() => {
    if (selectedIndex >= 0) setFocusIndex(selectedIndex);
  }, [selectedIndex]);

  const onKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const next = nextListboxIndex(event.key, focusIndex, count);
      if (next === null) return;
      event.preventDefault();
      setFocusIndex(next);
      itemRefs.current[next]?.focus();
    },
    [count, focusIndex],
  );

  const containerProps = {
    role: "listbox" as const,
    onKeyDown,
  };

  const getItemProps = useCallback(
    (index: number, selected: boolean) => ({
      role: "option" as const,
      "aria-selected": selected,
      tabIndex: index === focusIndex ? 0 : -1,
      ref: (element: HTMLElement | null) => {
        itemRefs.current[index] = element;
      },
      onFocus: () => setFocusIndex(index),
    }),
    [focusIndex],
  );

  return { containerProps, getItemProps, focusIndex };
}

/**
 * Bảng listbox hiện khi nhận tiêu điểm — cho công cụ mà đối tượng chỉ
 * sống trên canvas (galaxy/universe), không có danh sách DOM sẵn.
 *
 * Không thêm một danh sách 11–15 mục thường trực lên sân khấu: nó che
 * cảnh và tranh chỗ với bảng số liệu/thẻ thông tin. Thay vào đó bảng
 * này trong suốt + không nhận chuột cho tới khi bàn phím Tab tới
 * (`focus-within`), lúc đó hiện như một panel kính góc trên-trái dưới
 * chip tiêu đề. Trình đọc màn hình vẫn thấy listbox trong cây truy
 * cập (opacity không giấu khỏi cây), chuột/chạm không bị đổi gì.
 */
export function ObjectListboxPanel({
  label,
  items,
  selectedId,
  onSelect,
}: {
  label: string;
  items: Array<{ id: string; label: string; color?: string }>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const listbox = useObjectListbox({
    count: items.length,
    selectedIndex: items.findIndex((item) => item.id === selectedId),
  });

  return (
    <div
      {...listbox.containerProps}
      aria-label={label}
      className="pointer-events-none absolute top-28 left-3 z-stage-sheet flex max-h-[60dvh] w-64 max-w-[calc(100vw-1.5rem)] flex-col gap-0.5 overflow-y-auto rounded-2xl border border-white/10 bg-stage-panel/90 p-2 opacity-0 shadow-overlay backdrop-blur-glass-xl transition-opacity focus-within:pointer-events-auto focus-within:opacity-100 sm:left-4"
    >
      {items.map((item, index) => (
        <button
          key={item.id}
          type="button"
          {...listbox.getItemProps(index, selectedId === item.id)}
          onClick={() => onSelect(item.id)}
          className={`flex min-h-11 items-center gap-2 rounded-xl px-3 py-1.5 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-white/70 ${
            selectedId === item.id
              ? "bg-white/20 text-white"
              : "text-white/75 hover:bg-white/10 hover:text-white"
          }`}
        >
          {item.color && (
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: item.color }}
            />
          )}
          {item.label}
        </button>
      ))}
    </div>
  );
}
