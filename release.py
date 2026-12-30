"""Build a deterministic offline release and retest an isolated extraction."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_STORED
from hashlib import sha256
from io import BytesIO
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
FILES = (
    "README.md", "README.en.md", "index.html", "verify.cjs", "release.py", ".gitattributes",
    "docs/preview.png", "docs/verification.md", "docs/verification.en.md",
    "examples/split.json", "examples/split.en.json",
    "examples/stored.gcode.3mf", "examples/deflate.gcode.3mf",
)


def build():
    bundle = BytesIO()
    with ZipFile(bundle, "w") as archive:
        for name in FILES:
            entry = ZipInfo("yujuan/" + name, (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, (ROOT / name).read_bytes(), ZIP_STORED)
    with TemporaryDirectory(prefix="yujuan-") as temp, ZipFile(bundle) as archive:
        if archive.testzip() is not None:
            raise ValueError("ZIP integrity failure")
        archive.extractall(temp)
        project = Path(temp) / "yujuan"
        for name in FILES:
            if (project / name).read_bytes() != (ROOT / name).read_bytes():
                raise ValueError("Byte mismatch: " + name)
        subprocess.run(["node", "verify.cjs"], cwd=project, check=True)
    return bundle.getvalue()


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent / "yujuan.zip"
    data = build()
    with target.open("xb") as output:
        output.write(data)
    print(sha256(data).hexdigest(), target.name)
