import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  REACTIONS,
  atomTotals,
  matchReaction,
  parseFormula,
  reactantRatio,
  reducedRatio,
} from "./reactions";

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

  it("ném lỗi với công thức sai cú pháp", () => {
    assert.throws(() => parseFormula("H2O)"));
    assert.throws(() => parseFormula("2H"));
  });
});

describe("cân bằng phương trình — dữ kiện khoá của danh mục", () => {
  it("cả 9 phản ứng đều cân bằng nguyên tử hai vế", () => {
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

  it("chỉ gỉ sắt và kẽm + axit gắn cờ simplified (cảnh đơn giản hoá)", () => {
    for (const reaction of REACTIONS) {
      const expected =
        reaction.id === "rust" || reaction.id === "zinc-acid"
          ? true
          : undefined;
      assert.equal(reaction.simplified, expected, reaction.id);
    }
  });

  it("điện phân gắn cờ presetOnly — tỉ lệ nguyên tử trùng phản ứng nước", () => {
    const electrolysis = REACTIONS.find((r) => r.id === "electrolysis")!;
    assert.equal(electrolysis.presetOnly, true);
    assert.deepEqual(electrolysis.reactants, [
      { coefficient: 2, formula: "H2O" },
    ]);
    for (const other of REACTIONS) {
      if (other.id !== "electrolysis") {
        assert.equal(other.presetOnly, undefined, other.id);
      }
    }
  });

  it("phương trình đợt 4 phản ứng đúng dạng cân bằng chuẩn", () => {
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
  });

  it("tỉ lệ rút gọn của từng phản ứng đúng như phương trình cân bằng", () => {
    const byId = Object.fromEntries(
      REACTIONS.map((r) => [r.id, reactantRatio(r)] as const),
    );
    assert.deepEqual(byId["water"], { H: 2, O: 1 });
    assert.deepEqual(byId["salt"], { Na: 1, Cl: 1 });
    assert.deepEqual(byId["carbon-dioxide"], { C: 1, O: 2 });
    assert.deepEqual(byId["ammonia"], { N: 1, H: 3 });
    assert.deepEqual(byId["rust"], { Fe: 1, O: 3, H: 3 });
    assert.deepEqual(byId["methane-combustion"], { C: 1, H: 4, O: 4 });
    assert.deepEqual(byId["electrolysis"], { H: 2, O: 1 });
    assert.deepEqual(byId["magnesium"], { Mg: 1, O: 1 });
    assert.deepEqual(byId["zinc-acid"], { Zn: 1, H: 2, Cl: 2 });
  });
});

describe("reducedRatio", () => {
  it("rút gọn theo ước chung lớn nhất, bỏ qua số 0", () => {
    assert.deepEqual(reducedRatio({ H: 4, O: 2 }), { H: 2, O: 1 });
    assert.deepEqual(reducedRatio({ H: 6, O: 0, N: 2 }), { H: 3, N: 1 });
    assert.deepEqual(reducedRatio({}), {});
  });
});

describe("matchReaction", () => {
  it("workspace trống → empty", () => {
    assert.deepEqual(matchReaction({}), { type: "empty" });
    assert.deepEqual(matchReaction({ H: 0, O: 0 }), { type: "empty" });
  });

  it("khớp các phản ứng từ đa tập chất tham gia đúng tỉ lệ", () => {
    // Nước: đúng tỉ lệ phân tử (2H + 1O) và đúng phương trình đầy đủ (4H + 2O).
    assert.equal(matchReaction({ H: 2, O: 1 }).type, "match");
    const water = matchReaction({ H: 4, O: 2 });
    assert.equal(water.type, "match");
    if (water.type === "match") assert.equal(water.reaction.id, "water");
    // Muối: Na:Cl = 1:1.
    const salt = matchReaction({ Na: 2, Cl: 2 });
    assert.equal(salt.type, "match");
    if (salt.type === "match") assert.equal(salt.reaction.id, "salt");
    assert.equal(matchReaction({ Na: 1, Cl: 1 }).type, "match");
    // CO2: C:O = 1:2.
    const co2 = matchReaction({ C: 1, O: 2 });
    assert.equal(co2.type, "match");
    if (co2.type === "match") assert.equal(co2.reaction.id, "carbon-dioxide");
    // Amoniac: N:H = 1:3.
    const nh3 = matchReaction({ N: 2, H: 6 });
    assert.equal(nh3.type, "match");
    if (nh3.type === "match") assert.equal(nh3.reaction.id, "ammonia");
    // Gỉ sắt: Fe:O:H = 1:3:3.
    const rust = matchReaction({ Fe: 4, O: 12, H: 12 });
    assert.equal(rust.type, "match");
    if (rust.type === "match") assert.equal(rust.reaction.id, "rust");
    assert.equal(matchReaction({ Fe: 1, O: 3, H: 3 }).type, "match");
    // Đốt cháy metan: C:H:O = 1:4:4 (và bội số của nó).
    const methane = matchReaction({ C: 1, H: 4, O: 4 });
    assert.equal(methane.type, "match");
    if (methane.type === "match") {
      assert.equal(methane.reaction.id, "methane-combustion");
    }
    assert.equal(matchReaction({ C: 2, H: 8, O: 8 }).type, "match");
    // Đốt magie: Mg:O = 1:1.
    const magnesium = matchReaction({ Mg: 2, O: 2 });
    assert.equal(magnesium.type, "match");
    if (magnesium.type === "match") {
      assert.equal(magnesium.reaction.id, "magnesium");
    }
    // Kẽm + axit: Zn:H:Cl = 1:2:2.
    const zinc = matchReaction({ Zn: 1, H: 2, Cl: 2 });
    assert.equal(zinc.type, "match");
    if (zinc.type === "match") assert.equal(zinc.reaction.id, "zinc-acid");
  });

  it("tỉ lệ H:O = 2:1 thả tay luôn là phản ứng nước, không phải điện phân", () => {
    // Điện phân là chiều ngược của tạo nước — cùng tỉ lệ nguyên tử nên
    // khớp theo tỉ lệ không phân biệt được; nó chỉ chạy qua preset
    // danh mục (presetOnly), không qua matchReaction.
    const result = matchReaction({ H: 4, O: 2 });
    assert.equal(result.type, "match");
    if (result.type === "match") assert.equal(result.reaction.id, "water");
  });

  it("tỉ lệ sai thì KHÔNG khớp", () => {
    assert.equal(matchReaction({ H: 1, O: 1 }).type, "none"); // nước cần 2:1
    assert.equal(matchReaction({ H: 2, O: 2 }).type, "none");
    assert.equal(matchReaction({ Na: 2, Cl: 1 }).type, "none"); // muối cần 1:1
    assert.equal(matchReaction({ C: 2, O: 2 }).type, "none"); // CO2 cần 1:2
    assert.equal(matchReaction({ N: 1, H: 2 }).type, "none"); // NH3 cần 1:3
    assert.equal(matchReaction({ Fe: 1, O: 2, H: 2 }).type, "none"); // gỉ cần 1:3:3
    assert.equal(matchReaction({ C: 1, H: 4, O: 2 }).type, "none"); // metan cần O×4
    assert.equal(matchReaction({ Mg: 2, O: 1 }).type, "none"); // magie cần 1:1
    assert.equal(matchReaction({ Zn: 1, H: 1, Cl: 1 }).type, "none"); // kẽm cần 1:2:2
  });

  it("tổ hợp ngoài danh mục → none, không bịa phản ứng", () => {
    assert.equal(matchReaction({ K: 1, Br: 1 }).type, "none");
    assert.equal(matchReaction({ K: 2, Br: 2 }).type, "none");
    assert.equal(matchReaction({ H: 2, O: 1, C: 1 }).type, "none"); // thừa C
    assert.equal(matchReaction({ Na: 1, Cl: 1, O: 1 }).type, "none"); // thừa O
  });

  it("thiếu một nguyên tố nhưng đúng tỉ lệ → partial gợi ý đúng phản ứng", () => {
    // H×2 + Cl×2 chỉ đi đúng hướng kẽm + axit (thiếu Zn). Riêng H×2
    // thì đi đúng hướng cả nước lẫn kẽm + axit — không đoán, xem
    // test "đúng hướng nhiều phản ứng" phía dưới.
    const hCl = matchReaction({ H: 2, Cl: 2 });
    assert.equal(hCl.type, "partial");
    if (hCl.type === "partial") {
      assert.equal(hCl.reaction.id, "zinc-acid");
      assert.deepEqual(hCl.missing, ["Zn"]);
    }
    const feO = matchReaction({ Fe: 1, O: 3 });
    assert.equal(feO.type, "partial");
    if (feO.type === "partial") {
      assert.equal(feO.reaction.id, "rust");
      assert.deepEqual(feO.missing, ["H"]);
    }
    const onlyNa = matchReaction({ Na: 3 });
    assert.equal(onlyNa.type, "partial");
    if (onlyNa.type === "partial") {
      assert.equal(onlyNa.reaction.id, "salt");
      assert.deepEqual(onlyNa.missing, ["Cl"]);
    }
    const onlyMg = matchReaction({ Mg: 2 });
    assert.equal(onlyMg.type, "partial");
    if (onlyMg.type === "partial") {
      assert.equal(onlyMg.reaction.id, "magnesium");
      assert.deepEqual(onlyMg.missing, ["O"]);
    }
    const onlyZn = matchReaction({ Zn: 1 });
    assert.equal(onlyZn.type, "partial");
    if (onlyZn.type === "partial") {
      assert.equal(onlyZn.reaction.id, "zinc-acid");
      assert.deepEqual(onlyZn.missing, ["H", "Cl"]);
    }
    const methanePartial = matchReaction({ C: 1, H: 4 });
    assert.equal(methanePartial.type, "partial");
    if (methanePartial.type === "partial") {
      assert.equal(methanePartial.reaction.id, "methane-combustion");
      assert.deepEqual(methanePartial.missing, ["O"]);
    }
  });

  it("đúng hướng nhiều phản ứng cùng lúc thì không đoán", () => {
    // Chỉ có O: đi đúng hướng nước, CO2 và gỉ cùng lúc → none, không gợi ý bừa.
    assert.equal(matchReaction({ O: 2 }).type, "none");
    // H×2: đi đúng hướng cả nước (thiếu O) lẫn kẽm + axit (thiếu Zn, Cl).
    assert.equal(matchReaction({ H: 2 }).type, "none");
  });
});
