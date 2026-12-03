"""Keep local transport fixtures out of installable application variants."""

import argparse
import re
import shutil
import ssl
import subprocess
import zipfile
from pathlib import Path


PACKAGES = {
    "production": "com.fitai.mobile",
    "preview": "com.fitai.mobile.preview",
    "development": "com.fitai.mobile.development",
    "e2e": "com.fitai.mobile.e2e",
}
MARKERS = ("native-smoke-", "mobile-fixture@example.invalid", "native-grpc-fixture")
TEST_CA = b"FITAI local native test CA"


def inspect_isolation(artifact, variant, aapt):
    badging = subprocess.run(
        [str(aapt), "dump", "badging", str(artifact)],
        check=True, capture_output=True, text=True, encoding="utf-8",
    ).stdout
    package = re.search(r"^package: name='([^']+)'", badging, re.MULTILINE)
    if not package or package[1] != PACKAGES[variant]:
        raise ValueError(f"APK package does not match {variant}")
    with zipfile.ZipFile(artifact) as archive:
        bundle = archive.read("assets/index.android.bundle")
        markers = [marker for marker in MARKERS if any(
            marker.encode(encoding) in bundle for encoding in ("utf-8", "utf-16le")
        )]
        test_ca = any(
            TEST_CA in ssl.PEM_cert_to_DER_cert(archive.read(name).decode("ascii"))
            for name in archive.namelist() if name.startswith("res/") and name.endswith(".pem")
        )
    if variant == "e2e":
        if len(markers) != len(MARKERS) or not test_ca:
            raise ValueError("E2E APK is missing its isolated harness or local test CA")
    elif markers or test_ca:
        raise ValueError("Local transport fixture or test trust leaked into the application APK")
    return package[1]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("artifact", type=Path)
    parser.add_argument("--variant", choices=PACKAGES, required=True)
    parser.add_argument("--aapt", type=Path, default=shutil.which("aapt"))
    args = parser.parse_args()
    if not args.aapt:
        parser.error("Provide --aapt from the Android SDK build-tools directory")
    package = inspect_isolation(args.artifact, args.variant, args.aapt)
    print(f"Artifact isolation passed: {package} ({args.variant}).")


if __name__ == "__main__":
    main()
