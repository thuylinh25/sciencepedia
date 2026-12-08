#!/usr/bin/env python3
"""
Chia khối Z-Anatomy theo hệ (kiểm toán C1, 2026-12-08).

  python3 scripts/split-z-anatomy-chunk.py --bin <z-anatomy.bin.gz> \
      --manifest <z-anatomy.json> --out <dir>

Khối Z-Anatomy gốc là MỘT tệp 22,9 MB chứa 611 mảnh thuộc 8 hệ — trong đó
6 mảnh xương tai (0,46 MB) khiến khung mặc định (hệ xương) kéo cả 12 MB
(gzip) về. Script chia theo hệ (thần kinh chia nhỏ ở ~4,2 MB thô; ba hệ
nhỏ hô hấp/cảm giác/nội tiết dùng chung một khối), chép nguyên văn từng
byte hình học, tự kiểm sha256 từng mảnh, rồi ghi vào `--out`:
`z-anatomy-N.bin(.gz)` + `split-result.json` (mảng `chunks` và `parts` đã
viết lại chỉ số khối cục bộ để dán vào manifest).

Sau đó: đẩy các tệp lên R2 dưới thư mục
`human-atlas/supplements/z-anatomy-<dấu vân 10 ký tự>/` (cùng cách tính
dấu vân với `upload-human-atlas.ts`), rồi thay `chunk` bằng `chunks`
trong `src/lib/human-atlas/supplements/z-anatomy.json`. Chạy lại
`scripts/import-z-anatomy.ts` sẽ sinh manifest một khối như cũ — phải
chạy lại script này sau đó.
"""
import argparse, gzip, hashlib, json, os
from collections import defaultdict

MAX_RAW = 4_200_000
ORDER = ["skeletal", "nervous", "lymphatic", "venous", "muscular"]
REST = {"respiratory", "sensory", "endocrine"}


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
    ap.add_argument("--bin", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)

    manifest = json.load(open(args.manifest))
    src = gzip.decompress(open(args.bin, "rb").read())
    assert len(src) == manifest["chunk"]["bytes"]

    groups = defaultdict(list)
    for i, p in enumerate(manifest["parts"]):
        groups["__rest__" if p["system"] in REST else p["system"]].append(i)

    new_chunks = []
    for system in ORDER + ["__rest__"]:
        idxs = groups.get(system, [])
        if not idxs:
            continue
        bucket, size = [], 0
        for i in idxs:
            s = part_size(manifest["parts"][i])
            if bucket and size + s > MAX_RAW:
                new_chunks.append((system, bucket)); bucket, size = [], 0
            bucket.append(i); size += s
        if bucket:
            new_chunks.append((system, bucket))

    new_parts = [dict(p) for p in manifest["parts"]]
    chunk_meta = []
    for ci, (label, idxs) in enumerate(new_chunks):
        buf = bytearray()
        for i in idxs:
            pos, nor, idx = part_bytes(src, manifest["parts"][i])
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
        with open(os.path.join(args.out, f"z-anatomy-{ci}.bin"), "wb") as f: f.write(buf)
        with open(os.path.join(args.out, f"z-anatomy-{ci}.bin.gz"), "wb") as f: f.write(gz)
        chunk_meta.append({"file": f"z-anatomy-{ci}.bin", "bytes": len(buf), "gzipBytes": len(gz)})
        print(f"z-anatomy-{ci}.bin  {label:12s} {len(idxs):4d} mảnh  thô {len(buf)/1e6:5.2f} MB  gz {len(gz)/1e6:5.2f} MB")

    new_raw = [gzip.decompress(open(os.path.join(args.out, f"z-anatomy-{ci}.bin.gz"), "rb").read()) for ci in range(len(new_chunks))]
    for old, new in zip(manifest["parts"], new_parts):
        ob = part_bytes(src, old)
        nb = part_bytes(new_raw[new["chunk"]], new)
        assert all(hashlib.sha256(a).digest() == hashlib.sha256(b).digest() for a, b in zip(ob, nb)), old["id"]
        assert new["positions"] % 4 == 0 and new["normals"] % 2 == 0 and new["indices"] % 4 == 0, old["id"]
    json.dump({"chunks": chunk_meta, "parts": new_parts}, open(os.path.join(args.out, "split-result.json"), "w"))
    print(f"ĐÃ KIỂM: mọi mảnh khớp từng byte. Ghi {len(new_chunks)} khối + split-result.json vào {args.out}.")


if __name__ == "__main__":
    main()
