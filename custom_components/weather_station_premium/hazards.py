"""Priorisierte Gefahren als HA-Sensor · Weather Station Premium (Christian Köhler).

Gleiche Rangfolge wie frontend/hazards.js (ohne amtliche Warnungen, die nur das Frontend über
WeatherRouter abruft): DWD-Straßenbewertung, eigene Station (AIE-Zustände) und aktuelle Böe.
"""
from __future__ import annotations

from typing import Any

GUST_CLASSES = ((120, "orkan"), (105, "orkanartig"), (90, "schwere_sturmboeen"), (65, "sturmboeen"), (50, "windboeen"))
HAZARD_RANK = {"black_ice": 100, "orkan": 96, "ice": 90, "orkanartig": 86, "snow": 80, "schwere_sturmboeen": 76, "freezing_wet": 72,
               "frost": 60, "sturmboeen": 56, "thunder": 50, "heavy_rain": 45, "windboeen": 30, "fog": 20}
HAZARD_TITLE = {"black_ice": "Blitzeis / Glatteis", "ice": "Eisglätte", "snow": "Schnee / Schneeglätte", "freezing_wet": "Überfrierende Nässe",
                "frost": "Frost / Reifglätte", "thunder": "Gewitter", "heavy_rain": "Starkregen", "fog": "Nebel", "orkan": "Orkanböen",
                "orkanartig": "Orkanartige Böen", "schwere_sturmboeen": "Schwere Sturmböen", "sturmboeen": "Sturmböen", "windboeen": "Windböen"}
SOURCE_RANK = {"warning": 4, "measured": 3, "forecast": 2, "possible": 1}
ROAD_KIND = {"black_ice", "ice", "snow", "freezing_wet", "frost"}
AIE_FLAG = {"freezing_rain_possible": "black_ice", "ice": "ice", "sunrise_ice_possible": "frost", "hoarfrost_possible": "frost",
            "snow_possible": "snow", "sleet_possible": "snow", "thunderstorm": "thunder", "heavy_rain": "heavy_rain", "fog_possible": "fog"}
ENTITY_HAZARD = "sensor.wetterstation_gefahr"
HAZARD_ENTITIES = (ENTITY_HAZARD,)


def _num(v: Any) -> float | None:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return f if f == f and f not in (float("inf"), float("-inf")) else None


def gust_class(kmh: Any) -> str | None:
    v = _num(kmh)
    if v is None:
        return None
    return next((c for m, c in GUST_CLASSES if v >= m), None)


def assess_hazards(road_level: str | None = None, road_kind: str | None = None, flags=None, gust=None) -> list[dict]:
    by: dict[str, dict] = {}

    def add(hid, source, detail):
        if hid not in HAZARD_RANK:
            return
        prev = by.get(hid)
        if prev is None or SOURCE_RANK[source] > SOURCE_RANK[prev["source"]]:
            by[hid] = {"id": hid, "source": source, "detail": detail, "rank": HAZARD_RANK[hid], "title": HAZARD_TITLE[hid]}

    if road_level and road_level != "none" and road_kind in ROAD_KIND:
        add(road_kind, road_level, "DWD-Straßenwetter")
    fl = list(flags or [])
    for f in fl:
        add(AIE_FLAG.get(f), "possible", "Eigene Station")
    gc = gust_class(gust)
    if gc:
        add(gc, "measured", f"Böe {round(_num(gust))} km/h an der eigenen Station")
    elif "storm" in fl or "storm_gust" in fl:
        add("sturmboeen", "possible", "Eigene Station: Sturm")
    return sorted(by.values(), key=lambda h: (-h["rank"], -SOURCE_RANK[h["source"]]))


def hazard_state(hazards: list[dict]) -> tuple[Any, dict]:
    if not hazards:
        return "keine", {"gefahren": [], "anzahl": 0, "quelle": "DWD-Straßenwetter über WeatherRouter, eigene Station"}
    top = hazards[0]
    return top["title"], {"gefahren": [{"art": h["id"], "titel": h["title"], "quelle": h["source"], "hinweis": h["detail"]} for h in hazards],
                          "anzahl": len(hazards), "stufe": top["source"], "art": top["id"],
                          "quelle": "DWD-Straßenwetter über WeatherRouter, eigene Station"}
