"""Use the same real HA harness as the proven GR native sidebar reference."""
import pytest

pytest_plugins = "pytest_homeassistant_custom_component"


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations):
    """Allow the repository's custom integration in isolated HA tests."""
