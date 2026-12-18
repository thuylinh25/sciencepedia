import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

import {
  buildMarkerGroup,
  insetSamples,
  sampleMarkerGroup,
  sampleSurfaceMarkers,
  type SurfaceMarkerKind,
} from "./surface-receptors";
import { cellTypeById } from "@/lib/cell/cell-types";
import {
  LYMPHOCYTE_CD_TABLE,
  LYMPHOCYTE_MARKER_GROUPS,
  LYMPHOCYTE_MARKER_PARTS,
  LYMPHOCYTE_MODES,
} from "@/lib/cell/lymphocyte-modes";

/**
 * Dấu trình bày lympho B/T/NK (Linh duyệt mockup 2026-12-17): dấu
 * gieo lên bề mặt thật của vành bào tương, mỗi dòng một hình. Test
 * khoá hình học gieo mẫu trên cầu chuẩn — điểm nằm trên bề mặt, pháp
 * tuyến hướng ra ngoài, phân bố không tụm, cùng seed cho cùng kết
 * quả, hạt NK nằm trong vành, hai nhóm NK cắt hồ chung không chồng
 * điểm — hình học từng loại dấu, và dữ liệu lympho công bố đủ
 * BCR/TCR/CD56 song ngữ trong panel chế độ (khung cuối panel chỉ
 * còn dòng ghi công từ 2026-12-18).
 */

function sphereMesh(radius: number) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 48));
  mesh.updateWorldMatrix(true, false);
  return mesh;
}

test("gieo đủ số dấu, nằm trên bề mặt, pháp tuyến hướng ra ngoài", () => {
  const samples = sampleSurfaceMarkers(
    [sphereMesh(4)],
    new THREE.Vector3(0, 0, 0),
    90,
  );
  assert.equal(samples.length, 90);
  for (const s of samples) {
    assert.ok(
      Math.abs(s.position.length() - 4) < 0.05,
      `điểm lệch bề mặt: r=${s.position.length()}`,
    );
    const radial = s.position.clone().normalize();
    assert.ok(s.normal.dot(radial) > 0.9, "pháp tuyến phải hướng ra ngoài");
    assert.ok(s.scale >= 0.85 && s.scale <= 1.15);
  }
});

test("dấu phân bố đều, không tụm; cùng seed cho cùng phân bố", () => {
  const a = sampleSurfaceMarkers([sphereMesh(4)], new THREE.Vector3(), 90);
  const b = sampleSurfaceMarkers([sphereMesh(4)], new THREE.Vector3(), 90);
  assert.deepEqual(
    a.map((s) => s.position.toArray()),
    b.map((s) => s.position.toArray()),
  );
  let minDist = Infinity;
  for (let i = 0; i < a.length; i++) {
    for (let j = i + 1; j < a.length; j++) {
      minDist = Math.min(
        minDist,
        a[i].position.distanceTo(a[j].position),
      );
    }
  }
  // Cầu r=4, 90 dấu: khoảng cách trung bình ~1,5 — min phải cùng bậc.
  assert.ok(minDist > 0.7, `dấu tụm quá gần: min=${minDist}`);
});

test("seed khác cho phân bố khác (TCR không trùng vị trí BCR)", () => {
  const bcr = sampleSurfaceMarkers([sphereMesh(4)], new THREE.Vector3(), 90);
  const tcr = sampleSurfaceMarkers(
    [sphereMesh(4)],
    new THREE.Vector3(),
    90,
    20261218,
  );
  assert.notDeepEqual(
    bcr.map((s) => s.position.toArray()),
    tcr.map((s) => s.position.toArray()),
  );
});

test("mặt trong của vỏ không bị gieo dấu", () => {
  const outer = sphereMesh(4);
  const inner = new THREE.Mesh(new THREE.SphereGeometry(3.6, 64, 48));
  // Lật mặt trong như vỏ rỗng: pháp tuyến hướng vào tâm.
  inner.geometry.scale(-1, 1, 1);
  inner.updateWorldMatrix(true, false);
  const samples = sampleSurfaceMarkers(
    [outer, inner],
    new THREE.Vector3(),
    60,
  );
  assert.equal(samples.length, 60);
  for (const s of samples) {
    assert.ok(s.position.length() > 3.9, "dấu phải ở vỏ ngoài");
  }
});

test("hạt NK kéo vào trong vành: bán kính 0,80–0,86 bề mặt", () => {
  const center = new THREE.Vector3();
  const surface = sampleSurfaceMarkers([sphereMesh(4)], center, 70, 20261220);
  const granules = insetSamples(surface, center);
  assert.equal(granules.length, 70);
  for (const g of granules) {
    const r = g.position.length();
    assert.ok(r >= 4 * 0.79 && r <= 4 * 0.87, `hạt ngoài vành: r=${r}`);
    // Kể cả mép hạt (bán kính 0,13 × cỡ tối đa) vẫn trong bề mặt.
    assert.ok(r + 0.13 * g.scale < 4, `hạt lồi ra ngoài: r=${r}`);
  }
  // sampleMarkerGroup tự kéo hạt vào trong theo kind.
  const viaGroup = sampleMarkerGroup([sphereMesh(4)], center, {
    partId: "granules",
    kind: "granule",
    count: 70,
    color: "#F9A8D4",
    seed: 20261220,
  });
  assert.deepEqual(
    viaGroup.map((s) => s.position.toArray()),
    granules.map((s) => s.position.toArray()),
  );
});

