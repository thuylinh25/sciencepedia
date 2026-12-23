#!/usr/bin/env python3
"""Offline unit tests for the AlphaEarth sample pipeline.

Run from the sciencepedia app root:
    python3 -m unittest discover -s scripts/alphaearth -p 'test_*.py'
No network access is required.
"""

import json
import struct
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))

import build_sample as bs  # noqa: E402


class DequantizeTest(unittest.TestCase):
    def test_known_values(self):
        raw = np.array([0, 127, -127, 64, -64, 1, -1], dtype=np.int8)
        out = bs.dequantize(raw)
        expected = np.array(
            [0.0, (127 / 127.5) ** 2, -((127 / 127.5) ** 2),
             (64 / 127.5) ** 2, -((64 / 127.5) ** 2),
             (1 / 127.5) ** 2, -((1 / 127.5) ** 2)],
            dtype=np.float32,
        )
        np.testing.assert_allclose(out, expected, rtol=1e-6)

    def test_nodata_maps_to_zero_and_is_masked(self):
        raw = np.full((2, 2, bs.BANDS), 10, dtype=np.int8)
        raw[0, 0, :] = bs.NODATA
        self.assertTrue(np.all(bs.dequantize(raw)[0, 0] == 0.0))
        valid = bs.valid_mask(raw)
        self.assertFalse(valid[0, 0])
        self.assertTrue(valid[1, 1])
        self.assertEqual(bs.nodata_violations(raw), 0)

    def test_partial_nodata_is_a_violation_and_invalid(self):
        raw = np.full((1, 1, bs.BANDS), 10, dtype=np.int8)
        raw[0, 0, 0] = bs.NODATA
        self.assertEqual(bs.nodata_violations(raw), 1)
        self.assertFalse(bs.valid_mask(raw)[0, 0])


class PaletteTest(unittest.TestCase):
    def test_fixed_indigo_teal_amber_palette(self):
        t = np.array(
            [[0.0, 0.0, 0.0], [1.0, 0.0, 1.0], [0.0, 1.0, 0.0]],
            dtype=np.float64,
        )
        rgb = bs.pca_palette_rgb(t)
        # Low pooled scores stay near-black indigo; high PC1+PC3 reads blue;
        # high PC2 moves toward amber/teal rather than saturated magenta.
        self.assertTrue(np.all(rgb[0] <= 2))
        self.assertGreater(int(rgb[1, 2]), int(rgb[1, 0]) + 100)
        self.assertGreater(int(rgb[2, 0]), 140)
        self.assertGreater(int(rgb[2, 1]), 180)


class CosineTest(unittest.TestCase):
    def test_identical_and_orthogonal(self):
        a = np.zeros((1, 2, bs.BANDS), dtype=np.float32)
        b = np.zeros((1, 2, bs.BANDS), dtype=np.float32)
        a[0, 0, 0] = 1.0
        b[0, 0, 0] = 1.0          # identical -> cos 1, angle 0
        a[0, 1, 0] = 1.0
        b[0, 1, 1] = 1.0          # orthogonal -> cos 0, angle 90
        cos, angle = bs.cosine_and_angle(a, b)
        np.testing.assert_allclose(cos[0], [1.0, 0.0], atol=1e-6)
        np.testing.assert_allclose(angle[0], [0.0, 90.0], atol=1e-4)

    def test_scale_invariance(self):
        rng = np.random.default_rng(7)
        a = rng.normal(size=(4, 4, bs.BANDS)).astype(np.float32)
        cos, angle = bs.cosine_and_angle(a, a * 3.5)
        np.testing.assert_allclose(cos, 1.0, atol=1e-5)
        # arccos is ill-conditioned near cos=1 in float32; allow ~0.05 deg.
        np.testing.assert_allclose(angle, 0.0, atol=0.05)


class AggregateTest(unittest.TestCase):
    def test_sum_then_renormalize(self):
        # 2x2 block of unit vectors; the aggregate must be the unit vector
        # in the direction of their sum, not the mean of raw int8 values.
        vectors = np.zeros((2, 2, bs.BANDS), dtype=np.float32)
        vectors[0, 0, 0] = 1.0
        vectors[0, 1, 0] = 1.0
        vectors[1, 0, 1] = 1.0
        vectors[1, 1, 1] = 1.0
        valid = np.ones((2, 2), dtype=bool)
        agg, agg_valid = bs.aggregate_blocks(vectors, valid, 2)
        self.assertTrue(agg_valid[0, 0])
        np.testing.assert_allclose(np.linalg.norm(agg[0, 0]), 1.0, atol=1e-6)
        np.testing.assert_allclose(
            agg[0, 0, :2], [np.sqrt(0.5), np.sqrt(0.5)], atol=1e-6
        )

    def test_block_with_any_invalid_pixel_is_invalid(self):
        vectors = np.ones((2, 2, bs.BANDS), dtype=np.float32)
        valid = np.array([[True, True], [True, False]])
        _, agg_valid = bs.aggregate_blocks(vectors, valid, 2)
        self.assertFalse(agg_valid[0, 0])


