"""Extract small, traceable facts. Never merge competing versions of a roster."""

import argparse
import html
import json
from collections import Counter, defaultdict
from pathlib import Path
import re
from urllib.parse import quote
from fetch import BASE, ordinal, pages
from provenance import (
    apply_curated_overlays,
    build_manifest,
    cache_identity,
    conflict_report,
    read_overlays,
    serialize_json,
)

SCRIPT_DIR = Path(__file__).resolve().parent
DEST = SCRIPT_DIR.parents[1] / "src/data/fan-chronicle"
OVERLAYS = SCRIPT_DIR / "overlays.json"
PROVENANCE = SCRIPT_DIR / "provenance.json"
CONFLICTS = SCRIPT_DIR / "import-conflicts.json"
HEAD = re.compile(r"^(={2,6})\s*(.+?)\s*\1[ \t]*$", re.M)
RANK = r"(?:placements?(?: (?:book|film))?|placing|rankings)"


def clean(s):
    s = re.sub(r"\[\[(?:[^\[\]|]+\|)?([^\[\]|]+)\]\]", r"\1", s)
    return " ".join(
        html.unescape(re.sub(r"'{2,}|<[^>]*>", "", s)).replace("†", "").split()
    )


def named(s):
    return bool(
        s
        and s.casefold()
        not in {"unknown", "unnamed", "tba", "n/a", "none", "tbd", "?", "-"}
        and re.fullmatch(r'[\wÀ-ž\s.\'"’“”\-]+', s)
        and any(c.isalpha() for c in s)
    )


def source_ref(page):
    rev = page["revisions"][0]
    title = page["title"]
    rev_id = rev["revid"]
    return dict(
        title=title,
        revisionId=rev_id,
        timestamp=rev["timestamp"],
        url=f"{BASE}/wiki/{quote(title.replace(' ', '_'), safe='')}?oldid={rev_id}",
    )


def param(s, key):
    m = re.search(r"\|" + key + r"\s*=\s*(.*?)(?=\|[\w’\' ]+\s*=|\}\})", s, re.S | re.I)
    return clean(m[1]) if m else ""


def cells(row):
    return [
        clean(x[1:]) for x in row.splitlines() if x.startswith(("!", "|")) and x != "|+"
    ]


def member(year, district, slot, name, age, placement=None):
    return dict(
        id=f"fan-g{year:03}-d{district:02}-{slot}",
        name=name,
        district=district,
        age=int(age) if age.isdecimal() else None,
        placement=placement,
    )


def roster_from(s, year):
    for table in re.finditer(r"^\{\|(.*?)^\|}", s, re.M | re.S):
        header, *rows = re.split(r"^\|-.*$", table[1], flags=re.M)
        labels = [h.lower() for h in cells(header)]
        slots = [
            i
            for i, c in enumerate(labels)
            if re.fullmatch(r"(male|female)(?: tributes?)?(?: [12])?", c)
        ]
        if (
            not slots
            or "district" not in labels
            or not all(
                i + 1 < len(labels) and labels[i + 1] in ("age", "ages") for i in slots
            )
        ):
            continue
        result = []
        for row in rows:
            vals = cells(row)
            d = re.fullmatch(r"(?:District\s*)?(\d+)", vals[0], re.I) if vals else None
            if not d:
                continue
            for slot, i in enumerate(slots, 1):
                if len(vals) > i + 1 and named(vals[i]):
                    result.append(member(year, int(d[1]), slot, vals[i], vals[i + 1]))
        return result
    return []


def headings(s):
    seen = Counter()
    matches = list(HEAD.finditer(s))
    out = []
    for i, m in enumerate(matches):
        title = clean(m[2])
        anchor = title.replace(" ", "_")
        seen[anchor] += 1
        anchor += ("_" + str(seen[anchor])) if seen[anchor] > 1 else ""
        depth = len(m[1])
        end = next((k.start() for k in matches[i + 1 :] if len(k[1]) <= depth), len(s))
        out.append((title, anchor, s[m.end() : end]))
    return out


