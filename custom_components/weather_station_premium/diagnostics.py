"""HA's existing admin-only diagnostics; deliberately exclude personal options."""
from .bootstrap import central_configured, package_status
from .const import FRONTEND_VERSION, PKG_VERSION, VERSION


async def async_get_config_entry_diagnostics(hass, entry):
    return {
        "integration_version": VERSION,
        "release_channel": "dev",
        "frontend_version": FRONTEND_VERSION,
        "required_pkg_version": PKG_VERSION,
        "pkg_status": package_status(hass),
        "central_configuration_present": central_configured(hass),
        "native_aie_backend": False,
    }
