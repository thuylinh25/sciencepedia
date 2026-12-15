/**
 * Danh mục phản ứng ĐÃ KIỂM CHỨNG của Chemical Reaction Lab.
 *
 * Đây là danh mục đóng — KHÔNG phải máy dò phản ứng tổng quát. Lab chỉ
 * diễn đúng 21 phản ứng dưới đây, mỗi phản ứng có phương trình đã cân
 * bằng và đã đối chiếu nguồn học đường chuẩn (quyết định phạm vi đã chốt
 * trong bản khả thi 2026-12-08, §4; mở rộng 9 → 21 ngày 2026-12-15).
 * Chế độ Tự do (thả nguyên tử khớp tỉ lệ) và Build the Molecule đã gỡ
 * theo yêu cầu chủ sở hữu 2026-12-15 — Lab còn danh mục + bài học 5 bước.
 *
 * Mọi phương trình hiển thị đều là dạng CÂN BẰNG với phân tử đôi như thực
 * tế (H₂, O₂, N₂, Cl₂) — bản sửa §3 của tài liệu khả thi:
 *  - Muối là 2Na + Cl₂ → 2NaCl, không bao giờ "1 Na + 1 Cl".
 *  - Gỉ sắt không có "một phân tử gỉ": gỉ thật là Fe₂O₃·xH₂O. Lab dùng
 *    dạng học đường đơn giản hoá 4Fe + 3O₂ + 6H₂O → 4Fe(OH)₃ và gắn cờ
 *    `simplified` để giao diện luôn ghi nhãn "Đơn giản hoá".
 *  - Các phản ứng trong dung dịch (kẽm + axit, đá vôi + axit, kim loại
 *    + muối đồng, kết tủa AgCl, trung hoà, nước vôi trong) cũng gắn cờ
 *    `simplified`: trong dung dịch thật các chất tồn tại dạng ion tách
 *    rời, không phải phân tử/cụm rời như sân khấu vẽ để đếm nguyên tử.
 *  - Quang hợp và hô hấp tế bào gắn cờ `simplified`: phương trình tổng
 *    đúng, nhưng đường đi thật gồm nhiều giai đoạn (pha sáng + chu trình
 *    Calvin; đường phân + Krebs + chuỗi truyền electron).
 */

export type ReactionId =
  | "water"
  | "salt"
  | "carbon-dioxide"
  | "ammonia"
  | "rust"
  | "methane-combustion"
  | "electrolysis"
  | "magnesium"
  | "zinc-acid"
  | "photosynthesis"
  | "respiration"
  | "limestone-acid"
  | "iron-copper-sulfate"
  | "precipitation"
  | "peroxide-decomposition"
  | "neutralisation"
  | "quicklime"
  | "limewater"
  | "ammonia-hydrochloric"
  | "ethanol-combustion"
  | "zinc-copper-sulfate";

export type BondKind = "covalent" | "ionic" | "oxidation" | "redox";

export type ReactionTypeKey =
  | "synthesis"
  | "combustion"
  | "oxidation"
  | "decomposition"
  | "displacement"
  | "photosynthesis"
  | "respiration"
  | "acid-carbonate"
  | "acid-base"
  | "precipitation";

/** Nhóm danh mục — 21 phản ứng chia 4 nhóm để quét mắt nhanh. */
export type ReactionGroupKey = "bonding" | "energy" | "earth-life" | "solution";

export const REACTION_GROUPS: ReactionGroupKey[] = [
  "bonding",
  "energy",
  "earth-life",
  "solution",
];

/** Một chất trong phương trình: hệ số + công thức hoá học. */
export interface EquationSpecies {
  coefficient: number;
  formula: string;
}

export interface Reaction {
  id: ReactionId;
  group: ReactionGroupKey;
  reactants: EquationSpecies[];
  products: EquationSpecies[];
  bondKind: BondKind;
  typeKey: ReactionTypeKey;
  /**
   * Phương trình/cảnh là dạng đơn giản hoá (gỉ sắt, phản ứng dung dịch
   * vẽ dạng phân tử, quang hợp/hô hấp nhiều giai đoạn) — phải ghi nhãn.
   */
  simplified?: boolean;
}