def rank_names(body):
    ordered = 0
    group = None
    for raw in body.splitlines():
        line = clean(raw).lstrip("*# ")
        if not line:
            continue
        range_match = re.match(
            r"^(\d+)(?:st|nd|rd|th)\s*[-–]\s*(\d+)(?:st|nd|rd|th)\s*:\s*(.*)$",
            line,
            re.I,
        )
        exact = re.match(r"^(\d+)(?:st|nd|rd|th)\s*[:\-]\s*(.*)$", line, re.I)
        if range_match:
            group = tuple(sorted((int(range_match[1]), int(range_match[2]))))
            place = group
            label = range_match[3]
        elif exact:
            group = None
            place = (int(exact[1]),) * 2
            label = exact[2]
        elif raw.startswith("# ") and not group:
            ordered += 1
            place = (ordered,) * 2
            label = line
        elif group and raw.strip().startswith("*"):
            place = group
            label = line
        else:
            group = None
            continue
        # Unlike hyphenated names, unspaced cause-of-death delimiters introduce verbs.
        label = re.split(
            r"\s*\(|\s+-|[-–]\s|\s+–|-(?=(?:killed|slain|died|stabbed)\b)",
            label,
            flags=re.I,
        )[0].strip()
        for n in re.split(r"\s+&\s+", label):
            if named(n):
                yield place, n


def apply_ranks(people, ranks):
    # A short first name is safe only when unique. Do not fuzzy-match surname conflicts.
    candidates = defaultdict(set)
    claimed = defaultdict(set)
    for place, name in ranks:
        hits = [p for p in people if p["name"].casefold() == name.casefold()]
        if not hits:
            hits = [
                p
                for p in people
                if name.casefold() == p["name"].split()[0].casefold()
                or (
                    " " not in p["name"]
                    and p["name"].casefold() == name.split()[0].casefold()
                )
            ]
        if len(hits) == 1:
            ident = hits[0]["id"]
            candidates[ident].add(place)
            claimed[place].add(ident)
    for p in people:
        places = candidates[p["id"]]
        if len(places) == 1:
            lo, hi = next(iter(places))
            if lo != hi:
                p["placementRange"] = [lo, hi]
            elif len(claimed[(lo, hi)]) == 1 or lo == 1:
                p["placement"] = lo


def source_positions(heads):
    # Two editions explicitly present parallel book/film rankings. Only shared ranks
    # belong in a single-valued field; keep revision links for both alternatives.
    book = [
        b for t, _, b in heads if t.lower() in ("placements book", "the arena (book)")
    ]
    film = [
        b for t, _, b in heads if t.lower() in ("placements film", "the arena (film)")
    ]
    if book and film:
        return set(rank_names(book[0])) & set(rank_names(film[0]))
    return {
        r
        for heading, _, body in heads
        if re.fullmatch(RANK, heading, re.I)
        for r in rank_names(body)
    }


def links(heads, source):
    result = []
    for title, anchor, body in heads:
        h = title.lower()
        kind = None
        if re.fullmatch(RANK, h) or h in ("the arena (book)", "the arena (film)"):
            kind = "placements"
        elif "reaping" in h:
            kind = "reaping"
        elif h == "tributes":
            kind = "roster"
        elif h in ("victor", "victors"):
            kind = "victor"
        elif h in ("arena", "the arena"):
            kind = "arena"
        elif h in (
            "summary",
            "background",
            "aftermath",
            "the games",
            "during the games",
            "pre-games",
            "pre games",
            "the capitol",
            "events in chronological order",
            "day 1",
        ):
            kind = "narrative"
        # Empty headings are common on unfinished pages; do not link empty shells.
        if kind and re.search(
            r"[\w]{3,}",
            clean(
                re.sub(
                    r"^=+.*?=+\s*$|\[\[Category:[^\]]+\]\]|<[^>]+>",
                    "",
                    body,
                    flags=re.M,
                )
            ),
        ):
            result.append(
                dict(
                    title=title,
                    kind=kind,
                    url=source["url"] + "#" + quote(anchor, safe=""),
                )
            )
    return result


# Notes never silently carry across an edit to the underlying source.
def read_notes():
    notes = {}
    for path in sorted(Path(__file__).with_name("notes").glob("*.json")):
        for key, value in json.loads(path.read_text()).items():
            if key in notes or not key.isdecimal() or not 1 <= int(key) <= 75:
                raise ValueError(f"{path}: invalid/duplicate year {key}")
            if (
                set(value) != {"revisionId", "summary"}
                or not isinstance(value["revisionId"], int)
                or not isinstance(value["summary"], str)
                or not 0 < len(value["summary"].strip()) <= 600
            ):
                raise ValueError(f"{path}: invalid note {key}")
            notes[key] = value
    return notes


