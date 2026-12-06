"""Validate the historical evidence and build an importable ORBAT Mapper scenario."""
import argparse
from calendar import monthrange
import csv
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "eastern-front-1941"
PUBLIC = ROOT / "public" / "scenarios" / "eastern-front-1941.json"
START, END = "1941-06-22", "1942-01-07"
ECHELON = {"集团军群": "24", "方面军": "24", "军区": "18", "舰队": "18", "舰艇": "00", "航空队": "17", "集团军": "23", "装甲集群": "23", "防御区": "17", "军": "22", "师": "21", "旅": "18", "团": "17", "营": "16"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def document(value):
    return json.dumps(value, ensure_ascii=False, indent=2) + "\n"


def day(value):
    require(date.fromisoformat(value).isoformat() == value and START <= value <= END,
            f"date outside the historical window: {value}")


def point(coords):
    require(len(coords) == 2 and -180 <= coords[0] <= 180 and -90 <= coords[1] <= 90,
            f"invalid geographic point: {coords}")


def unique_by_id(items):
    result = {item["id"]: item for item in items}
    require(len(result) == len(items), "duplicate identifiers")
    return result


def validate(units, events, commanders, losses, overlays, fronts, maps, sources):
    identifiers = unique_by_id(units)
    sources_by_id = unique_by_id(sources)

    def evidence(item):
        require(item["source"] in sources_by_id and item["locator"].strip(), f"missing evidence: {item}")
        require(item["grade"] in ("A", "B", "C", "U"), f"invalid grade: {item}")
        uncertainty = item.get("uncertainty")
        require(uncertainty in (None, "estimate", "unconfirmed"), f"invalid uncertainty: {item}")
        if uncertainty:
            require(item.get("note", "").strip(), f"uncertainty requires an explanation: {item}")
        if uncertainty == "unconfirmed":
            require(item["grade"] == "U", f"unconfirmed report must use grade U: {item}")

    def dated(item):
        day(item["date"])
        evidence(item)

    dates = {unit["date"] for unit in units}
    for unit in units:
        dated(unit)
        require(unit["level"] in ECHELON, f"unknown echelon: {unit['id']}")
        termination = unit.get("termination")
        if termination:
            dated(termination)
            require(termination["status"] in ("destroyed", "disbanded", "withdrawn", "sunk")
                    and termination["date"] >= unit["date"] and termination.get("note", "").strip(),
                    f"invalid unit termination: {unit['id']}")
            administrative_end = termination.get("administrativeEnd")
            if administrative_end:
                dated(administrative_end)
                require(termination["status"] == "destroyed" and administrative_end["date"] >= termination["date"],
                        f"invalid administrative end: {unit['id']}")
        for position in unit.get("observations", []):
            dated(position)
            point(position["point"])
            require(not termination or position["date"] <= termination["date"],
                    f"position after termination: {unit['id']}")
        for record in unit.get("strength", []):
            record_date = date.fromisoformat(record["date"])
            require(record_date.isoformat() == record["date"] and record["date"] <= END,
                    f"invalid strength date: {record}")
            evidence(record)
            require(record.get("dateBasis") in (None, "reference") and
                    (not record.get("dateBasis") or record.get("note", "").strip()),
                    f"invalid strength reference date: {record}")
            require(type(record["value"]) is int and record["value"] >= 0, f"invalid strength: {record}")
            require(not termination or record["date"] <= termination["date"],
                    f"strength after termination: {unit['id']}")
        changes = unit.get("changes", [])
        require([item["date"] for item in changes] == sorted(item["date"] for item in changes),
                f"chronological changes required: {unit['id']}")
        for change in changes:
            dated(change)
            require(unit["date"] <= change["date"] and
                    (not termination or change["date"] <= termination["date"]),
                    f"change outside unit lifetime: {unit['id']}")
            dates.add(change["date"])
        for report in unit.get("supply", []):
            dated(report)
            require(report["detail"].strip() and unit["date"] <= report["date"] and
                    (not termination or report["date"] <= termination["date"]),
                    f"invalid supply report: {unit['id']}")

    for current_day in sorted(dates):
        parents = {}
        for unit in units:
            if unit["date"] > current_day:
                continue
            parent = unit.get("parent")
            for change in unit.get("changes", []):
                if change["date"] <= current_day:
                    parent = change.get("parent", parent)
            if parent:
                ancestor = identifiers.get(parent)
                require(ancestor and ancestor["country"] == unit["country"] and ancestor["date"] <= current_day,
                        f"invalid parent on {current_day}: {unit['id']} -> {parent}")
                parents[unit["id"]] = parent
        for unit in parents:
            visited = set()
            item = unit
            while item in parents:
                require(item not in visited, f"parent cycle on {current_day}: {unit}")
                visited.add(item)
                item = parents[item]

    unique_by_id(events)
    for event in events:
        dated(event)
        point(event["point"])
        for unit_id in event.get("units", []):
            require(unit_id in identifiers and identifiers[unit_id]["date"] <= event["date"],
                    f"invalid event unit: {event['id']} -> {unit_id}")
    for item in commanders:
        evidence(item)
        day(item["start"])
        require(item["unit"] in identifiers, f"unknown commander unit: {item}")
        if item.get("end"):
            day(item["end"])
            require(item["start"] <= item["end"], f"invalid appointment interval: {item}")
    unique_by_id(losses)
    for row in losses:
        evidence(row)
        day(row["start"])
        day(row["end"])
        require(row["start"] <= row["end"] and row["count"].isdigit(), f"invalid loss: {row}")
        require(row["category"] in ("人员", "装备") and row["estimate"] in ("是", "否"), f"invalid loss type: {row}")
        require(row["basis"].strip() and row["note"].strip(), f"loss definition required: {row}")
        period = row.get("period", "")
        require(period in ("", "monthly"), f"invalid loss period: {row}")
        if period == "monthly":
            start, end = (date.fromisoformat(row[key]) for key in ("start", "end"))
            require(start == end.replace(day=1) and end.day == monthrange(end.year, end.month)[1],
                    f"monthly losses must cover one calendar month: {row}")
    unique_by_id(maps)
    for item in maps:
        evidence(item)
    unique_by_id(fronts)
    front_dates = [item["date"] for item in fronts]
    require(front_dates and front_dates == sorted(set(front_dates)) and front_dates[0] == START,
            "front snapshots must start on the opening day and have unique dates in ascending order")
    for item in fronts:
        dated(item)
        require(item.get("note") and item.get("mapUrl", "").startswith("https://"),
                f'incomplete front evidence: {item["id"]}')
        geometry = item["geometry"]
        require(geometry["type"] == "MultiLineString" and geometry["coordinates"],
                f'invalid front geometry: {item["id"]}')
        for line in geometry["coordinates"]:
            require(len(line) >= 2, f'front line has fewer than two points: {item["id"]}')
            for coords in line:
                point(coords)
    unique_by_id(overlays)
    for item in overlays:
        dated(item)
        day(item["end"])
        require(item["date"] <= item["end"], f"invalid overlay interval: {item}")
        geometry = item["geometry"]
        require(geometry["type"] in ("Polygon", "LineString"), f"unsupported geometry: {item['id']}")
        rings = geometry["coordinates"] if geometry["type"] == "Polygon" else [geometry["coordinates"]]
        for ring in rings:
            require(len(ring) >= 2 if geometry["type"] == "LineString" else len(ring) >= 4 and ring[0] == ring[-1],
                    f"invalid geometry: {item['id']}")
            for coords in ring:
                point(coords)


def stamp(day_string):
    return f"{day_string}T00:00:00Z"


def validate_equipment(models):
    unique_by_id(models)
    category_sides = {}
    for model in models:
        category = model["category"]
        sources = model["sources"]
        require(all(model[key].strip() for key in ("id", "category", "country", "name", "variant"))
                and sources and model["specs"], f"incomplete equipment entry: {model['id']}")
        for source in sources:
            require(source["title"].strip() and source["url"].startswith(("https://", "http://")),
                    f"missing equipment source: {model['id']}")
        for name, metric in model["specs"].items():
            reference = metric["source"]
            grade = metric.get("grade")
            require(name.strip() and metric["value"].strip() and
                    type(reference) is int and 0 <= reference < len(sources) and
                    grade in (None, "A", "B", "C", "U") and
                    (grade not in ("C", "U") or metric.get("note", "").strip()),
                    f"invalid equipment metric: {model['id']} / {name}")
        category_sides.setdefault(category, set()).add(model["country"] == "苏联")
    for category, sides in category_sides.items():
        require(sides == {False, True}, f"comparison category requires both sides: {category}")


def validate_equipment_gallery(models, gallery):
    require(set(gallery) == {model["id"] for model in models},
            "equipment gallery identifiers must match the equipment directory")
    filenames = set()
    for model, photos in gallery.items():
        require(len(photos) >= 2, f"equipment requires at least two images: {model}")
        for photo in photos:
            file = photo["file"]
            require(Path(file).name == file and Path(file).suffix == ".webp" and
                    file not in filenames and
                    (ROOT / "public" / "equipment-gallery" / file).is_file(),
                    f"invalid equipment gallery file: {model} / {file}")
            require(all(photo[key].strip() for key in ("caption", "author", "license")) and
                    photo["source"].startswith("https://"),
                    f"missing equipment photo attribution: {model} / {file}")
            filenames.add(file)


def make_scenario(units, events, sources, maps):
    sources_by_id = unique_by_id(sources)
    equipment, personnel = set(), set()

    # The editor receives the initial hierarchy and dated observations. The historical
    # browser reads reparenting, later formations and titles directly from the archive.
    initial = [item for item in units if item["date"] <= START]

    def make_unit(unit, identity):
        entity = "120500" if any(term in unit["role"] for term in ("装甲", "机械化")) else "121100"
        if unit["role"] == "航空兵":
            sidc = f"100{identity}0100001101000000"
        elif unit["role"] == "海军" and unit["level"] in ("舰队", "舰艇"):
            sidc = f"100{identity}3000001202000000"
        else:
            sidc = f"100{identity}1000{ECHELON[unit['level']]}{entity}0000"
        result = {
            "id": unit["id"], "name": unit["name"],
            "sidc": sidc,
            "externalUrl": sources_by_id[unit["source"]]["url"],
            "subUnits": [make_unit(child, identity) for child in initial if child.get("parent") == unit["id"]],
            "state": [
                {"id": f'{unit["id"]}-{p["date"]}', "t": stamp(p["date"]), "location": p["point"]}
                for p in sorted(unit.get("observations", []), key=lambda x: x["date"])
            ],
        }
        for key, kind, catalog in [("personnel", "人员", personnel), ("equipment", "装备", equipment)]:
            entries = [{"name": record["name"], "count": record["value"]}
                       for record in unit.get("strength", [])
                       if record["kind"] == kind and record["date"] == START
                       and record["grade"] in ("A", "B") and not record.get("dateBasis")
                       and not record.get("uncertainty") and not record.get("estimate")]
            if entries:
                result[key] = entries
                catalog.update(entry["name"] for entry in entries)
        return result

    sides = []
    for country, identity in [("德国", "3"), ("苏联", "6"), ("罗马尼亚", "3")]:
        roots = [make_unit(unit, identity) for unit in initial if unit["country"] == country and not unit.get("parent")]
        if roots:
            sides.append({"id": "side-" + country, "name": country, "standardIdentity": identity,
                          "groups": [{"id": "group-" + country, "name": country + "陆军", "subUnits": roots}]})
    references = []
    for atlas in maps:
        if not atlas.get("registered"):
            continue
        url = atlas["registered"]
        require(url.startswith("/scenarios/") and (ROOT / "public" / url.lstrip("/")).is_file(),
                f"registered map image unavailable: {url}")
        bounds = atlas["bounds"]
        require(len(bounds) == 4 and bounds[0] < bounds[2] and bounds[1] < bounds[3],
                f"invalid registered map bounds: {atlas['id']}")
        metadata = {"id": atlas["id"], "name": atlas["title"], "externalUrl": atlas["url"],
                    "description": atlas["note"], "opacity": 0.61, "isHidden": True}
        references.append({**metadata, "kind": "reference", "source": {
            **metadata, "type": "ImageLayer", "url": url, "extent": bounds}})
    return {
        "id": "demo-eastern-front-1941", "type": "ORBAT-mapper", "version": "3.3.0",
        "name": "东线 1941 · Eastern Front 1941", "startTime": stamp(START), "timeZone": "UTC",
        "description": "1941 年东线战争史料场景。位置为日期化的区域锚点。中文历史页提供证据、改隶、后续编成与损耗。",
        "symbologyStandard": "app6d", "sides": sides, "layerStack": references,
        "events": [{"id": event["id"], "startTime": stamp(event["date"]), "title": event["title"],
                    "description": event["detail"] + " " + event["locator"],
                    "externalUrl": sources_by_id[event["source"]]["url"],
                    "where": {"type": "geometry", "geometry": {"type": "Point", "coordinates": event["point"]}}}
                   for event in events],
        "personnel": [{"name": name} for name in sorted(personnel)],
        "equipment": [{"name": name} for name in sorted(equipment)],
        "supplyCategories": [],
        "settings": {"boundingBox": [19, 44, 40, 60]},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="validate and reject stale generated files")
    args = parser.parse_args()
    units, events, commanders, overlays, fronts, maps, sources = (
        load(name) for name in ["units.json", "historical-events.json", "commanders.json",
                                "maps/overlays.json", "maps/fronts.json", "maps/index.json", "sources.json"])
    with (DATA / "losses.csv").open(encoding="utf-8", newline="") as stream:
        losses = list(csv.DictReader(stream))
    validate(units, events, commanders, losses, overlays, fronts, maps, sources)
    equipment = load("equipment.json")
    validate_equipment(equipment)
    validate_equipment_gallery(equipment, load("equipment-gallery.json"))
    generated = document(make_scenario(units, events, sources, maps))
    for target in [DATA / "scenario.json", PUBLIC]:
        if args.check:
            require(target.read_text(encoding="utf-8") == generated, f"stale generated scenario: {target}")
        else:
            target.write_text(generated, encoding="utf-8")
    print(f"Validated {len(units)} units, {len(events)} events, {len(commanders)} postings, "
          f"{len(losses)} loss records, {len(overlays)} overlays, {len(fronts)} front snapshots "
          f"and {len(equipment)} equipment models.")


if __name__ == "__main__":
    main()
