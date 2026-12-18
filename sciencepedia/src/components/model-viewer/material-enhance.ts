import * as THREE from "three";

import { materialSanity } from "./presentation";

/**
 * Nâng cấp vật liệu GLB lúc nạp cho mọi mô hình Thế giới vi mô:
 * MeshStandardMaterial → MeshPhysicalMaterial với sheen/clearcoat nhẹ
 * (cảm giác màng ướt/xuyên sáng như cảnh Synapse) + kẹp
 * roughness/metalness về khoảng sinh học (xem `materialSanity`).
 *
 * Bất biến giữ diện mạo nguồn:
 * - Màu, emissive, mọi texture map, vertexColors, độ mờ/trong suốt,
 *   side, alphaTest… chép nguyên vẹn từng trường. KHÔNG dùng
 *   `physical.copy(standard)`: bản copy của MeshPhysicalMaterial đọc
 *   `source.sheenColor`/`clearcoatNormalScale` mà Standard không có
 *   nên sẽ ném lỗi — chép tay theo đúng danh sách trường của
 *   Material + MeshStandardMaterial (three 0.180).
 * - Vật liệu đã là Physical (GLB khai KHR clearcoat/sheen…) chỉ clone
 *   và kẹp nhẹ, giữ thông số tác giả đã khai.
 * - Vật liệu không phải Standard (Basic/Lambert…) chỉ clone nguyên
 *   trạng — không ép PBR lên thứ tác giả cố ý để phẳng.
 * - Texture dùng chung với cache loader: chỉ chỉnh anisotropy/mipmap
 *   (đợt nét 2026-12-17), không bao giờ dispose texture/geometry ở
 *   đây; vật liệu clone là của riêng lần mount này nên caller dispose
 *   khi gỡ cảnh.
 */

const TEXTURE_SLOTS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "emissiveMap",
  "aoMap",
  "bumpMap",
  "alphaMap",
  "lightMap",
  "displacementMap",
] as const;

function tuneTextures(
  material: THREE.MeshStandardMaterial,
  maxAnisotropy: number,
): void {
  for (const slot of TEXTURE_SLOTS) {
    const tex = material[slot];
    if (!tex) continue;
    tex.anisotropy = maxAnisotropy;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.needsUpdate = true;
  }
}

/** Chép nguyên vẹn trường Material + MeshStandardMaterial sang bản
 *  Physical mới (trường Physical giữ mặc định của constructor rồi
 *  được `applySanity` đặt lại). */
function toPhysical(
  source: THREE.MeshStandardMaterial,
): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial();
  // --- Material ---
  m.name = source.name;
  m.blending = source.blending;
  m.side = source.side;
  m.vertexColors = source.vertexColors;
  m.opacity = source.opacity;
  m.transparent = source.transparent;
  m.blendSrc = source.blendSrc;
  m.blendDst = source.blendDst;
  m.blendEquation = source.blendEquation;
  m.blendSrcAlpha = source.blendSrcAlpha;
  m.blendDstAlpha = source.blendDstAlpha;
  m.blendEquationAlpha = source.blendEquationAlpha;
  m.blendColor.copy(source.blendColor);
  m.blendAlpha = source.blendAlpha;
  m.depthFunc = source.depthFunc;
  m.depthTest = source.depthTest;
  m.depthWrite = source.depthWrite;
  m.stencilWriteMask = source.stencilWriteMask;
  m.stencilFunc = source.stencilFunc;
  m.stencilRef = source.stencilRef;
  m.stencilFuncMask = source.stencilFuncMask;
  m.stencilFail = source.stencilFail;
  m.stencilZFail = source.stencilZFail;
  m.stencilZPass = source.stencilZPass;
  m.stencilWrite = source.stencilWrite;
  m.clippingPlanes = source.clippingPlanes
    ? [...source.clippingPlanes]
    : null;
  m.clipIntersection = source.clipIntersection;
  m.clipShadows = source.clipShadows;
  m.shadowSide = source.shadowSide;
  m.colorWrite = source.colorWrite;
  m.precision = source.precision;
  m.polygonOffset = source.polygonOffset;
  m.polygonOffsetFactor = source.polygonOffsetFactor;
  m.polygonOffsetUnits = source.polygonOffsetUnits;
  m.dithering = source.dithering;
  m.alphaToCoverage = source.alphaToCoverage;
  m.premultipliedAlpha = source.premultipliedAlpha;
  m.visible = source.visible;
  m.toneMapped = source.toneMapped;
  m.alphaTest = source.alphaTest;
  m.flatShading = source.flatShading;
  m.userData = { ...source.userData };
  // --- MeshStandardMaterial ---
  m.color.copy(source.color);
  m.roughness = source.roughness;
  m.metalness = source.metalness;
  m.map = source.map;
  m.lightMap = source.lightMap;
  m.lightMapIntensity = source.lightMapIntensity;
  m.aoMap = source.aoMap;
  m.aoMapIntensity = source.aoMapIntensity;
  m.emissive.copy(source.emissive);
  m.emissiveMap = source.emissiveMap;
  m.emissiveIntensity = source.emissiveIntensity;
  m.bumpMap = source.bumpMap;
  m.bumpScale = source.bumpScale;
  m.normalMap = source.normalMap;
  m.normalMapType = source.normalMapType;
  m.normalScale.copy(source.normalScale);
  m.displacementMap = source.displacementMap;
  m.displacementScale = source.displacementScale;
  m.displacementBias = source.displacementBias;
  m.roughnessMap = source.roughnessMap;
  m.metalnessMap = source.metalnessMap;
  m.alphaMap = source.alphaMap;
  m.envMap = source.envMap;
  m.envMapRotation.copy(source.envMapRotation);
  m.envMapIntensity = source.envMapIntensity;
  m.wireframe = source.wireframe;
  m.wireframeLinewidth = source.wireframeLinewidth;
  m.wireframeLinecap = source.wireframeLinecap;
  m.wireframeLinejoin = source.wireframeLinejoin;
  return m;
}

