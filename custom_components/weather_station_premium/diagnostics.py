"""HA's existing admin-only diagnostics; deliberately exclude personal options."""
from .bootstrap import central_configured
from .const import FRONTEND_VERSION, PKG_VERSION, VERSION


async def async_get_config_entry_diagnostics(hass, entry):
    return {
        "integration_version": VERSION,
        "release_channel": "dev",
        "frontend_version": FRONTEND_VERSION,
        "legacy_reference_version": PKG_VERSION,
        "backend": "native",
        "central_configuration_present": central_configured(hass),
        "native_aie_backend": True,
        "ready": bool(getattr(entry,"runtime_data",None) and entry.runtime_data.ready),
        "migration": entry.data.get("migration_status","native"),
        # V3.5.1: content hash of the installed frontend; identifies the exact loaded build.
        "frontend_build": hass.data.get("weather_station_premium",{}).get("build"),
    }