test("kích hoạt/ức chế NK cắt hồ chung: 45+45, không chồng điểm, xác định", () => {
  const center = new THREE.Vector3();
  const mesh = sphereMesh(4);
  const groups = LYMPHOCYTE_MARKER_GROUPS.filter(
    (g) => g.partId === "nk-activating" || g.partId === "nk-inhibitory",
  );
  assert.equal(groups.length, 2);
  const cache = new Map();
  const [act, inh] = groups.map((g) =>
    sampleMarkerGroup([mesh], center, g, cache),
  );
  assert.equal(act.length, 45);
  assert.equal(inh.length, 45);
  const key = (s: { position: THREE.Vector3 }) =>
    s.position.toArray().join(",");
  const actKeys = new Set(act.map(key));
  for (const s of inh) {
    assert.ok(!actKeys.has(key(s)), "hai nhóm NK chồng điểm gieo");
  }
  // Gieo lại từ đầu cho cùng kết quả (seed cố định).
  const again = sampleMarkerGroup([sphereMesh(4)], center, groups[0]);
  assert.deepEqual(again.map(key), act.map(key));
});

test("mỗi loại dấu dựng đủ instance; TCR hai vật liệu (CD3 nhạt hơn)", () => {
  const samples = sampleSurfaceMarkers([sphereMesh(4)], new THREE.Vector3(), 12);
  const pieces: Record<SurfaceMarkerKind, number> = {
    bcr: 5, // thân + 2 nhánh + 2 nút đầu
    tcr: 4, // cuống + đầu + 2 chấm CD3
    "nk-activating": 2, // cuống + núm
    "nk-inhibitory": 2, // cuống + thanh ngang
    granule: 1, // cầu hạt
  };
  for (const [kind, count] of Object.entries(pieces) as [
    SurfaceMarkerKind,
    number,
  ][]) {
    const { group, materials } = buildMarkerGroup(samples, {
      kind,
      color: "#2DD4BF",
      secondaryColor: kind === "tcr" ? "#99F6E4" : undefined,
    });
    assert.equal(group.children.length, count, kind);
    for (const child of group.children) {
      assert.ok(child instanceof THREE.InstancedMesh, kind);
      assert.equal(child.count, 12, kind);
      assert.ok(materials.includes(child.material as THREE.MeshStandardMaterial), kind);
    }
    if (kind === "tcr") {
      assert.equal(materials.length, 2, "TCR phải có vật liệu CD3 riêng");
      assert.equal(
        materials[1].color.getHexString(),
        new THREE.Color("#99F6E4").getHexString(),
      );
      // Hai chấm CD3 dùng vật liệu phụ, cuống/đầu dùng vật liệu chính.
      const mats = group.children.map(
        (c) => (c as THREE.InstancedMesh).material,
      );
      assert.deepEqual(mats, [
        materials[0],
        materials[0],
        materials[1],
        materials[1],
      ]);
    } else {
      assert.equal(materials.length, 1, kind);
    }
  }
});

test("dữ liệu lympho: phần gốc + host dấu + công bố BCR/TCR/CD56 song ngữ", () => {
  const ly = cellTypeById("lymphocyte");
  assert.ok(ly);
  // Phần dấu khai ở lymphocyte-modes.ts; JSON chỉ còn phần thật của
  // mô hình gốc và phần chủ để gieo dấu.
  assert.deepEqual(
    ly.parts.map((p) => p.id),
    ["nucleus", "cytoplasm"],
  );
  assert.equal(ly.surfaceMarkers?.hostPartId, "cytoplasm");
  for (const lang of ["vi", "en"] as const) {
    const panel = [
      ...LYMPHOCYTE_CD_TABLE.flatMap((r) => [
        r.receptor[lang],
        r.cd[lang],
        r.job[lang],
      ]),
      ...LYMPHOCYTE_MARKER_PARTS.flatMap((p) => [
        p.name[lang],
        p.note[lang],
      ]),
      ...Object.values(LYMPHOCYTE_MODES).flatMap((m) => [
        m.name[lang],
        m.subtitle[lang],
        ...m.cdBadges.map((b) => b[lang]),
        m.body[lang],
        m.fact[lang],
        ...m.legend.map((l) => l.label[lang]),
      ]),
    ].join(" ");
    for (const term of ["BCR", "TCR", "CD19", "CD20", "CD3", "CD56"]) {
      assert.ok(panel.includes(term), `${lang} thiếu ${term}`);
    }
    assert.ok(!panel.includes("không được vẽ"), lang);
    assert.ok(!panel.includes("not drawn"), lang);
  }
});
