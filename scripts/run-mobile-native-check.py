"""Run the isolated native transport harness on an explicitly selected emulator."""

import argparse
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path


PACKAGE = "com.fitai.mobile.e2e"


def run_check(adb, serial, artifact, output):
    def command(*args):
        return subprocess.run(
            [str(adb), "-s", serial, *args], check=True,
            capture_output=True, timeout=90,
        ).stdout

    if not serial.startswith("emulator-"):
        raise ValueError("The local transport fixture requires an Android emulator")
    output.mkdir(parents=True, exist_ok=True)
    command("install", "-r", str(artifact.resolve()))
    command("shell", "am", "force-stop", PACKAGE)
    command("shell", "am", "start", "-W", "-n", f"{PACKAGE}/.MainActivity")
    deadline = time.monotonic() + 120
    while time.monotonic() < deadline:
        command("shell", "uiautomator", "dump", "/sdcard/fitai-native-check.xml")
        xml = command("shell", "cat", "/sdcard/fitai-native-check.xml")
        root = ET.fromstring(xml)
        status = next((node.get("content-desc") for node in root.iter("node")
                       if node.get("content-desc", "").startswith("native-smoke-")), "")
        if status in ("native-smoke-pass", "native-smoke-fail"):
            (output / "runtime.xml").write_bytes(xml)
            command("shell", "screencap", "-p", "/sdcard/fitai-native-check.png")
            command("pull", "/sdcard/fitai-native-check.png", str(output / "runtime.png"))
            messages = [node.get("text") for node in root.iter("node") if node.get("text")]
            if status == "native-smoke-fail":
                raise RuntimeError("Native check failed: " + " | ".join(messages))
            print("Native TLS/gRPC, bidi, cancellation, SecureStore and SQLite passed.")
            print("Synthetic transport fixture; production business acceptance remains separate.")
            return
        time.sleep(2)
    raise TimeoutError("Native harness did not finish within 120 seconds")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("artifact", type=Path)
    parser.add_argument("--adb", type=Path, required=True)
    parser.add_argument("--serial", required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    run_check(args.adb, args.serial, args.artifact, args.output)


if __name__ == "__main__":
    main()
