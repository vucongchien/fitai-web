"""Regression checks for release artifact trust isolation."""

import importlib.util
import ssl
import tempfile
import unittest
import zipfile
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch


SPEC = importlib.util.spec_from_file_location(
    "mobile_release", Path(__file__).parents[2] / "scripts/check-mobile-release.py"
)
CHECK = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(CHECK)


class ArtifactIsolationTest(unittest.TestCase):
    def inspect(self, package, variant="preview", bundle=b"application", ca=False):
        with tempfile.TemporaryDirectory() as directory:
            artifact = Path(directory) / "app.apk"
            with zipfile.ZipFile(artifact, "w") as archive:
                archive.writestr("assets/index.android.bundle", bundle)
                if ca:
                    archive.writestr("res/obfuscated.pem", ssl.DER_cert_to_PEM_cert(CHECK.TEST_CA))
            with patch.object(CHECK.subprocess, "run", return_value=SimpleNamespace(
                stdout=f"package: name='{package}' versionCode='1'\n"
            )):
                return CHECK.inspect_isolation(artifact, variant, "aapt")

    def test_preview_has_no_local_fixture(self):
        self.assertEqual(self.inspect("com.fitai.mobile.preview"), "com.fitai.mobile.preview")

    def test_package_mismatch_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "package"):
            self.inspect("com.fitai.mobile.e2e")

    def test_fixture_code_is_rejected_in_preview(self):
        for encoding in ("utf-8", "utf-16le"):
            with self.subTest(encoding=encoding), self.assertRaisesRegex(ValueError, "leaked"):
                self.inspect("com.fitai.mobile.preview", bundle=CHECK.MARKERS[0].encode(encoding))

    def test_obfuscated_test_ca_is_rejected_in_preview(self):
        with self.assertRaisesRegex(ValueError, "leaked"):
            self.inspect("com.fitai.mobile.preview", ca=True)

    def test_e2e_requires_both_harness_and_ca(self):
        with self.assertRaisesRegex(ValueError, "missing"):
            self.inspect("com.fitai.mobile.e2e", variant="e2e")
        self.assertEqual(self.inspect("com.fitai.mobile.e2e", variant="e2e", ca=True,
                                      bundle="|".join(CHECK.MARKERS).encode()), "com.fitai.mobile.e2e")


if __name__ == "__main__":
    unittest.main()
