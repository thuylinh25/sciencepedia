import { ELEMENT_BY_SYMBOL } from "@/lib/periodic-table/elements";

/**
 * Engine hoá trị của chế độ "Build the Molecule" (Reaction Lab P2).
 *
 * Mô hình trường học đã duyệt trong spec mockup P2 (2026-12-09): mỗi nguyên
 * tử cộng hoá trị tạo số liên kết sao cho lớp ngoài đủ 8 electron (riêng H
 * đủ 2). Sức chứa liên kết suy trực tiếp từ `shells` của bộ dữ kiện nguyên
 * tố của site — không hardcode rời rạc:
 *
 *   sức chứa = (H ? 2 : 8) − electron lớp ngoài cùng
 *   H [1] → 1 · C [2,4] → 4 · N [2,5] → 3 · O [2,6] → 2 · Cl [2,8,7] → 1
 *
 * Liên kết đôi tính 2, liên kết ba tính 3 — cho cả hai đầu. Lab chỉ nhận
 * diện đúng danh sách phân tử đã kiểm chứng ở dưới; cấu trúc đủ hoá trị
 * nhưng ngoài danh sách trả trạng thái trung thực "chưa có tên", tuyệt đối
 * không suy luận tên (nhất quán với Sandbox P1: "Lab chưa có phản ứng này").
 */

/** Các nguyên tử cộng hoá trị của chế độ ghép — Na (ion) và Fe (kim loại) ở lại Sandbox. */
export const BUILD_ELEMENTS = ["H", "C", "N", "O", "Cl"] as const;
export type BuildElementSymbol = (typeof BUILD_ELEMENTS)[number];

export type BondOrder = 1 | 2 | 3;

export interface BuildAtom {
  id: number;
  symbol: string;
}

export interface BuildBond {
  a: number;
  b: number;
  order: BondOrder;
}

/** Sức chứa liên kết của một nguyên tử, suy từ `shells` trong dataset. */
export function valenceCapacity(symbol: string): number {
  const element = ELEMENT_BY_SYMBOL.get(symbol);
  if (!element) throw new Error(`Nguyên tố không có trong dataset: ${symbol}`);
  const outer = element.shells[element.shells.length - 1];
  const fullShell = symbol === "H" ? 2 : 8;
  return fullShell - outer;
}

/** Tổng bậc liên kết đã dùng tại một nguyên tử. */
export function usedBonds(bonds: BuildBond[], atomId: number): number {
  let used = 0;
  for (const bond of bonds) {
    if (bond.a === atomId || bond.b === atomId) used += bond.order;
  }
  return used;
}

export function findBond(
  bonds: BuildBond[],
  a: number,
  b: number,
): BuildBond | undefined {
  return bonds.find(
    (bond) => (bond.a === a && bond.b === b) || (bond.a === b && bond.b === a),
  );
}

/* ------------------------------------------------------------------ */
/*  Danh sách phân tử đã kiểm chứng                                    */
/* ------------------------------------------------------------------ */

export type KnownMoleculeId =
  | "h2"
  | "o2"
  | "n2"
  | "h2o"
  | "co2"
  | "nh3"
  | "ch4"
  | "hcl";

export interface KnownMolecule {
  id: KnownMoleculeId;
  formula: string;
  /** Mẫu nguyên tử theo ký hiệu — thứ tự này cũng là thứ tự slot hình học. */
  atoms: string[];
  /** Mẫu liên kết theo CHỈ SỐ trong `atoms`: [chỉ số a, chỉ số b, bậc]. */
  bonds: [number, number, BondOrder][];
}

export const KNOWN_MOLECULES: KnownMolecule[] = [
  { id: "h2", formula: "H2", atoms: ["H", "H"], bonds: [[0, 1, 1]] },
  { id: "o2", formula: "O2", atoms: ["O", "O"], bonds: [[0, 1, 2]] },
  { id: "n2", formula: "N2", atoms: ["N", "N"], bonds: [[0, 1, 3]] },
  {
    id: "h2o",
    formula: "H2O",
    atoms: ["O", "H", "H"],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
    ],
  },
  {
    id: "co2",
    formula: "CO2",
    atoms: ["C", "O", "O"],
    bonds: [
      [0, 1, 2],
      [0, 2, 2],
    ],
  },
  {
    id: "nh3",
    formula: "NH3",
    atoms: ["N", "H", "H", "H"],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
    ],
  },
  {
    id: "ch4",
    formula: "CH4",
    atoms: ["C", "H", "H", "H", "H"],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
      [0, 4, 1],
    ],
  },
  { id: "hcl", formula: "HCl", atoms: ["H", "Cl"], bonds: [[0, 1, 1]] },
];

