"use client";

import { useLocale } from "next-intl";

/** Định dạng số theo ngôn ngữ đang xem (tiếng Việt dùng dấu phẩy thập phân). */
export function useNumberFmt() {
  const locale = useLocale();
  const intl = locale === "vi" ? "vi-VN" : "en-US";
  const make = (digits: number) =>
    new Intl.NumberFormat(intl, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  return {
    num: (v: number, digits = 0) => make(digits).format(v),
    signed: (v: number, digits = 1) =>
      make(digits).format(v).replace("-", "−"),
    signedExplicit: (v: number, digits = 1) => {
      const s = make(digits).format(Math.abs(v));
      return `${v > 0 ? "+" : v < 0 ? "−" : ""}${s}`;
    },
  };
}
