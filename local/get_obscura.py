"""Download the Obscura binary into local/bin for the local mode (--job-url).

Obscura is a separate open-source project: https://github.com/h4ckf0r0day/obscura
Usage: python get_obscura.py
"""
import io
import os
import platform
import sys
import tarfile
import urllib.request
import zipfile
from pathlib import Path

RELEASES = "https://github.com/h4ckf0r0day/obscura/releases/latest/download/"
BIN_DIR = Path(__file__).resolve().parent / "bin"


def asset_name():
    system = platform.system()
    machine = platform.machine().lower()
    arm = machine in ("arm64", "aarch64")
    if system == "Windows":
        if machine not in ("amd64", "x86_64"):
            raise SystemExit("Obscura has no 32-bit Windows build. Use a 64-bit Windows machine.")
        return "obscura-x86_64-windows.zip", "zip"
    if system == "Linux":
        return ("obscura-aarch64-linux.tar.gz" if arm else "obscura-x86_64-linux.tar.gz"), "tar"
    if system == "Darwin":
        return ("obscura-aarch64-macos.tar.gz" if arm else "obscura-x86_64-macos.tar.gz"), "tar"
    raise SystemExit("Unsupported system: " + system)


def main():
    name, kind = asset_name()
    url = RELEASES + name
    print("Downloading", url)
    with urllib.request.urlopen(url, timeout=300) as r:
        data = r.read()
    BIN_DIR.mkdir(parents=True, exist_ok=True)
    # Extract only the binary files, never paths outside BIN_DIR.
    if kind == "zip":
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            for info in z.infolist():
                if info.is_dir():
                    continue
                target = (BIN_DIR / Path(info.filename).name).resolve()
                if target.parent != BIN_DIR:
                    continue
                with z.open(info) as src, open(target, "wb") as out:
                    out.write(src.read())
                print("Saved", target.name)
    else:
        with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as t:
            for member in t.getmembers():
                if not member.isfile():
                    continue
                target = (BIN_DIR / Path(member.name).name).resolve()
                if target.parent != BIN_DIR:
                    continue
                src = t.extractfile(member)
                with open(target, "wb") as out:
                    out.write(src.read())
                if target.name in ("obscura", "obscura-worker"):
                    os.chmod(target, 0o755)
                print("Saved", target.name)
    exe = BIN_DIR / ("obscura.exe" if os.name == "nt" else "obscura")
    if not exe.exists():
        raise SystemExit("Obscura binary not found in the archive. Check the Releases page.")
    print("Done:", exe)
    print("local/agent.py finds it automatically. Keep any DLLs in the same folder.")


if __name__ == "__main__":
    main()
