import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

import { enhanceMaterial, enhanceModelMaterials } from "./material-enhance";

/**
 * Nâng cấp vật liệu GLB (nhóm A, 2026-12-18): Standard → Physical
 * giữ nguyên diện mạo nguồn (màu/vertex-color/độ mờ/map), chỉ cộng
 * sheen/clearcoat nhẹ + kẹp PBR; vật liệu cache không bị sửa.
 */

test("standard → physical giữ màu, vertexColors, độ mờ, side", () => {
  const source = new THREE.MeshStandardMaterial({
    color: "#c0392b",
    roughness: 0,
    metalness: 1,
    vertexColors: true,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
    emissive: "#221100",
    emissiveIntensity: 0.4,
  });
  const out = enhanceMaterial(source, 8);
  assert.ok(out instanceof THREE.MeshPhysicalMaterial);
  const physical = out as THREE.MeshPhysicalMaterial;
  assert.equal(physical.color.getHexString(), "c0392b");
  assert.equal(physical.vertexColors, true);
  assert.equal(physical.transparent, true);
  assert.equal(physical.opacity, 0.6);
  assert.equal(physical.side, THREE.DoubleSide);
  assert.equal(physical.emissive.getHexString(), "221100");
  assert.equal(physical.emissiveIntensity, 0.4);
  assert.equal(physical.roughness, 0.34);
  assert.equal(physical.metalness, 0.45);
  assert.ok(physical.sheen > 0 && physical.clearcoat > 0);
  assert.equal(physical.envMapIntensity, 0.7);
  // Nguồn trong cache không bị đụng.
  assert.equal(source.roughness, 0);
  assert.equal(source.metalness, 1);
});

test("vật liệu đã physical giữ clearcoat tác giả khai", () => {
  const source = new THREE.MeshPhysicalMaterial({
    color: "#3366aa",
    roughness: 0.5,
    clearcoat: 0.8,
    sheen: 0.9,
  });
  const out = enhanceMaterial(source, 4) as THREE.MeshPhysicalMaterial;
  assert.equal(out.clearcoat, 0.8);
  assert.equal(out.sheen, 0.9);
  assert.notEqual(out, source);
});

test("vật liệu basic giữ phẳng, chỉ clone", () => {
  const source = new THREE.MeshBasicMaterial({ color: "#00ff00" });
  const out = enhanceMaterial(source, 4);
  assert.ok(out instanceof THREE.MeshBasicMaterial);
  assert.ok(!(out instanceof THREE.MeshStandardMaterial));
  assert.notEqual(out, source);
});

test("cây mô hình: vật liệu đơn + mảng đều được thay, trả danh sách sở hữu", () => {
  const root = new THREE.Group();
  const single = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: "#111111" }),
  );
  const multi = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [
    new THREE.MeshStandardMaterial({ color: "#222222" }),
    new THREE.MeshBasicMaterial({ color: "#333333" }),
  ]);
  root.add(single, multi);
  const seen: string[] = [];
  const owned = enhanceModelMaterials(root, 4, ({ mesh, materials }) => {
    seen.push(`${mesh === single ? "single" : "multi"}:${materials.length}`);
  });
  assert.deepEqual(seen, ["single:1", "multi:2"]);
  assert.equal(owned.length, 3);
  assert.ok(single.material instanceof THREE.MeshPhysicalMaterial);
  assert.ok(Array.isArray(multi.material));
  assert.ok(
    (multi.material as THREE.Material[])[0] instanceof
      THREE.MeshPhysicalMaterial,
  );
});
