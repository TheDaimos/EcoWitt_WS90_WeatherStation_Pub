"""DWD-003 R4 · Glätte- und Straßensensoren (Weather Station Premium by Christian Köhler).

Python-Port der Frontend-Bewertung `frontend/dwd-road.js` (gleiche Regeln, gleiche Testfälle
`tests/fixtures/dwd-road-cases.json`). Daten ausschließlich über WeatherRouter (Consumer V1,
In-Process-Brücke ab WR 1.0.6.0); ohne WeatherRouter bleiben die vier Sensoren nicht verfügbar,
alles andere in Weather Station Premium läuft unverändert.
"""
from __future__ import annotations

from datetime import datetime, timezone
import importlib
import math
import sys
from typing import Any

from .model import SOURCES, converted

OBS_CODES = {0: "dry", 1: "moist", 2: "wet", 3: "rime", 4: "snow", 5: "ice", 6: "glaze", 7: "not_dry"}
FORECAST_CODES = {1: "dry", 2: "moist", 3: "snow", 4: "rime", 5: "freezing_wet", 6: "glaze"}
CONDITION_LABELS = {"dry": "Trocken", "moist": "Feucht", "wet": "Nass", "rime": "Reif", "snow": "Schnee", "ice": "Eis", "glaze": "Glatteis", "not_dry": "Nicht trocken", "freezing_wet": "Gefrierende Nässe"}
KIND_LABELS = {"ice": "Eisglätte", "snow": "Schneeglätte", "frost": "Reifglätte", "freezing_wet": "Überfrierende Nässe", "black_ice": "Blitzeis"}
OBS_MAX_AGE_MIN = 60
FORECAST_HOURS = 6
FREEZE_C = 0.5
INTERVAL_S = 15 * 60

ENTITY_POSSIBLE = "binary_sensor.wetterstation_glaette_moeglich"
ENTITY_CONDITION = "sensor.wetterstation_fahrbahnzustand"
ENTITY_TEMPERATURE = "sensor.wetterstation_fahrbahntemperatur"
ENTITY_FORECAST = "sensor.wetterstation_glaette_prognose"
ROAD_ENTITIES = (ENTITY_POSSIBLE, ENTITY_CONDITION, ENTITY_TEMPERATURE, ENTITY_FORECAST)

CAPS = {
    "obs_condition": ("weather.observation.road_surface_condition", "station", "condition"),
    "obs_temperature": ("weather.observation.road_surface_temperature", "station", "temperature"),
    "fc_condition": ("weather.point.road_surface_condition", "model", "condition"),
    "fc_temperature": ("weather.point.road_surface_temperature", "model", "temperature"),
}


def _n(v: Any) -> float | None:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) else None


def _fmt(v: float) -> str:
    return str(round(v * 10) / 10).rstrip("0").rstrip(".").replace(".", ",") if v != int(v) else str(int(v))


def _fmt_h(h: float) -> str:
    return "unter 1 h" if h < 1 else f"{int(h)}–{int(h) + 1} h"


RING_SCORE = {0: 0, 1: 1, 7: 1, 2: 2}
SLIPPERY_RANK = {3: 1, 4: 2, 5: 3, 6: 4}


def _r2(v: float) -> float:
    return math.floor(v * 100 + 0.5) / 100  # wie Math.round im Frontend