export const REACTIONS: Reaction[] = [
  /* ---- Liên kết & phân tử ---- */
  {
    id: "water",
    group: "bonding",
    reactants: [
      { coefficient: 2, formula: "H2" },
      { coefficient: 1, formula: "O2" },
    ],
    products: [{ coefficient: 2, formula: "H2O" }],
    bondKind: "covalent",
    typeKey: "synthesis",
  },
  {
    id: "salt",
    group: "bonding",
    reactants: [
      { coefficient: 2, formula: "Na" },
      { coefficient: 1, formula: "Cl2" },
    ],
    products: [{ coefficient: 2, formula: "NaCl" }],
    bondKind: "ionic",
    typeKey: "synthesis",
  },
  {
    id: "carbon-dioxide",
    group: "bonding",
    reactants: [
      { coefficient: 1, formula: "C" },
      { coefficient: 1, formula: "O2" },
    ],
    products: [{ coefficient: 1, formula: "CO2" }],
    bondKind: "covalent",
    typeKey: "combustion",
  },
  {
    id: "ammonia",
    group: "bonding",
    reactants: [
      { coefficient: 1, formula: "N2" },
      { coefficient: 3, formula: "H2" },
    ],
    products: [{ coefficient: 2, formula: "NH3" }],
    bondKind: "covalent",
    typeKey: "synthesis",
  },
  {
    id: "magnesium",
    group: "bonding",
    reactants: [
      { coefficient: 2, formula: "Mg" },
      { coefficient: 1, formula: "O2" },
    ],
    products: [{ coefficient: 2, formula: "MgO" }],
    bondKind: "ionic",
    typeKey: "combustion",
  },
  {
    id: "ammonia-hydrochloric",
    group: "bonding",
    reactants: [
      { coefficient: 1, formula: "NH3" },
      { coefficient: 1, formula: "HCl" },
    ],
    products: [{ coefficient: 1, formula: "NH4Cl" }],
    bondKind: "ionic",
    typeKey: "synthesis",
  },

  /* ---- Năng lượng & đốt cháy ---- */
  {
    id: "methane-combustion",
    group: "energy",
    reactants: [
      { coefficient: 1, formula: "CH4" },
      { coefficient: 2, formula: "O2" },
    ],
    products: [
      { coefficient: 1, formula: "CO2" },
      { coefficient: 2, formula: "H2O" },
    ],
    bondKind: "covalent",
    typeKey: "combustion",
  },
  {
    id: "ethanol-combustion",
    group: "energy",
    reactants: [
      { coefficient: 1, formula: "C2H5OH" },
      { coefficient: 3, formula: "O2" },
    ],
    products: [
      { coefficient: 2, formula: "CO2" },
      { coefficient: 3, formula: "H2O" },
    ],
    bondKind: "covalent",
    typeKey: "combustion",
  },
  {
    id: "electrolysis",
    group: "energy",
    reactants: [{ coefficient: 2, formula: "H2O" }],
    products: [
      { coefficient: 2, formula: "H2" },
      { coefficient: 1, formula: "O2" },
    ],
    bondKind: "covalent",
    typeKey: "decomposition",
  },
  {
    id: "peroxide-decomposition",
    group: "energy",
    reactants: [{ coefficient: 2, formula: "H2O2" }],
    products: [
      { coefficient: 2, formula: "H2O" },
      { coefficient: 1, formula: "O2" },
    ],
    bondKind: "covalent",
    typeKey: "decomposition",
  },

  /* ---- Trái Đất & sự sống ---- */
  {
    id: "photosynthesis",
    group: "earth-life",
    reactants: [
      { coefficient: 6, formula: "CO2" },
      { coefficient: 6, formula: "H2O" },
    ],
    products: [
      { coefficient: 1, formula: "C6H12O6" },
      { coefficient: 6, formula: "O2" },
    ],
    bondKind: "redox",
    typeKey: "photosynthesis",
    simplified: true,
  },
  {
    id: "respiration",
    group: "earth-life",
    reactants: [
      { coefficient: 1, formula: "C6H12O6" },
      { coefficient: 6, formula: "O2" },
    ],
    products: [
      { coefficient: 6, formula: "CO2" },
      { coefficient: 6, formula: "H2O" },
    ],
    bondKind: "redox",
    typeKey: "respiration",
    simplified: true,
  },
  {
    id: "rust",
    group: "earth-life",
    reactants: [
      { coefficient: 4, formula: "Fe" },
      { coefficient: 3, formula: "O2" },
      { coefficient: 6, formula: "H2O" },
    ],
    products: [{ coefficient: 4, formula: "Fe(OH)3" }],
    bondKind: "oxidation",
    typeKey: "oxidation",
    simplified: true,
  },
  {
    id: "limestone-acid",
    group: "earth-life",
    reactants: [
      { coefficient: 1, formula: "CaCO3" },
      { coefficient: 2, formula: "HCl" },
    ],
    products: [
      { coefficient: 1, formula: "CaCl2" },
      { coefficient: 1, formula: "CO2" },
      { coefficient: 1, formula: "H2O" },
    ],
    bondKind: "ionic",
    typeKey: "acid-carbonate",
    simplified: true,
  },
  {
    id: "quicklime",
    group: "earth-life",
    reactants: [
      { coefficient: 1, formula: "CaO" },
      { coefficient: 1, formula: "H2O" },
    ],
    products: [{ coefficient: 1, formula: "Ca(OH)2" }],
    bondKind: "ionic",
    typeKey: "synthesis",
  },
  {
    id: "limewater",
    group: "earth-life",
    reactants: [
      { coefficient: 1, formula: "Ca(OH)2" },
      { coefficient: 1, formula: "CO2" },
    ],
    products: [
      { coefficient: 1, formula: "CaCO3" },
      { coefficient: 1, formula: "H2O" },
    ],
    bondKind: "ionic",
    typeKey: "precipitation",
    simplified: true,
  },

  /* ---- Dung dịch & ion ---- */
  {
    id: "zinc-acid",
    group: "solution",
    reactants: [
      { coefficient: 1, formula: "Zn" },
      { coefficient: 2, formula: "HCl" },
    ],
    products: [
      { coefficient: 1, formula: "ZnCl2" },
      { coefficient: 1, formula: "H2" },
    ],
    bondKind: "redox",
    typeKey: "displacement",
    simplified: true,
  },
  {
    id: "iron-copper-sulfate",
    group: "solution",
    reactants: [
      { coefficient: 1, formula: "Fe" },
      { coefficient: 1, formula: "CuSO4" },
    ],
    products: [
      { coefficient: 1, formula: "FeSO4" },
      { coefficient: 1, formula: "Cu" },
    ],
    bondKind: "redox",
    typeKey: "displacement",
    simplified: true,
  },
  {
    id: "zinc-copper-sulfate",
    group: "solution",
    reactants: [
      { coefficient: 1, formula: "Zn" },
      { coefficient: 1, formula: "CuSO4" },
    ],
    products: [
      { coefficient: 1, formula: "ZnSO4" },
      { coefficient: 1, formula: "Cu" },
    ],
    bondKind: "redox",
    typeKey: "displacement",
    simplified: true,
  },
  {
    id: "precipitation",
    group: "solution",
    reactants: [
      { coefficient: 1, formula: "AgNO3" },
      { coefficient: 1, formula: "NaCl" },
    ],
    products: [
      { coefficient: 1, formula: "AgCl" },
      { coefficient: 1, formula: "NaNO3" },
    ],
    bondKind: "ionic",
    typeKey: "precipitation",
    simplified: true,
  },
  {
    id: "neutralisation",
    group: "solution",
    reactants: [
      { coefficient: 1, formula: "HCl" },
      { coefficient: 1, formula: "NaOH" },
    ],
    products: [
      { coefficient: 1, formula: "NaCl" },
      { coefficient: 1, formula: "H2O" },
    ],
    bondKind: "ionic",
    typeKey: "acid-base",
    simplified: true,
  },
];