export const KNOWN_BY_ID = new Map(KNOWN_MOLECULES.map((m) => [m.id, m] as const));

/**
 * Chữ ký đồ thị của một cấu trúc: đa tập nguyên tử + đa tập liên kết dạng
 * "EL1–EL2:bậc" (ký hiệu trong cặp đã sắp xếp). Với các phân tử nhỏ trong
 * danh sách đã kiểm chứng, chữ ký này là duy nhất cho từng phân tử: hai đồ
 * thị cùng chữ ký thì đẳng cấu ở mức Lab cần nhận diện. Cấu trúc
 * H–O–O–H có chữ ký khác H₂O nên rơi đúng vào trạng thái "chưa có tên".
 */
export function graphSignature(
  atoms: { symbol: string }[],
  bonds: { a: number; b: number; order: number }[],
  symbolOf: (index: number) => string,
): string {
  const atomPart = atoms
    .map((a) => a.symbol)
    .sort()
    .join(",");
  const bondPart = bonds
    .map((bond) => {
      const pair = [symbolOf(bond.a), symbolOf(bond.b)].sort();
      return `${pair[0]}-${pair[1]}:${bond.order}`;
    })
    .sort()
    .join(",");
  return `${atomPart}|${bondPart}`;
}

function moleculeSignature(molecule: KnownMolecule): string {
  return graphSignature(
    molecule.atoms.map((symbol) => ({ symbol })),
    molecule.bonds.map(([a, b, order]) => ({ a, b, order })),
    (index) => molecule.atoms[index],
  );
}

const SIGNATURE_TO_MOLECULE = new Map(
  KNOWN_MOLECULES.map((m) => [moleculeSignature(m), m] as const),
);

/** Đối chiếu một cấu trúc (theo id nguyên tử) với danh sách đã kiểm chứng. */
export function matchKnownMolecule(
  atoms: BuildAtom[],
  bonds: BuildBond[],
): KnownMolecule | null {
  if (atoms.length < 2) return null;
  const indexById = new Map(atoms.map((a, i) => [a.id, i] as const));
  const signature = graphSignature(
    atoms,
    bonds.map((bond) => ({
      a: indexById.get(bond.a)!,
      b: indexById.get(bond.b)!,
      order: bond.order,
    })),
    (index) => atoms[index].symbol,
  );
  return SIGNATURE_TO_MOLECULE.get(signature) ?? null;
}

/* ------------------------------------------------------------------ */
/*  Đánh giá trạng thái ghép                                           */
/* ------------------------------------------------------------------ */

export interface LackingAtom {
  atomId: number;
  symbol: string;
  missing: number;
}

export type BuildStatus =
  | { type: "empty" }
  | {
      type: "incomplete";
      /** Các nguyên tử chưa dùng hết sức chứa (theo thứ tự đặt vào). */
      lacking: LackingAtom[];
      /** Số cụm liên thông rời nhau — >1 thì chưa thể là MỘT phân tử. */
      components: number;
    }
  | { type: "complete-known"; molecule: KnownMolecule }
  | { type: "complete-unknown" };

/** Số cụm liên thông của đồ thị nguyên tử–liên kết. */
export function countComponents(atoms: BuildAtom[], bonds: BuildBond[]): number {
  if (atoms.length === 0) return 0;
  const neighbours = new Map<number, number[]>();
  for (const atom of atoms) neighbours.set(atom.id, []);
  for (const bond of bonds) {
    neighbours.get(bond.a)?.push(bond.b);
    neighbours.get(bond.b)?.push(bond.a);
  }
  const seen = new Set<number>();
  let components = 0;
  for (const atom of atoms) {
    if (seen.has(atom.id)) continue;
    components++;
    const stack = [atom.id];
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (seen.has(current)) continue;
      seen.add(current);
      for (const next of neighbours.get(current) ?? []) stack.push(next);
    }
  }
  return components;
}

