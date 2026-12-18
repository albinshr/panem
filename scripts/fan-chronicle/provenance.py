"""Provenance and curated-overlay helpers for the fan-chronicle importer."""

from copy import deepcopy
import hashlib
import json

IMPORTER_NAME = "fan-chronicle-import"
IMPORTER_VERSION = 1
OVERLAY_FIELDS = {"arena", "victors", "roster", "sections", "summary"}
REVIEW_ACTION = (
    "Review the curated value against the new source revision; update the overlay "
    "or rerun with --replace-curated."
)


def cache_identity(page):
    revisions = page.get("revisions") or []
    revision = revisions[0] if revisions else {}
    content = revision.get("slots", {}).get("main", {}).get("content", "")
    content_hash = hashlib.sha256(content.encode("utf-8")).hexdigest()
    identity = {
        "title": page.get("title", ""),
        "revisionId": revision.get("revid"),
        "timestamp": revision.get("timestamp"),
        "contentSha256": content_hash,
    }
    encoded = json.dumps(identity, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return "sha256:" + hashlib.sha256(encoded).hexdigest()


def read_overlays(path):
    if not path.exists():
        return {"version": 1, "records": {}}
    document = json.loads(path.read_text())
    if set(document) != {"version", "records"} or document["version"] != 1:
        raise ValueError(f"{path}: unsupported overlay document")
    if not isinstance(document["records"], dict):
        raise ValueError(f"{path}: records must be an object")
    for record_id, fields in document["records"].items():
        if not isinstance(record_id, str) or not isinstance(fields, dict):
            raise ValueError(f"{path}: invalid overlay record {record_id!r}")
        for field, entry in fields.items():
            if field not in OVERLAY_FIELDS:
                raise ValueError(f"{path}: {record_id}.{field} cannot be overlaid")
            required = {"value", "baseValue", "baseRevisionId"}
            if not isinstance(entry, dict) or not required <= set(entry):
                raise ValueError(
                    f"{path}: {record_id}.{field} needs value, baseValue and baseRevisionId"
                )
            if not set(entry) <= {"value", "baseValue", "baseRevisionId", "note"}:
                raise ValueError(f"{path}: {record_id}.{field} has unknown keys")
            if not isinstance(entry["baseRevisionId"], int):
                raise ValueError(f"{path}: {record_id}.{field} has a non-integer baseRevisionId")
            if "note" in entry and not isinstance(entry["note"], str):
                raise ValueError(f"{path}: {record_id}.{field} has a non-string note")
    return document


def note_overlay(note, imported_value):
    return {
        "value": note["summary"],
        "baseValue": deepcopy(imported_value),
        "baseRevisionId": note["revisionId"],
        "note": "editorial note",
    }


def apply_curated_overlays(records, notes, overlays, replace_curated=False):
    overlay_records = overlays.get("records", {})
    record_ids = {record["id"] for record in records}
    unknown = sorted(set(overlay_records) - record_ids)
    if unknown:
        raise ValueError(f"overlays reference unknown records: {', '.join(unknown)}")

    conflicts = []
    curated_fields = {}
    for record in records:
        entries = []
        note = notes.get(str(record["year"]))
        if note:
            entries.append(("summary", note_overlay(note, record.get("summary"))))
        for field in sorted(overlay_records.get(record["id"], {})):
            entries.append((field, overlay_records[record["id"]][field]))
        if entries:
            curated_fields[record["id"]] = sorted({field for field, _ in entries})

        for field, entry in entries:
            imported_value = deepcopy(record.get(field))
            revision_changed = entry["baseRevisionId"] != record["source"]["revisionId"]
            value_changed = imported_value != entry["baseValue"]
            if revision_changed or value_changed:
                conflicts.append(
                    {
                        "recordId": record["id"],
                        "field": field,
                        "oldValue": entry["baseValue"],
                        "importedValue": imported_value,
                        "curatedValue": entry["value"],
                        "baseRevisionId": entry["baseRevisionId"],
                        "sourceRevision": record["source"]["revisionId"],
                        "recommendedAction": REVIEW_ACTION,
                    }
                )
            if not replace_curated:
                record[field] = deepcopy(entry["value"])
    return conflicts, curated_fields


def build_manifest(records, cache_identities, curated_fields):
    generated_fields = list(records[0]) if records else []
    if any(list(record) != generated_fields for record in records):
        raise ValueError("imported records do not share one generated field shape")
    return {
        "importer": {"name": IMPORTER_NAME, "version": IMPORTER_VERSION},
        "generatedFields": generated_fields,
        "records": {
            record["id"]: {
                "sourceTitle": record["source"]["title"],
                "sourceRevision": record["source"]["revisionId"],
                "sourceTimestamp": record["source"]["timestamp"],
                "cacheIdentity": cache_identities[record["id"]],
                "curatedFields": curated_fields.get(record["id"], []),
            }
            for record in records
        },
    }


def conflict_report(conflicts):
    return {
        "importer": {"name": IMPORTER_NAME, "version": IMPORTER_VERSION},
        "conflicts": conflicts,
    }


def serialize_json(document):
    return json.dumps(document, ensure_ascii=False, indent=2) + "\n"
