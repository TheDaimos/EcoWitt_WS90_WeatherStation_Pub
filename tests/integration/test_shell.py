"""Real HA Core setup/options/unload tests; no VM, recorder or device acceptance."""
from homeassistant.components import frontend
from homeassistant.config_entries import SOURCE_USER, ConfigEntryState
from homeassistant.data_entry_flow import FlowResultType

from custom_components.weather_station_premium.const import (
    AIE_ENTITY, CONFIG_ENTITY, CONF_BOOTSTRAP, CONF_CARD, CONF_SIDEBAR, DOMAIN, PANEL_PATH,
)


def package(hass, configured=True):
    hass.states.async_set(AIE_ENTITY, "unknown", {"version": "2.4.0"})
    hass.states.async_set(CONFIG_ENTITY, "7", {"config": {"schema": 1} if configured else {}})


async def create(hass, data=None):
    flow = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(flow["flow_id"], {"use_default_display": True, **(data or {})})
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.CREATE_ENTRY, result
    assert result["result"].state is ConfigEntryState.LOADED
    return result["result"]


async def test_existing_configuration_and_single_entry(hass):
    package(hass)
    before = dict(hass.states.get(CONFIG_ENTITY).attributes)
    entry = await create(hass, {CONF_SIDEBAR: True, CONF_CARD: {
        "type": "custom:weather-station-premium", "title": "My station",
        "view": {"preset": "one_pager"}, "weather_effects": {"engine": "living_plus"},
        "entities": {"temperature": "sensor.synthetic_temperature"},
    }})
    assert frontend.async_panel_exists(hass, PANEL_PATH)
    assert entry.options[CONF_CARD]["title"] == "My station"
    assert entry.options[CONF_CARD]["weather_effects"]["engine"] == "living_plus"
    assert CONF_BOOTSTRAP not in entry.options
    assert dict(hass.states.get(CONFIG_ENTITY).attributes) == before
    again = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert again["type"] is FlowResultType.ABORT
    assert len(hass.config_entries.async_entries(DOMAIN)) == 1


async def test_options_reload_unload_preserves_other_options_and_pkg(hass):
    package(hass)
    entry = await create(hass, {CONF_SIDEBAR: True})
    hass.config_entries.async_update_entry(entry, options={**entry.options, "future_option": "keep"})
    for visible in [False, True]:
        flow = await hass.config_entries.options.async_init(entry.entry_id)
        result = await hass.config_entries.options.async_configure(flow["flow_id"], {CONF_SIDEBAR: visible})
        await hass.async_block_till_done()
        assert result["type"] is FlowResultType.CREATE_ENTRY
        assert entry.state is ConfigEntryState.LOADED
        assert entry.options["future_option"] == "keep"
        assert frontend.async_panel_exists(hass, PANEL_PATH) is visible
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    assert not frontend.async_panel_exists(hass, PANEL_PATH)
    assert hass.states.get(CONFIG_ENTITY).state == "7"
    assert hass.states.get(AIE_ENTITY).attributes["version"] == "2.4.0"
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert frontend.async_panel_exists(hass, PANEL_PATH)


async def test_new_install_requires_explicit_pkg_acknowledgement(hass):
    flow = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(flow["flow_id"], {CONF_SIDEBAR: True})
    assert result["type"] is FlowResultType.FORM
    assert result["errors"]["base"] == "pkg_required"
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {CONF_SIDEBAR: True, "acknowledge_pkg": True, "use_default_display": True})
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["result"].state is ConfigEntryState.LOADED
    assert hass.states.get(CONFIG_ENTITY) is None
    assert hass.states.get(AIE_ENTITY) is None
    assert frontend.async_panel_exists(hass, PANEL_PATH)


async def test_bootstrap_discarded_only_after_central_confirmation(hass):
    package(hass, configured=False)
    entry = await create(hass, {CONF_SIDEBAR: True, CONF_CARD: {
        "title": "Keep display title", "entities": {"temperature": "sensor.synthetic_temperature"},
    }})
    assert entry.options[CONF_BOOTSTRAP] == {"temperature": "sensor.synthetic_temperature"}
    hass.states.async_set(CONFIG_ENTITY, "8", {"config": {"schema": 1}, "backup": {"schema": 1}})
    await hass.async_block_till_done()
    assert CONF_BOOTSTRAP not in entry.options
    assert entry.options[CONF_CARD]["title"] == "Keep display title"
    assert hass.states.get(CONFIG_ENTITY).state == "8"
    assert hass.states.get(CONFIG_ENTITY).attributes["backup"] == {"schema": 1}


async def test_conflicting_panel_is_not_removed(hass):
    package(hass)
    frontend.async_register_built_in_panel(hass, "custom", frontend_url_path=PANEL_PATH, config={"owner": "other"})
    flow = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(flow["flow_id"], {CONF_SIDEBAR: True, "use_default_display": True})
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["result"].state is ConfigEntryState.SETUP_ERROR
    assert frontend.async_panel_exists(hass, PANEL_PATH)
