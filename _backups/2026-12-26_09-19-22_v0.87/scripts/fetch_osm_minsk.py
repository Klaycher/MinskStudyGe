#!/usr/bin/env python3
"""
Скрипт выгрузки точных границ районов, микрорайонов и главных улиц Минска
из OpenStreetMap (Overpass API) в формат GeoJSON.

Использование:
    python3 scripts/fetch_osm_minsk.py

Результат сохраняется в osm_minsk_raw.geojson — далее его можно упростить
в https://mapshaper.org (Simplify ~5–10%) и перенести геометрии в minsk-data.js.
"""
import json
import urllib.parse
import urllib.request

OVERPASS_URL = "https://overpass-api.de/api/interpreter"

QUERY = """
[out:json][timeout:60];
area["name"="Минск"]["admin_level"="4"]->.minsk;
(
  // 9 административных районов Минска
  relation["boundary"="administrative"]["admin_level"="9"](area.minsk);
  // Крупные жилые районы / микрорайоны
  relation["place"~"suburb|neighbourhood|quarter"](area.minsk);
  way["place"~"suburb|neighbourhood|quarter"](area.minsk);
  // Главные проспекты и магистрали
  way["highway"~"trunk|primary"]["name"~"Независимости|Победителей|Дзержинского|Партизанский|Пушкина|Жукова|Рокоссовского|Машерова|Газеты|Притыцкого|Немига|Богдановича|Якуба Коласа|Сурганова|Орловская|Тимирязева|Кальварийская|Маяковского|Кижеватова|Ванеева|Денисовская|Ташкентская|Радиальная|МКАД"](area.minsk);
);
out body;
>;
out skel qt;
"""


def main():
    print("Запрос к Overpass API (OpenStreetMap)...")
    data = urllib.parse.urlencode({"data": QUERY}).encode("utf-8")
    req = urllib.request.Request(
        OVERPASS_URL,
        data=data,
        headers={"User-Agent": "MinskGe-OSM-Fetcher/0.1"}
    )
    with urllib.request.urlopen(req, timeout=90) as resp:
        raw = json.loads(resp.read().decode("utf-8"))

    nodes = {el["id"]: (el["lon"], el["lat"]) for el in raw["elements"] if el["type"] == "node"}
    features = []

    for el in raw["elements"]:
        if el["type"] == "way" and "tags" in el and "name" in el["tags"]:
            coords = [list(nodes[nid]) for nid in el.get("nodes", []) if nid in nodes]
            if len(coords) < 2:
                continue
            is_closed = coords[0] == coords[-1] and len(coords) >= 4
            geom = (
                {"type": "Polygon", "coordinates": [coords]}
                if is_closed and "highway" not in el["tags"]
                else {"type": "LineString", "coordinates": coords}
            )
            features.append({
                "type": "Feature",
                "properties": {
                    "osm_id": el["id"],
                    "name": el["tags"].get("name"),
                    "place": el["tags"].get("place"),
                    "highway": el["tags"].get("highway"),
                },
                "geometry": geom,
            })

    out_path = "osm_minsk_raw.geojson"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": features}, f, ensure_ascii=False, indent=2)

    print(f"Готово! Сохранено {len(features)} объектов в {out_path}.")
    print("Совет: откройте файл в https://mapshaper.org для упрощения контуров перед вставкой в minsk-data.js.")


if __name__ == "__main__":
    main()
