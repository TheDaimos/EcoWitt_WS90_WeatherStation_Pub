"""Priorisierte Gefahren als HA-Sensor · Weather Station Premium (Christian Köhler).

Gleiche Rangfolge wie frontend/hazards.js (ohne amtliche Warnungen, die nur das Frontend über
WeatherRouter abruft): DWD-Straßenbewertung, eigene Station (AIE-Zustände) und aktuelle Böe.
"""
from __future__ import annotations

from typing import Any

GUST_CLASSES = ((120, "orkan"), (105, "orkanartig"), (90, "schwere_sturmboeen"), (65, "sturmboeen"), (50, "windboeen"))
HAZARD_RANK = {"pollen": 15, "black_ice": 100, "orkan": 96, "ice": 90, "orkanartig": 86, "storm_surge": 84, "flood": 70, "heat": 42, "uv": 25, "snow": 80, "schwere_sturmboeen": 76, "freezing_wet": 72,
               "frost": 60, "sturmboeen": 56, "thunder": 50, "heavy_rain": 45, "windboeen": 30, "fog": 20}
HAZARD_TITLE = {"pollen": "Starker Pollenflug", "black_ice": "Blitzeis / Glatteis", "storm_surge": "Sturmflut", "flood": "Hochwasser", "heat": "Hitze", "uv": "Hohe UV-Strahlung", "ice": "Eisglätte", "snow": "Schnee / Schneeglätte", "freezing_wet": "Überfrierende Nässe",
                "frost": "Frost / Reifglätte", "thunder": "Gewitter", "heavy_rain": "Starkregen", "fog": "Nebel", "orkan": "Orkanböen",
                "orkanartig": "Orkanartige Böen", "schwere_sturmboeen": "Schwere Sturmböen", "sturmboeen": "Sturmböen", "windboeen": "Windböen"}
