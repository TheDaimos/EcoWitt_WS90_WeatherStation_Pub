"""Selbstkorrektur der Temperaturprognose · Weather Station Premium (Christian Köhler).

Vergleicht bei jedem Straßenwetter-Lauf (15 min) den DWD-MOSMIX-Wert für „jetzt“ mit der Temperatur
der eigenen Station und lernt die typische Abweichung als gleitenden Mittelwert (exponentiell,
Halbwertszeit ≈ 8,5 h bei 15-min-Takt). Erst ab 8 Vergleichen wird die Korrektur angewendet und
auf ±5 °C begrenzt. Gespeichert werden nur drei Zahlen (keine Wetterdaten, kein Provider-Cache).
"""
from __future__ import annotations

from typing import Any

ALPHA = 0.02
MIN_COUNT = 8
MAX_ABS = 5.0
MATCH_WINDOW_MS = 30 * 60 * 1000
STORE_KEY = "weather_station_premium_forecast_bias"
STORE_VERSION = 1
ENTITY_BIAS = "sensor.wetterstation_prognose_abweichung"
BIAS_ENTITIES = (ENTITY_BIAS,)


def _num(v: Any) -> float | None:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return f if f == f and abs(f) != float("inf") else None


class ForecastBias:
    """Abweichung eigene Station − MOSMIX (positiv = bei dir wärmer als vorhergesagt)."""

    def __init__(self, data: dict | None = None) -> None:
        d = data if isinstance(data, dict) else {}
        self.mean = _num(d.get("mean")) or 0.0
        self.count = int(d.get("count") or 0)
        self.last = d.get("last")

    def update(self, observed: Any, forecast: Any, at: str | None = None) -> bool:
        o, f = _num(observed), _num(forecast)
        if o is None or f is None or abs(o - f) > 15:  # grobe Fehlmessung oder Stationsausfall
            return False
        err = o - f
        self.mean = err if self.count == 0 else (1 - ALPHA) * self.mean + ALPHA * err
        self.count += 1
        self.last = at
        return True

    def value(self) -> float | None:
        if self.count < MIN_COUNT:
            return None
        return max(-MAX_ABS, min(MAX_ABS, round(self.mean, 2)))

    def to_dict(self) -> dict:
        return {"mean": round(self.mean, 4), "count": self.count, "last": self.last}

    def state(self) -> tuple[Any, dict]:
        v = self.value()
        return (round(v, 1) if v is not None else None,
                {"stichproben": self.count, "angewendet": v is not None, "lernt_noch": v is None,
                 "letzter_vergleich": self.last, "bedeutung": "eigene Station minus DWD MOSMIX (positiv = bei dir wärmer)",
                 "quelle": "DWD MOSMIX über WeatherRouter, eigene Station"})


def forecast_now(temps: list[dict], now_ms: float) -> float | None:
    """MOSMIX-Wert, der „jetzt“ am nächsten liegt (höchstens 30 min entfernt)."""
    best = None
    for p in temps or []:
        t, v = p.get("t"), _num(p.get("v"))
        if t is None or v is None or abs(t - now_ms) > MATCH_WINDOW_MS:
            continue
        if best is None or abs(t - now_ms) < abs(best[0] - now_ms):
            best = (t, v)
    return best[1] if best else None


def corrected(temps: list[dict], bias: float | None) -> list[dict]:
    if not bias:
        return list(temps or [])
    return [{**p, "v": (_num(p.get("v")) + bias) if _num(p.get("v")) is not None else None} for p in temps or []]
