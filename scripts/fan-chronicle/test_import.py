"""Offline parser regression tests; fixtures below are synthetic, not wiki prose."""

import unittest
from import_chronicle import (
    apply_ranks,
    headings,
    links,
    parse,
    rank_names,
    roster_from,
    source_positions,
)


def fixture(text, title="1st Hunger Games"):
    return {
        "title": title,
        "revisions": [
            {
                "revid": 123,
                "timestamp": "2025-01-01T00:00:00Z",
                "slots": {"main": {"content": text}},
            }
        ],
    }


class ChronicleTests(unittest.TestCase):
    def test_roster_columns_and_nonparticipants(self):
        source = (
            """{| class="article-table"
!"""
            + "'''District'''"
            + """
!Male Tribute 1
!Age
!Female Tribute 1
!Age
!Male Tribute 2
!Age
!Female Tribute 2
!Age
!Mentors
|-
!District 12
|[[A|Alpha Wynn]]
|17
|Bea Park †
|?
|Unknown
|17
|Deb Lee
|14
|Eve
|}"""
        )
        p = roster_from(source, 50)
        self.assertEqual(
            [(v["name"], v["age"], v["id"]) for v in p],
            [
                ("Alpha Wynn", 17, "fan-g050-d12-1"),
                ("Bea Park", None, "fan-g050-d12-2"),
                ("Deb Lee", 14, "fan-g050-d12-4"),
            ],
        )

    def test_exact_grouped_ambiguous_and_range_termination(self):
        people = [
            {"id": str(i), "name": name, "placement": None}
            for i, name in enumerate(
                ["Amy Dew", "Kay Lee", "Kay Doe", "Al", "Bo", "Cam"]
            )
        ]
        ranks = rank_names(
            "'''1st:''' Amy - victor\n'''2nd:''' Kay\n'''3rd-4th''': unnamed order\n* Al (D2)\n* Bo (D3)\n'''5th''': Cam\n* Amy"
        )
        apply_ranks(people, ranks)
        self.assertEqual(
            [p["placement"] for p in people], [1, None, None, None, None, 5]
        )
        self.assertEqual(
            [p.get("placementRange") for p in people],
            [None, None, None, [3, 4], [3, 4], None],
        )

    def test_no_fuzzy_match_for_conflicting_surnames(self):
        people = [{"id": "example", "name": "Amy Dee", "placement": None}]
        apply_ranks(people, [((1, 1), "Amy Dew")])
        self.assertIsNone(people[0]["placement"])

    def test_shared_and_separate_continuities(self):
        h = headings(
            "== Placements Book ==\n1st: A & B\n3rd: C\n4th: D\n== Placements Film ==\n1st: A & B\n3rd: D\n4th: C\n"
        )
        self.assertEqual(source_positions(h), {((1, 1), "A"), ((1, 1), "B")})

    def test_index_and_section_links(self):
        rec = parse(
            26,
            fixture(
                '!26\n| A Victor\n! style="background:#fff;" |\n|10\n|18\n|Female',
                "List of Victors",
            ),
            True,
        )
        self.assertEqual(rec["coverage"], "victor-index")
        self.assertEqual(rec["roster"][0]["placement"], 1)
        ss = links(
            headings("== Reaping ==\n\n== Reaping ==\nAn actual narrative.\n"),
            rec["source"],
        )
        self.assertEqual([s["url"] for s in ss], [rec["source"]["url"] + "#Reaping_2"])


if __name__ == "__main__":
    unittest.main()
