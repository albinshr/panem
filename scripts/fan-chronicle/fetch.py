"""Snapshot source revisions in an external cache; make no runtime API calls."""

import hashlib
import json
import os
from pathlib import Path
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError

BASE = "https://the-hunger-games-archives.fandom.com"
CACHE = Path(
    os.environ.get("PANEM_FAN_CACHE", Path.home() / ".cache" / "panem-fan-chronicle")
)


def ordinal(i):
    return str(i) + (
        "th" if 10 <= i % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(i % 10, "th")
    )


def query(titles, refresh=False):
    url = (
        BASE
        + "/api.php?"
        + urlencode(
            dict(
                action="query",
                format="json",
                formatversion=2,
                redirects=1,
                prop="revisions",
                rvslots="main",
                rvprop="ids|timestamp|content",
                titles="|".join(titles),
            )
        )
    )
    dest = CACHE / (hashlib.sha256(url.encode()).hexdigest() + ".json")
    if refresh or not dest.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        for attempt in range(4):
            time.sleep(1.2 * 2**attempt)
            try:
                with urlopen(
                    Request(
                        url,
                        headers={
                            "User-Agent": "PanemArchives/1.0 (offline fan chronology index)"
                        },
                    ),
                    timeout=45,
                ) as r:
                    result = json.load(r)
                if "query" not in result or "warnings" in result:
                    raise ValueError(str(result.get("error") or result.get("warnings")))
                dest.with_suffix(".tmp").write_text(json.dumps(result))
                dest.with_suffix(".tmp").replace(dest)
                break
            except HTTPError as e:
                if e.code not in (429, 502, 503, 504) or attempt == 3:
                    raise
                time.sleep(int(e.headers.get("Retry-After", "3")))
    return json.loads(dest.read_text())["query"]


def pages(refresh=False):
    titles = [
        "Main Page",
        "The List of Victors",
        "List of Victors",
        "The List of Tributes",
        "Category:Hunger Games",
    ] + [ordinal(i) + " Hunger Games" for i in range(1, 76)]
    result = {}
    for start in range(0, len(titles), 10):
        batch = titles[start : start + 10]
        response = query(batch, refresh)
        redirects = {v["from"]: v["to"] for v in response.get("redirects", [])}
        found = {p["title"]: p for p in response["pages"]}
        for title in batch:
            actual = title
            seen = set()
            while actual in redirects:
                if actual in seen:
                    raise ValueError(f"redirect cycle: {title}")
                seen.add(actual)
                actual = redirects[actual]
            result[title] = found[actual]
    return result


if __name__ == "__main__":
    pages()
