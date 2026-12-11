/**
 * Danh mục phản ứng ĐÃ KIỂM CHỨNG của Chemical Reaction Lab (Phase 1).
 *
 * Đây là danh mục đóng — KHÔNG phải máy dò phản ứng tổng quát. Lab chỉ nhận
 * đúng 9 phản ứng dưới đây, mỗi phản ứng có phương trình đã cân bằng và đã
 * đối chiếu nguồn học đường chuẩn. Tổ hợp ngoài danh mục trả về trạng thái
 * "chưa có" trung thực, không suy đoán phương trình (quyết định phạm vi đã
 * chốt trong bản khả thi 2026-12-08, §4).
 *
 * Mọi phương trình hiển thị đều là dạng CÂN BẰNG với phân tử đôi như thực
 * tế (H₂, O₂, N₂, Cl₂) — bản sửa §3 của tài liệu khả thi:
 *  - Muối là 2Na + Cl₂ → 2NaCl, không bao giờ "1 Na + 1 Cl".
 *  - Gỉ sắt không có "một phân tử gỉ": gỉ thật là Fe₂O₃·xH₂O. Lab dùng
 *    dạng học đường đơn giản hoá 4Fe + 3O₂ + 6H₂O → 4Fe(OH)₃ và gắn cờ
 *    `simplified` để giao diện luôn ghi nhãn "Đơn giản hoá".
 *  - Kẽm + axit cũng gắn cờ `simplified`: trong dung dịch thật, HCl và
 *    ZnCl₂ tồn tại dạng ion (H⁺, Cl⁻, Zn²⁺), không phải phân tử HCl hay
 *    một đơn vị ZnCl₂ rời — sân khấu vẽ đơn giản hoá và phải ghi nhãn.
 *  - Điện phân nước là chiều ngược của phản ứng nước nên tỉ lệ nguyên tử
 *    chất tham gia trùng hệt (H:O = 2:1): workspace chỉ đếm nguyên tử
 *    không phân biệt được hai chiều. Nó gắn cờ `presetOnly` — chỉ chạy
 *    khi người học chọn từ danh mục, không khớp theo tỉ lệ thả tay.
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
  | "zinc-acid";

export type BondKind = "covalent" | "ionic" | "oxidation" | "redox";

export type ReactionTypeKey =
  | "synthesis"
  | "combustion"
  | "oxidation"
  | "decomposition"
  | "displacement";

/** Một chất trong phương trình: hệ số + công thức hoá học. */
export interface EquationSpecies {
  coefficient: number;
  formula: string;
}

export interface Reaction {
  id: ReactionId;
  reactants: EquationSpecies[];
  products: EquationSpecies[];
  bondKind: BondKind;
  typeKey: ReactionTypeKey;
  /** Dạng trình bày sản phẩm trên sân khấu 3D. */
  productKind:
    | "water"
    | "salt-lattice"
    | "co2"
    | "nh3"
    | "rust-layer"
    | "methane-combustion"
    | "electrolysis"
    | "mgo-lattice"
    | "zinc-acid";
  /** Phương trình/cảnh là dạng đơn giản hoá (gỉ sắt, kẽm + axit) — phải ghi nhãn. */
  simplified?: boolean;
  /**
   * Chỉ chạy khi chọn từ danh mục, không khớp theo tỉ lệ nguyên tử thả
   * tay — dùng cho điện phân nước vì tỉ lệ H:O trùng phản ứng nước.
   */
  presetOnly?: boolean;
}

