import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ELEMENT_BY_SYMBOL } from "@/lib/periodic-table/elements";
import {
  BUILD_ELEMENTS,
  BUILD_TARGETS,
  KNOWN_MOLECULES,
  canonicalLayout,
  countComponents,
  evaluateBuild,
  matchKnownMolecule,
  tryBond,
  usedBonds,
  valenceCapacity,
} from "./build";
import type { BuildAtom, BuildBond, BondOrder } from "./build";

/** Dựng nguyên tử với id tăng dần từ danh sách ký hiệu. */
function atomsOf(...symbols: string[]): BuildAtom[] {
  return symbols.map((symbol, i) => ({ id: i + 1, symbol }));
}

function bondsOf(
  atoms: BuildAtom[],
  spec: [number, number, BondOrder][],
): BuildBond[] {
  return spec.map(([a, b, order]) => ({ a: atoms[a].id, b: atoms[b].id, order }));
}

/** Ghép một phân tử đích từ chính mẫu đã kiểm chứng của nó. */
function buildFromTemplate(moleculeId: string) {
  const molecule = KNOWN_MOLECULES.find((m) => m.id === moleculeId)!;
  const atoms = molecule.atoms.map((symbol, i) => ({ id: i + 1, symbol }));
  const bonds: BuildBond[] = molecule.bonds.map(([a, b, order]) => ({
    a: atoms[a].id,
    b: atoms[b].id,
    order,
  }));
  return { molecule, atoms, bonds };
}

describe("valenceCapacity — neo vào dataset", () => {
  it("đúng bảng hoá trị của spec: H 1 · C 4 · N 3 · O 2 · Cl 1", () => {
    assert.equal(valenceCapacity("H"), 1);
    assert.equal(valenceCapacity("C"), 4);
    assert.equal(valenceCapacity("N"), 3);
    assert.equal(valenceCapacity("O"), 2);
    assert.equal(valenceCapacity("Cl"), 1);
  });

  it("suy ra từ shells của dataset, không hardcode: (H?2:8) − electron lớp ngoài", () => {
    for (const symbol of BUILD_ELEMENTS) {
      const element = ELEMENT_BY_SYMBOL.get(symbol)!;
      const outer = element.shells[element.shells.length - 1];
      const expected = (symbol === "H" ? 2 : 8) - outer;
      assert.equal(valenceCapacity(symbol), expected, symbol);
    }
  });

  it("chế độ ghép chỉ có 5 nguyên tử cộng hoá trị — không Na, không Fe", () => {
    assert.deepEqual([...BUILD_ELEMENTS], ["H", "C", "N", "O", "Cl"]);
  });
});

describe("usedBonds — liên kết đôi tính 2, liên kết ba tính 3 cho cả hai đầu", () => {
  it("đếm bậc ở cả hai đầu mút", () => {
    const atoms = atomsOf("C", "O", "O");
    const bonds = bondsOf(atoms, [
      [0, 1, 2],
      [0, 2, 2],
    ]);
    assert.equal(usedBonds(bonds, atoms[0].id), 4);
    assert.equal(usedBonds(bonds, atoms[1].id), 2);
    assert.equal(usedBonds(bonds, atoms[2].id), 2);
  });
});

describe("evaluateBuild — cả 8 đích đều đạt complete-known từ đồ thị đúng của chúng", () => {
  for (const molecule of KNOWN_MOLECULES) {
    it(`${molecule.formula} → complete-known`, () => {
      const { atoms, bonds } = buildFromTemplate(molecule.id);
      const status = evaluateBuild(atoms, bonds);
      assert.equal(status.type, "complete-known");
      if (status.type === "complete-known") {
        assert.equal(status.molecule.id, molecule.id);
      }
    });
  }

  it("danh sách đích: 8 đích + tự do; không đích nào ngoài danh mục sandbox", () => {
    assert.equal(BUILD_TARGETS.length, 9);
    assert.equal(BUILD_TARGETS[0].moleculeId, null);
    // CH₄ từng gắn cờ ngoài sandbox; từ đợt 4 phản ứng 2026-12-11 metan
    // là chất tham gia của phản ứng đốt cháy trong danh mục nên hết cờ.
    for (const target of BUILD_TARGETS) {
      assert.equal(target.outsideSandbox, undefined);
    }
  });
});

