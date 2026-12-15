import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { REACTIONS, REACTION_GROUPS, atomTotals, parseFormula } from "./reactions";

describe("parseFormula", () => {
  it("đếm nguyên tử trong công thức đơn giản", () => {
    assert.deepEqual(parseFormula("H2O"), { H: 2, O: 1 });
    assert.deepEqual(parseFormula("CO2"), { C: 1, O: 2 });
    assert.deepEqual(parseFormula("Na"), { Na: 1 });
    assert.deepEqual(parseFormula("Cl2"), { Cl: 2 });
    assert.deepEqual(parseFormula("NH3"), { N: 1, H: 3 });
  });

  it("xử lý ngoặc có hệ số — Fe(OH)3 là Fe 1, O 3, H 3", () => {
    assert.deepEqual(parseFormula("Fe(OH)3"), { Fe: 1, O: 3, H: 3 });
    assert.deepEqual(parseFormula("Ca(OH)2"), { Ca: 1, O: 2, H: 2 });
  });

  it("công thức mở rộng 2026-12-15 đếm đúng", () => {
    assert.deepEqual(parseFormula("C6H12O6"), { C: 6, H: 12, O: 6 });
    assert.deepEqual(parseFormula("C2H5OH"), { C: 2, H: 6, O: 1 });
    assert.deepEqual(parseFormula("CuSO4"), { Cu: 1, S: 1, O: 4 });
    assert.deepEqual(parseFormula("AgNO3"), { Ag: 1, N: 1, O: 3 });
    assert.deepEqual(parseFormula("NH4Cl"), { N: 1, H: 4, Cl: 1 });
  });

  it("ném lỗi với công thức sai cú pháp", () => {
    assert.throws(() => parseFormula("H2O)"));
    assert.throws(() => parseFormula("2H"));
  });
});

