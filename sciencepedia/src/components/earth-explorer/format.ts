import { useMemo } from "react";
import { useLocale } from "next-intl";

import type { Locale } from "@/i18n/routing";

/** Số, ngày và toạ độ theo ngôn ngữ trang — một chỗ cho mọi bảng. */
export function useEarthFormat() {
  const locale = useLocale() as Locale;
  return useMemo(() => {
    const tag = locale === "en" ? "en-GB" : "vi-VN";
    const num = (value: number, digits = 0) =>
      new Intl.NumberFormat(tag, { maximumFractionDigits: digits }).format(value === 0 ? 0 : value);
    const signed = (value: number, digits = 1) =>
      `${value > 0 ? "+" : value < 0 ? "−" : ""}${new Intl.NumberFormat(tag, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(Math.abs(value))}`;
    const [n, s, e, w] = locale === "en" ? ["N", "S", "E", "W"] : ["B", "N", "Đ", "T"];
    const coords = (lon: number, lat: number, digits = 2) =>
      `${num(Math.abs(lat), digits)}°${lat >= 0 ? n : s} ${num(Math.abs(lon), digits)}°${lon >= 0 ? e : w}`;
    const day = (iso: string) =>
      new Intl.DateTimeFormat(tag, { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" }).format(
        new Date(`${iso}T00:00:00Z`),
      );
    const month = (iso: string) =>
      new Intl.DateTimeFormat(tag, { month: "numeric", year: "numeric", timeZone: "UTC" }).format(
        new Date(`${iso}T00:00:00Z`),
      );
    const moment = (ms: number) =>
      new Intl.DateTimeFormat(tag, { dateStyle: "medium", timeStyle: "short" }).format(ms);
    const utcDay = (ms: number) => day(new Date(ms).toISOString().slice(0, 10));
    return { locale, num, signed, coords, day, month, moment, utcDay };
  }, [locale]);
}