describe("evaluateBuild — các trường hợp suýt đúng phải trượt", () => {
  it("workspace trống → empty", () => {
    assert.deepEqual(evaluateBuild([], []), { type: "empty" });
  });

  it("H₂O thêm H thứ ba vào O: O vượt hoá trị → tryBond từ chối, chỉ đúng O là đầu đầy", () => {
    const { atoms, bonds } = buildFromTemplate("h2o");
    const extra = { id: 99, symbol: "H" };
    const all = [...atoms, extra];
    const oxygen = atoms[0];
    const attempt = tryBond(all, bonds, oxygen.id, extra.id, 1);
    assert.equal(attempt.ok, false);
    if (!attempt.ok) {
      assert.equal(attempt.reason, "exceeds");
      assert.equal(attempt.atomId, oxygen.id);
      assert.equal(attempt.symbol, "O");
      assert.equal(attempt.capacity, 2);
    }
  });

  it("CO₂ nối đơn thay vì đôi → incomplete, C thiếu 2 và mỗi O thiếu 1", () => {
    const atoms = atomsOf("C", "O", "O");
    const bonds = bondsOf(atoms, [
      [0, 1, 1],
      [0, 2, 1],
    ]);
    const status = evaluateBuild(atoms, bonds);
    assert.equal(status.type, "incomplete");
    if (status.type === "incomplete") {
      const missingBySymbol = Object.fromEntries(
        status.lacking.map((l) => [l.symbol, l.missing]),
      );
      // Hai O cùng ký hiệu — cộng dồn qua lacking theo atomId thay vì ký hiệu.
      assert.equal(status.lacking.length, 3);
      assert.equal(
        status.lacking.find((l) => l.atomId === atoms[0].id)?.missing,
        2,
      );
      assert.equal(missingBySymbol.O, 1);
    }
  });

  it("hai cụm rời nhau, mỗi cụm tự đủ hoá trị (H₂ + H₂) → KHÔNG complete", () => {
    const atoms = atomsOf("H", "H", "H", "H");
    const bonds = bondsOf(atoms, [
      [0, 1, 1],
      [2, 3, 1],
    ]);
    assert.equal(countComponents(atoms, bonds), 2);
    const status = evaluateBuild(atoms, bonds);
    assert.equal(status.type, "incomplete");
    if (status.type === "incomplete") {
      assert.equal(status.components, 2);
      assert.equal(status.lacking.length, 0);
    }
  });

  it("H–O–O–H: đúng hoá trị nhưng ngoài danh sách → complete-unknown, không có tên", () => {
    const atoms = atomsOf("H", "O", "O", "H");
    const bonds = bondsOf(atoms, [
      [0, 1, 1],
      [1, 2, 1],
      [2, 3, 1],
    ]);
    const status = evaluateBuild(atoms, bonds);
    assert.equal(status.type, "complete-unknown");
    assert.equal(matchKnownMolecule(atoms, bonds), null);
  });

  it("một nguyên tử đứng một mình → incomplete", () => {
    const status = evaluateBuild(atomsOf("O"), []);
    assert.equal(status.type, "incomplete");
  });
});