def combine_road_stations(stations: Any, max_km: float = 30, now: datetime | None = None) -> dict | None:
    """3.9.8 · wie combineRoadStations() im Frontend (WeatherRouter road_ring ab WR 1.0.7.5).

    Nur frische Messstellen in Reichweite; Glätte einer Messstelle zählt immer, sonst entfernungsgewichtetes
    Mittel (1/d², d ≥ 1 km) von trocken 0 · feucht/nicht trocken 1 · nass 2 (< 0,5 Trocken, < 1,5 Feucht, sonst Nass).
    """
    now = now or datetime.now(timezone.utc)

    def age(st):
        t = _time(st.get("observed_at"))
        return None if t is None else (now - t).total_seconds() / 60

    use = [st for st in (stations if isinstance(stations, list) else []) if isinstance(st, dict)
           and isinstance(st.get("condition_code"), int) and not isinstance(st.get("condition_code"), bool) and st["condition_code"] in OBS_CODES
           and _n(st.get("distance_km")) is not None and st["distance_km"] <= max_km
           and age(st) is not None and -5 <= age(st) <= OBS_MAX_AGE_MIN]
    if not use:
        return None
    w = lambda st: 1 / max(1.0, st["distance_km"]) ** 2
    slips = sorted((st for st in use if st["condition_code"] in SLIPPERY_RANK), key=lambda st: (-SLIPPERY_RANK[st["condition_code"]], st["distance_km"]))
    slip = slips[0] if slips else None
    score = None
    if slip:
        condition = slip["condition_code"]
    else:
        score = _r2(sum(w(st) * RING_SCORE[st["condition_code"]] for st in use) / sum(w(st) for st in use))
        condition = 0 if score < 0.5 else 1 if score < 1.5 else 2
    temps = [st for st in use if _n(st.get("surface_temperature_c")) is not None]
    return {"condition": condition,
            "temperature": _r2(sum(w(st) * st["surface_temperature_c"] for st in temps) / sum(w(st) for st in temps)) if temps else None,
            "age_min": max(age(st) for st in use),
            "station": slip["station_id"] if slip else use[0]["station_id"] if len(use) == 1 else f"{len(use)} Messstellen",
            "distance_km": slip["distance_km"] if slip else min(st["distance_km"] for st in use),
            "combined": len(use) > 1 and not slip, "score": score,
            "stations": [{"station_id": st.get("station_id"), "name": st.get("name"), "distance_km": st["distance_km"], "condition_code": st["condition_code"],
                          "label": CONDITION_LABELS[OBS_CODES[st["condition_code"]]], "water_film_mm": _n(st.get("water_film_mm")),
                          "temperature": _n(st.get("surface_temperature_c")), "observed_at": st.get("observed_at")} for st in use]}


def assess_road(obs: dict | None = None, forecast: dict | None = None, local: dict | None = None, max_station_km: float | None = None) -> dict:
    """Wie assessRoad() im Frontend: bestätigter Regen oder Nässesensor am Standort → Fahrbahn nass (Glätte bleibt)."""
    a = _assess_road_core(obs, forecast, local, max_station_km)
    local = local or {}
    o = obs if a["station"] else None
    rc = a["road_condition"]
    src = ("stations" if (o or {}).get("combined") else "station") if rc else None
    if (local.get("rain") is True or local.get("wet_sensor") is True) and (rc is None or rc in ("Trocken", "Feucht", "Nicht trocken")):
        why = "eigene Station: Niederschlag" if local.get("rain") is True else "eigene Station: Nässesensor"
        if rc and rc != "Nass":
            a["evidence"] = [x for x in a["evidence"] if not x.startswith("Messstelle trocken, ")] + [f"{'Messstellen im Mittel' if (o or {}).get('combined') else 'Messstelle'} {rc.lower()}, {why}"]
        rc, src = "Nass", "local"
    return {**a, "road_condition": rc, "road_condition_source": src, "stations": (o or {}).get("stations")}


