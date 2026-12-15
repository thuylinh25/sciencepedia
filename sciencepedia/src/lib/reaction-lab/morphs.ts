import type { ReactionId } from "./reactions";

/**
 * Cảnh morph cho 12 phản ứng mở rộng 2026-12-15 — dữ kiện thuần (không
 * three.js) để test khoá được: số nguyên tử hai phía phải khớp đúng
 * phương trình cân bằng, nguyên tử chỉ đổi vị trí và bạn liên kết.
 *
 * Phân tử/cụm ion dựng từ mẫu (template) đặt tại tâm cho trước; nguyên
 * tử phía chất tham gia được gán sang nguyên tử cùng nguyên tố phía sản
 * phẩm theo thứ tự xuất hiện — thứ tự phân tử trong mỗi cảnh được chọn
 * để cách gán này đúng hoá học (VD quang hợp: nước xếp trước để oxi của
 * nước đi thành O₂, oxi của CO₂ vào glucozơ).
 *
 * Cụm ion trong dung dịch (CaCl₂, CuSO₄, AgCl…) cố ý KHÔNG vẽ liên kết
 * giữa cation và anion: trong dung dịch thật chúng là ion tách rời —
 * cảnh là dạng đơn giản hoá đã gắn nhãn ở giao diện, không bịa liên kết
 * cộng hoá trị giữa các ion.
 */

export type Vec3 = [number, number, number];

export interface MorphAtom {
  symbol: string;
  from: Vec3;
  to: Vec3;
}

export interface MorphBond {
  a: number;
  b: number;
  order?: number;
  side: "reactant" | "product";
}

interface TemplateAtom {
  symbol: string;
  offset: Vec3;
}

interface MolTemplate {
  atoms: TemplateAtom[];
  /** [chỉ số nguyên tử a, b, bậc liên kết] trong mẫu. */
  bonds: [number, number, number][];
}

interface PlacedMol {
  template: MolTemplate;
  center: Vec3;
  /** Xoay quanh trục Y (độ) để bố cục có chiều sâu — camera bài học tự xoay. */
  yaw?: number;
}

function rotateY(offset: Vec3, yawDeg: number): Vec3 {
  const yaw = (yawDeg * Math.PI) / 180;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return [
    offset[0] * cos + offset[2] * sin,
    offset[1],
    -offset[0] * sin + offset[2] * cos,
  ];
}

/**
 * Ghép hai phía của một cảnh morph: trải phẳng nguyên tử chất tham gia
 * (from) và sản phẩm (to), gán mỗi nguyên tử tham gia sang nguyên tử
 * sản phẩm cùng nguyên tố theo thứ tự, liên kết hai phía lấy từ mẫu.
 * Ném lỗi nếu hai phía lệch nguyên tử — dữ liệu cảnh sai phải lộ ra
 * trong test, không lặng lẽ vẽ thiếu nguyên tử trên sân khấu.
 */
export function assembleMorph(
  reactants: PlacedMol[],
  products: PlacedMol[],
): { atoms: MorphAtom[]; bonds: MorphBond[] } {
  const flatten = (mols: PlacedMol[]) => {
    const atoms: { symbol: string; pos: Vec3 }[] = [];
    const bonds: { a: number; b: number; order: number }[] = [];
    for (const mol of mols) {
      const base = atoms.length;
      for (const atom of mol.template.atoms) {
        const off = rotateY(atom.offset, mol.yaw ?? 0);
        atoms.push({
          symbol: atom.symbol,
          pos: [
            mol.center[0] + off[0],
            mol.center[1] + off[1],
            mol.center[2] + off[2],
          ],
        });
      }
      for (const [a, b, order] of mol.template.bonds) {
        bonds.push({ a: base + a, b: base + b, order });
      }
    }
    return { atoms, bonds };
  };

  const left = flatten(reactants);
  const right = flatten(products);
  if (left.atoms.length !== right.atoms.length) {
    throw new Error(
      `Cảnh morph lệch nguyên tử: ${left.atoms.length} ≠ ${right.atoms.length}`,
    );
  }
  // Hàng đợi vị trí sản phẩm theo nguyên tố.
  const queues = new Map<string, number[]>();
  right.atoms.forEach((atom, i) => {
    const q = queues.get(atom.symbol) ?? [];
    q.push(i);
    queues.set(atom.symbol, q);
  });
  const productIndexOf = left.atoms.map((atom) => {
    const q = queues.get(atom.symbol);
    if (!q || q.length === 0) {
      throw new Error(`Cảnh morph thiếu nguyên tử ${atom.symbol} phía sản phẩm`);
    }
    return q.shift()!;
  });
  const reactantIndexOf = new Array<number>(right.atoms.length);
  productIndexOf.forEach((p, r) => {
    reactantIndexOf[p] = r;
  });

  const atoms: MorphAtom[] = left.atoms.map((atom, i) => ({
    symbol: atom.symbol,
    from: atom.pos,
    to: right.atoms[productIndexOf[i]].pos,
  }));
  const bonds: MorphBond[] = [
    ...left.bonds.map((b) => ({ ...b, side: "reactant" as const })),
    ...right.bonds.map((b) => ({
      a: reactantIndexOf[b.a],
      b: reactantIndexOf[b.b],
      order: b.order,
      side: "product" as const,
    })),
  ];
  return { atoms, bonds };
}

