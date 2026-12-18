"""Offline provenance and overlay tests; fixtures are synthetic."""

import json
import tempfile
import unittest
from pathlib import Path

from provenance import (
    REVIEW_ACTION,
    apply_curated_overlays,
    build_manifest,
    conflict_report,
    read_overlays,
    serialize_json,
)


def record(arena="Forest", revision=123, summary=None):
    return {
        "id": "fan-game-001",
        "year": 1,
        "title": "1st Hunger Games",
        "source": {
            "title": "1st Hunger Games",
            "revisionId": revision,
            "timestamp": "2025-01-01T00:00:00Z",
            "url": f"https://example.test/wiki/1st_Hunger_Games?oldid={revision}",
        },
        "coverage": "edition",
        "arena": arena,
        "victors": ["A Winner"],
        "roster": [],
        "sections": [],
        "summary": summary,
    }


def overlays(base="Forest", revision=123):
    return {
        "version": 1,
        "records": {
            "fan-game-001": {
                "arena": {
                    "value": "Curated arena",
                    "baseValue": base,
                    "baseRevisionId": revision,
                    "note": "manual correction",
                }
            }
        },
    }


class ProvenanceTests(unittest.TestCase):
    def test_unchanged_import_is_byte_identical(self):
        notes = {"1": {"revisionId": 123, "summary": "Curated summary."}}
        first = record()
        second = record()
        first_conflicts, first_curated = apply_curated_overlays([first], notes, {"records": {}})
        second_conflicts, second_curated = apply_curated_overlays([second], notes, {"records": {}})
        identities = {"fan-game-001": "sha256:test"}

        self.assertEqual(first_conflicts, [])
        self.assertEqual(second_conflicts, [])
        self.assertEqual(serialize_json(first), serialize_json(second))
        self.assertEqual(
            build_manifest([first], identities, first_curated),
            build_manifest([second], identities, second_curated),
        )
        self.assertEqual(first["summary"], "Curated summary.")

    def test_changed_import_preserves_curated_field_and_reports_conflict(self):
        changed = record(arena="Alpine forest", revision=124)
        conflicts, curated = apply_curated_overlays([changed], {}, overlays())

        self.assertEqual(changed["arena"], "Curated arena")
        self.assertEqual(curated, {"fan-game-001": ["arena"]})
        self.assertEqual(len(conflicts), 1)
        conflict = conflicts[0]
        self.assertEqual(conflict["recordId"], "fan-game-001")
        self.assertEqual(conflict["field"], "arena")
        self.assertEqual(conflict["oldValue"], "Forest")
        self.assertEqual(conflict["importedValue"], "Alpine forest")
        self.assertEqual(conflict["sourceRevision"], 124)
        self.assertEqual(conflict["recommendedAction"], REVIEW_ACTION)

    def test_override_writes_refreshed_import_value(self):
        changed = record(arena="Alpine forest", revision=124)
        conflicts, _ = apply_curated_overlays(
            [changed], {}, overlays(), replace_curated=True
        )

        self.assertEqual(changed["arena"], "Alpine forest")
        self.assertEqual(len(conflicts), 1)

    def test_stale_editorial_note_is_preserved_for_review(self):
        changed = record(revision=124)
        notes = {"1": {"revisionId": 123, "summary": "Curated summary."}}
        conflicts, curated = apply_curated_overlays([changed], notes, {"records": {}})

        self.assertEqual(changed["summary"], "Curated summary.")
        self.assertEqual(curated, {"fan-game-001": ["summary"]})
        self.assertEqual(conflicts[0]["oldValue"], None)
        self.assertEqual(conflicts[0]["importedValue"], None)
        self.assertEqual(conflicts[0]["curatedValue"], "Curated summary.")

    def test_manifest_and_report_keep_provenance_out_of_record(self):
        item = record()
        conflicts, curated = apply_curated_overlays([item], {}, overlays())
        manifest = build_manifest([item], {"fan-game-001": "sha256:test"}, curated)
        report = conflict_report(conflicts)

        self.assertNotIn("provenance", item)
        self.assertEqual(manifest["importer"]["name"], "fan-chronicle-import")
        self.assertEqual(manifest["importer"]["version"], 1)
        entry = manifest["records"]["fan-game-001"]
        self.assertEqual(entry["sourceTitle"], "1st Hunger Games")
        self.assertEqual(entry["sourceRevision"], 123)
        self.assertEqual(entry["cacheIdentity"], "sha256:test")
        self.assertIn("arena", manifest["generatedFields"])
        self.assertEqual(entry["curatedFields"], ["arena"])
        self.assertEqual(report["conflicts"], [])

    def test_overlay_validation_rejects_importer_owned_fields(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "overlays.json"
            path.write_text(json.dumps({
                "version": 1,
                "records": {
                    "fan-game-001": {
                        "id": {"value": "x", "baseValue": "y", "baseRevisionId": 1}
                    }
                },
            }))
            with self.assertRaisesRegex(ValueError, "cannot be overlaid"):
                read_overlays(path)


if __name__ == "__main__":
    unittest.main()
