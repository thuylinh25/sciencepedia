#!/usr/bin/env python3
"""
Gom lại khối hình học BodyParts3D THEO HỆ (kiểm toán C1, 2026-12-08).

  python3 scripts/rechunk-human-atlas.py --source <dir> --out <dir>

`<dir>` nguồn chứa `atlas.json.gz` + `body-N.bin.gz` của bản đang phát
(tải từ R2, thư mục `human-atlas/<HUMAN_ATLAS_DATA_VERSION>/`). Đầu ra là
một thư mục models mới cho `scripts/upload-human-atlas.ts --source`.

Vì sao: 15 khối gốc là lát không gian trộn hệ — mảnh của hệ xương rải khắp
9 khối (~20 MB nén) nên khung mặc định (chỉ hệ xương) phải tải gần hết dữ
liệu mới hiện được. Sau khi gom, mỗi khối chứa đúng một hệ (hệ nhỏ dùng
chung một khối; hệ lớn chia nhỏ ở ~4,2 MB thô), và khung mặc định chỉ cần
~4,7 MB. Đây là phép BIẾN ĐỔI DỮ LIỆU thuần: từng byte vị trí/pháp
tuyến/chỉ số của mỗi mảnh được chép nguyên văn, và script tự kiểm tra
sha256 từng mảnh (bản cũ ↔ bản mới) trước khi kết luận — lệch một mảnh là
dừng. Thứ tự mảng `parts` giữ nguyên (các tệp views-* tra theo chỉ số).
"""
import argparse, gzip, hashlib, json, os
from collections import defaultdict

MAX_RAW = 4_200_000  # ~4,2 MB thô mỗi khối con (~2,3 MB gzip)
TINY = {"lymphatic", "endocrine", "urinary", "reproductive"}  # gộp chung một khối
ORDER = ["skeletal", "muscular", "arterial", "venous", "nervous", "digestive",
         "sensory", "respiratory", "integumentary", "connective", "cardiac"]


def part_bytes(buf, p):
    vc, ic = p["vertexCount"], p["indexCount"]
    return (
        buf[p["positions"]: p["positions"] + vc * 12],
        buf[p["normals"]:   p["normals"]   + vc * 6],
        buf[p["indices"]:   p["indices"]   + ic * 4],
    )


def part_size(p):
    return p["vertexCount"] * 18 + p["indexCount"] * 4


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", required=True)
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)

    atlas = json.loads(gzip.decompress(open(os.path.join(args.source, "atlas.json.gz"), "rb").read()))
    raw_chunks = []
    for c in atlas["chunks"]:
        name = c["gzip"].split("/")[-1]
        buf = gzip.decompress(open(os.path.join(args.source, name), "rb").read())
        assert len(buf) == c["bytes"], (name, len(buf), c["bytes"])
        raw_chunks.append(buf)
    print(f"{len(raw_chunks)} khối gốc, {sum(len(b) for b in raw_chunks)/1e6:.2f} MB thô")

    groups = defaultdict(list)
    for i, p in enumerate(atlas["parts"]):
        groups["__tiny__" if p["system"] in TINY else p["system"]].append(i)

    new_chunks = []
    for system in ORDER + ["__tiny__"]:
        idxs = groups.get(system, [])
        if not idxs:
            continue
        bucket, size = [], 0
        for i in idxs:
            s = part_size(atlas["parts"][i])
            if bucket and size + s > MAX_RAW:
                new_chunks.append((system, bucket)); bucket, size = [], 0
            bucket.append(i); size += s
        if bucket:
            new_chunks.append((system, bucket))
    print(f"bố cục mới: {len(new_chunks)} khối")

    new_parts = [dict(p) for p in atlas["parts"]]
    chunk_meta = []
    for ci, (label, idxs) in enumerate(new_chunks):
        buf = bytearray()
        for i in idxs:
            pos, nor, idx = part_bytes(raw_chunks[atlas["parts"][i]["chunk"]], atlas["parts"][i])
            np_ = dict(new_parts[i])
            np_["chunk"] = ci
            np_["positions"] = len(buf); buf += pos
            np_["normals"] = len(buf);   buf += nor
            # Quy ước đóng gói gốc: khối indices bắt đầu ở biên 4 byte
            # (đệm 0–2 byte 0 sau normals) — loader dựng Uint32Array
            # trực tiếp trên buffer, lệch biên sẽ ném RangeError.
            while len(buf) % 4:
                buf += b"\x00"
            np_["indices"] = len(buf);   buf += idx
            new_parts[i] = np_
        gz = gzip.compress(bytes(buf), compresslevel=9, mtime=0)
        with open(os.path.join(args.out, f"body-{ci}.bin"), "wb") as f: f.write(buf)
        with open(os.path.join(args.out, f"body-{ci}.bin.gz"), "wb") as f: f.write(gz)
        chunk_meta.append({
            "url": f"/models/body-{ci}.bin",
            "bytes": len(buf),
            "gzip": f"/models/body-{ci}.bin.gz",
            "gzipBytes": len(gz),
        })
        print(f"  body-{ci}: {label:15s} {len(idxs):4d} mảnh  thô {len(buf)/1e6:5.2f} MB  gz {len(gz)/1e6:5.2f} MB")

    new_atlas = dict(atlas)
    new_atlas["parts"] = new_parts
    new_atlas["chunks"] = chunk_meta
    with open(os.path.join(args.out, "atlas.json"), "w") as f:
        json.dump(new_atlas, f, separators=(",", ":"), ensure_ascii=False)

    new_raw = []
    for ci in range(len(new_chunks)):
        buf = gzip.decompress(open(os.path.join(args.out, f"body-{ci}.bin.gz"), "rb").read())
        assert len(buf) == chunk_meta[ci]["bytes"]
        new_raw.append(buf)
    for old, new in zip(atlas["parts"], new_parts):
        ob = part_bytes(raw_chunks[old["chunk"]], old)
        nb = part_bytes(new_raw[new["chunk"]], new)
        assert all(hashlib.sha256(a).digest() == hashlib.sha256(b).digest() for a, b in zip(ob, nb)), old["id"]
        assert new["positions"] % 4 == 0 and new["normals"] % 2 == 0 and new["indices"] % 4 == 0, old["id"]
    assert [p["id"] for p in new_parts] == [p["id"] for p in atlas["parts"]]
    assert new_atlas["triangles"] == atlas["triangles"]
    skel_gz = sum(chunk_meta[c]["gzipBytes"] for c, (label, _) in enumerate(new_chunks) if label == "skeletal")
    old_skel_gz = sum(atlas["chunks"][c]["gzipBytes"] for c in {p["chunk"] for p in atlas["parts"] if p["system"] == "skeletal"})
    print(f"ĐÃ KIỂM: mọi mảnh khớp từng byte. Hệ xương: {old_skel_gz/1e6:.2f} MB → {skel_gz/1e6:.2f} MB gzip.")


if __name__ == "__main__":
    main()