export const REACTIONS: Reaction[] = [
  {
    id: "water",
    reactants: [
      { coefficient: 2, formula: "H2" },
      { coefficient: 1, formula: "O2" },
    ],
    products: [{ coefficient: 2, formula: "H2O" }],
    bondKind: "covalent",
    typeKey: "synthesis",
    productKind: "water",
  },
  {
    id: "salt",
    reactants: [
      { coefficient: 2, formula: "Na" },
      { coefficient: 1, formula: "Cl2" },
    ],
    products: [{ coefficient: 2, formula: "NaCl" }],
    bondKind: "ionic",
    typeKey: "synthesis",
    productKind: "salt-lattice",
  },
  {
    id: "carbon-dioxide",
    reactants: [
      { coefficient: 1, formula: "C" },
      { coefficient: 1, formula: "O2" },
    ],
    products: [{ coefficient: 1, formula: "CO2" }],
    bondKind: "covalent",
    typeKey: "combustion",
    productKind: "co2",
  },
  {
    id: "ammonia",
    reactants: [
      { coefficient: 1, formula: "N2" },
      { coefficient: 3, formula: "H2" },
    ],
    products: [{ coefficient: 2, formula: "NH3" }],
    bondKind: "covalent",
    typeKey: "synthesis",
    productKind: "nh3",
  },
  {
    id: "rust",
    reactants: [
      { coefficient: 4, formula: "Fe" },
      { coefficient: 3, formula: "O2" },
      { coefficient: 6, formula: "H2O" },
    ],
    products: [{ coefficient: 4, formula: "Fe(OH)3" }],
    bondKind: "oxidation",
    typeKey: "oxidation",
    productKind: "rust-layer",
    simplified: true,
  },
  {
    id: "methane-combustion",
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
    productKind: "methane-combustion",
  },
  {
    id: "electrolysis",
    reactants: [{ coefficient: 2, formula: "H2O" }],
    products: [
      { coefficient: 2, formula: "H2" },
      { coefficient: 1, formula: "O2" },
    ],
    bondKind: "covalent",
    typeKey: "decomposition",
    productKind: "electrolysis",
    presetOnly: true,
  },
  {
    id: "magnesium",
    reactants: [
      { coefficient: 2, formula: "Mg" },
      { coefficient: 1, formula: "O2" },
    ],
    products: [{ coefficient: 2, formula: "MgO" }],
    bondKind: "ionic",
    typeKey: "combustion",
    productKind: "mgo-lattice",
  },
  {
    id: "zinc-acid",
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
    productKind: "zinc-acid",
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

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function gcdAll(values: number[]): number {
  return values.reduce((acc, v) => gcd(acc, v), 0);
}

/** Rút gọn một vectơ số đếm nguyên tử theo ước chung lớn nhất. */
export function reducedRatio(
  counts: Record<string, number>,
): Record<string, number> {
  const entries = Object.entries(counts).filter(([, n]) => n > 0);
  if (entries.length === 0) return {};
  const g = gcdAll(entries.map(([, n]) => n));
  const out: Record<string, number> = {};
  for (const [el, n] of entries) out[el] = n / g;
  return out;
}

/** Tỉ lệ nguyên tử rút gọn của vế chất tham gia — căn cứ để khớp sandbox. */
export function reactantRatio(reaction: Reaction): Record<string, number> {
  return reducedRatio(atomTotals(reaction.reactants));
}

export type MatchResult =
  | { type: "empty" }
  | { type: "match"; reaction: Reaction }
  | {
      type: "partial";
      /** Phản ứng duy nhất mà tổ hợp hiện tại có thể hoàn thiện thành. */
      reaction: Reaction;
      /** Nguyên tố còn thiếu để khớp tỉ lệ (theo tỉ lệ rút gọn). */
      missing: string[];
    }
  | { type: "none" };

function sameKeys(a: Record<string, number>, b: Record<string, number>): boolean {
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => k in b);
}

function sameRatio(a: Record<string, number>, b: Record<string, number>): boolean {
  return sameKeys(a, b) && Object.keys(a).every((k) => a[k] === b[k]);
}

/**
 * Kiểm tra tỉ lệ nguyên tử hiện có có "đi đúng hướng" một phản ứng không:
 * mọi nguyên tố đang có phải tỉ lệ đúng với tỉ lệ rút gọn của phản ứng (nhân
 * nguyên không đổi), và số nguyên tử cần thêm cho nguyên tố còn thiếu phải
 * là số nguyên dương. Dùng số nguyên thuần (nhân chéo) để không dính sai số
 * thập phân: counts[i]/ratio[i] = counts[j]/ratio[j] ⟺ counts[i]·ratio[j]
 * = counts[j]·ratio[i].
 */
function consistentWith(
  counts: Record<string, number>,
  ratio: Record<string, number>,
): boolean {
  const present = Object.keys(counts).filter((el) => counts[el] > 0);
  if (present.length === 0) return false;
  if (!present.every((el) => el in ratio)) return false;
  const ref = present[0];
  for (const el of present) {
    if (counts[el] * ratio[ref] !== counts[ref] * ratio[el]) return false;
  }
  // Số nguyên tử cần thêm cho mỗi nguyên tố còn thiếu phải nguyên dương:
  // needed[j] = counts[ref] · ratio[j] / ratio[ref].
  for (const el of Object.keys(ratio)) {
    if (el in counts && counts[el] > 0) continue;
    const numerator = counts[ref] * ratio[el];
    if (numerator % ratio[ref] !== 0) return false;
  }
  return true;
}

/**
 * Khớp tổ hợp nguyên tử người dùng đã thả vào workspace với danh mục.
 *
 * - Khớp KHÔNG theo số lượng tuyệt đối mà theo TỈ LỆ nguyên tử rút gọn của
 *   phương trình cân bằng: thả H×2 + O×1 hay H×4 + O×2 đều là phản ứng nước
 *   (sân khấu luôn diễn theo phương trình cân bằng chuẩn).
 * - "partial": tổ hợp là tập con đúng tỉ lệ của ĐÚNG MỘT phản ứng — giao
 *   diện gợi ý nguyên tố còn thiếu. Nếu đi đúng hướng nhiều phản ứng cùng
 *   lúc (VD chỉ có H) thì không đoán — trả "none" để giao diện giữ trạng
 *   thái trung thực thay vì gợi ý bừa.
 */
export function matchReaction(
  rawCounts: Record<string, number>,
): MatchResult {
  const counts: Record<string, number> = {};
  for (const [el, n] of Object.entries(rawCounts)) {
    if (n > 0) counts[el] = n;
  }
  if (Object.keys(counts).length === 0) return { type: "empty" };

  const reduced = reducedRatio(counts);
  for (const reaction of REACTIONS) {
    if (reaction.presetOnly) continue;
    if (sameRatio(reduced, reactantRatio(reaction))) {
      return { type: "match", reaction };
    }
  }

  const partials = REACTIONS.filter((reaction) => {
    if (reaction.presetOnly) return false;
    const ratio = reactantRatio(reaction);
    // partial phải là tập con THẬT SỰ (thiếu ít nhất một nguyên tố).
    if (Object.keys(counts).length >= Object.keys(ratio).length) return false;
    return consistentWith(counts, ratio);
  });
  if (partials.length === 1) {
    const reaction = partials[0];
    const ratio = reactantRatio(reaction);
    const missing = Object.keys(ratio).filter((el) => !(el in counts));
    return { type: "partial", reaction, missing };
  }

  return { type: "none" };
}

/** Các nguyên tố sandbox — đúng 9 nguyên tố thuộc 9 phản ứng của danh mục. */
export const SANDBOX_ELEMENTS = [
  "H",
  "O",
  "Na",
  "Cl",
  "C",
  "N",
  "Fe",
  "Mg",
  "Zn",
] as const;
