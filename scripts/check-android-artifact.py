"""Inspect APK native alignment without extracting shared libraries."""

import argparse
import hashlib
import json
import struct
import zipfile
from pathlib import Path


def load_alignments(data):
    if data[:4] != b"\x7fELF" or data[5] != 1:
        raise ValueError("Expected a little-endian ELF library")
    if data[4] == 2:
        offset = struct.unpack_from("<Q", data, 32)[0]
        entry_size, count = struct.unpack_from("<HH", data, 54)
        alignment_offset, alignment_type = 48, "<Q"
    elif data[4] == 1:
        offset = struct.unpack_from("<I", data, 28)[0]
        entry_size, count = struct.unpack_from("<HH", data, 42)
        alignment_offset, alignment_type = 28, "<I"
    else:
        raise ValueError("Unsupported ELF class")
    return [
        struct.unpack_from(alignment_type, data, offset + i * entry_size + alignment_offset)[0]
        for i in range(count)
        if struct.unpack_from("<I", data, offset + i * entry_size)[0] == 1
    ]


def inspect_apk(artifact):
    libraries = []
    with zipfile.ZipFile(artifact) as archive, artifact.open("rb") as raw:
        for info in archive.infolist():
            if not info.filename.startswith("lib/") or not info.filename.endswith(".so"):
                continue
            alignments = load_alignments(archive.read(info))
            if not alignments or any(value < 16384 for value in alignments):
                raise ValueError(f"ELF does not support 16 KB pages: {info.filename}")
            raw.seek(info.header_offset + 26)
            name_length, extra_length = struct.unpack("<HH", raw.read(4))
            data_offset = info.header_offset + 30 + name_length + extra_length
            if info.compress_type == zipfile.ZIP_STORED and data_offset % 16384:
                raise ValueError(f"Uncompressed library is not ZIP-aligned: {info.filename}")
            libraries.append({"path": info.filename, "bytes": info.file_size, "elfAlignment": min(alignments)})
    if not libraries:
        raise ValueError("No native libraries found in APK")
    with artifact.open("rb") as source:
        digest = hashlib.file_digest(source, "sha256").hexdigest()
    return {"artifact": artifact.name, "sha256": digest, "apkBytes": artifact.stat().st_size,
            "alignment16KB": True, "libraries": libraries,
            "sizeMeaning": "APK file size; not a Play device-specific download measurement"}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("artifact", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    report = inspect_apk(args.artifact)
    text = json.dumps(report, indent=2) + "\n"
    if args.output:
        args.output.write_text(text, encoding="utf-8")
    print(f"16 KB alignment passed for {len(report['libraries'])} libraries; APK {report['apkBytes']} bytes.")
    print("Play download size still requires a device-specific AAB measurement.")


if __name__ == "__main__":
    main()