def parse(year, page, index_only=False):
    source = source_ref(page)
    s = page["revisions"][0]["slots"]["main"]["content"]
    title = ordinal(year) + " Hunger Games"
    if index_only:
        row = re.search(
            rf"^!\s*{year}\s*\n\|([^\n]+)\n!.*?\n\|\s*(\d+)\s*\n\|\s*(\d+)\s*\n",
            s,
            re.M,
        )
        if not row or not named(clean(row[1])):
            raise ValueError(f"Unrecognized index row {year}")
        name = clean(row[1])
        roster = [member(year, int(row[2]), 1, name, row[3], 1)]
        arena = None
        victors = [name]
        sections = []
        summary = "The wiki’s victor index names a winner for this edition. No written Games article was available in the checked revisions."
    else:
        heads = headings(s)
        roster = roster_from(s, year)
        v = param(s, "victor") or param(s, "row2").removeprefix("Victor: ").strip()
        victors = [n for n in v.split(" & ") if named(n)]
        # Exceptionally, these editions state names or arena only in prose. The
        # revision gate prevents transferring these readings to a different draft.
        rev = source["revisionId"]
        arena = param(s, "arena") or {
            9122: "Forested taiga",
            9074: "Bamboo forest",
        }.get(rev)
        if rev == 9632 and year == 44 and not roster:
            # Last paragraph: District 8 victor and his district partner Ella;
            # D1M is called Caleb. No complete field or ages are claimed.
            roster = [
                member(44, 1, 1, "Caleb", ""),
                member(44, 8, 1, "Brant Hale", ""),
                member(44, 8, 2, "Ella", ""),
            ]
        if rev == 9605 and year == 50:
            # Under the table the author identifies two replacements. Both extra
            # participants are individually named in both rankings (27th/50th).
            roster.extend(
                [
                    member(50, 12, 5, "Woodbine Chance", ""),
                    member(50, 12, 6, "Lou Lou", ""),
                ]
            )
        sections = links(heads, source)
        apply_ranks(roster, source_positions(heads) | {((1, 1), v) for v in victors})
        summary = None
    return dict(
        id=f"fan-game-{year:03}",
        year=year,
        title=title,
        source=source,
        coverage="victor-index" if index_only else "edition",
        arena=arena,
        victors=victors,
        roster=roster,
        sections=sections,
        summary=summary,
    )


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--refresh", action="store_true")
    cli.add_argument(
        "--replace-curated",
        action="store_true",
        help="write imported values instead of curated overlays for this run",
    )
    cli.add_argument(
        "--check", action="store_true", help="compare snapshot to files without writing"
    )
    args = cli.parse_args()
    fetched = pages(args.refresh)
    notes = read_notes()
    results = []
    cache_identities = {}
    for year in range(1, 76):
        edition = fetched[ordinal(year) + " Hunger Games"]
        index_only = (
            not edition.get("revisions")
            or not edition["revisions"][0]["slots"]["main"]["content"].strip()
        )
        source_page = fetched["List of Victors"] if index_only else edition
        rec = parse(year, source_page, index_only)
        cache_identities[rec["id"]] = cache_identity(source_page)
        results.append(rec)
    overlays = read_overlays(OVERLAYS)
    conflicts, curated_fields = apply_curated_overlays(
        results, notes, overlays, replace_curated=args.replace_curated
    )
    outputs = []
    for rec in results:
        outputs.append((DEST / f"{rec['year']:03}.json", serialize_json(rec)))
    outputs.extend(
        [
            (PROVENANCE, serialize_json(build_manifest(results, cache_identities, curated_fields))),
            (CONFLICTS, serialize_json(conflict_report(conflicts))),
        ]
    )
    for path, content in outputs:
        if args.check:
            if not path.exists() or path.read_text() != content:
                raise ValueError(f"{path} differs")
        else:
            path.write_text(content)
    print(
        f"{len(results)} editions; {sum(len(r['roster']) for r in results)} named roster entries."
    )
    if conflicts:
        print(f"{len(conflicts)} curated-field conflicts require review in {CONFLICTS}")


if __name__ == "__main__":
    main()
