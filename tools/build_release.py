"""Build the distributable PWA and full-stack zip packages.

Usage: python tools/build_release.py
Outputs:
  dist/yunshi-pwa-<version>.zip        static PWA (contents of pwa/ at zip root)
  dist/yunshi-fullstack-<version>.zip  static PWA + API gateway + local server + docs/tests
"""
from pathlib import Path
import json
import zipfile

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]


def should_skip(relative: Path, excluded_prefixes) -> bool:
    parts = relative.as_posix()
    for prefix in excluded_prefixes:
        if parts == prefix or parts.startswith(prefix + "/"):
            return True
    return "__pycache__" in parts or parts.endswith(".pyc") or parts.endswith(".DS_Store")


def add_tree(archive: zipfile.ZipFile, source: Path, arc_prefix: str = "", excluded=()):
    for path in sorted(source.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(source)
        if should_skip(rel, excluded):
            continue
        arcname = f"{arc_prefix}/{rel.as_posix()}" if arc_prefix else rel.as_posix()
        archive.write(path, arcname, compress_type=zipfile.ZIP_DEFLATED)


def main():
    DIST.mkdir(exist_ok=True)

    pwa_zip = DIST / f"yunshi-pwa-{VERSION}.zip"
    with zipfile.ZipFile(pwa_zip, "w", zipfile.ZIP_DEFLATED) as archive:
        add_tree(archive, ROOT / "pwa")
        license_path = ROOT / "LICENSE"
        if license_path.exists():
            archive.write(license_path, "LICENSE", compress_type=zipfile.ZIP_DEFLATED)

    full_zip = DIST / f"yunshi-fullstack-{VERSION}.zip"
    with zipfile.ZipFile(full_zip, "w", zipfile.ZIP_DEFLATED) as archive:
        prefix = "yunshi-netease-pwa"
        for name in ("README.md", "CHANGELOG.md", "LICENSE", "package.json", "server.mjs", "start.bat", "start-mobile.bat", "allow-firewall.bat", "wrangler.toml", "wrangler.api.toml", ".gitignore"):
            path = ROOT / name
            if path.exists():
                archive.write(path, f"{prefix}/{name}", compress_type=zipfile.ZIP_DEFLATED)
        for directory, excluded in (
            ("pwa", ()),
            ("api", ()),
            ("tools", ()),
            ("tests", (".tmp", "screenshots")),
            ("docs", ()),
            ("deploy", ()),
        ):
            path = ROOT / directory
            if path.exists():
                add_tree(archive, path, f"{prefix}/{directory}", excluded=excluded)

    render_zip = DIST / f"yunshi-render-api-{VERSION}.zip"
    render_dir = ROOT / "deploy" / "render"
    if render_dir.exists():
        with zipfile.ZipFile(render_zip, "w", zipfile.ZIP_DEFLATED) as archive:
            add_tree(archive, render_dir)
        print(f"built {render_zip} ({render_zip.stat().st_size} bytes)")

    print(f"built {pwa_zip} ({pwa_zip.stat().st_size} bytes)")
    print(f"built {full_zip} ({full_zip.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
