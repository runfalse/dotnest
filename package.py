"""Build the extension package using only Python's standard library."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parent
manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
files = [
    "manifest.json", "newtab.html", "style.css", "data.js", "newtab.js", "LICENSE",
    "actions.js", "workspace.js", "widgets.js", "scenes.js", "dotnest.css",
    "icons/dotnest.svg", "symbols.js", "library.js", "backdrop.js",
    "popup.html", "popup.css", "popup.js",
    "icons/icon16.png", "icons/icon32.png", "icons/icon48.png", "icons/icon128.png",
]
assert set(manifest["icons"].values()) <= set(files)
assert manifest["chrome_url_overrides"]["newtab"] in files
archive = root / "dist" / "dotnest.zip"
archive.parent.mkdir(exist_ok=True)
with ZipFile(archive, "w") as package:
    for name in files:
        entry = ZipInfo(name)
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        package.writestr(entry, (root / name).read_bytes(), compress_type=ZIP_DEFLATED)
with ZipFile(archive) as package:
    assert package.testzip() is None
    assert package.namelist() == files
print(archive, manifest["version"])
