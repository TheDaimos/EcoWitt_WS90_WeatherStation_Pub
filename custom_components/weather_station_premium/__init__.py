"""Thin native shell. All weather entities/configuration remain in the unchanged PKG."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from homeassistant.components import frontend
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import callback
from homeassistant.exceptions import ConfigEntryError
from homeassistant.helpers.event import async_track_state_change_event

from .bootstrap import central_configured, normalize_options, panel_card
from .const import CONF_BOOTSTRAP, CONF_SIDEBAR, DOMAIN, NAME, PANEL_ELEMENT, PANEL_PATH, STATIC_PATH, VERSION


@dataclass(slots=True)
class RuntimeData:
    owns_panel: bool = False


async def async_setup(hass, config):
    state = hass.data.setdefault(DOMAIN, {})
    if not state.get("static_registered"):
        await hass.http.async_register_static_paths([
            StaticPathConfig(STATIC_PATH, str(Path(__file__).parent / "www"), False)
        ])
        state["static_registered"] = True
    return True


async def async_setup_entry(hass, entry):
    try:
        options = normalize_options(dict(entry.options), hass)
    except ValueError as err:
        raise ConfigEntryError("Invalid Weather Station Premium panel options") from err
    state = hass.data.setdefault(DOMAIN, {})
    runtime = getattr(entry, "runtime_data", None)
    if not isinstance(runtime, RuntimeData):
        runtime = entry.runtime_data = RuntimeData()
    if options.get(CONF_SIDEBAR, True):
        if frontend.async_panel_exists(hass, PANEL_PATH):
            if not runtime.owns_panel or state.get("panel_entry") != entry.entry_id:
                raise ConfigEntryError("Sidebar path weather-station-premium is already in use")
        else:
            frontend.async_register_built_in_panel(
                hass, component_name="custom", sidebar_title=NAME,
                sidebar_icon="mdi:weather-partly-cloudy", frontend_url_path=PANEL_PATH,
                config={"card_config": panel_card(options), "integration_version": VERSION, "_panel_custom": {
                    "name": PANEL_ELEMENT, "embed_iframe": False, "trust_external": False,
                    "handle_safe_area": False, "module_url": f"{STATIC_PATH}/panel.js?v={VERSION}",
                }}, require_admin=False,
            )
            runtime.owns_panel = True
            state["panel_entry"] = entry.entry_id
    if options != dict(entry.options):
        hass.config_entries.async_update_entry(entry, options=options)

    @callback
    def discard_confirmed_bootstrap(event):
        # Source mappings were only an initial import. The existing PKG is the
        # sole authority after its explicit, admin-protected confirmation.
        if CONF_BOOTSTRAP in entry.options and central_configured(hass):
            updated = dict(entry.options)
            updated.pop(CONF_BOOTSTRAP)
            hass.config_entries.async_update_entry(entry, options=updated)

    # Register exactly once for this loaded entry; never subscribe all sensors.
    if not state.get("bootstrap_listener"):
        from .const import CONFIG_ENTITY
        unsubscribe = async_track_state_change_event(hass, [CONFIG_ENTITY], discard_confirmed_bootstrap)
        @callback
        def release_bootstrap():
            if state.pop("bootstrap_listener", None) is release_bootstrap:
                unsubscribe()
        state["bootstrap_listener"] = release_bootstrap
        entry.async_on_unload(release_bootstrap)
    return True


async def async_unload_entry(hass, entry):
    state = hass.data.get(DOMAIN, {})
    runtime = getattr(entry, "runtime_data", None)
    if isinstance(runtime, RuntimeData) and runtime.owns_panel and state.get("panel_entry") == entry.entry_id:
        if frontend.async_panel_exists(hass, PANEL_PATH):
            frontend.async_remove_panel(hass, PANEL_PATH, warn_if_unknown=False)
        runtime.owns_panel = False
        state.pop("panel_entry", None)
    unsubscribe = state.get("bootstrap_listener")
    if unsubscribe is not None:
        unsubscribe()
    return True
