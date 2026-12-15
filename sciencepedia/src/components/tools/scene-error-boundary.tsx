"use client";

// Client: error boundary của React chỉ viết được bằng class component, và
// nó phải nằm cùng phía với cây nó bảo vệ (cảnh WebGL chạy ở client).

import {
  Component,
  Fragment,
  type ErrorInfo,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { RotateCcw } from "lucide-react";

/**
 * Ranh giới lỗi dùng chung cho mọi Canvas R3F (audit kiến trúc P1-6):
 * trước đây 0/10 Canvas có boundary, nên một lỗi render trong cảnh
 * (shader, texture, dữ liệu hỏng) nổi thẳng lên `error.tsx` của route
 * và thay CẢ trang — mất luôn phần chữ, ghi công và chú thích nằm
 * ngoài khung 3D, là phần không hề hỏng.
 *
 * Boundary này bọc sát từng `<Canvas>` ngay trong tệp cảnh, nên lỗi chỉ
 * thay đúng khung cảnh bằng dòng báo + nút "Tải lại cảnh"; bấm nút thì
 * `attempt` tăng và key của cây con đổi, buộc Canvas dựng lại từ đầu
 * (remount) thay vì chỉ xoá cờ lỗi trên cây đã sập.
 *
 * `silent`: thẻ hub trang trí (`aria-hidden`, ảnh tĩnh nằm dưới) — sập
 * thì im lặng giữ nguyên ảnh tĩnh, không bày nút bấm trong thẻ.
 */
export class SceneErrorBoundaryCore extends Component<
  {
    /** Tên cảnh để ghi log, vd "solar", "milky-way". */
    name: string;
    errorLabel: string;
    reloadLabel: string;
    silent?: boolean;
    children: ReactNode;
  },
  { failed: boolean; attempt: number }
> {
  state = { failed: false, attempt: 0 };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(
      `[scene:${this.props.name}] cảnh 3D gặp sự cố:`,
      error,
      info.componentStack,
    );
  }

  private retry = () =>
    this.setState((state) => ({ failed: false, attempt: state.attempt + 1 }));

  render() {
    if (!this.state.failed) {
      return (
        <Fragment key={this.state.attempt}>{this.props.children}</Fragment>
      );
    }
    if (this.props.silent) return null;
    return (
      <div
        role="alert"
        className="grid h-full w-full place-items-center px-6 py-10 text-center"
      >
        <div className="flex max-w-sm flex-col items-center gap-4">
          <p className="text-sm text-white/70">{this.props.errorLabel}</p>
          <button
            type="button"
            onClick={this.retry}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 text-sm font-medium text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <RotateCcw className="size-4" aria-hidden />
            {this.props.reloadLabel}
          </button>
        </div>
      </div>
    );
  }
}

/** Bản có nhãn song ngữ theo locale của trang (namespace `common`). */
export function SceneErrorBoundary({
  name,
  silent,
  children,
}: {
  name: string;
  silent?: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("common");
  return (
    <SceneErrorBoundaryCore
      name={name}
      silent={silent}
      errorLabel={t("sceneError")}
      reloadLabel={t("reloadScene")}
    >
      {children}
    </SceneErrorBoundaryCore>
  );
}
