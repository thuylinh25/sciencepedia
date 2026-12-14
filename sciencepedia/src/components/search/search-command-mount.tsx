"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

import { isSearchCommandShortcut } from "./search-command-shortcut";

/**
 * Điểm gắn hộp tìm nhanh ⌘K / Ctrl+K (kiểm toán kiến trúc
 * 2026-12-14, P1-8).
 *
 * Bảng lệnh từng chết vì ô tìm kiếm header là nút giả mở hộp thoại —
 * người dùng thấy ô nhập mà gõ không được (xem `search-header-form`).
 * Nay ô header là form thật, còn ⌘K chỉ là lối tắt bàn phím cho người
 * đã quen: không nút giả, không nhãn phím tắt chiếm chỗ, không gì đổi
 * trên màn hình cho tới khi bấm tổ hợp phím.
 *
 * Hộp thoại nạp động và chỉ render sau lần mở đầu tiên — trang nào
 * cũng gắn điểm này nhưng không trang nào phải trả bundle của nó
 * trước khi người đọc thật sự bấm ⌘K.
 */
const SearchCommand = dynamic(
  () => import("./search-command").then((m) => m.SearchCommand),
  { ssr: false },
);

export function SearchCommandMount() {
  const [open, setOpen] = useState(false);
  const [everOpened, setEverOpened] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isSearchCommandShortcut(event)) return;
      event.preventDefault();
      setEverOpened(true);
      setOpen((value) => !value);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!everOpened) return null;
  return <SearchCommand open={open} onOpenChange={setOpen} />;
}