/* ------------------------------------------------------------------ */
/*  Mẫu phân tử / cụm ion                                              */
/* ------------------------------------------------------------------ */

const atom = (symbol: string): MolTemplate => ({
  atoms: [{ symbol, offset: [0, 0, 0] }],
  bonds: [],
});

/** Phân tử đôi chéo trong không gian — không phương vị nào chiếu trùng. */
const diatomic = (a: string, b: string, order = 1, half = 0.52): MolTemplate => ({
  atoms: [
    { symbol: a, offset: [-half, -half * 0.55, -half * 0.45] },
    { symbol: b, offset: [half, half * 0.55, half * 0.45] },
  ],
  bonds: [[0, 1, order]],
});

const WATER_HALF_ANGLE = (104.5 / 2) * (Math.PI / 180);
const water: MolTemplate = (() => {
  const dx = Math.sin(WATER_HALF_ANGLE) * 1.05;
  const dy = Math.cos(WATER_HALF_ANGLE) * 1.05;
  return {
    atoms: [
      { symbol: "O", offset: [0, 0, 0] },
      { symbol: "H", offset: [-dx, dy, 0] },
      { symbol: "H", offset: [dx, dy, 0] },
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
    ],
  };
})();

const co2: MolTemplate = {
  atoms: [
    { symbol: "C", offset: [0, 0, 0] },
    { symbol: "O", offset: [-1.0, -0.42, -0.48] },
    { symbol: "O", offset: [1.0, 0.42, 0.48] },
  ],
  bonds: [
    [0, 1, 2],
    [0, 2, 2],
  ],
};

const nh3: MolTemplate = {
  atoms: [
    { symbol: "N", offset: [0, 0.35, 0] },
    ...[90, 210, 330].map((deg) => {
      const a = (deg * Math.PI) / 180;
      return {
        symbol: "H",
        offset: [Math.cos(a) * 0.88, -0.07, Math.sin(a) * 0.88] as Vec3,
      };
    }),
  ],
  bonds: [
    [0, 1, 1],
    [0, 2, 1],
    [0, 3, 1],
  ],
};

const hcl: MolTemplate = {
  atoms: [
    { symbol: "H", offset: [-0.55, 0.2, -0.15] },
    { symbol: "Cl", offset: [0.55, -0.2, 0.15] },
  ],
  bonds: [[0, 1, 1]],
};

/** Cụm ion: cation cạnh anion, không liên kết vẽ giữa các ion. */
const ionPair = (cation: string, anion: string): MolTemplate => ({
  atoms: [
    { symbol: cation, offset: [-0.85, 0.15, 0] },
    { symbol: anion, offset: [0.85, -0.15, 0.2] },
  ],
  bonds: [],
});

const cacl2: MolTemplate = {
  atoms: [
    { symbol: "Ca", offset: [0, 0, 0] },
    { symbol: "Cl", offset: [-1.25, 0.55, 0.3] },
    { symbol: "Cl", offset: [1.25, -0.55, -0.3] },
  ],
  bonds: [],
};

