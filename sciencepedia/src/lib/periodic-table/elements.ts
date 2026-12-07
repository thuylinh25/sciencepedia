import data from "./elements-data.json";

/**
 * Dữ liệu 118 nguyên tố — nguồn: Periodic-Table-JSON (Bowserinator),
 * giấy phép CC BY-SA 3.0, biên soạn từ Wikipedia (mỗi nguyên tố giữ liên
 * kết `source` về bài Wikipedia của nó). Trường nào nguồn không có thì
 * để trống (null) và giao diện ẩn đi — không bao giờ điền đoán.
 * Tên tiếng Việt theo danh pháp IUPAC tiếng Việt thông dụng; tóm tắt
 * tiếng Việt viết ngắn từ chính dữ kiện của nguồn.
 */
export type ElementCategory =
  | "alkali"
  | "alkaline-earth"
  | "transition"
  | "post-transition"
  | "metalloid"
  | "nonmetal"
  | "halogen"
  | "noble"
  | "lanthanide"
  | "actinide"
  | "unknown";

export interface ChemElement {
  number: number;
  symbol: string;
  name: string;
  nameVi: string;
  mass: number;
  category: ElementCategory;
  period: number;
  group: number;
  /** Vị trí lưới theo bộ dữ kiện: xpos 1–18; ypos 1–7 bảng chính, 9/10 cho dãy f. */
  xpos: number;
  ypos: number;
  phase: "solid" | "liquid" | "gas";
  density: number | null;
  densityUnit: string;
  meltK: number | null;
  boilK: number | null;
  config: string;
  configSemantic: string;
  /** Cấu hình rút gọn chưa được thực nghiệm xác nhận (nguồn đánh dấu *). */
  configPredicted: boolean;
  shells: number[];
  electronegativity: number | null;
  radiusPm: number | null;
  discoveredBy: string | null;
  source: string;
  summaryEn: string;
  summaryVi: string;
  uses?: { en: string[]; vi: string[] };
  bioRole?: { en: string; vi: string };
}

export const ELEMENTS = data as unknown as ChemElement[];

export const ELEMENT_BY_NUMBER = new Map(
  ELEMENTS.map((e) => [e.number, e] as const),
);

export const ELEMENT_BY_SYMBOL = new Map(
  ELEMENTS.map((e) => [e.symbol, e] as const),
);

/** Màu nhận diện theo nhóm — dùng làm viền/quầng sáng của ô; chữ trên ô luôn trắng để đạt AA. */
export const CATEGORY_COLORS: Record<ElementCategory, string> = {
  alkali: "#f87171",
  "alkaline-earth": "#fb923c",
  transition: "#facc15",
  "post-transition": "#a3e635",
  metalloid: "#2dd4bf",
  nonmetal: "#38bdf8",
  halogen: "#818cf8",
  noble: "#c084fc",
  lanthanide: "#f472b6",
  actinide: "#e879f9",
  unknown: "#94a3b8",
};

export const CATEGORY_ORDER: ElementCategory[] = [
  "alkali",
  "alkaline-earth",
  "transition",
  "post-transition",
  "metalloid",
  "nonmetal",
  "halogen",
  "noble",
  "lanthanide",
  "actinide",
  "unknown",
];

/** Kelvin → °C, làm tròn 1 chữ số thập phân khi cần. */
export function kelvinToCelsius(k: number): number {
  return Math.round((k - 273.15) * 10) / 10;
}

export function formatMass(mass: number): string {
  return mass >= 100 ? mass.toFixed(2) : mass >= 10 ? mass.toFixed(3) : mass.toFixed(3);
}

/** Tên hiển thị theo ngôn ngữ giao diện. */
export function elementName(e: ChemElement, locale: string): string {
  return locale === "en" ? e.name : e.nameVi;
}

/** Chuẩn hoá để tìm kiếm không dấu (tiếng Việt) + thường hoá. */
export function foldText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");
}

/** Các nguyên tố có màu lửa đặc trưng — giá trị màu lửa là giá trị sách giáo khoa chuẩn. */
export interface FlameElement {
  symbol: string;
  color: string;
  colorNameEn: string;
  colorNameVi: string;
}
export const FLAME_ELEMENTS: FlameElement[] = [
  { symbol: "Li", color: "#e0115f", colorNameEn: "Crimson red", colorNameVi: "Đỏ thẫm" },
  { symbol: "Na", color: "#ffd23f", colorNameEn: "Bright yellow", colorNameVi: "Vàng sáng" },
  { symbol: "K", color: "#c77dff", colorNameEn: "Lilac purple", colorNameVi: "Tím hoa cà" },
  { symbol: "Ca", color: "#ff6b35", colorNameEn: "Orange-red", colorNameVi: "Đỏ cam" },
  { symbol: "Cu", color: "#2ecc71", colorNameEn: "Green", colorNameVi: "Xanh lục" },
  { symbol: "Ba", color: "#9acd32", colorNameEn: "Apple green", colorNameVi: "Xanh táo" },
  { symbol: "Sr", color: "#e5383b", colorNameEn: "Red", colorNameVi: "Đỏ" },
];
