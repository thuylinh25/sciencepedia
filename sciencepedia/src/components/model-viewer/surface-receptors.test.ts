import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

import {
  buildSurfaceReceptors,
  sampleSurfaceMarkers,
} from "./surface-receptors";
import { cellTypeById } from "@/lib/cell/cell-types";

/**
 * Thụ thể lympho (Linh, 2026-12-17): dấu chữ Y gieo lên bề mặt thật
 * của vành bào tương. Test khoá hình học gieo mẫu trên cầu chuẩn —
 * điểm nằm trên bề mặt, pháp tuyến hướng ra ngoài, phân bố không tụm,
 * cùng seed cho cùng kết quả — và dữ liệu lympho khai đủ phần thụ thể
 * kèm công bố BCR/TCR trong presentationNote.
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

test("nhóm dấu dựng đủ instance cho mọi bộ phận chữ Y", () => {
  const samples = sampleSurfaceMarkers([sphereMesh(4)], new THREE.Vector3(), 12);
  const { group, material } = buildSurfaceReceptors(samples, "#f5b942");
  assert.equal(group.children.length, 5);
  for (const child of group.children) {
    assert.ok(child instanceof THREE.InstancedMesh);
    assert.equal(child.count, 12);
    assert.equal(child.material, material);
  }
});

test("dữ liệu lympho khai phần thụ thể + công bố BCR/TCR song ngữ", () => {
  const ly = cellTypeById("lymphocyte");
  assert.ok(ly);
  const receptors = ly.parts.find((p) => p.id === "receptors");
  assert.ok(receptors, "thiếu phần receptors");
  assert.equal(receptors.name.vi, "Thụ thể kháng nguyên");
  assert.equal(ly.surfaceMarkers?.hostPartId, "cytoplasm");
  assert.equal(ly.surfaceMarkers?.partId, "receptors");
  for (const lang of ["vi", "en"] as const) {
    const note = ly.presentationNote?.[lang] ?? "";
    assert.ok(note.includes("BCR") && note.includes("TCR"), lang);
    assert.ok(!note.includes("không được vẽ"), lang);
    assert.ok(!note.includes("not drawn"), lang);
  }
});