const naoh: MolTemplate = {
  atoms: [
    { symbol: "Na", offset: [-1.05, -0.1, 0] },
    { symbol: "O", offset: [0.15, 0.2, 0.15] },
    { symbol: "H", offset: [0.85, 0.75, 0.3] },
  ],
  bonds: [[1, 2, 1]],
};

const caoh2: MolTemplate = {
  atoms: [
    { symbol: "Ca", offset: [-0.95, 0, 0] },
    { symbol: "O", offset: [0.3, 0.8, 0.25] },
    { symbol: "H", offset: [1.1, 1.2, 0.35] },
    { symbol: "O", offset: [0.3, -0.8, -0.25] },
    { symbol: "H", offset: [1.1, -1.2, -0.35] },
  ],
  bonds: [
    [1, 2, 1],
    [3, 4, 1],
  ],
};

/** Ion cacbonat/nitrat tam giác phẳng cạnh cation; một liên kết đôi,
 * hai liên kết đơn là một dạng Lewis — điện tích thật cộng hưởng đều
 * trên ba oxi (nội dung bài học nói rõ). */
const trigonalSalt = (cation: string, centre: string): MolTemplate => {
  const c: Vec3 = [0.55, 0, 0];
  const oxygens: TemplateAtom[] = [90, 210, 330].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return {
      symbol: "O",
      offset: [c[0] + Math.cos(a) * 1.0, Math.sin(a) * 1.0, Math.cos(a) * 0.35] as Vec3,
    };
  });
  return {
    atoms: [
      { symbol: cation, offset: [-1.35, 0.25, 0.2] },
      { symbol: centre, offset: c },
      ...oxygens,
    ],
    bonds: [
      [1, 2, 2],
      [1, 3, 1],
      [1, 4, 1],
    ],
  };
};

/** Muối sunfat: cation cạnh ion SO₄²⁻ tứ diện (hai liên kết đôi, hai
 * đơn — dạng Lewis; cộng hưởng thật chia đều). Không liên kết cation–anion. */
