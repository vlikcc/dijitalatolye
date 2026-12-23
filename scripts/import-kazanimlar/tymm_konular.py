#!/usr/bin/env python3
"""
TYMM (tymm.meb.gov.tr) öğretim programlarından sınıf → ders → tema/ünite → konu ağacını üretir.
Konular her ünitenin "İçerik Çerçevesi" bölümünden ayrıştırılır.

Çıktı: src/Services/Catalog/Catalog.API/Seed/tymm-curriculum.json
  [{ gradeCode, subjectCode, subjectName, themes: [{ name, topics: [...] }] }, ...]

Ders kodları/adları tymm_kazanimlar.py ile aynıdır (Catalog dersleriyle eşleşir).

Kullanım:
  ~/.../tymm-mcp/.venv/bin/python tymm_konular.py --tymm-mcp ~/.../tymm-mcp [--cache raw.json]
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import sys
from collections import Counter

from tymm_kazanimlar import (
    DEFAULT_OUT as OUTCOMES_FILE, DEFAULT_SUBJECTS_OUT, GRADE_BY_SINIF_ID, LOW_PRIORITY_SLUGS, SEED_DIR, SKIP_SLUGS, SUBJECT_MAP, auto_subject,
)

DEFAULT_OUT = os.path.join(SEED_DIR, "tymm-curriculum.json")
MAX_TOPIC = 200

_BULLET = re.compile(r"^(?:[•●▪◦·*–—-]|\d+[.)](?!\d)|[a-zçğıöşü]\))\s*")
_BOLD_LABEL = re.compile(r"^\*\*(?P<label>[^*]+?)\s*(?::\s*\*\*|\*\*\s*:)\s*(?P<rest>.*)$")
_SUB_THEMES = re.compile(
    r"(?:Sub-?\s?themes?|Sub-?\s?topics?|Unterthemen|Sous-thèmes)\s*(?::\s*\**|\**\s*:)\s*(?P<v>.+?)"
    r"(?=\n\s*\n|\n\s*\**\s*(?:Target|Vocabulary|Wortschatz|Vocabulaire)|$)", re.I | re.S)
_PREFIX = re.compile(r"^.*?(?:\d+\s*\.?\s*)?(?:Ünite(?:si)?|Tema(?:sı)?|Öğrenme Alanı|Theme|Thema)\s*(?:\d+)?\s*[:.–-]\s*", re.I)


def clean(text: str) -> str:
    text = re.sub(r"[\u200b\ufeff\xa0]", " ", text).replace("**", "").replace("''", "").replace("“", '"').replace("”", '"')
    text = re.sub(r"\s+", " ", text)
    return text.strip(" \t;,.:'\"*•-–").strip()


def split_top(text: str, sep: str) -> list[str]:
    """Parantez içindeki ayraçlara dokunmadan böler."""
    parts, depth, cur = [], 0, ""
    for ch in text:
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth = max(0, depth - 1)
        if ch == sep and depth == 0:
            parts.append(cur)
            cur = ""
        else:
            cur += ch
    return parts + [cur]


def split_commas(text: str) -> list[str]:
    parts = [clean(p) for p in split_top(text, ",")]
    parts = [p for p in parts if p]
    # "Öznel, Deneysel ve Teorik Olasılık İlişkisi" tek konudur: baştaki tek sözcük sonrakine bağlıdır.
    if len(parts) >= 2 and " " not in parts[-2] and re.match(r"^\S+ ve ", parts[-1]):
        parts[-2:] = [f"{parts[-2]}, {parts[-1]}"]
    return parts


def is_prose(line: str) -> bool:
    """Konu başlığı değil, açıklama cümlesi."""
    if line.count(",") >= 2 and not line.rstrip().endswith("."):
        return False  # virgülle ayrılmış uzun konu listesi
    return len(line) > MAX_TOPIC or (line.rstrip().endswith((".", "!", "?")) and len(line.split()) > 6)


def parse_topics(text: str | None) -> list[str]:
    if not text:
        return []
    m = _SUB_THEMES.search(text)
    if m:
        value = re.sub(r"\s+", " ", m.group("v"))
        topics = split_top(value, ";") if ";" in value else split_top(value, ",")
        return dedupe([clean(t) for t in topics])

    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    labelled = [_BOLD_LABEL.match(ln) for ln in lines]
    labels = [m for m in labelled if m]
    if len(labels) >= 2:
        return dedupe([clean(m.group("label")) for m in labels])
    if len(labels) == 1 and labels[0].group("rest"):
        return dedupe(split_commas(labels[0].group("rest")))

    prose_seen = any(is_prose(ln) for ln in lines)
    bullets = [ln for ln in lines if re.match(r"^\**\s*[•●▪◦]", ln)]
    if prose_seen and bullets:
        lines = bullets
    elif prose_seen:
        lines = [ln for ln in lines if not is_prose(ln)]
    items = [_BULLET.sub("", ln.replace("**", "").strip()) for ln in lines if not ln.replace("**", "").rstrip().endswith(":")]
    if len(items) == 1:
        return dedupe(split_commas(items[0]))
    return dedupe([clean(i) for i in items if not is_prose(i)])


def dedupe(items: list[str]) -> list[str]:
    seen, out = set(), []
    for i in items:
        key = i.casefold()
        if len(i) < 3 or len(i) > MAX_TOPIC or key in seen:
            continue
        seen.add(key)
        out.append(i[:1].translate(str.maketrans("iı", "İI")).upper() + i[1:] if i[:1] in "iı" and not i.isascii() else i[:1].upper() + i[1:])
    return out


def theme_name(u: dict, english: bool) -> str:
    title = re.sub(r"\s+", " ", (u.get("baslik") or u.get("liste_baslik") or "")).strip()
    name = _PREFIX.sub("", title, count=1).strip() or title
    if english:
        name = name.replace("ı", "i").replace("İ", "I")
    else:
        # TYMM listesi her sözcüğü büyütür: "Kuvvet Ve Hareket" → "Kuvvet ve Hareket".
        name = re.sub(r"(?<=\s)(Ve|İle|Veya|Ya Da)(?=\s)", lambda m: {"Ve": "ve", "İle": "ile", "Veya": "veya", "Ya Da": "ya da"}[m.group(1)], name)
    return name[:MAX_TOPIC]


async def fetch_raw(tymm_src: str) -> list[dict]:
    sys.path.insert(0, os.path.join(tymm_src, "src"))
    from tymm_mcp.client import TymmClient, matches  # noqa: E402

    c = TymmClient()
    try:
        progs = await c.tum_programlar()
        pages = await asyncio.gather(*(c.ders_sayfasi(p["url"]) for p in progs))
        jobs = [(p, s) for p, d in zip(progs, pages) for s in d["siniflar"] if s.get("sinif_id")]

        async def grade(p, s):
            units = []
            for x in (await c.uniteler(p["url"], s["sinif_id"]))["uniteler"]:
                if not x["unite_id"]:
                    continue
                d = await c.unite_detay(p["url"], x["unite_id"])
                cerceve = next((b["icerik"] for b in d["bolumler"] if matches("icerik cercevesi", b["baslik"])), None)
                units.append({"liste_baslik": x["baslik"], "baslik": d["baslik"], "cerceve": cerceve})
            return {"slug": p["url"], "ders_adi": p["dersAdi"], "kademe": p.get("kademe"),
                    "sinif_id": s["sinif_id"], "units": units}

        return await asyncio.gather(*(grade(p, s) for p, s in jobs))
    finally:
        await c.aclose()


def build(raw: list[dict], subject_names: dict[str, str]) -> list[dict]:
    out: dict[tuple[str, str], dict] = {}
    origin: dict[tuple[str, str], bool] = {}
    for g in sorted(raw, key=lambda r: (r["slug"] in LOW_PRIORITY_SLUGS, r["slug"] not in SUBJECT_MAP, r["slug"], r["sinif_id"])):
        grade = GRADE_BY_SINIF_ID.get(g["sinif_id"])
        if g["slug"] in SKIP_SLUGS or grade is None or grade == "hazirlik" or not g["units"]:
            continue
        code, name = SUBJECT_MAP.get(g["slug"]) or auto_subject(g["slug"], g["ders_adi"], g.get("kademe"))
        key = (grade, code)
        low = g["slug"] in LOW_PRIORITY_SLUGS
        if key in out and low and not origin[key]:
            continue  # ana program varken varyant programın temaları karıştırılmaz
        origin.setdefault(key, low)
        entry = out.setdefault(key, {"gradeCode": grade, "subjectCode": code,
                                     "subjectName": subject_names.get(code, name), "themes": []})
        themes = {t["name"].casefold(): t for t in entry["themes"]}
        for u in g["units"]:
            title = theme_name(u, "ingilizce" in g["slug"])
            topics = parse_topics(u.get("cerceve"))
            if title.casefold() in themes:
                t = themes[title.casefold()]
                t["topics"] = dedupe(t["topics"] + topics)
            else:
                t = {"name": title, "topics": topics}
                themes[title.casefold()] = t
                entry["themes"].append(t)
    order = {str(i): i for i in range(1, 13)} | {"ortaokul-secmeli": 13, "lise-secmeli": 14}
    return sorted(out.values(), key=lambda e: (order[e["gradeCode"]], e["subjectCode"]))


_UPPER_TO_LOWER = str.maketrans({"I": "ı", "İ": "i"})
_SMALL_WORDS = {"ve", "ile", "veya"}


def turkish_title(name: str) -> str:
    """'KUR’AN-I KERİM' → 'Kur’an-ı Kerim'"""
    words = []
    for i, w in enumerate(name.replace("'", "’").translate(_UPPER_TO_LOWER).lower().split()):
        if i and w in _SMALL_WORDS:
            words.append(w)
            continue
        parts = [w] if re.search(r"-[ıiuü]$", w) else w.split("-")
        words.append("-".join(("İ" if p[0] == "i" else p[0].upper()) + p[1:] for p in parts if p))
    return " ".join(words)


def add_missing_subjects(rows: list[dict], outcomes: list[dict], codes: tuple[str, ...]) -> None:
    """TYMM sitesinde programı olmayan derslerin ünitelerini kazanım tohumundan ekler (konu listesi olmadan)."""
    have = {(r["gradeCode"], r["subjectCode"]) for r in rows}
    added: dict[tuple[str, str], dict] = {}
    for o in sorted(outcomes, key=lambda o: o["unitOrder"]):
        key = (o["gradeCode"], o["subjectCode"])
        if o["subjectCode"] not in codes or key in have:
            continue
        entry = added.setdefault(key, {"gradeCode": key[0], "subjectCode": key[1],
                                       "subjectName": o["subjectName"], "themes": []})
        name = turkish_title(o["unitName"])
        if all(t["name"] != name for t in entry["themes"]):
            entry["themes"].append({"name": name, "topics": []})
    rows.extend(added[k] for k in sorted(added, key=lambda k: int(k[0])))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tymm-mcp", default=os.environ.get("TYMM_MCP_DIR"))
    ap.add_argument("--cache", help="Ham TYMM verisini bu dosyada sakla / varsa buradan oku")
    ap.add_argument("--out", default=DEFAULT_OUT)
    args = ap.parse_args()

    if args.cache and os.path.exists(args.cache):
        raw = json.load(open(args.cache, encoding="utf-8"))
    else:
        if not args.tymm_mcp:
            sys.exit("--tymm-mcp (ya da TYMM_MCP_DIR) gerekli.")
        raw = asyncio.run(fetch_raw(args.tymm_mcp))
        if args.cache:
            json.dump(raw, open(args.cache, "w", encoding="utf-8"), ensure_ascii=False)

    names = {s["code"]: s["name"] for s in json.load(open(DEFAULT_SUBJECTS_OUT, encoding="utf-8"))}
    rows = build(raw, names)
    add_missing_subjects(rows, json.load(open(OUTCOMES_FILE, encoding="utf-8")), ("din",))
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)
        f.write("\n")

    themes = [t for r in rows for t in r["themes"]]
    print(f"{len(rows)} sınıf/ders, {len(themes)} tema, {sum(len(t['topics']) for t in themes)} konu; "
          f"konusuz tema: {sum(not t['topics'] for t in themes)}")
    for (g, s), n in Counter((r["gradeCode"], r["subjectName"]) for r in rows for t in r["themes"] if not t["topics"]).items():
        print(f"  konusuz: {g} {s}: {n}")


if __name__ == "__main__":
    main()