export const REACTION_BY_ID = new Map(REACTIONS.map((r) => [r.id, r] as const));

/**
 * Phân tích công thức hoá học thành số nguyên tử từng nguyên tố.
 * Hỗ trợ ngoặc đơn lồng nhau có hệ số sau ngoặc: "Fe(OH)3" → {Fe:1, O:3, H:3},
 * "Ca(OH)2" → {Ca:1, O:2, H:2}. Công thức sai cú pháp sẽ ném lỗi — dữ liệu
 * danh mục được test khoá nên lỗi ở đây là lỗi dữ liệu, phải lộ ra ngay.
 */
export function parseFormula(formula: string): Record<string, number> {
  let pos = 0;

  function parseGroup(endChar: string | null): Record<string, number> {
    const counts: Record<string, number> = {};
    while (pos < formula.length && formula[pos] !== endChar) {
      const ch = formula[pos];
      if (ch === "(") {
        pos++;
        const inner = parseGroup(")");
        if (formula[pos] !== ")") throw new Error(`Thiếu ')' trong ${formula}`);
        pos++;
        const mult = parseNumber();
        for (const [el, n] of Object.entries(inner)) {
          counts[el] = (counts[el] ?? 0) + n * mult;
        }
      } else if (ch >= "A" && ch <= "Z") {
        let symbol = ch;
        pos++;
        if (pos < formula.length && formula[pos] >= "a" && formula[pos] <= "z") {
          symbol += formula[pos];
          pos++;
        }
        const n = parseNumber();
        counts[symbol] = (counts[symbol] ?? 0) + n;
      } else {
        throw new Error(`Ký tự lạ '${ch}' trong công thức ${formula}`);
      }
    }
    return counts;
  }

  function parseNumber(): number {
    let digits = "";
    while (pos < formula.length && formula[pos] >= "0" && formula[pos] <= "9") {
      digits += formula[pos];
      pos++;
    }
    return digits === "" ? 1 : parseInt(digits, 10);
  }

  const result = parseGroup(null);
  if (pos !== formula.length) throw new Error(`Công thức thừa ký tự: ${formula}`);
  return result;
}

/** Tổng số nguyên tử từng nguyên tố của một vế phương trình. */
export function atomTotals(species: EquationSpecies[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const s of species) {
    const per = parseFormula(s.formula);
    for (const [el, n] of Object.entries(per)) {
      totals[el] = (totals[el] ?? 0) + n * s.coefficient;
    }
  }
  return totals;
}