class UtmTest(unittest.TestCase):
    def test_roundtrip_vietnam(self):
        for lon, lat, zone in [
            (105.8542, 21.0285, 48),   # Hanoi
            (106.6297, 10.8231, 48),   # Ho Chi Minh City
            (108.4583, 11.9404, 49),   # Da Lat
        ]:
            x, y = bs.lonlat_to_utm(lon, lat, zone)
            lon2, lat2 = bs.utm_to_lonlat(x, y, zone)
            self.assertAlmostEqual(lon, lon2, places=6)
            self.assertAlmostEqual(lat, lat2, places=6)

    def test_central_meridian(self):
        x, _ = bs.lonlat_to_utm(105.0, 21.0, 48)
        self.assertAlmostEqual(x, 500_000.0, places=3)


def _synthetic_bigtiff() -> bytes:
    """Smallest BigTIFF exercising inline + out-of-line tag values."""
    # Header 16 bytes, IFD at 16: count(8) + 2 entries(40) + next(8) = 72.
    # Out-of-line double array placed at offset 88.
    buf = bytearray(88 + 16)
    buf[0:2] = b"II"
    struct.pack_into("<H", buf, 2, 43)
    struct.pack_into("<H", buf, 4, 8)
    struct.pack_into("<Q", buf, 8, 16)
    struct.pack_into("<Q", buf, 16, 2)  # two entries
    # Entry 0: ImageWidth (256), SHORT, count 1, inline value 8192.
    struct.pack_into("<HHQ", buf, 24, 256, 3, 1)
    struct.pack_into("<Q", buf, 36, 8192)
    # Entry 1: ModelTransformation (34264), DOUBLE, count 2, offset 88.
    struct.pack_into("<HHQ", buf, 44, 34264, 12, 2)
    struct.pack_into("<Q", buf, 56, 88)
    struct.pack_into("<Q", buf, 64, 0)  # no next IFD
    struct.pack_into("<dd", buf, 88, 10.0, 500000.0)
    return bytes(buf)


class BigTiffTest(unittest.TestCase):
    def test_parse_synthetic_header(self):
        ifds = bs.parse_bigtiff_header(_synthetic_bigtiff())
        self.assertEqual(len(ifds), 1)
        self.assertEqual(int(ifds[0][256][0]), 8192)
        np.testing.assert_allclose(ifds[0][34264], [10.0, 500000.0])

    def test_truncated_header_raises(self):
        with self.assertRaises(bs.TruncatedHeader):
            bs.parse_bigtiff_header(_synthetic_bigtiff()[:80])

    def test_rejects_non_bigtiff(self):
        with self.assertRaises(ValueError):
            bs.parse_bigtiff_header(b"MM\x00*\x00\x00\x00\x08" + b"\0" * 8)


class ManifestContractTest(unittest.TestCase):
    """Validate the committed sample outputs, if present."""

    @classmethod
    def setUpClass(cls):
        cls.data_dir = (
            Path(__file__).resolve().parents[2]
            / "public" / "data" / "earth-intelligence"
        )
        cls.manifest_path = cls.data_dir / "manifest.json"
        if not cls.manifest_path.exists():
            raise unittest.SkipTest("manifest.json not generated yet")
        cls.manifest = json.loads(cls.manifest_path.read_text(encoding="utf-8"))

    def test_attribution_exact(self):
        self.assertEqual(
            self.manifest["attribution"],
            "The AlphaEarth Foundations Satellite Embedding dataset is "
            "produced by Google and Google DeepMind.",
        )
        self.assertEqual(self.manifest["license"], "CC BY 4.0")

    def test_regions_years_comparisons(self):
        from PIL import Image

        self.assertGreaterEqual(len(self.manifest["regions"]), 5)
        for region in self.manifest["regions"]:
            self.assertEqual(len(region["center"]), 2)
            self.assertEqual(len(region["boundsWgs84"]), 4)
            west, south, east, north = region["boundsWgs84"]
            self.assertLess(west, east)
            self.assertLess(south, north)
            sizes = set()
            for year in region["years"]:
                self.assertTrue(2017 <= year["year"] <= 2025)
                self.assertGreaterEqual(year["validFraction"], 0.0)
                self.assertLessEqual(year["validFraction"], 1.0)
                self.assertTrue(year["sourceObjects"])
                for obj in year["sourceObjects"]:
                    self.assertTrue(
                        obj.startswith("gs://alphaearth_foundations/"), obj
                    )
                path = self.data_dir / Path(year["embeddingImage"]).name
                self.assertTrue(path.exists(), str(path))
                with Image.open(path) as img:
                    sizes.add(img.size)
            for comp in region["comparisons"]:
                self.assertLess(comp["fromYear"], comp["toYear"])
                self.assertGreaterEqual(comp["meanCosine"], -1.0)
                self.assertLessEqual(comp["meanCosine"], 1.0)
                self.assertGreaterEqual(comp["meanAngularDegrees"], 0.0)
                self.assertLessEqual(comp["meanAngularDegrees"], 180.0)
                self.assertGreater(comp["validPixels"], 0)
                path = self.data_dir / Path(comp["changeImage"]).name
                self.assertTrue(path.exists(), str(path))
                with Image.open(path) as img:
                    sizes.add(img.size)
            # Same extent/dimensions for every image of a region.
            self.assertEqual(len(sizes), 1, f"{region['id']}: {sizes}")


if __name__ == "__main__":
    unittest.main()
