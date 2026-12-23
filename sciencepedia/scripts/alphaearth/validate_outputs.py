#!/usr/bin/env python3
"""Validate the generated Earth Intelligence sample assets offline.

Checks manifest schema essentials, exact CC BY attribution, image
existence/dimensions, statistic ranges, asset checksums against
provenance.json, and the total asset size budget. Exits non-zero on any
failure. No network access.

Usage (from the sciencepedia app root):
    python3 scripts/alphaearth/validate_outputs.py
"""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

from PIL import Image

ATTRIBUTION = (
    "The AlphaEarth Foundations Satellite Embedding dataset is produced "
    "by Google and Google DeepMind."
)
MAX_TOTAL_BYTES = 5 * 1024 * 1024


def main() -> int:
    data_dir = (
        Path(__file__).resolve().parents[2]
        / "public" / "data" / "earth-intelligence"
    )
    if len(sys.argv) > 1:
        data_dir = Path(sys.argv[1])
    errors: list[str] = []

    manifest = json.loads((data_dir / "manifest.json").read_text(encoding="utf-8"))
    provenance = json.loads(
        (data_dir / "provenance.json").read_text(encoding="utf-8")
    )

    if manifest.get("attribution") != ATTRIBUTION:
        errors.append("manifest attribution is not the exact required text")
    if manifest.get("license") != "CC BY 4.0":
        errors.append("manifest license is not CC BY 4.0")
    for key in ("version", "generatedAt", "source", "method", "regions"):
        if key not in manifest:
            errors.append(f"manifest missing key: {key}")

    total_bytes = 0
    image_count = 0
    for region in manifest.get("regions", []):
        sizes = set()
        paths = [y["embeddingImage"] for y in region["years"]] + [
            c["changeImage"] for c in region["comparisons"]
        ]
        for rel in paths:
            if not rel.startswith("/data/earth-intelligence/"):
                errors.append(f"{region['id']}: unexpected image path {rel}")
            path = data_dir / Path(rel).name
            if not path.exists():
                errors.append(f"{region['id']}: missing image {path}")
                continue
            total_bytes += path.stat().st_size
            image_count += 1
            with Image.open(path) as img:
                sizes.add(img.size)
                # WebP drops the alpha channel when every pixel is opaque;
                # transparent NoData pixels still round-trip as RGBA.
                if img.mode not in ("RGB", "RGBA"):
                    errors.append(f"{path.name}: expected RGB/RGBA, got {img.mode}")
        if len(sizes) != 1:
            errors.append(f"{region['id']}: image dimensions differ: {sizes}")
        for comp in region["comparisons"]:
            if not -1.0 <= comp["meanCosine"] <= 1.0:
                errors.append(f"{region['id']}: meanCosine out of range")
            if not 0.0 <= comp["p90AngularDegrees"] <= 180.0:
                errors.append(f"{region['id']}: p90AngularDegrees out of range")
            if comp["validPixels"] <= 0:
                errors.append(f"{region['id']}: no valid comparison pixels")

    for asset in provenance.get("assets", []):
        path = data_dir / asset["file"]
        if not path.exists():
            errors.append(f"provenance asset missing on disk: {asset['file']}")
            continue
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if digest != asset["sha256"]:
            errors.append(f"{asset['file']}: sha256 mismatch with provenance")
        if path.stat().st_size != asset["bytes"]:
            errors.append(f"{asset['file']}: size mismatch with provenance")

    manifest_bytes = (data_dir / "manifest.json").stat().st_size
    provenance_bytes = (data_dir / "provenance.json").stat().st_size
    grand_total = total_bytes + manifest_bytes + provenance_bytes
    if grand_total > MAX_TOTAL_BYTES:
        errors.append(
            f"total assets {grand_total} bytes exceed {MAX_TOTAL_BYTES} budget"
        )

    print(f"regions: {len(manifest.get('regions', []))}")
    print(f"images: {image_count} ({total_bytes} bytes)")
    print(f"manifest.json: {manifest_bytes} bytes")
    print(f"provenance.json: {provenance_bytes} bytes")
    print(f"total: {grand_total} bytes (budget {MAX_TOTAL_BYTES})")
    if errors:
        print("VALIDATION FAILED:")
        for error in errors:
            print(f"  - {error}")
        return 1
    print("validation OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
