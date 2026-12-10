#!/usr/bin/env python3
"""
Türkiye Yüzyılı Maarif Modeli (tymm.meb.gov.tr) öğretim programlarındaki TÜM dersleri ve
öğrenme çıktılarını (kazanımları) Catalog seed JSON'una ekler.

Veri, tymm-mcp projesinin istemcisiyle (TymmClient) çekilir: ders listesi → her dersin sınıfları →
her sınıfın üniteleri/temaları → her ünitenin "Öğrenme Çıktıları" bölümü.

Çıktılar (src/Services/Catalog/Catalog.API/Seed/):
  meb-outcomes.json  Mevcut satırlar (Excel kaynaklı) korunur; TYMM'de olup dosyada olmayan kazanım
                     kodları eklenir. Biçim: [{ gradeCode, subjectCode, subjectName, unitName,
                     unitOrder, outcomeCode, outcomeDescription }, ...]
  meb-subjects.json  Öğretim programı olan tüm dersler (kazanımı ayrıştırılamayanlar dahil):
                     [{ code, name }, ...]

Seçmeli dersler belirli bir sınıfa bağlı olmadığından "ortaokul-secmeli" / "lise-secmeli" sınıf
kodlarıyla yazılır; Catalog bu kazanımları 5-8 / 9-12. sınıf sorgularına da dahil eder.

Kullanım:
  # tymm-mcp sanal ortamının python'u ile (httpx + bs4 orada kurulu):
  ~/.../tymm-mcp/.venv/bin/python tymm_kazanimlar.py --tymm-mcp ~/.../tymm-mcp [--cache raw.json]
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import sys
from collections import Counter, defaultdict
from difflib import SequenceMatcher

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SEED_DIR = os.path.join(REPO, "src", "Services", "Catalog", "Catalog.API", "Seed")
DEFAULT_OUT = os.path.join(SEED_DIR, "meb-outcomes.json")
DEFAULT_SUBJECTS_OUT = os.path.join(SEED_DIR, "meb-subjects.json")

# TYMM sinif_id → Catalog Grade.Code. Okul öncesi (1, 15, 16) TYMM'de yalnızca aylık/günlük plan
# örneği olarak duruyor (öğrenme çıktısı listesi değil); okul öncesi kazanımları Excel setinden gelir.
GRADE_BY_SINIF_ID = {
    2: "1", 3: "2", 4: "3", 5: "4", 6: "5", 7: "6", 8: "7", 9: "8",
    10: "hazirlik", 11: "9", 12: "10", 13: "11", 14: "12",
    17: "lise-secmeli", 18: "ortaokul-secmeli",
}

# TYMM ders slug'ı → (Catalog ders kodu, ders adı). Mevcut seed'deki kodlar/adlar korunur ki
# içeriklerde ad olarak saklanan dersler ve önceki kazanımlarla aynı derse bağlansın.
# Listede olmayan dersler adından otomatik kod alır (bkz. auto_subject).
SUBJECT_MAP = {
    "ilkokul-matematik-dersi": ("matematik", "Matematik"),
    "ortaokul-matematik-dersi": ("matematik", "Matematik"),
    "matematik-dersi": ("matematik", "Matematik"),
    "ilkokul-turkce-dersi": ("turkce", "Türkçe"),
    "ortaokul-turkce-dersi": ("turkce", "Türkçe"),
    "turk-dili-ve-edebiyati-dersi": ("turk-dili-edebiyat", "Türk Dili ve Edebiyatı"),
    "fen-bilimleri-dersi": ("fen", "Fen Bilimleri"),
    "hayat-bilgisi-dersi": ("hayat-bilgisi", "Hayat Bilgisi"),
    "sosyal-bilgiler-dersi": ("sosyal", "Sosyal Bilgiler"),
    "ingilizce-dersi-temel-egitim": ("ingilizce", "İngilizce"),
    "ingilizce-dersi-9-12": ("ingilizce", "İngilizce"),
    "ingilizce-dersi-hazirlik-12": ("ingilizce", "İngilizce"),
    "fizik-dersi": ("fizik", "Fizik"),
    "kimya-dersi": ("kimya", "Kimya"),
    "biyoloji-dersi": ("biyoloji", "Biyoloji"),
    "cografya-dersi": ("cografya", "Coğrafya"),
    "tarih-dersi": ("tarih", "Tarih"),
    "tc-inkilap-tarihi-ve-ataturkculuk-dersi": ("inkilap", "T.C. İnkılap Tarihi ve Atatürkçülük"),
    "tc-inkilap-tarihi-ve-ataturkculuk-dersi-2": ("inkilap", "T.C. İnkılap Tarihi ve Atatürkçülük"),
    "bilisim-teknolojileri-ve-yazilim-dersi": ("bilisim", "Bilişim Teknolojileri"),
    # Temel eğitim ve ortaöğretim programları farklı sınıflarda; tek derste birleşir.
    "beden-egitimi-ve-spor-temel-egitim": ("beden-egitimi-ve-spor", "Beden Eğitimi ve Spor"),
    "beden-egitimi-ve-spor-dersi": ("beden-egitimi-ve-spor", "Beden Eğitimi ve Spor"),
    "gorsel-sanatlar-dersi-temel-egitim": ("gorsel-sanatlar", "Görsel Sanatlar"),
    "gorsel-sanatlar-dersi": ("gorsel-sanatlar", "Görsel Sanatlar"),
    "muzik-dersi-temel-egitim": ("muzik", "Müzik"),
    "muzik-dersi": ("muzik", "Müzik"),
    "coklu-yabanci-dil-egitim-modeli-ingilizce": ("coklu-dil-ingilizce", "Çoklu Yabancı Dil Eğitim Modeli İngilizce"),
    "coklu-yabanci-dil-egitim-modeli-almanca": ("coklu-dil-almanca", "Çoklu Yabancı Dil Eğitim Modeli Almanca"),
    "insan-haklari-vatandaslik-ve-demokrasi-dersi": ("insan-haklari-vatandaslik-demokrasi", "İnsan Hakları, Vatandaşlık ve Demokrasi"),
    "sehrimiz-dersi": ("sehrimiz", "Şehrimiz"),
    "ritim-egitimi-ve-halk-oyunları-dersi": ("ritim-egitimi-ve-halk-oyunlari", "Ritim Eğitimi ve Halk Oyunları"),
}

SKIP_SLUGS = {"okul-oncesi"}

# Ana programla aynı kazanım kodlarını kullanan varyant programlar en sona alınır; kod çakışmasında
# ana programın (ve sınıfının) kaydı kalsın.
LOW_PRIORITY_SLUGS = {
    "coklu-yabanci-dil-egitim-modeli-ingilizce",  # İngilizce (temel eğitim) ile aynı ENG.x kodları
    "ingilizce-dersi-hazirlik-12",                # İngilizce 9-12 ile aynı ENG.x kodları
    "ortaokul-geleneksel-sanatlar-dersi",         # Görsel Sanatlar 1. sınıf ile aynı GS.1.1.x kodları
}

# Aynı ders+sınıfta mevcut (Excel kaynaklı) bir kazanımla bu oranda benzeşen açıklamalar yeni kazanım
# sayılmaz: TYMM'de bazı programlar yeniden numaralanmış (örn. FB.5.1.1.1 → FB.5.1.1).
SIMILARITY_THRESHOLD = 0.85

# Kademe kimliği → otomatik kod öneki (aynı adlı derslerin çakışmasını önler).
KADEME_CODE_PREFIX = {9: "spor-", 11: "muzik-okullari-"}

_TR_ASCII = str.maketrans("çğıöşüâîûÇĞIİÖŞÜÂÎÛ", "cgiosuaiuCGIIOSUAIU")
_TR_UPPER = str.maketrans("iıçğöşü", "İIÇĞÖŞÜ")


def slugify(text: str) -> str:
    text = text.translate(_TR_ASCII).lower()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def tr_upper(text: str) -> str:
    return text.translate(_TR_UPPER).upper()


def clean_name(ders_adi: str) -> str:
    name = re.sub(r"\s+Dersi\b", "", ders_adi).strip()
    name = name.replace("Ve ", "ve ").replace(" ,", ",")
    name = re.sub(r",(?=\S)", ", ", name)
    return re.sub(r"\s+", " ", name)


def auto_subject(slug: str, ders_adi: str, kademe: int | None) -> tuple[str, str]:
    name = clean_name(ders_adi)
    code = slugify(re.sub(r"^ortaokul-", "", slug).replace("-dersi", ""))
    code = re.sub(r"^muzik-okullari-", "", code)
    code = KADEME_CODE_PREFIX.get(kademe or 0, "") + code
    return code[:60], name[:120]


# ---------------------------------------------------------------------------
# Öğrenme çıktısı metni ayrıştırma
# ---------------------------------------------------------------------------

_UP = "A-ZÇĞİÖŞÜ"
_LOW = "a-zçğıöşüâîû"
# Kod: büyük harfli önek + noktalı/sayılı parçalar (örn. FİZ.9.1.1, MBU.MU.1.1.1, ENG.9.1.L1,
# DE.5.1.H1.1, KNN1.2.1, TKMT 1.1). Açıklama boşluk, tire ya da doğrudan büyük harfle başlar
# ("VİY.1.1.1.Çalgıları ..." gibi boşluksuz yazımlar).
OUTCOME_LINE = re.compile(
    rf"^(?P<code>[{_UP}][{_UP}]*(?:\.?[{_UP}0-9]+)*(?: \d+(?:\.\d+)+)?)\.?"
    rf"(?:\s*[–-]\s*|\s+|(?=[{_UP}][{_LOW}])|$)(?P<desc>.*)$"
)
SUB_ITEM = re.compile(rf"^[{_LOW}]{{1,2}}\)")
# Bazı sayfalarda çıktı, alt maddeleri ve sonraki çıktı tek satırda: "… a) … b) … OOED.1.4.2. …".
INLINE_SUB_ITEM = re.compile(rf"(?<=\S)\s+(?=[{_LOW}]{{1,2}}\)\s)")
# Boşluksuz yapışmış alt madde: "… düşünebilmea) Robotik sistemlerle …".
GLUED_SUB_ITEM = re.compile(rf"(?<=[{_LOW}]{{3}})(?=[{_LOW}]\)\s+[{_UP}])")
INLINE_CODE = re.compile(rf"(?<=\S)\s+(?=[{_UP}]{{2,}}(?:\.[{_UP}]+)*\.?\d+(?:\.[{_UP}0-9]+)+\.?\s+[{_UP}])")


def parse_outcomes(text: str | None) -> list[tuple[str, str]]:
    if not text:
        return []
    text = text.replace("**", "")
    text = INLINE_CODE.sub("\n", INLINE_SUB_ITEM.sub("\n", GLUED_SUB_ITEM.sub("\n", text)))
    lines = [re.sub(r"\s+", " ", ln).strip() for ln in text.splitlines()]
    lines = [ln for ln in lines if ln]
    found: list[tuple[str, str]] = []
    for i, line in enumerate(lines):
        if SUB_ITEM.match(line):
            continue
        m = OUTCOME_LINE.match(line)
        if not m:
            continue
        code = m.group("code").strip()
        if not re.search(r"\d", code) or len(code) < 3:
            continue
        desc = m.group("desc").strip()
        if not desc and i + 1 < len(lines):
            nxt = lines[i + 1]
            if not SUB_ITEM.match(nxt) and not (OUTCOME_LINE.match(nxt) and re.search(r"\d", OUTCOME_LINE.match(nxt).group("code"))):
                desc = nxt
        desc = desc.strip(" –-").strip()
        if not desc:
            continue
        found.append((code, desc))
    return found


def _prefix(code: str) -> str:
    return re.match(r"[^\d]*", code).group(0)


def _letters(prefix: str) -> str:
    return re.sub(r"[.\s]", "", prefix)


def normalize_codes(codes: list[str]) -> dict[str, str]:
    """Bir ders/sınıf sayfasındaki kaynak yazım hatalarını baskın kod önekine göre düzeltir.

    Aynı harflerden oluşan önekler en sık yazıma çekilir ('ENG5.7.L1' → 'ENG.5.7.L1',
    'TT 7.9.4' → 'TT.7.9.4', 'TD.2.3' → 'T.D.2.3'); baş harfi düşmüş önekler sayfadaki yaygın öneke
    tamamlanır ('TA.8.2.5' → 'İTA.8.2.5', 'NG.PREP.1' → 'ENG.PREP.1').
    """
    spellings: dict[str, Counter] = defaultdict(Counter)
    for c in codes:
        p = _prefix(c)
        spellings[_letters(p)][p] += 1
    # Eşitlikte noktayla biten yazım tercih edilir.
    canonical = {
        letters: max(cnt.items(), key=lambda kv: (kv[1], kv[0].endswith("."), len(kv[0])))[0]
        for letters, cnt in spellings.items()
    }
    common = {letters for letters, cnt in spellings.items() if sum(cnt.values()) >= 3}
    fixed = {}
    for c in codes:
        p = _prefix(c)
        letters = _letters(p)
        target = canonical[letters]
        if letters not in common and len(letters) >= 2:
            longer = [q for q in common if q != letters and q.endswith(letters)]
            if len(longer) == 1:
                target = canonical[longer[0]]
        if target != p:
            fixed[c] = target + c[len(p):]
    return fixed


def _norm_text(text: str) -> str:
    return re.sub(r"[^0-9a-zçğıöşüâîû ]+", "", text.lower().replace("İ", "i").replace("I", "ı")).strip()


def is_similar(desc: str, candidates: list[str]) -> bool:
    d = _norm_text(desc)
    for c in candidates:
        m = SequenceMatcher(None, d, c)
        if m.real_quick_ratio() >= SIMILARITY_THRESHOLD and m.quick_ratio() >= SIMILARITY_THRESHOLD \
                and m.ratio() >= SIMILARITY_THRESHOLD:
            return True
    return False


def unit_title(u: dict) -> str:
    title = (u.get("baslik") or u.get("liste_baslik") or "").strip()
    grup = (u.get("grup") or "").strip()
    if grup and re.search(r"düzey", grup, re.I) and grup.lower() not in title.lower():
        title = f"{grup} – {title}"
    return title[:200]


def strip_unit_prefix(name: str) -> str:
    """'2. Ünite: Kuvvet Ve Hareket' → 'KUVVET VE HAREKET' (mevcut Excel ünite adlarıyla eşleştirmek için)."""
    name = re.sub(r"^.*?(?:\d+\.\s*)?(?:Ünite|Tema|Öğrenme Alanı|Theme)\s*:?\s*", "", name, flags=re.I)
    return re.sub(r"\s+", " ", tr_upper(name)).strip()


# ---------------------------------------------------------------------------
# TYMM'den çekme
# ---------------------------------------------------------------------------


async def fetch_raw(tymm_src: str) -> list[dict]:
    sys.path.insert(0, os.path.join(tymm_src, "src"))
    from tymm_mcp.client import TymmClient, matches  # noqa: E402

    c = TymmClient()
    try:
        progs = await c.tum_programlar()

        async def program(p):
            d = await c.ders_sayfasi(p["url"])
            return [(p, s) for s in d["siniflar"] if s.get("sinif_id")]

        jobs = [j for js in await asyncio.gather(*(program(p) for p in progs)) for j in js]

        async def grade(p, s):
            u = await c.uniteler(p["url"], s["sinif_id"])
            units = []
            for order, x in enumerate(u["uniteler"], start=1):
                if not x["unite_id"]:
                    continue
                d = await c.unite_detay(p["url"], x["unite_id"])
                cikti = next((b["icerik"] for b in d["bolumler"] if matches("ogrenme ciktilari", b["baslik"])), None)
                units.append({"order": order, "unite_id": x["unite_id"], "liste_baslik": x["baslik"],
                              "grup": x["grup"], "baslik": d["baslik"], "cikti": cikti})
            return {"slug": p["url"], "ders_adi": p["dersAdi"], "kademe": p.get("kademe"),
                    "sinif_id": s["sinif_id"], "sinif_ad": s["ad"], "url": u["url"], "units": units}

        return await asyncio.gather(*(grade(p, s) for p, s in jobs))
    finally:
        await c.aclose()


# ---------------------------------------------------------------------------
# Dönüştürme + birleştirme
# ---------------------------------------------------------------------------


def build(raw: list[dict], existing: list[dict]) -> tuple[list[dict], list[dict], dict]:
    existing_codes = {r["outcomeCode"] for r in existing}
    # (subjectCode, gradeCode) → { NORMALIZE(ünite adı) → mevcut ünite adı }
    existing_units: dict[tuple[str, str], dict[str, str]] = defaultdict(dict)
    for r in existing:
        existing_units[(r["subjectCode"], r["gradeCode"])][tr_upper(r["unitName"]).strip()] = r["unitName"]
    existing_subject_names = {r["subjectCode"]: r["subjectName"] for r in existing}
    existing_descs: dict[tuple[str, str], list[str]] = defaultdict(list)
    for r in existing:
        existing_descs[(r["subjectCode"], r["gradeCode"])].append(_norm_text(r["outcomeDescription"]))

    subjects: dict[str, str] = {}
    added: list[dict] = []
    seen_codes = set(existing_codes)
    stats = Counter()
    collisions: list[tuple[str, str, str]] = []
    empty: list[str] = []

    def priority(r):
        return (r["slug"] in LOW_PRIORITY_SLUGS, r["slug"] not in SUBJECT_MAP, r["slug"], r["sinif_id"])

    for g in sorted(raw, key=priority):
        if g["slug"] in SKIP_SLUGS:
            continue
        grade_code = GRADE_BY_SINIF_ID.get(g["sinif_id"])
        if grade_code is None:
            continue
        code, name = SUBJECT_MAP.get(g["slug"]) or auto_subject(g["slug"], g["ders_adi"], g.get("kademe"))
        name = existing_subject_names.get(code, name)
        subjects.setdefault(code, name)

        parsed = [(u, parse_outcomes(u.get("cikti"))) for u in g["units"]]
        fixes = normalize_codes([oc for _, items in parsed for oc, _ in items])
        stats["code-fixed"] += len(fixes)
        prior = existing_descs.get((code, grade_code), [])
        parsed_any = False
        for u, items in parsed:
            title = unit_title(u)
            unit_name = existing_units.get((code, grade_code), {}).get(strip_unit_prefix(title), title)
            for oc, desc in items:
                oc = fixes.get(oc, oc)
                parsed_any = True
                stats["parsed"] += 1
                if oc not in seen_codes and prior and is_similar(desc, prior):
                    stats["skipped-similar"] += 1
                    seen_codes.add(oc)
                    continue
                if oc in seen_codes:
                    if oc not in existing_codes:
                        collisions.append((oc, g["slug"], g["sinif_ad"]))
                    stats["skipped-existing" if oc in existing_codes else "skipped-duplicate"] += 1
                    continue
                seen_codes.add(oc)
                added.append({
                    "gradeCode": grade_code,
                    "subjectCode": code,
                    "subjectName": name,
                    "unitName": unit_name,
                    "unitOrder": u["order"],
                    "outcomeCode": oc[:60],
                    "outcomeDescription": desc,
                })
        if not parsed_any:
            empty.append(f"{g['slug']} / {g['sinif_ad']}")

    stats["added"] = len(added)
    for r in existing:
        subjects.setdefault(r["subjectCode"], r["subjectName"])
    subject_list = [{"code": c, "name": n} for c, n in sorted(subjects.items(), key=lambda kv: kv[1])]
    return existing + added, subject_list, {"stats": stats, "collisions": collisions, "empty": empty}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tymm-mcp", default=os.environ.get("TYMM_MCP_DIR"),
                    help="tymm-mcp proje klasörü (src/tymm_mcp burada aranır)")
    ap.add_argument("--cache", help="Ham TYMM verisini bu dosyada sakla / varsa buradan oku")
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--subjects-out", default=DEFAULT_SUBJECTS_OUT)
    ap.add_argument("--base", default=DEFAULT_OUT,
                    help="Korunacak mevcut seed (varsayılan: --out ile aynı dosya)")
    args = ap.parse_args()

    if args.cache and os.path.exists(args.cache):
        raw = json.load(open(args.cache, encoding="utf-8"))
    else:
        if not args.tymm_mcp:
            sys.exit("--tymm-mcp (ya da TYMM_MCP_DIR) gerekli.")
        raw = asyncio.run(fetch_raw(args.tymm_mcp))
        if args.cache:
            json.dump(raw, open(args.cache, "w", encoding="utf-8"), ensure_ascii=False)

    existing = json.load(open(args.base, encoding="utf-8")) if os.path.exists(args.base) else []
    # Önceki TYMM çalıştırmalarının eklediği satırları at; yalnızca Excel kaynaklı taban kalsın.
    existing = [r for r in existing if not r.get("source")]
    rows, subjects, report = build(raw, existing)
    for r in rows[len(existing):]:
        r["source"] = "tymm"

    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)
        f.write("\n")
    with open(args.subjects_out, "w", encoding="utf-8") as f:
        json.dump(subjects, f, ensure_ascii=False, indent=1)
        f.write("\n")

    s = report["stats"]
    print(f"TYMM: {len(raw)} ders/sınıf sayfası, {s['parsed']} öğrenme çıktısı ayrıştırıldı.")
    print(f"  mevcut seed'de zaten olan kod: {s['skipped-existing']}, mevcut kazanıma benzeyen (yeniden numaralı): "
          f"{s['skipped-similar']}, TYMM içinde tekrar eden kod: {s['skipped-duplicate']}, düzeltilen kod yazımı: {s['code-fixed']}")
    print(f"  eklenen: {s['added']}  →  toplam satır: {len(rows)}, ders: {len(subjects)}")
    if report["empty"]:
        print("Kazanım ayrıştırılamayan sayfalar:")
        for e in report["empty"]:
            print("  -", e)
    by_subject = Counter((r["subjectCode"], r["gradeCode"]) for r in rows[len(existing):])
    print("Eklenen kazanımlar (ders, sınıf):")
    for (sc, gc), n in sorted(by_subject.items()):
        print(f"  {sc:45} {gc:18} {n}")


if __name__ == "__main__":
    main()