describe("cân bằng phương trình — dữ kiện khoá của danh mục", () => {
  it("danh mục có đúng 21 phản ứng, id không trùng", () => {
    assert.equal(REACTIONS.length, 21);
    assert.equal(new Set(REACTIONS.map((r) => r.id)).size, 21);
  });

  it("cả 21 phản ứng đều cân bằng nguyên tử hai vế", () => {
    for (const reaction of REACTIONS) {
      const left = atomTotals(reaction.reactants);
      const right = atomTotals(reaction.products);
      assert.deepEqual(
        left,
        right,
        `${reaction.id}: vế trái ${JSON.stringify(left)} ≠ vế phải ${JSON.stringify(right)}`,
      );
    }
  });

  it("mọi phản ứng thuộc một trong 4 nhóm danh mục, nhóm nào cũng có mục", () => {
    for (const reaction of REACTIONS) {
      assert.ok(REACTION_GROUPS.includes(reaction.group), reaction.id);
    }
    for (const group of REACTION_GROUPS) {
      assert.ok(
        REACTIONS.some((r) => r.group === group),
        `nhóm ${group} trống`,
      );
    }
    const groupOrder = REACTIONS.map((r) => REACTION_GROUPS.indexOf(r.group));
    assert.deepEqual(groupOrder, [...groupOrder].sort((a, b) => a - b));
  });

  it("muối là 2Na + Cl2 → 2NaCl — clo ở dạng phân tử đôi", () => {
    const salt = REACTIONS.find((r) => r.id === "salt")!;
    assert.deepEqual(salt.reactants, [
      { coefficient: 2, formula: "Na" },
      { coefficient: 1, formula: "Cl2" },
    ]);
    assert.deepEqual(salt.products, [{ coefficient: 2, formula: "NaCl" }]);
  });

  it("gỉ sắt gắn cờ simplified và sản phẩm là Fe(OH)3", () => {
    const rust = REACTIONS.find((r) => r.id === "rust")!;
    assert.equal(rust.simplified, true);
    assert.deepEqual(rust.products, [{ coefficient: 4, formula: "Fe(OH)3" }]);
  });

  it("đúng các phản ứng đơn giản hoá gắn cờ simplified", () => {
    const simplified = new Set([
      "rust",
      "zinc-acid",
      "photosynthesis",
      "respiration",
      "limestone-acid",
      "iron-copper-sulfate",
      "zinc-copper-sulfate",
      "precipitation",
      "neutralisation",
      "limewater",
    ]);
    for (const reaction of REACTIONS) {
      assert.equal(
        reaction.simplified,
        simplified.has(reaction.id) ? true : undefined,
        reaction.id,
      );
    }
  });

  it("12 phương trình mở rộng đúng dạng cân bằng chuẩn", () => {
    const byId = Object.fromEntries(REACTIONS.map((r) => [r.id, r] as const));
    const eq = (id: string) =>
      [byId[id].reactants, byId[id].products].map((side) =>
        side.map((s) => `${s.coefficient}${s.formula}`).join("+"),
      );
    assert.deepEqual(eq("photosynthesis"), ["6CO2+6H2O", "1C6H12O6+6O2"]);
    assert.deepEqual(eq("respiration"), ["1C6H12O6+6O2", "6CO2+6H2O"]);
    assert.deepEqual(eq("limestone-acid"), ["1CaCO3+2HCl", "1CaCl2+1CO2+1H2O"]);
    assert.deepEqual(eq("iron-copper-sulfate"), ["1Fe+1CuSO4", "1FeSO4+1Cu"]);
    assert.deepEqual(eq("precipitation"), ["1AgNO3+1NaCl", "1AgCl+1NaNO3"]);
    assert.deepEqual(eq("peroxide-decomposition"), ["2H2O2", "2H2O+1O2"]);
    assert.deepEqual(eq("neutralisation"), ["1HCl+1NaOH", "1NaCl+1H2O"]);
    assert.deepEqual(eq("quicklime"), ["1CaO+1H2O", "1Ca(OH)2"]);
    assert.deepEqual(eq("limewater"), ["1Ca(OH)2+1CO2", "1CaCO3+1H2O"]);
    assert.deepEqual(eq("ammonia-hydrochloric"), ["1NH3+1HCl", "1NH4Cl"]);
    assert.deepEqual(eq("ethanol-combustion"), ["1C2H5OH+3O2", "2CO2+3H2O"]);
    assert.deepEqual(eq("zinc-copper-sulfate"), ["1Zn+1CuSO4", "1ZnSO4+1Cu"]);
  });

  it("phương trình đợt 4 phản ứng gốc giữ nguyên dạng cân bằng chuẩn", () => {
    const byId = Object.fromEntries(REACTIONS.map((r) => [r.id, r] as const));
    assert.deepEqual(byId["methane-combustion"].reactants, [
      { coefficient: 1, formula: "CH4" },
      { coefficient: 2, formula: "O2" },
    ]);
    assert.deepEqual(byId["methane-combustion"].products, [
      { coefficient: 1, formula: "CO2" },
      { coefficient: 2, formula: "H2O" },
    ]);
    assert.deepEqual(byId["magnesium"].reactants, [
      { coefficient: 2, formula: "Mg" },
      { coefficient: 1, formula: "O2" },
    ]);
    assert.deepEqual(byId["magnesium"].products, [
      { coefficient: 2, formula: "MgO" },
    ]);
    assert.deepEqual(byId["zinc-acid"].reactants, [
      { coefficient: 1, formula: "Zn" },
      { coefficient: 2, formula: "HCl" },
    ]);
    assert.deepEqual(byId["zinc-acid"].products, [
      { coefficient: 1, formula: "ZnCl2" },
      { coefficient: 1, formula: "H2" },
    ]);
    assert.deepEqual(byId["electrolysis"].reactants, [
      { coefficient: 2, formula: "H2O" },
    ]);
    assert.deepEqual(byId["electrolysis"].products, [
      { coefficient: 2, formula: "H2" },
      { coefficient: 1, formula: "O2" },
    ]);
  });
});
