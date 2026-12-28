"use client";

/**
 * Hình của một phía trong khung Thu phóng hai chiều: đoạn phim dựng sẵn bằng
 * `video/dual-zoom/render.mjs web`, chạy theo khoảng `d` của trang.
 *
 * Vì sao phim dựng sẵn mà không vẽ WebGL trực tiếp: cùng bộ cảnh đó cần tới vài
 * lượt shader toàn khung mỗi hình, quá nặng cho hai khung cùng lúc trên điện
 * thoại. Phim thì máy nào cũng giải mã được, và phim dựng đúng nhịp của trang ở 1×
 * (PAGE_ORDERS_PER_SECOND) nên `d` đổi thẳng ra giây.
 *
 * Trang giữ `d`, phim chỉ đi theo: đang chạy thì để trình duyệt phát, lệch quá
 * ngưỡng mới tua lại; đang dừng hoặc đang kéo thì tua thẳng tới chỗ.
 *
 * Tải nguyên tệp về rồi mới gắn (blob) vì Safari chỉ tua được khi máy chủ trả
 * từng khúc theo Range, điều không được bảo đảm với tệp tĩnh ở đây.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import { PAGE_ORDERS_PER_SECOND, type DualSide } from "@/lib/dual-zoom";

const FILM: Record<DualSide, string> = {
  out: "/video/dual-zoom-ra",
  in: "/video/dual-zoom-vao",
};

/**
 * Tăng lên mỗi lần thay tệp phim. Tên tệp không đổi, nên thiếu số này thì trình
 * duyệt và edge còn phát phim cũ: đổi nhịp mà phim cũ là hình lệch thước.
 */
const FILM_VERSION = 2;

export function DualZoomFilm({
  side,
  d,
  playing,
  speed,
  onSettled,
}: {
  side: DualSide;
  d: number;
  playing: boolean;
  speed: number;
  /** Gọi một lần khi phim sẵn sàng, hoặc khi chắc chắn không tải được. */
  onSettled: (side: DualSide) => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const pending = useRef<number | null>(null);
  const [src, setSrc] = useState<string>();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    let url: string | undefined;
    fetch(`${FILM[side]}.mp4?v=${FILM_VERSION}`, { signal: abort.signal })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((blob) => {
        if (abort.signal.aborted) return;
        url = URL.createObjectURL(new Blob([blob], { type: "video/mp4" }));
        setSrc(url);
      })
      // Hỏng mạng: ảnh chờ ở lại, chữ và thước vẫn chạy.
      .catch(() => {
        if (!abort.signal.aborted) onSettled(side);
      });
    return () => {
      abort.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [side, onSettled]);

  /** Kéo nhanh thì chỉ tua tới chỗ mới nhất, không xếp hàng từng nấc. */
  const seek = useCallback((time: number) => {
    const v = ref.current;
    if (!v) return;
    if (v.seeking) pending.current = time;
    else if (Math.abs(v.currentTime - time) > 0.005) v.currentTime = time;
  }, []);

  const onSeeked = useCallback(() => {
    const next = pending.current;
    pending.current = null;
    if (next !== null) seek(next);
  }, [seek]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !ready) return;
    if (!playing) {
      v.pause();
      return;
    }
    v.playbackRate = speed;
    // Bị chặn phát (chế độ tiết kiệm pin của iPhone): phim đứng yên và được tua
    // theo `d` ở hiệu ứng dưới, chậm hơn nhưng vẫn đúng chỗ.
    v.play().catch(() => {});
  }, [playing, speed, ready]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !ready) return;
    // +2 ms để rơi vào trong khung cần tới, không rơi đúng ranh giới hai khung.
    const time = Math.min(d / PAGE_ORDERS_PER_SECOND + 0.002, v.duration - 0.01);
    if (playing && !v.paused && Math.abs(v.currentTime - time) < 0.15 + 0.1 * speed) return;
    seek(time);
  }, [d, playing, speed, ready, seek]);

  return (
    <video
      ref={ref}
      src={src}
      poster={`${FILM[side]}-poster.webp?v=${FILM_VERSION}`}
      muted
      playsInline
      preload="auto"
      disablePictureInPicture
      disableRemotePlayback
      tabIndex={-1}
      aria-hidden
      onLoadedData={() => {
        setReady(true);
        onSettled(side);
      }}
      onError={() => onSettled(side)}
      onSeeked={onSeeked}
      className="absolute inset-0 h-full w-full object-cover object-[50%_35%]"
    />
  );
}