describe("tryBond — tạo / đổi bậc / gỡ và các từ chối", () => {
  it("tạo liên kết mới khi cả hai đầu còn chỗ", () => {
    const atoms = atomsOf("O", "H");
    const attempt = tryBond(atoms, [], atoms[0].id, atoms[1].id, 1);
    assert.equal(attempt.ok, true);
    if (attempt.ok) {
      assert.equal(attempt.change, "added");
      assert.equal(attempt.bonds.length, 1);
    }
  });

  it("chạm lại cùng bậc → gỡ liên kết", () => {
    const atoms = atomsOf("H", "H");
    const bonds = bondsOf(atoms, [[0, 1, 1]]);
    const attempt = tryBond(atoms, bonds, atoms[0].id, atoms[1].id, 1);
    assert.equal(attempt.ok, true);
    if (attempt.ok) {
      assert.equal(attempt.change, "removed");
      assert.equal(attempt.bonds.length, 0);
    }
  });

  it("đổi bậc đơn → đôi được khi còn đủ sức chứa (O=O)", () => {
    const atoms = atomsOf("O", "O");
    const bonds = bondsOf(atoms, [[0, 1, 1]]);
    const attempt = tryBond(atoms, bonds, atoms[0].id, atoms[1].id, 2);
    assert.equal(attempt.ok, true);
    if (attempt.ok) {
      assert.equal(attempt.change, "changed");
      assert.equal(attempt.bonds[0].order, 2);
    }
  });

  it("nâng bậc làm vượt sức chứa → từ chối (H chỉ chứa 1, không lên đôi được)", () => {
    const atoms = atomsOf("H", "O", "H");
    const bonds = bondsOf(atoms, [
      [1, 0, 1],
      [1, 2, 1],
    ]);
    const attempt = tryBond(atoms, bonds, atoms[1].id, atoms[0].id, 2);
    assert.equal(attempt.ok, false);
    if (!attempt.ok) assert.equal(attempt.reason, "exceeds");
  });

  it("nối nguyên tử vào chính nó → từ chối self", () => {
    const atoms = atomsOf("C");
    const attempt = tryBond(atoms, [], atoms[0].id, atoms[0].id, 1);
    assert.equal(attempt.ok, false);
    if (!attempt.ok) assert.equal(attempt.reason, "self");
  });

  it("liên kết ba N≡N đạt đủ hoá trị hai đầu", () => {
    const atoms = atomsOf("N", "N");
    const attempt = tryBond(atoms, [], atoms[0].id, atoms[1].id, 3);
    assert.equal(attempt.ok, true);
    if (attempt.ok) {
      const status = evaluateBuild(atoms, attempt.bonds);
      assert.equal(status.type, "complete-known");
    }
  });
});

describe("canonicalLayout — hình học chuẩn khớp số đo P1", () => {
  function angleDeg(
    layout: Map<number, [number, number, number]>,
    centerId: number,
    aId: number,
    bId: number,
  ): number {
    const c = layout.get(centerId)!;
    const a = layout.get(aId)!;
    const b = layout.get(bId)!;
    const va = [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
    const vb = [b[0] - c[0], b[1] - c[1], b[2] - c[2]];
    const dot = va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2];
    const la = Math.hypot(...va);
    const lb = Math.hypot(...vb);
    return (Math.acos(dot / (la * lb)) * 180) / Math.PI;
  }

  it("H₂O: góc H–O–H = 104,5°", () => {
    const { molecule, atoms, bonds } = buildFromTemplate("h2o");
    const layout = canonicalLayout(molecule, atoms, bonds);
    const angle = angleDeg(layout, atoms[0].id, atoms[1].id, atoms[2].id);
    assert.ok(Math.abs(angle - 104.5) < 0.01, `góc = ${angle}`);
  });

  it("CO₂: thẳng hàng 180°", () => {
    const { molecule, atoms, bonds } = buildFromTemplate("co2");
    const layout = canonicalLayout(molecule, atoms, bonds);
    const angle = angleDeg(layout, atoms[0].id, atoms[1].id, atoms[2].id);
    assert.ok(Math.abs(angle - 180) < 0.01, `góc = ${angle}`);
  });

  it("CH₄: bốn H cách đều tâm, góc H–C–H = 109,47° của tứ diện đều", () => {
    const { molecule, atoms, bonds } = buildFromTemplate("ch4");
    const layout = canonicalLayout(molecule, atoms, bonds);
    const angle = angleDeg(layout, atoms[0].id, atoms[1].id, atoms[2].id);
    assert.ok(Math.abs(angle - 109.47) < 0.01, `góc = ${angle}`);
    for (let i = 1; i <= 4; i++) {
      const p = layout.get(atoms[i].id)!;
      assert.ok(Math.abs(Math.hypot(...p) - 1.05) < 1e-9);
    }
  });

  it("phân tử hai nguyên tử: hai đầu đối xứng qua gốc", () => {
    const { molecule, atoms, bonds } = buildFromTemplate("o2");
    const layout = canonicalLayout(molecule, atoms, bonds);
    const a = layout.get(atoms[0].id)!;
    const b = layout.get(atoms[1].id)!;
    for (let i = 0; i < 3; i++) {
      assert.ok(Math.abs(a[i] + b[i]) < 1e-9, `trục ${i}: ${a[i]} vs ${b[i]}`);
    }
  });
});