def _assess_road_core(obs: dict | None = None, forecast: dict | None = None, local: dict | None = None, max_station_km: float | None = None) -> dict:
    """Gleiche Regeln wie assessRoadCore() im Frontend."""
    evidence: list[str] = []
    far = bool(obs) and _n(max_station_km) is not None and _n(obs.get("distance_km")) is not None and obs["distance_km"] > max_station_km
    if far:
        evidence.append(f"Messstelle {_fmt(obs['distance_km'])} km entfernt – außerhalb der eingestellten Reichweite ({_fmt(max_station_km)} km)")
    o = obs if not far and obs and _n(obs.get("age_min")) is not None and obs["age_min"] <= OBS_MAX_AGE_MIN else None
    oc = OBS_CODES.get(o.get("condition")) if o else None
    ot = _n(o.get("temperature")) if o else None
    local = local or {}
    lt, ld, lr = _n(local.get("temperature")), _n(local.get("dew_point")), _n(local.get("rain_rate"))
    lw = local.get("wet") is True or (lr is not None and lr > 0)
    if obs and not o and not far:
        evidence.append("Straßenmessung zu alt")
    if oc in ("ice", "glaze"):
        return _result("measured", "ice", o, oc, ot, None, evidence + [f"Messstelle meldet {CONDITION_LABELS[oc]}"])
    if oc == "snow":
        return _result("measured", "snow", o, oc, ot, None, evidence + ["Messstelle meldet Schnee"])
    if oc == "rime":
        return _result("measured", "frost", o, oc, ot, None, evidence + ["Messstelle meldet Reif"])
    fh = _n(forecast.get("hours_ahead")) if forecast else None
    fc = FORECAST_CODES.get(forecast.get("condition")) if forecast and fh is not None and 0 <= fh <= FORECAST_HOURS else None
    fkind = {"glaze": "ice", "freezing_wet": "freezing_wet", "snow": "snow", "rime": "frost"}.get(fc)
    possible = None
    if oc in ("moist", "wet", "not_dry") and ot is not None and ot <= FREEZE_C:
        possible = ("freezing_wet", f"Nasse Fahrbahn bei {_fmt(ot)} °C")
    elif lw and ((lt is not None and lt <= FREEZE_C) or (ot is not None and ot <= 0)):
        possible = ("black_ice", "Niederschlag/Nässe bei Frost" + (f" (lokal {_fmt(lt)} °C)" if lt is not None else ""))
    elif ot is not None and ot <= 0 and lt is not None and ld is not None and lt - ld <= 1:
        possible = ("frost", "Fahrbahn unter 0 °C bei feuchter Luft")
    fl = set(local.get("flags") or [])
    if not possible:
        if "freezing_rain_possible" in fl:
            possible = ("black_ice", "Eigene Station: gefrierender Regen möglich")
        elif "ice" in fl:
            possible = ("ice", "Eigene Station: Glätte erkannt")
        elif ("snow_possible" in fl or "sleet_possible" in fl) and (lt is None or lt <= 1.5):
            possible = ("snow", "Eigene Station: " + ("Schneefall" if "snow_possible" in fl else "Schneeregen") + " möglich")
        elif "hoarfrost_possible" in fl or "sunrise_ice_possible" in fl:
            possible = ("frost", "Eigene Station: Reif/Eisansatz möglich")
    note = local.get("note") if lw and isinstance(local.get("note"), str) else None
    if fkind and not (possible and possible[0] == "black_ice"):
        return _result("forecast", fkind, o, oc, ot, forecast, evidence + [f"Prognose: {CONDITION_LABELS[fc]} in {_fmt_h(fh)}"], note)
    if possible:
        return _result("possible", possible[0], o, oc, ot, forecast, evidence + [possible[1]], note)
    return _result("none", None, o, oc, ot, None, evidence + ([f"Messstelle trocken, {note}"] if note and oc == "dry" else []), note)


def _result(level, kind, o, oc, ot, forecast, evidence, note=None):
    if level == "none":
        label = f"Keine Glätte · {note}" if note else "Keine Glätte gemeldet" if oc else "Keine Glättehinweise"
    else:
        label = KIND_LABELS[kind] + {"measured": " gemessen", "forecast": " vorhergesagt", "possible": " möglich"}[level]
    return {
        "level": level, "kind": kind, "label": label, "slippery_possible": level != "none",
        "road_condition": CONDITION_LABELS[oc] if oc else None, "road_temperature": ot,
        "station": (o or {}).get("station"), "distance_km": _n((o or {}).get("distance_km")),
        "observation_age_min": _n((o or {}).get("age_min")),
        "forecast_hours": _n(forecast.get("hours_ahead")) if level == "forecast" and forecast else None,
        "local_note": note, "evidence": evidence,
    }