const sulfateSalt = (cation: string): MolTemplate => {
  const s: Vec3 = [0.6, 0, 0];
  const dirs: Vec3[] = [
    [1, 1, 1],
    [1, -1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
  ];
  const oxygens: TemplateAtom[] = dirs.map(([x, y, z]) => {
    const n = 0.95 / Math.sqrt(3);
    return { symbol: "O", offset: [s[0] + x * n, s[1] + y * n, s[2] + z * n] as Vec3 };
  });
  return {
    atoms: [{ symbol: cation, offset: [-1.15, 0.2, 0] }, { symbol: "S", offset: s }, ...oxygens],
    bonds: [
      [1, 2, 2],
      [1, 3, 2],
      [1, 4, 1],
      [1, 5, 1],
    ],
  };
};

/** H₂O₂ dạng xoắn (góc nhị diện ~111° ở pha khí) — liên kết O–O yếu. */
const peroxide: MolTemplate = {
  atoms: [
    { symbol: "O", offset: [-0.55, 0, 0] },
    { symbol: "O", offset: [0.55, 0, 0] },
    { symbol: "H", offset: [-1.2, 0.6, 0.4] },
    { symbol: "H", offset: [1.2, -0.6, 0.4] },
  ],
  bonds: [
    [0, 1, 1],
    [0, 2, 1],
    [1, 3, 1],
  ],
};

/** NH₄Cl: ion amoni tứ diện cạnh Cl⁻ — khói trắng là tinh thể li ti này. */
const nh4cl: MolTemplate = {
  atoms: [
    { symbol: "N", offset: [-0.55, 0, 0] },
    ...(
      [
        [1, 1, 1],
        [1, -1, -1],
        [-1, 1, -1],
        [-1, -1, 1],
      ] as Vec3[]
    ).map(([x, y, z]) => {
      const n = 0.85 / Math.sqrt(3);
      return {
        symbol: "H",
        offset: [-0.55 + x * n, y * n, z * n] as Vec3,
      };
    }),
    { symbol: "Cl", offset: [1.45, 0.25, 0.2] },
  ],
  bonds: [
    [0, 1, 1],
    [0, 2, 1],
    [0, 3, 1],
    [0, 4, 1],
  ],
};

/** Etanol CH₃–CH₂–OH. Nguyên tử xếp theo nguyên tố (C, O, H) để gán morph. */
const ethanol: MolTemplate = {
  atoms: [
    { symbol: "C", offset: [-1.2, -0.1, 0] },
    { symbol: "C", offset: [0, 0.3, 0.15] },
    { symbol: "O", offset: [1.1, -0.25, 0] },
    { symbol: "H", offset: [-1.75, 0.75, 0.3] },
    { symbol: "H", offset: [-1.7, -0.85, 0.45] },
    { symbol: "H", offset: [-1.55, -0.25, -0.85] },
    { symbol: "H", offset: [0.05, 1.15, -0.45] },
    { symbol: "H", offset: [-0.15, 0.55, 1.05] },
    { symbol: "H", offset: [1.85, 0.3, 0.35] },
  ],
  bonds: [
    [0, 1, 1],
    [1, 2, 1],
    [2, 8, 1],
    [0, 3, 1],
    [0, 4, 1],
    [0, 5, 1],
    [1, 6, 1],
    [1, 7, 1],
  ],
};

/**
 * Glucozơ dạng vòng pyranose: vòng 5C + 1O, nhóm –OH trên C1–C4 và
 * –CH₂OH trên C5. Nguyên tử xếp theo nguyên tố (6C, 6O, 12H) để gán
 * morph; hình học là sơ đồ minh hoạ (gắn nhãn đơn giản hoá), không phải
 * cấu trúc tinh thể đo được.
 */
const glucose: MolTemplate = (() => {
  const ringAngles = [90, 30, -30, -90, -150, 150]; // C1..C5, O vòng
  const ringPos = ringAngles.map((deg) => {
    const a = (deg * Math.PI) / 180;
    return [Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0] as Vec3;
  });
  const outward = (deg: number, r: number): Vec3 => {
    const a = (deg * Math.PI) / 180;
    return [Math.cos(a) * r, Math.sin(a) * r, 0];
  };
  const c6 = outward(-150, 2.15);
  const carbons: TemplateAtom[] = [
    ...ringPos.slice(0, 5).map((offset) => ({ symbol: "C", offset })),
    { symbol: "C", offset: c6 },
  ];
  const ohOxygens: TemplateAtom[] = [90, 30, -30, -90].map((deg) => ({
    symbol: "O",
    offset: outward(deg, 2.05),
  }));
  const oxygens: TemplateAtom[] = [
    { symbol: "O", offset: ringPos[5] },
    ...ohOxygens,
    { symbol: "O", offset: [c6[0] - 0.55, c6[1] - 0.85, 0.35] },
  ];
  const hydrogens: TemplateAtom[] = [
    // H trên C1..C5, lệch trục z luân phiên.
    ...ringPos.slice(0, 5).map((p, i) => ({
      symbol: "H",
      offset: [p[0] * 1.25, p[1] * 1.25, i % 2 === 0 ? 0.8 : -0.8] as Vec3,
    })),
    // H của 4 nhóm –OH trên vòng.
    ...[90, 30, -30, -90].map((deg) => ({
      symbol: "H",
      offset: outward(deg, 2.85),
    })),
    // 2H của –CH₂– và H của –OH cuối.
    { symbol: "H", offset: [c6[0] - 0.75, c6[1] + 0.45, 0.55] },
    { symbol: "H", offset: [c6[0] + 0.35, c6[1] - 0.65, -0.75] },
    { symbol: "H", offset: [c6[0] - 1.25, c6[1] - 1.35, 0.55] },
  ];
  // Chỉ số: C 0-5, O 6 (vòng) 7-10 (–OH vòng) 11 (–OH cuối), H 12-23.
  const bonds: [number, number, number][] = [
    [0, 1, 1],
    [1, 2, 1],
    [2, 3, 1],
    [3, 4, 1],
    [4, 6, 1],
    [6, 0, 1],
    [4, 5, 1],
    [0, 7, 1],
    [1, 8, 1],
    [2, 9, 1],
    [3, 10, 1],
    [5, 11, 1],
    [7, 17, 1],
    [8, 18, 1],
    [9, 19, 1],
    [10, 20, 1],
    [11, 23, 1],
    [0, 12, 1],
    [1, 13, 1],
    [2, 14, 1],
    [3, 15, 1],
    [4, 16, 1],
    [5, 21, 1],
    [5, 22, 1],
  ];
  return { atoms: [...carbons, ...oxygens, ...hydrogens], bonds };
})();

/* ------------------------------------------------------------------ */
/*  Cảnh của từng phản ứng mới                                         */
/* ------------------------------------------------------------------ */

const place = (template: MolTemplate, center: Vec3, yaw = 0): PlacedMol => ({
  template,
  center,
  yaw,
});

const grid = (
  template: MolTemplate,
  centers: Vec3[],
  yaws: number[] = [],
): PlacedMol[] => centers.map((c, i) => place(template, c, yaws[i] ?? 0));

function photosynthesisMorph() {
  // Nước xếp TRƯỚC CO₂, O₂ xếp trước glucozơ: gán theo thứ tự cho oxi
  // của nước đi thành O₂ (pha sáng tách nước), oxi CO₂ vào glucozơ.
  const waters = grid(
    water,
    [
      [-3.4, 1.9, 0.7],
      [-3.4, 0, -0.7],
      [-3.4, -1.9, 0.7],
      [-1.7, 1.9, -0.7],
      [-1.7, 0, 0.7],
      [-1.7, -1.9, -0.7],
    ],
    [30, -30, 45, -45, 20, -20],
  );
  const co2s = grid(
    co2,
    [
      [0.4, 2.1, -0.6],
      [0.4, 0.7, 0.6],
      [0.4, -0.7, -0.6],
      [0.4, -2.1, 0.6],
      [2.5, 1.4, 0.5],
      [2.5, -1.4, -0.5],
    ],
    [20, -25, 35, -15, 40, -40],
  );
  const oxygens = grid(
    diatomic("O", "O", 2),
    [
      [3.9, 2.2, 0.6],
      [3.9, 0.75, -0.6],
      [3.9, -0.75, 0.6],
      [3.9, -2.2, -0.6],
      [2.6, 0, 0.9],
      [5.2, 0, -0.9],
    ],
    [15, -20, 30, -30, 45, -45],
  );
  return assembleMorph(
    [...waters, ...co2s],
    [...oxygens, place(glucose, [-1.6, 0, 0], 18)],
  );
}

function respirationMorph() {
  const oxygens = grid(
    diatomic("O", "O", 2),
    [
      [1.2, 2.2, 0.6],
      [1.2, 0.75, -0.6],
      [1.2, -0.75, 0.6],
      [1.2, -2.2, -0.6],
      [3.0, 1.5, -0.5],
      [3.0, -1.5, 0.5],
    ],
    [15, -20, 30, -30, 40, -40],
  );
  const co2s = grid(
    co2,
    [
      [-3.6, 2.0, 0.6],
      [-3.6, 0.65, -0.6],
      [-3.6, -0.65, 0.6],
      [-3.6, -2.0, -0.6],
      [-1.4, 1.35, -0.5],
      [-1.4, -1.35, 0.5],
    ],
    [20, -25, 35, -15, 40, -40],
  );
  const waters = grid(
    water,
    [
      [1.6, 2.0, -0.7],
      [1.6, 0.65, 0.7],
      [1.6, -0.65, -0.7],
      [1.6, -2.0, 0.7],
      [3.6, 1.3, 0.6],
      [3.6, -1.3, -0.6],
    ],
    [30, -30, 45, -45, 20, -20],
  );
  return assembleMorph([place(glucose, [-2.2, 0, 0], -18), ...oxygens], [
    ...co2s,
    ...waters,
  ]);
}

function limestoneAcidMorph() {
  return assembleMorph(
    [
      place(trigonalSalt("Ca", "C"), [-2.0, 0.5, 0.4], 25),
      place(hcl, [1.3, 1.25, -0.5], 30),
      place(hcl, [1.5, -0.9, 0.5], -35),
    ],
    [
      place(cacl2, [-1.9, -0.4, -0.3], 20),
      place(co2, [1.15, 1.15, 0.5], 30),
      place(water, [1.75, -1.15, -0.5], -30),
    ],
  );
}

function metalCopperSulfateMorph(metal: string) {
  return assembleMorph(
    [place(atom(metal), [-2.6, 0.3, 0.5]), place(sulfateSalt("Cu"), [0.7, 0, -0.3], 25)],
    [place(sulfateSalt(metal), [-0.9, -0.2, 0.3], -20), place(atom("Cu"), [2.5, 0.5, -0.5])],
  );
}

function precipitationMorph() {
  return assembleMorph(
    [
      place(trigonalSalt("Ag", "N"), [-2.1, 0.7, 0.4], 25),
      place(ionPair("Na", "Cl"), [1.7, -0.9, -0.5], -30),
    ],
    [
      place(ionPair("Ag", "Cl"), [-2.0, -0.7, -0.3], 20),
      place(trigonalSalt("Na", "N"), [1.6, 0.8, 0.4], -25),
    ],
  );
}

function peroxideMorph() {
  return assembleMorph(
    [place(peroxide, [-1.9, 0.9, 0.5], 30), place(peroxide, [-1.7, -1.1, -0.5], -35)],
    [
      place(water, [1.5, 1.0, -0.5], 35),
      place(water, [1.9, -1.05, 0.5], -30),
      place(diatomic("O", "O", 2), [-0.2, 0, 0.9], 20),
    ],
  );
}

function neutralisationMorph() {
  return assembleMorph(
    [place(hcl, [-2.0, 0.85, 0.4], 25), place(naoh, [-1.6, -1.0, -0.4], -20)],
    [place(ionPair("Na", "Cl"), [1.8, 0.75, -0.4], 25), place(water, [1.5, -1.05, 0.5], -35)],
  );
}

function quicklimeMorph() {
  return assembleMorph(
    [place(ionPair("Ca", "O"), [-2.1, 0.6, 0.4], 20), place(water, [0.9, -0.9, -0.5], -30)],
    [place(caoh2, [0.4, 0, 0], 15)],
  );
}

function limewaterMorph() {
  return assembleMorph(
    [place(caoh2, [-2.2, 0.6, 0.4], 20), place(co2, [1.9, -0.8, -0.5], -25)],
    [place(trigonalSalt("Ca", "C"), [-0.6, -0.5, -0.3], 25), place(water, [2.2, 1.0, 0.5], -35)],
  );
}

function ammoniaHydrochloricMorph() {
  return assembleMorph(
    [place(nh3, [-2.1, 0.6, 0.4], 25), place(hcl, [1.8, -0.7, -0.5], -30)],
    [place(nh4cl, [0.2, 0, 0], 18)],
  );
}

function ethanolCombustionMorph() {
  return assembleMorph(
    [
      place(ethanol, [-2.3, 0, 0.4], 20),
      place(diatomic("O", "O", 2), [0.6, 1.7, -0.5], 25),
      place(diatomic("O", "O", 2), [1.1, 0, 0.7], -30),
      place(diatomic("O", "O", 2), [0.6, -1.7, -0.4], 40),
    ],
    [
      place(co2, [-2.5, 1.35, -0.5], 25),
      place(co2, [-2.5, -1.35, 0.5], -25),
      place(water, [1.3, 1.55, 0.5], 35),
      place(water, [1.9, 0, -0.6], -30),
      place(water, [1.3, -1.55, 0.4], 20),
    ],
  );
}

/** Cảnh morph của 12 phản ứng mới; 9 phản ứng gốc giữ cảnh riêng ở lab-scene. */
export function expansionMorph(
  id: ReactionId,
): { atoms: MorphAtom[]; bonds: MorphBond[] } | null {
  switch (id) {
    case "photosynthesis":
      return photosynthesisMorph();
    case "respiration":
      return respirationMorph();
    case "limestone-acid":
      return limestoneAcidMorph();
    case "iron-copper-sulfate":
      return metalCopperSulfateMorph("Fe");
    case "zinc-copper-sulfate":
      return metalCopperSulfateMorph("Zn");
    case "precipitation":
      return precipitationMorph();
    case "peroxide-decomposition":
      return peroxideMorph();
    case "neutralisation":
      return neutralisationMorph();
    case "quicklime":
      return quicklimeMorph();
    case "limewater":
      return limewaterMorph();
    case "ammonia-hydrochloric":
      return ammoniaHydrochloricMorph();
    case "ethanol-combustion":
      return ethanolCombustionMorph();
    default:
      return null;
  }
}
