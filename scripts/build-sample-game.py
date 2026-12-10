#!/usr/bin/env python3
"""
samples/ornek-oyun/ -> src/Web/dijitalatolye-web-ng/public/ornekler/kesir-karsilastirma.zip

Yükleme ekranındaki "Örnek ZIP'i indir" bağlantısının sunduğu paketi üretir. Örnek oyunu
değiştirdikten sonra yeniden çalıştırın:

    python3 scripts/build-sample-game.py

Aynı girdiden her seferinde bayt bayt aynı ZIP çıkar (sabit tarih, sıralı girdiler), böylece
dosya gereksiz yere değişmiş görünmez. Paket, Content.API BundleValidator ve AI moderasyon
statik analizinin kurallarına göre de kontrol edilir; kurala uymayan dosya varsa ZIP yazılmaz.
"""
import json
import os
import sys
import zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SRC = os.path.join(ROOT, "samples", "ornek-oyun")
OUT = os.path.join(ROOT, "src", "Web", "dijitalatolye-web-ng", "public", "ornekler", "kesir-karsilastirma.zip")

# Content.API BundleValidator.AllowedExtensions ile aynı.
ALLOWED = {
    ".html", ".htm", ".css", ".js", ".mjs", ".map",
    ".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".ico",
    ".json", ".xml",
    ".mp3", ".mp4", ".webm", ".ogg", ".wav",
    ".woff", ".woff2", ".ttf", ".eot",
    ".txt", ".md",
}
# AIModeration HtmlJsStaticAnalyzer.CriticalJsPatterns: tek başına otomatik red.
CRITICAL = ["eval(", "Function(", "document.write", "document.cookie", "window.opener", "navigator.geolocation"]
FIXED_DATE = (2026, 1, 1, 0, 0, 0)


def main() -> int:
    files = []
    for dirpath, dirnames, filenames in os.walk(SRC):
        dirnames.sort()
        for name in sorted(filenames):
            if name.startswith("."):
                continue
            full = os.path.join(dirpath, name)
            files.append((os.path.relpath(full, SRC).replace(os.sep, "/"), full))

    errors = []
    names = {rel for rel, _ in files}
    manifest = json.load(open(os.path.join(SRC, "manifest.json"), encoding="utf-8"))
    for field in ("entry", "title", "version"):
        if not str(manifest.get(field, "")).strip():
            errors.append(f"manifest.{field} zorunlu")
    if manifest.get("entry") not in names:
        errors.append(f"manifest.entry ZIP içinde yok: {manifest.get('entry')}")
    for rel, full in files:
        ext = os.path.splitext(rel)[1].lower()
        if ext not in ALLOWED:
            errors.append(f"izin verilmeyen tür: {rel}")
        if ext in {".html", ".htm", ".js", ".mjs"}:
            text = open(full, encoding="utf-8").read()
            errors += [f"{rel}: '{p}' moderasyonda otomatik red sebebi" for p in CRITICAL if p in text]
    if errors:
        print("Örnek paket kurallara uymuyor:\n  " + "\n  ".join(errors), file=sys.stderr)
        return 1

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for rel, full in files:
            info = zipfile.ZipInfo(rel, date_time=FIXED_DATE)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            with open(full, "rb") as f:
                zf.writestr(info, f.read())
    print(f"yazildi: {os.path.relpath(OUT, ROOT)} ({len(files)} dosya, {os.path.getsize(OUT)} bayt)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