def _time(v: Any) -> datetime | None:
    if not isinstance(v, str):
        return None
    try:
        t = datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=timezone.utc)


def parse_resolution(raw: Any, capability: str, source_class: str, kind: str) -> dict | None:
    """Wie normalizeRoadValue() im Frontend: nur bestätigte DWD-Werte, sonst None."""
    if not isinstance(raw, dict) or raw.get("status") != "ready" or raw.get("capability") != capability:
        return None
    if raw.get("contract_version") not in (None, 1):
        return None
    res, prov = raw.get("resource") or {}, raw.get("provenance") or {}
    if res.get("type") != "value" or prov.get("provider_id") != "dwd" or prov.get("source_class") != source_class:
        return None
    if (raw.get("freshness") or {}).get("stale") is True:
        return None
    v = ((res.get("payload") or {}).get("values") or {}).get(capability)
    if not isinstance(v, dict) or _n(v.get("value")) is None:
        return None
    if kind == "condition":
        ok = v.get("unit") == "dwd_swsmos_RC" if source_class == "model" else v.get("unit") in ("dwd_020241", "wmo_020138")
        if not ok or not float(v["value"]).is_integer():
            return None
        value: Any = int(v["value"])
    else:
        if v.get("unit") != "°C" or not -120 <= v["value"] <= 100:
            return None
        value = float(v["value"])
    stamp = _time(v.get("data_time")) or _time((raw.get("freshness") or {}).get("data_time"))
    valid = _time(v.get("valid_at")) if source_class == "model" else None
    if stamp is None or (source_class == "model" and valid is None):
        return None
    station = v.get("station") if isinstance(v.get("station"), dict) else {}
    dist = _n(v.get("distance_km"))
    if dist is None:
        dist = _n(station.get("distance_km"))
    return {"value": value, "data_time": stamp, "valid_at": valid, "station": str(station.get("station_id"))[:32] if station.get("station_id") else None, "distance_km": dist}


def build_inputs(rows: dict[str, dict | None], local: dict, now: datetime, ring: Any = None, max_km: float = 30) -> tuple[dict | None, dict | None, dict]:
    oc, ot, fc, ft = (rows.get(k) for k in ("obs_condition", "obs_temperature", "fc_condition", "fc_temperature"))
    obs = None
    if oc or ot:
        first = oc or ot
        obs = {"condition": oc["value"] if oc else None, "temperature": ot["value"] if ot else None,
               "age_min": (now - first["data_time"]).total_seconds() / 60,
               "station": (oc or {}).get("station") or (ot or {}).get("station"),
               "distance_km": (oc or {}).get("distance_km") if (oc or {}).get("distance_km") is not None else (ot or {}).get("distance_km")}
    forecast = None
    if fc:
        forecast = {"condition": fc["value"], "temperature": ft["value"] if ft else None, "hours_ahead": (fc["valid_at"] - now).total_seconds() / 3600}
    multi = combine_road_stations(ring, max_km, now) if ring else None
    if multi:
        obs = {**multi, "temperature": multi["temperature"] if multi["temperature"] is not None else (obs or {}).get("temperature")}
    return obs, forecast, local


def local_inputs(hass: Any, configuration: dict) -> dict:
    """Eigene Station über die konfigurierten Rollen (keine Entity-ID im Code)."""
    sources = configuration.get("sources", {})

    def read(role: str):
        src = sources.get(role) or {}
        if src.get("mode") not in ("entity", "auto") or not src.get("entity") or role not in SOURCES:
            return None
        return converted(hass.states.get(src["entity"]), SOURCES[role])

    ev = local_evidence(aie_flags(hass), aie_messwerte(hass), read("rain_detected") == 1 or read("surface_moisture") == 1, read("rain_rate"))
    return {"temperature": read("temperature"), "dew_point": read("dew_point"), "rain_rate": read("rain_rate"),
            "wet": ev["wet"], "rain": ev["rain_confirmed"], "wet_sensor": ev["wet_sensor"], "flags": ev["flags"], "note": ev["note"]}