SOURCE_RANK = {"warning": 4, "measured": 3, "forecast": 2, "possible": 1}
ROAD_KIND = {"black_ice", "ice", "snow", "freezing_wet", "frost"}
AIE_FLAG = {"uv_high": "uv", "freezing_rain_possible": "black_ice", "ice": "ice", "sunrise_ice_possible": "frost", "hoarfrost_possible": "frost",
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


def assess_hazards(road_level: str | None = None, road_kind: str | None = None, flags=None, gust=None, forecast=None, warnings=None, stations=None, gauges=None) -> list[dict]:
    by: dict[str, dict] = {}

    def add(hid, source, detail):
        if hid not in HAZARD_RANK:
            return
        prev = by.get(hid)
        if prev is None or SOURCE_RANK[source] > SOURCE_RANK[prev["source"]]:
            by[hid] = {"id": hid, "source": source, "detail": detail, "rank": HAZARD_RANK[hid], "title": HAZARD_TITLE[hid]}

    if road_level and road_level != "none" and road_kind in ROAD_KIND:
        add(road_kind, road_level, "DWD-Straßenwetter")
    for w in warnings or []:
        if w.get("period") == "active" and w.get('relevance','local') == 'local':
            add(warning_hazard(w), "warning", w.get("headline") or w.get("event") or "")
    for f in forecast or []:
        add(f.get("id"), "forecast", f.get("detail", ""))
    fl = list(flags or [])
    for f in fl:
        add(AIE_FLAG.get(f), "possible", "Eigene Station")
    gc = gust_class(gust)
    if gc:
        add(gc, "measured", f"Böe {round(_num(gust))} km/h an der eigenen Station")
    elif "storm" in fl or "storm_gust" in fl:
        add("sturmboeen", "possible", "Eigene Station: Sturm")
    for st in stations or []:
        sg = _num(st.get("wind_gust_kmh"))
        sc = gust_class(sg)
        dist = _num(st.get("distance_km"))
        where = f" an Station {st.get('name') or st.get('station_id') or ''}" + (f" ({round(dist)} km)" if dist is not None else "")
        if sc:
            add(sc, "measured", f"Böe {round(sg)} km/h{where}")
        rr, tt = _num(st.get("precipitation_10min_mm")), _num(st.get("temperature_c"))
        if rr is not None and rr > 0 and tt is not None and tt <= 0.5:
            add("freezing_wet", "measured", f"Niederschlag bei {_dec(tt)} °C{where}")
    for g in gauges or []:
        hi, hsw = g.get("state_mnw_mhw") == "high", g.get("state_nsw_hsw") == "high"
        if not hi and not hsw:
            continue
        add("flood", "measured", f"Pegel {g.get('name') or ''}" + (f" ({g['water']})" if g.get("water") else "") + f": {g.get('water_level_cm')} cm"
            + (", über mittlerem Hochwasser" if hi else "") + (", über Höchstem Schifffahrtswasserstand" if hsw else "") + (f", {g['trend']}" if g.get("trend") else ""))
    return sorted(by.values(), key=lambda h: (-h["rank"], -SOURCE_RANK[h["source"]]))


def hazard_state(hazards: list[dict]) -> tuple[Any, dict]:
    if not hazards:
        return "keine", {"gefahren": [], "anzahl": 0, "quelle": "DWD-Straßenwetter über WeatherRouter, eigene Station"}
    top = hazards[0]
    return top["title"], {"gefahren": [{"art": h["id"], "titel": h["title"], "quelle": h["source"], "hinweis": h["detail"]} for h in hazards],
                          "anzahl": len(hazards), "stufe": top["source"], "art": top["id"],
                          "quelle": "DWD-Straßenwetter über WeatherRouter, eigene Station"}


# --- MOSMIX-Prognose (gleiche Regeln wie forecastHazards() im Frontend) ---------------------------
FORECAST_CAPS = {"gusts": "weather.point.wind_gusts", "codes": "weather.point.weather_code", "temps": "weather.point.temperature", "precip": "weather.point.precipitation_1h"}


def ww_hazard(code) -> str | None:
    c = _num(code)
    if c is None:
        return None
    if c in (56, 57, 66, 67):
        return "black_ice"
    if 70 <= c <= 79 or c in (85, 86, 68, 69, 83, 84):
        return "snow"
    if 95 <= c <= 99:
        return "thunder"
    if c in (65, 82, 81):
        return "heavy_rain"
    if 40 <= c <= 49:
        return "fog"
    return None


def _wet_ww(c) -> bool:
    return c is not None and (50 <= c <= 69 or 80 <= c <= 84)


def _hm(t_ms: float, tz=None) -> str:
    from datetime import datetime, timezone
    d = datetime.fromtimestamp(t_ms / 1000, tz or timezone.utc)
    return f"{d.hour:02d}:{d.minute:02d}"


def _dec(v: float) -> str:
    x = round(v * 10) / 10
    return (str(int(x)) if x == int(x) else str(x)).replace(".", ",")


HEAT_C, UV_HIGH = 30, 8
FLOOD_CAPABILITY = "natural_hazards.flood.warning"
UV_CAPABILITY = "weather.point.uv_index_max_today"


def uv_hazard(value) -> dict | None:
    v = _num(value)
    return {"id": "uv", "t": 0, "detail": f"UV-Index heute bis {round(v)}" + (" (extrem)" if v >= 11 else " (sehr hoch)")} if v is not None and v >= UV_HIGH else None


def flood_warnings(raw, now_ms: float) -> list[dict]:
    """Wie floodWarnings() im Frontend: nur punktgefilterte hazard_feed-Antworten."""
    from .warning_assessment import warning_period
    if not isinstance(raw, dict) or raw.get("status") != "ready" or (raw.get("resource") or {}).get("type") != "hazard_feed":
        return []
    p = (raw.get("resource") or {}).get("payload") or {}
    out = []
    for e in p.get("events") or []:
        if not isinstance(e, dict) or not isinstance(e.get("headline"), str):
            continue
        sf = p.get('spatial_filter') or next((s.get('spatial_filter') for s in p.get('source_diagnostics',[])
            if s.get('provider_id')==(e.get('provenance') or {}).get('provider_id')),None) or {}
        if sf.get('mode')!='point' or e.get('status') not in (None,'actual') or e.get('message_type') in ('cancel','cancelled'):
            continue
        out.append({"event": str(e.get("event") or e.get("hazard_type") or "Hochwasser")[:250], "headline": e["headline"][:500],
            "period":warning_period(e,now_ms),'relevance':'local','onset':e.get('onset') or e.get('effective'),'expires':e.get('expires') or e.get('ends')})
    return out


def first_number(raw) -> float | None:
    p = ((raw or {}).get("resource") or {}).get("payload") or {}
    vals = list(p.get("values").values()) if isinstance(p.get("values"), dict) else []
    for v in [p.get("value"), *vals]:
        n = v if isinstance(v, (int, float)) and not isinstance(v, bool) else (v.get("value") if isinstance(v, dict) else None)
        if _num(n) is not None:
            return float(n)
    return None


def forecast_hazards(gusts=(), codes=(), temps=(), precip=(), hours=12, now_ms=0, tz=None) -> list[dict]:
    """Reihen als [{'t': ms, 'v': Zahl|None}]. Ergebnis nach erstem Auftreten sortiert."""
    end = now_ms + hours * 3600000
    inw = lambda p: p and p.get("t") is not None and now_ms - 1800000 <= p["t"] <= end and _num(p.get("v")) is not None
    out: dict[str, dict] = {}

    def put(hid, t, detail):
        if hid not in out or t < out[hid]["t"]:
            out[hid] = {"id": hid, "t": t, "detail": detail}

    g = [p for p in gusts if inw(p)]
    if g:
        top = max(g, key=lambda p: _num(p["v"]))
        kmh = _num(top["v"]) * 3.6
        gc = gust_class(kmh)
        if gc:
            first = next(p for p in g if gust_class(_num(p["v"]) * 3.6) == gc)
            put(gc, first["t"], f"{HAZARD_TITLE[gc]} bis {round(kmh)} km/h ab {_hm(first['t'], tz)} (DWD MOSMIX)")
    cw = [p for p in codes if inw(p)]
    for p in cw:
        hid = ww_hazard(p["v"])
        if hid:
            put(hid, p["t"], f"{HAZARD_TITLE[hid]} ab {_hm(p['t'], tz)} (DWD MOSMIX)")
    tw = [p for p in temps if inw(p)]

    def t_at(t):
        if not tw:
            return None
        return _num(min(tw, key=lambda x: abs(x["t"] - t))["v"])

    for p in cw:
        c, tt = _num(p["v"]), t_at(p["t"])
        if _wet_ww(c) and tt is not None and tt <= 0.5 and "black_ice" not in out:
            put("freezing_wet", p["t"], f"Niederschlag bei {_dec(tt)} °C ab {_hm(p['t'], tz)} (DWD MOSMIX)")
    for p in [x for x in precip if inw(x)]:
        tt = t_at(p["t"])
        if _num(p["v"]) >= 0.1 and tt is not None and tt <= 0.5 and "black_ice" not in out and "freezing_wet" not in out and "snow" not in out:
            put("freezing_wet", p["t"], f"Niederschlag bei {_dec(tt)} °C ab {_hm(p['t'], tz)} (DWD MOSMIX)")
    cold = next((p for p in tw if _num(p["v"]) <= 0), None)
    if cold:
        put("frost", cold["t"], f"Frost ab {_hm(cold['t'], tz)} (DWD MOSMIX)")
    hot = None
    for p in tw:
        if _num(p["v"]) >= HEAT_C and (hot is None or _num(p["v"]) > _num(hot["v"])):
            hot = p
    if hot:
        put("heat", hot["t"], f"Hitze bis {round(_num(hot['v']))} °C um {_hm(hot['t'], tz)} (DWD MOSMIX)")
    return sorted(out.values(), key=lambda h: h["t"])


def series_points(result, now_ms: float) -> list[dict]:
    from datetime import datetime
    out = []
    for r in (result or {}).get("records") or []:
        try:
            t = datetime.fromisoformat(str(r.get("valid_at")).replace("Z", "+00:00")).timestamp() * 1000
        except (TypeError, ValueError):
            continue
        v = r.get("value")
        if t >= now_ms - 3600000:
            out.append({"t": t, "v": v if isinstance(v, (int, float)) and not isinstance(v, bool) else None})
    return sorted(out, key=lambda p: p["t"])


# --- Amtliche DWD-Warnungen (gleiche Zuordnung wie warningHazard() im Frontend) ------------------
import re as _re

def warning_hazard(w: dict) -> str | None:
    t = (str(w.get("event") or "") + " " + str(w.get("headline") or "")).upper()
    if _re.search(r"STURMFLUT|STORM SURGE", t):
        return "storm_surge"
    if _re.search(r"HOCHWASSER|ÜBERSCHWEMMUNG|FLOOD", t):
        return "flood"
    if "HITZE" in t:
        return "heat"
    if _re.search(r"UV-STRAHLUNG|UV-INDEX", t):
        return "uv"
    if _re.search(r"GLATTEIS|BLITZEIS|GEFRIERENDE[MNRS]? (REGEN|SPRÜH|NIESEL)", t):
        return "black_ice"
    if _re.search(r"ORKANBÖEN|ORKAN\b", t) and "ORKANARTIG" not in t:
        return "orkan"
    if "ORKANARTIG" in t:
        return "orkanartig"
    if _re.search(r"SCHWERE STURMBÖEN|EXTREME STURM", t):
        return "schwere_sturmboeen"
    if _re.search(r"STURMBÖEN|STURM\b", t):
        return "sturmboeen"
    if _re.search(r"GLÄTTE|EISGLÄTTE|GLAETTE", t):
        return "ice"
    if _re.search(r"SCHNEE|SCHNEEVERWEHUNG", t):
        return "snow"
    if "FROST" in t:
        return "frost"
    if "GEWITTER" in t:
        return "thunder"
    if _re.search(r"STARKREGEN|DAUERREGEN|UNWETTER.*REGEN", t):
        return "heavy_rain"
    if "WINDBÖEN" in t:
        return "windboeen"
    if "NEBEL" in t:
        return "fog"
    return None


WARNING_CAPABILITY = "weather.warning.official"


def official_warnings(res: dict | None, now_ms: float) -> list[dict]:
    """Punktgenaue DWD-Warnungen aus der WR-Antwort (resolve, hazard_feed). Konservativ: nur echte, aktuelle Meldungen."""
    from .warning_assessment import warning_period
    if not isinstance(res, dict) or res.get("status") != "ready" or (res.get("resource") or {}).get("type") != "hazard_feed":
        return []
    out = []
    payload = (res.get('resource') or {}).get('payload') or {}
    source = res.get('provenance') or {}
    single = source.get('provider_id') == 'dwd' and source.get('source_class') == 'warning'
    dwd = next((s for s in payload.get('source_diagnostics',[]) if s.get('provider_id') == 'dwd' and s.get('capability_id') == 'official_weather_warnings'), {})
    spatial = payload.get('spatial_filter',{}) if single else dwd.get('spatial_filter',{})
    if spatial.get('mode') != 'point' or spatial.get('event_relevance_evidence') != 'runtime_event_geometry':
        return []
    for ev in payload.get('events') or []:
        if not isinstance(ev, dict) or (ev.get("provenance") or {}).get("provider_id") not in (None, "dwd"):
            continue
        if str(ev.get("status", "")).lower() != "actual" or str(ev.get("message_type", "")).lower() not in ("alert", "update"):
            continue
        if not single and (ev.get('provenance') or {}).get('provider_id') != 'dwd':
            continue
        out.append({"event": str(ev.get("event") or "")[:250], "headline": str(ev.get("headline") or "")[:500],
                    "period": warning_period(ev,now_ms), 'relevance':'local',
                    'onset':ev.get('onset') or ev.get('effective'),'expires':ev.get('expires') or ev.get('ends')})
    return out


# --- Pollen (CAMS Europe über WeatherRouter, modelliert) – gleiche Schwellen wie pollenHazard() --------
POLLEN_CAPS = {"pollen.birch": ("Birke", 50), "pollen.grass": ("Gräser", 50), "pollen.alder": ("Erle", 50),
               "pollen.mugwort": ("Beifuß", 30), "pollen.ragweed": ("Ambrosia", 20)}


def pollen_hazard(values: dict) -> dict | None:
    hits = [(name, _num((values or {}).get(cap))) for cap, (name, lim) in POLLEN_CAPS.items()
            if _num((values or {}).get(cap)) is not None and _num(values[cap]) >= lim]
    if not hits:
        return None
    return {"id": "pollen", "t": 0, "detail": " · ".join(f"{n} {round(v)} Körner/m³" for n, v in hits) + " (CAMS-Modell)"}