export function evaluateBuild(atoms: BuildAtom[], bonds: BuildBond[]): BuildStatus {
  if (atoms.length === 0) return { type: "empty" };
  const lacking: LackingAtom[] = [];
  for (const atom of atoms) {
    const missing = valenceCapacity(atom.symbol) - usedBonds(bonds, atom.id);
    if (missing > 0) lacking.push({ atomId: atom.id, symbol: atom.symbol, missing });
  }
  const components = countComponents(atoms, bonds);
  if (lacking.length > 0 || components !== 1) {
    return { type: "incomplete", lacking, components };
  }
  const molecule = matchKnownMolecule(atoms, bonds);
  return molecule
    ? { type: "complete-known", molecule }
    : { type: "complete-unknown" };
}

/* ------------------------------------------------------------------ */
/*  Thao tác nối liên kết                                              */
/* ------------------------------------------------------------------ */

export type BondAttempt =
  | { ok: true; bonds: BuildBond[]; change: "added" | "changed" | "removed" }
  | {
      ok: false;
      reason: "self" | "exceeds";
      /** Nguyên tử ở đầu bị đầy (khi reason = "exceeds"). */
      atomId: number;
      symbol: string;
      capacity: number;
    };

/**
 * Thử nối (hoặc đổi bậc / gỡ) liên kết giữa hai nguyên tử với bậc yêu cầu:
 * - Chưa có liên kết → tạo mới nếu cả hai đầu còn đủ sức chứa.
 * - Đã có liên kết cùng bậc → gỡ liên kết (chạm lại để tháo).
 * - Đã có liên kết khác bậc → đổi bậc nếu phần chênh lệch không làm đầu
 *   nào vượt sức chứa.
 * Vượt sức chứa ở bất kỳ đầu nào → từ chối, chỉ rõ nguyên tử bị đầy.
 */
export function tryBond(
  atoms: BuildAtom[],
  bonds: BuildBond[],
  a: number,
  b: number,
  order: BondOrder,
): BondAttempt {
  if (a === b) {
    const atom = atoms.find((x) => x.id === a);
    return {
      ok: false,
      reason: "self",
      atomId: a,
      symbol: atom?.symbol ?? "",
      capacity: atom ? valenceCapacity(atom.symbol) : 0,
    };
  }
  const byId = new Map(atoms.map((x) => [x.id, x] as const));
  const atomA = byId.get(a);
  const atomB = byId.get(b);
  if (!atomA || !atomB) {
    return { ok: false, reason: "self", atomId: a, symbol: "", capacity: 0 };
  }

  const existing = findBond(bonds, a, b);
  if (existing && existing.order === order) {
    return {
      ok: true,
      bonds: bonds.filter((bond) => bond !== existing),
      change: "removed",
    };
  }

  const delta = order - (existing?.order ?? 0);
  for (const atom of [atomA, atomB]) {
    const capacity = valenceCapacity(atom.symbol);
    if (usedBonds(bonds, atom.id) + delta > capacity) {
      return { ok: false, reason: "exceeds", atomId: atom.id, symbol: atom.symbol, capacity };
    }
  }

  if (existing) {
    return {
      ok: true,
      bonds: bonds.map((bond) => (bond === existing ? { ...bond, order } : bond)),
      change: "changed",
    };
  }
  return { ok: true, bonds: [...bonds, { a, b, order }], change: "added" };
}

/* ------------------------------------------------------------------ */
/*  Danh sách đích                                                     */
/* ------------------------------------------------------------------ */

export interface BuildTarget {
  id: string;
  /** Phân tử đích — null là chế độ ghép tự do. */
  moleculeId: KnownMoleculeId | null;
  /** CH₄: không thuộc 5 phản ứng sandbox của P1 — phải gắn nhãn trong UI. */
  outsideSandbox?: boolean;
}

export const BUILD_TARGETS: BuildTarget[] = [
  { id: "free", moleculeId: null },
  { id: "h2", moleculeId: "h2" },
  { id: "o2", moleculeId: "o2" },
  { id: "n2", moleculeId: "n2" },
  { id: "h2o", moleculeId: "h2o" },
  { id: "co2", moleculeId: "co2" },
  { id: "nh3", moleculeId: "nh3" },
  { id: "ch4", moleculeId: "ch4", outsideSandbox: true },
  { id: "hcl", moleculeId: "hcl" },
];