AIE_STATE = "sensor.wetterstation_wetterzustand"
AIE_ACTIVE = "sensor.wetterstation_aie_bewertung"
SATURATION_RH, SATURATION_SPREAD = 97, 1
RAIN_FLAGS = ("drizzle_possible", "light_rain", "moderate_rain", "heavy_rain", "freezing_rain_possible", "sleet_possible", "snow_possible", "precip_recent")


def aie_flags(hass: Any) -> list[str]:
    """Aktuelle AIE-Zustände (bestätigt + aktiv) der eigenen Station."""
    out: list[str] = []
    st = hass.states.get(AIE_STATE)
    if st is not None:
        if st.state not in (None, "unknown", "unavailable"):
            out.append(st.state)
        out += [x for x in (st.attributes.get("nebenzustaende") or []) if isinstance(x, str)]
    act = hass.states.get(AIE_ACTIVE)
    if act is not None:
        out += [x for x in (act.attributes.get("zustaende") or []) if isinstance(x, str)]
    return list(dict.fromkeys(out))


def aie_messwerte(hass: Any) -> dict:
    st = hass.states.get(AIE_STATE)
    m = st.attributes.get("messwerte") if st is not None else None
    return m if isinstance(m, dict) else {}


def local_evidence(flags=None, messwerte=None, sensor_wet=False, rain_rate=None) -> dict:
    """Gleiche Regeln wie localEvidence() im Frontend: nie „trocken“ bei Niesel/Regen/Nässe/Sättigung."""
    fl = list(dict.fromkeys(flags or []))
    f = messwerte if isinstance(messwerte, dict) else {}
    rh, spread = _n(f.get("humidity")), _n(f.get("dew_delta"))
    rate = _n(rain_rate) if _n(rain_rate) is not None else _n(f.get("rain_rate"))
    drizzle = "drizzle_possible" in fl
    rain = drizzle or any(k in fl for k in RAIN_FLAGS) or f.get("rain_observed") is True or (rate is not None and rate > 0)
    wet_sensor = sensor_wet is True or f.get("wet") in (1, True)
    saturated = rh is not None and rh >= SATURATION_RH and (spread is None or spread <= SATURATION_SPREAD)
    wet = rain or wet_sensor or saturated
    note = ("am Standort Nieselregen" if drizzle else "am Standort Niederschlag" if rain else "am Standort nass (Sensor)" if wet_sensor
            else f"am Standort feucht (Luftfeuchte {round(rh)} %)" if saturated else None)
    rain_confirmed = f.get("rain_observed") is True or (rate is not None and rate > 0) or any(k in fl for k in ("light_rain", "moderate_rain", "heavy_rain", "precip_recent"))
    return {"wet": wet, "rain": rain, "rain_confirmed": rain_confirmed, "drizzle": drizzle, "saturated": saturated, "wet_sensor": wet_sensor, "humidity": rh, "note": note, "flags": fl}


def entity_states(result: dict | None, obs: dict | None, forecast: dict | None, meta: dict) -> dict[str, tuple[Any, dict]]:
    """Werte für die vier Sensoren. None = nicht verfügbar (kein WeatherRouter / keine Daten)."""
    base = {"quelle": "Deutscher Wetterdienst über WeatherRouter", **meta}
    if result is None:
        return {e: (None, dict(base)) for e in ROAD_ENTITIES}
    attrs = {**base, "stufe": result["level"], "art": result["kind"], "bewertung": result["label"], "hinweise": result["evidence"],
             "messstelle": result["station"], "entfernung_km": result["distance_km"], "messalter_min": None if result["observation_age_min"] is None else round(result["observation_age_min"]),
             "zustand_quelle": {"local": "eigene Station", "stations": "Mittel mehrerer Messstellen", "station": "Messstelle"}.get(result.get("road_condition_source")),
             "messstellen": [{"id": x["station_id"], "name": x.get("name"), "km": x["distance_km"], "zustand": x["label"], "zustand_code": x["condition_code"],
                              "wasserfilm_mm": x["water_film_mm"], "fahrbahntemperatur": x.get("temperature"), "gemessen": x.get("observed_at")}
                             for x in (result.get("stations") or [])]}
    assessable = obs is not None or forecast is not None or result["level"] != "none"
    fc_attrs = {**base}
    if forecast is not None:
        fc_attrs.update(zustand=CONDITION_LABELS.get(FORECAST_CODES.get(forecast.get("condition")), None), in_stunden=round(forecast["hours_ahead"], 1), temperatur=forecast.get("temperature"))
    fc_value = None
    if forecast is not None:
        fc_value = result["label"] if result["level"] == "forecast" else "Keine Glätte vorhergesagt"
    return {
        ENTITY_POSSIBLE: (result["slippery_possible"] if assessable else None, attrs),
        ENTITY_CONDITION: (result["road_condition"], attrs),
        ENTITY_TEMPERATURE: (None if result["road_temperature"] is None else round(result["road_temperature"], 1), attrs),
        ENTITY_FORECAST: (fc_value, fc_attrs),
    }


