"""Validate only panel bootstrap data; never write the PKG or its state."""
from __future__ import annotations

import json
import re
from collections.abc import Mapping

from .const import AIE_ENTITY, CONFIG_ENTITY, CONF_BOOTSTRAP, CONF_CARD, CONF_SIDEBAR, PKG_VERSION


def central_configured(hass) -> bool:
    state = hass.states.get(CONFIG_ENTITY)
    config = state.attributes.get("config") if state else None
    return isinstance(config, Mapping) and config.get("schema") == 1


def package_status(hass) -> str:
    """Version is separate from sensor availability/meteorological quality."""
    aie = hass.states.get(AIE_ENTITY)
    config = hass.states.get(CONFIG_ENTITY)
    version = aie.attributes.get("version") if aie else None
    if config is None:
        return "missing"
    if version is None or config.state == "unavailable":
        return "unverified"
    return "ready" if str(version) == PKG_VERSION else "incompatible"


def normalize_options(options: dict, hass) -> dict:
    """Preserve display options verbatim and use sources only until central setup."""
    if type(options) is not dict:
        raise ValueError("invalid_options")
    result = dict(options)
    sidebar = result.get(CONF_SIDEBAR, True)
    if type(sidebar) is not bool:
        raise ValueError("invalid_sidebar")
    card = result.get(CONF_CARD, {})
    if type(card) is not dict:
        raise ValueError("invalid_card")
    try:
        if len(json.dumps(card, allow_nan=False)) > 32000:
            raise ValueError("invalid_card")
    except (TypeError, ValueError):
        raise ValueError("invalid_card") from None
    card = dict(card)
    if card.get("type", "custom:weather-station-premium") != "custom:weather-station-premium":
        raise ValueError("invalid_card")
    entities = card.pop("entities", result.get(CONF_BOOTSTRAP, {}))
    if type(entities) is not dict or any(
        type(key) is not str or (value is not None and type(value) is not str) or
        (value and not re.fullmatch(r"\w+\.\w+", value))
        for key, value in entities.items()
    ):
        raise ValueError("invalid_card")
    card["type"] = "custom:weather-station-premium"
    result.update({CONF_SIDEBAR: sidebar, CONF_CARD: card})
    result.pop(CONF_BOOTSTRAP, None)
    if entities and not central_configured(hass):
        result[CONF_BOOTSTRAP] = dict(entities)
    return result


def panel_card(options: dict) -> dict:
    return {**options.get(CONF_CARD, {}), "entities": dict(options.get(CONF_BOOTSTRAP, {}))}