/* ------------------------------------------------------------------ */
/*  Hình học chuẩn khi hoàn thành một phân tử đã biết                  */
/* ------------------------------------------------------------------ */

export type Vec3Tuple = [number, number, number];

const BUILD_BOND_LENGTH = 1.05;

/**
 * Vị trí chuẩn của từng nguyên tử (theo id) khi cấu trúc khớp một phân tử
 * đã kiểm chứng — dùng lại đúng các số đo P1 đã thiết lập: H₂O gấp khúc
 * 104,5° (nửa góc 52,25°), CO₂ thẳng 180°, NH₃ tháp tam giác (H nằm dưới
 * mặt N theo mẫu ammoniaMorph của P1), CH₄ tứ diện đều 109,5°.
 * Nguyên tử trung tâm = nguyên tử có tổng bậc liên kết lớn nhất (đồng hạng
 * thì nguyên tử nặng hơn thắng); các nguyên tử lá xếp theo thứ tự id.
 */
export function canonicalLayout(
  molecule: KnownMolecule,
  atoms: BuildAtom[],
  bonds: BuildBond[],
): Map<number, Vec3Tuple> {
  const layout = new Map<number, Vec3Tuple>();

  if (atoms.length === 2) {
    const [first, second] = atoms;
    layout.set(first.id, [-BUILD_BOND_LENGTH / 2, 0, 0]);
    layout.set(second.id, [BUILD_BOND_LENGTH / 2, 0, 0]);
    return layout;
  }

  // Nguyên tử trung tâm: tổng bậc liên kết lớn nhất; hoà thì số hiệu lớn hơn.
  let center = atoms[0];
  let centerScore = -1;
  for (const atom of atoms) {
    const score = usedBonds(bonds, atom.id);
    const z = ELEMENT_BY_SYMBOL.get(atom.symbol)?.number ?? 0;
    const centerZ = ELEMENT_BY_SYMBOL.get(center.symbol)?.number ?? 0;
    if (score > centerScore || (score === centerScore && z > centerZ)) {
      center = atom;
      centerScore = score;
    }
  }
  const leaves = atoms
    .filter((a) => a.id !== center.id)
    .sort((x, y) => x.id - y.id);
  layout.set(center.id, [0, 0, 0]);

  if (molecule.id === "h2o") {
    // Hai H ở hai phía của nửa góc 104,5°/2, phía trên oxi — như P1.
    const half = (104.5 / 2) * (Math.PI / 180);
    const dx = Math.sin(half) * BUILD_BOND_LENGTH;
    const dy = Math.cos(half) * BUILD_BOND_LENGTH;
    layout.set(leaves[0].id, [-dx, dy, 0]);
    layout.set(leaves[1].id, [dx, dy, 0]);
  } else if (molecule.id === "co2") {
    layout.set(leaves[0].id, [-1.18, 0, 0]);
    layout.set(leaves[1].id, [1.18, 0, 0]);
  } else if (molecule.id === "nh3") {
    // Mẫu tháp của ammoniaMorph (P1): 3 H ở góc 90°/210°/330° trong mặt XZ, hạ thấp −0,4.
    [90, 210, 330].forEach((deg, i) => {
      const a = (deg * Math.PI) / 180;
      layout.set(leaves[i].id, [
        Math.cos(a) * 0.88,
        -0.4,
        Math.sin(a) * 0.88,
      ]);
    });
  } else if (molecule.id === "ch4") {
    // Tứ diện đều: bốn hướng (1,1,1), (1,−1,−1), (−1,1,−1), (−1,−1,1).
    const dirs: Vec3Tuple[] = [
      [1, 1, 1],
      [1, -1, -1],
      [-1, 1, -1],
      [-1, -1, 1],
    ];
    const norm = BUILD_BOND_LENGTH / Math.sqrt(3);
    dirs.forEach((d, i) => {
      layout.set(leaves[i].id, [d[0] * norm, d[1] * norm, d[2] * norm]);
    });
  } else {
    // Dự phòng (không đích nào trong danh sách rơi vào đây): xếp lá vòng tròn.
    leaves.forEach((leaf, i) => {
      const a = (i / leaves.length) * Math.PI * 2;
      layout.set(leaf.id, [
        Math.cos(a) * BUILD_BOND_LENGTH,
        Math.sin(a) * BUILD_BOND_LENGTH,
        0,
      ]);
    });
  }
  return layout;
}