BRIDGE_MODULE = "custom_components.weather_router.consumer_bridge"


def bridge():
    """WeatherRouter-Brücke, falls schon geladen; sonst None. Importiert nie im Event-Loop (3.9.9)."""
    return sys.modules.get(BRIDGE_MODULE)


async def async_bridge(hass: Any):
    """WeatherRouter-Brücke optional laden; ohne WR (oder älter als 1.0.6.0) None.

    3.9.9: Der erste Import läuft im Import-Executor von Home Assistant. Bisher lief er im Event-Loop,
    und Home Assistant meldete „Detected blocking call to import_module … inside the event loop“."""
    mod = bridge()
    if mod is not None or not hasattr(hass, "async_add_import_executor_job"):
        return mod
    try:
        return await hass.async_add_import_executor_job(importlib.import_module, BRIDGE_MODULE)
    except Exception:  # ImportError und alles Weitere: WSP bleibt unberührt
        return None


class RoadMonitor:
    """Abruf alle 15 min, nie parallel; Ergebnis über runtime.state()."""

    def __init__(self, hass: Any, configuration_getter, on_update) -> None:
        self.hass = hass
        self._config = configuration_getter
        self._on_update = on_update
        self._busy = False
        self.forecast_hazards: list[dict] = []
        self.warnings: list[dict] = []
        self._official_warnings: list[dict] = []
        self.warning_assessment = {'complete':False,'reason':'not_checked'}
        self.stations: list[dict] = []
        self.gauges: list[dict] = []
        self.states: dict[str, tuple[Any, dict]] = entity_states(None, None, None, {"grund": "noch_nicht_geprueft"})

    def state(self, eid: str) -> tuple[Any, dict]:
        return self.states.get(eid, (None, {}))

    async def async_update(self, *_: Any) -> None:
        if self._busy:
            return
        self._busy = True
        try:
            self.states = await self._collect()
        finally:
            self._busy = False
        self._on_update()

    async def _collect(self) -> dict[str, tuple[Any, dict]]:
        now = datetime.now(timezone.utc)
        meta = {"geprueft": now.isoformat(timespec="seconds")}
        if "weather_router" not in self.hass.config.components:
            return entity_states(None, None, None, {**meta, "grund": "weatherrouter_nicht_installiert"})
        mod = await async_bridge(self.hass)
        if mod is None:
            return entity_states(None, None, None, {**meta, "grund": "weatherrouter_ohne_bruecke"})
        lat, lon = _n(self.hass.config.latitude), _n(self.hass.config.longitude)
        if lat is None or lon is None:
            return entity_states(None, None, None, {**meta, "grund": "standort_fehlt"})
        rows: dict[str, dict | None] = {}
        for key, (cap, cls, kind) in CAPS.items():
            req = {"contract_version": 1, "capability": cap, "context": {"type": "point", "latitude": lat, "longitude": lon},
                   "time": {"mode": "latest"}, "requirements": {"resource_types": ["value"], "source_classes": [cls]},
                   "consumer_id": "weather_station_premium"}
            try:
                rows[key] = parse_resolution(await mod.async_consumer_resolve(self.hass, req), cap, cls, kind)
            except Exception:
                rows[key] = None
        pro = (self._config() or {}).get("pro") or {}
        max_km = pro.get("road_station_max_km", 30) if isinstance(pro.get("road_station_max_km", 30), (int, float)) else 30
        ring = None
        if hasattr(mod, "async_consumer_road_ring"):  # WR ab 1.0.7.5: mehrere Messstellen
            try:
                res = await mod.async_consumer_road_ring(self.hass, {"contract_version": 1, "context": {"type": "point", "latitude": lat, "longitude": lon},
                    "radius_km": max(5, min(50, int(max_km))), "max_stations": 3, "consumer_id": "weather_station_premium"})
                ring = res.get("stations") if isinstance(res, dict) and res.get("status") == "available" else None
            except Exception:
                ring = None
        obs, forecast, local = build_inputs(rows, local_inputs(self.hass, self._config()), now, ring, max_km)
        result = assess_road(obs, forecast, local, pro.get("road_station_max_km", 30))
        await self._collect_forecast(mod, lat, lon, now)
        return entity_states(result, obs, forecast, {**meta, "grund": "bereit"})

    async def _collect_forecast(self, mod, lat: float, lon: float, now: datetime) -> None:
        """MOSMIX 12 h (Böen, Wetter, Temperatur, Niederschlag) für sensor.wetterstation_gefahr; fehlend = leer."""
        from datetime import timedelta
        from .hazards import FORECAST_CAPS, forecast_hazards, series_points
        if not hasattr(mod, "async_consumer_station_series"):
            self.forecast_hazards = []
            self.warnings = []
            return
        now_ms = now.timestamp() * 1000
        series: dict[str, list] = {}
        for key, cap in FORECAST_CAPS.items():
            req = {"contract_version": 1, "capability": cap, "context": {"type": "point", "latitude": lat, "longitude": lon},
                   "start": (now - timedelta(minutes=5)).isoformat().replace("+00:00", "Z"),
                   "end": (now + timedelta(hours=12)).isoformat().replace("+00:00", "Z"), "limit": 48, "consumer_id": "weather_station_premium"}
            try:
                series[key] = series_points(await mod.async_consumer_station_series(self.hass, req), now_ms)
            except Exception:
                series[key] = []
        try:
            from homeassistant.util import dt as dt_util
            tz = dt_util.DEFAULT_TIME_ZONE
        except Exception:
            tz = None
        # Selbstkorrektur: Abweichung eigene Station − MOSMIX lernen und auf die Temperaturprognose anwenden.
        from .forecast_bias import corrected, forecast_now
        bias = getattr(self, "bias", None)
        if bias is not None:
            if bias.update(aie_messwerte(self.hass).get("temperature"), forecast_now(series.get("temps", []), now_ms), now.isoformat(timespec="minutes")):
                saver = getattr(self, "save_bias", None)
                if saver:
                    saver()
        temps = corrected(series.get("temps", []), bias.value() if bias is not None else None)
        self.forecast_hazards = forecast_hazards(series.get("gusts", []), series.get("codes", []), temps, series.get("precip", []), now_ms=now_ms, tz=tz)
        self.stations = []
        if hasattr(mod, "async_consumer_station_ring"):
            pro = (self._config() or {}).get("pro") or {}
            req = {"contract_version": 1, "context": {"type": "point", "latitude": lat, "longitude": lon},
                   "radius_km": max(5, min(100, int(pro.get("observation_radius_km", 30)))), "max_stations": 6, "consumer_id": "weather_station_premium"}
            try:
                res = await mod.async_consumer_station_ring(self.hass, req)
                self.stations = res.get("stations", []) if isinstance(res, dict) and res.get("status") == "available" else []
            except Exception:
                self.stations = []
        from .hazards import FLOOD_CAPABILITY, UV_CAPABILITY, first_number, flood_warnings, uv_hazard, POLLEN_CAPS, pollen_hazard
        pro_cfg = (self._config() or {}).get("pro") or {}
        self.gauges = []
        if pro_cfg.get("gauges_enabled") is True and hasattr(mod, "async_consumer_gauges"):
            req = {"contract_version": 1, "context": {"type": "point", "latitude": lat, "longitude": lon}, "consent": True,
                   "radius_km": max(5, min(50, int(pro_cfg.get("observation_radius_km", 25)))), "max_stations": 6, "consumer_id": "weather_station_premium"}
            try:
                res = await mod.async_consumer_gauges(self.hass, req)
                self.gauges = res.get("stations", []) if isinstance(res, dict) and res.get("status") == "available" else []
            except Exception:
                self.gauges = []
        extra: list[dict] = []
        if hasattr(mod, "async_consumer_resolve"):
            base = {"contract_version": 1, "context": {"type": "point", "latitude": lat, "longitude": lon}, "time": {"mode": "latest"},
                    "consumer_id": "weather_station_premium"}
            try:
                extra = flood_warnings(await mod.async_consumer_resolve(self.hass, {**base, "capability": FLOOD_CAPABILITY,
                                       "requirements": {"resource_types": ["hazard_feed"]}}), now_ms)
            except Exception:
                extra = []
            try:
                uv = uv_hazard(first_number(await mod.async_consumer_resolve(self.hass, {**base, "capability": UV_CAPABILITY})))
                if uv:
                    self.forecast_hazards = [*self.forecast_hazards, uv]
            except Exception:
                pass
            pv = {}
            for cap in POLLEN_CAPS:
                try:
                    pv[cap] = first_number(await mod.async_consumer_resolve(self.hass, {**base, "capability": cap}))
                except Exception:
                    pv[cap] = None
            ph = pollen_hazard(pv)
            if ph:
                self.forecast_hazards = [*self.forecast_hazards, ph]
        from .hazards import WARNING_CAPABILITY, official_warnings
        if hasattr(mod, "async_consumer_resolve"):
            req = {"contract_version": 1, "capability": WARNING_CAPABILITY, "context": {"type": "point", "latitude": lat, "longitude": lon},
                   "time": {"mode": "latest"}, "requirements": {"resource_types": ["hazard_feed"], "source_classes": ["warning"]},
                   "consumer_id": "weather_station_premium"}
            try:
                result = await mod.async_consumer_resolve(self.hass, req)
                if hasattr(mod,'async_consumer_warning_center'):
                    from .warning_assessment import catalogue_resolution
                    try:
                        current = await mod.async_consumer_warning_center(self.hass,{
                            'contract_version':1,'context':req['context'],'consumer_id':'weather_station_premium',
                            'radius_km':((self._config() or {}).get('pro') or {}).get('observation_radius_km',30),'include_history':False})
                        result = catalogue_resolution(current)
                    except Exception:
                        pass  # DWD point result survives independent catalogue failure.
                if result.get('status')!='ready':
                    raise ValueError('warning_source_unavailable')
                self._official_warnings = official_warnings(result, now_ms)
                from .warning_assessment import assess_spatial
                payload = (result.get('resource') or {}).get('payload') or {}
                source = next((s for s in payload.get('source_diagnostics',[]) if s.get('provider_id')=='dwd'),{})
                spatial = payload.get('spatial_filter') if (result.get('provenance') or {}).get('provider_id')=='dwd' else source.get('spatial_filter')
                self.warning_assessment = assess_spatial(spatial or {})
                if (result.get('freshness') or {}).get('stale'):
                    self.warning_assessment.update(complete=False,reason='stale')
            except Exception:
                self.warning_assessment = {'complete':False,'reason':'source_error'}
        from .warning_assessment import warning_period
        self._official_warnings = [{**w,'period':warning_period(w,now_ms)} for w in self._official_warnings]
        self._official_warnings = [w for w in self._official_warnings if w['period'] in ('active','upcoming')]
        self.warnings = [*self._official_warnings, *extra]
