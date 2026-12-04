"""Native installation/sidebar options; the existing Configuration Center owns AIE."""
from __future__ import annotations

import voluptuous as vol
from homeassistant import config_entries
from homeassistant.config_entries import OptionsFlowWithReload
from homeassistant.core import callback
from homeassistant.helpers import selector

from .bootstrap import normalize_options, package_status, panel_card
from .const import CONF_CARD, CONF_SIDEBAR, DOMAIN, NAME


def _schema(options=None, *, prerequisite=False, initial=False):
    options = options or {}
    fields = {
        vol.Required(CONF_SIDEBAR, default=options.get(CONF_SIDEBAR, True)): bool,
        vol.Optional(CONF_CARD, default=panel_card(options)): selector.ObjectSelector(),
    }
    if prerequisite:
        fields[vol.Required("acknowledge_pkg", default=False)] = bool
    if initial:
        fields[vol.Optional("use_default_display", default=False)] = bool
    return vol.Schema(fields)


class WeatherStationPremiumConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return WeatherStationPremiumOptionsFlow()

    async def async_step_user(self, user_input=None):
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        status = package_status(self.hass)
        errors = {}
        if user_input is not None:
            try:
                if status != "ready" and user_input.get("acknowledge_pkg") is not True:
                    raise ValueError("pkg_required")
                supplied = user_input.get(CONF_CARD, {})
                if type(supplied) is not dict:
                    raise ValueError("invalid_card")
                if not any(k != "type" and value for k, value in supplied.items()) and user_input.get("use_default_display") is not True:
                    raise ValueError("card_required")
                options = normalize_options({k: v for k, v in user_input.items() if k not in {"acknowledge_pkg", "use_default_display"}}, self.hass)
            except ValueError as err:
                errors["base"] = str(err)
            else:
                return self.async_create_entry(title=NAME, data={"display_bootstrap": "default" if user_input.get("use_default_display") else "provided"}, options=options)
        return self.async_show_form(
            step_id="user", data_schema=_schema(prerequisite=status != "ready", initial=True),
            errors=errors, description_placeholders={"pkg_status": status, "pkg_version": "2.4.0"},
        )


class WeatherStationPremiumOptionsFlow(OptionsFlowWithReload):
    async def async_step_init(self, user_input=None):
        errors = {}
        if user_input is not None:
            try:
                options = normalize_options({**self.config_entry.options, **{k: v for k, v in user_input.items() if k != "use_default_display"}}, self.hass)
            except ValueError as err:
                errors["base"] = str(err)
            else:
                return self.async_create_entry(data=options)
        return self.async_show_form(step_id="init", data_schema=_schema(self.config_entry.options), errors=errors)