function applySanity(material: THREE.MeshPhysicalMaterial): void {
  const sane = materialSanity({
    roughness: material.roughness,
    metalness: material.metalness,
    transparent: material.transparent,
    hasRoughnessMap: Boolean(material.roughnessMap),
    hasMetalnessMap: Boolean(material.metalnessMap),
    authoredClearcoat: material.clearcoat,
    authoredSheen: material.sheen,
  });
  material.roughness = sane.roughness;
  material.metalness = sane.metalness;
  material.envMapIntensity = sane.envMapIntensity;
  material.sheen = sane.sheen;
  material.sheenRoughness = sane.sheenRoughness;
  // Sheen nhuộm theo màu gốc làm sáng dần về trắng: viền vải/màng
  // cùng họ màu với bề mặt thay vì viền trắng xám chung chung. Vật
  // liệu vertex-color (màu gốc thường trắng) cho sheen trắng nhạt —
  // vẫn đúng vai trò viền sáng.
  if (material.sheenColor.getHex() === 0) {
    material.sheenColor.copy(material.color).lerp(new THREE.Color("#ffffff"), 0.35);
  }
  material.clearcoat = sane.clearcoat;
  material.clearcoatRoughness = sane.clearcoatRoughness;
}

/**
 * Một vật liệu → bản nâng cấp đã clone (không bao giờ sửa vật liệu
 * trong cache loader). Caller sở hữu bản trả về và dispose khi gỡ.
 */
export function enhanceMaterial(
  source: THREE.Material,
  maxAnisotropy: number,
): THREE.Material {
  if (source instanceof THREE.MeshPhysicalMaterial) {
    const clone = source.clone();
    applySanity(clone);
    tuneTextures(clone, maxAnisotropy);
    return clone;
  }
  if (source instanceof THREE.MeshStandardMaterial) {
    const physical = toPhysical(source);
    applySanity(physical);
    tuneTextures(physical, maxAnisotropy);
    return physical;
  }
  const clone = source.clone();
  const withMap = clone as THREE.MeshBasicMaterial;
  if (withMap.map) {
    withMap.map.anisotropy = maxAnisotropy;
    withMap.map.generateMipmaps = true;
    withMap.map.minFilter = THREE.LinearMipmapLinearFilter;
    withMap.map.needsUpdate = true;
  }
  return clone;
}

export type EnhancedMesh = {
  mesh: THREE.Mesh;
  /** Vật liệu mới đã gắn lên mesh (1 phần tử nếu không phải mảng). */
  materials: THREE.Material[];
};

/**
 * Nâng cấp mọi mesh trong cây mô hình (kể cả vật liệu mảng nhiều
 * primitive). Trả về danh sách vật liệu đã tạo để caller dispose khi
 * gỡ cảnh; `onMesh` cho phép trang chi tiết gắn thẻ phần/highlight
 * lên đúng các vật liệu mới.
 */
export function enhanceModelMaterials(
  root: THREE.Object3D,
  maxAnisotropy: number,
  onMesh?: (entry: EnhancedMesh) => void,
): THREE.Material[] {
  const created: THREE.Material[] = [];
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const source = obj.material as THREE.Material | THREE.Material[];
    const materials = (Array.isArray(source) ? source : [source]).map(
      (mat) => enhanceMaterial(mat, maxAnisotropy),
    );
    obj.material = Array.isArray(source) ? materials : materials[0];
    created.push(...materials);
    onMesh?.({ mesh: obj, materials });
  });
  return created;
}
