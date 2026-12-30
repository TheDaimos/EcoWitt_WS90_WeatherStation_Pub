"""Regenannäherung als HA-Sensoren (WSP, über WeatherRouter `precipitation_motion`, optional).

Christian Köhler · Weather Station Premium. Ohne WeatherRouter (oder Brücke < v4) bleiben beide
Sensoren nicht verfügbar; WSP funktioniert unverändert.
"""
from __future__ import annotations

import importlib

from datetime import datetime, timezone
from typing import Any

from .road import bridge, _n

INTERVAL_S = 5 * 60
NEAR_MIN = 60
ENTITY_APPROACH = "binary_sensor.wetterstation_regen_naehert_sich"
ENTITY_ARRIVAL = "sensor.wetterstation_regen_ankunft"
RAIN_ENTITIES = (ENTITY_APPROACH, ENTITY_ARRIVAL)
COMPASS_DE = {"N": "Norden", "NNO": "Nordnordost", "NO": "Nordost", "ONO": "Ostnordost", "O": "Osten", "OSO": "Ostsüdost",
              "SO": "Südost", "SSO": "Südsüdost", "S": "Süden", "SSW": "Südsüdwest", "SW": "Südwest", "WSW": "Westsüdwest",
              "W": "Westen", "WNW": "Westnordwest", "NW": "Nordwest", "NNW": "Nordnordwest"}


def reliability(arrival_min: float, correlation: float | None) -> str:
    c = max(0.0, min(1.0, 1.0 if correlation is None else float(correlation)))
    t = 1.0 if arrival_min <= 30 else 0.8 if arrival_min <= 60 else 0.55 if arrival_min <= 120 else 0.3
    v = c * t
    return "hoch" if v >= 0.7 else "mittel" if v >= 0.45 else "gering"


def rain_states(res: dict | None, meta: dict) -> dict[str, tuple[Any, dict]]:
    base = {"quelle": "Deutscher Wetterdienst (Radar) über WeatherRouter", **meta}
    if not isinstance(res, dict) or res.get("status") != "available":
        reason = (res or {}).get("reason") if isinstance(res, dict) else None
        return {e: (None, {**base, **({"grund": reason} if reason else {})}) for e in RAIN_ENTITIES}
    m, t = res.get("motion") or {}, res.get("track") or {}
    begin = t.get("begin_min")
    attrs = {**base, "zugrichtung": "aus " + COMPASS_DE.get(m.get("from_compass"), str(m.get("from_compass"))),
             "geschwindigkeit_kmh": m.get("speed_km_h"), "entfernung_km": t.get("nearest_wet_km"),
             "spitze_mm_h": (t.get("peak") or {}).get("rate_mm_h"), "beobachtet": res.get("observed_at"), "verfahren": res.get("method")}
    if begin is None:
        return {ENTITY_APPROACH: (False, {**attrs, "zuverlaessigkeit": None}), ENTITY_ARRIVAL: (None, {**attrs, "zuverlaessigkeit": None})}
    rel = reliability(begin, m.get("correlation"))
    attrs["zuverlaessigkeit"] = rel
    near = begin <= NEAR_MIN and rel != "gering"
    return {ENTITY_APPROACH: (near, attrs), ENTITY_ARRIVAL: (round(begin), attrs)}



async def _async_bridge(hass: Any):
    """Brücke ohne Import im Event-Loop (3.9.9): erst die geladene, sonst Import im Import-Executor."""
    mod = bridge()
    if mod is not None or not hasattr(hass, "async_add_import_executor_job"):
        return mod
    try:
        return await hass.async_add_import_executor_job(importlib.import_module, "custom_components.weather_router.consumer_bridge")
    except Exception:  # ohne WeatherRouter bleibt WSP unberührt
        return None

class RainMonitor:
    """Abruf alle 5 min, nie parallel; Ergebnis über runtime.state()."""

    def __init__(self, hass: Any, on_update, configuration_getter=None) -> None:
        self.hass = hass
        self._config = configuration_getter
        self._on_update = on_update
        self._busy = False
        self.states = rain_states(None, {"grund": "noch_nicht_geprueft"})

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
        meta = {"geprueft": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        if "weather_router" not in self.hass.config.components:
            return rain_states(None, {**meta, "grund": "weatherrouter_nicht_installiert"})
        mod = await _async_bridge(self.hass)
        if mod is None or not hasattr(mod, "async_consumer_precipitation_motion"):
            return rain_states(None, {**meta, "grund": "weatherrouter_zu_alt"})
        lat, lon = _n(self.hass.config.latitude), _n(self.hass.config.longitude)
        if lat is None or lon is None:
            return rain_states(None, {**meta, "grund": "standort_fehlt"})
        pro = ((self._config() if self._config else None) or {}).get("pro") or {}
        radius = max(20, min(150, int(pro.get("observation_radius_km", 30))))
        req = {"contract_version": 1, "context": {"type": "point", "latitude": lat, "longitude": lon}, "radius_km": radius,
               "consumer_id": "weather_station_premium"}
        try:
            res = await mod.async_consumer_precipitation_motion(self.hass, req)
        except Exception as exc:
            return rain_states(None, {**meta, "grund": getattr(exc, "code", None) or "abruf_fehlgeschlagen"})
        return rain_states(res, meta)
