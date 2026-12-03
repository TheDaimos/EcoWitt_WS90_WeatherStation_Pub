"""Portable browser selection; set WSP_BROWSER_PATH to override the executable."""
import os
import shutil
from pathlib import Path


def browser_executable():
    configured = os.environ.get('WSP_BROWSER_PATH')
    if configured:
        return configured
    for name in ('chromium', 'chromium-browser', 'google-chrome', 'chrome'):
        if found := shutil.which(name):
            return found
    for path in (r'C:\Program Files\Google\Chrome\Application\chrome.exe',
                 r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'):
        if Path(path).exists():
            return path
    return None  # Playwright's own installed Chromium, if available.


def launch(browser_type, **kwargs):
    if browser_type.name != 'chromium':
        executable=Path(browser_type.executable_path)
        if os.name=='nt' and not executable.exists():
            cache=Path(os.environ.get('USERPROFILE',str(Path.home())))/'AppData/Local/ms-playwright'
            installed=cache/executable.parent.name/executable.name
            if installed.exists():
                return browser_type.launch(executable_path=str(installed),headless=True,**kwargs)
        return browser_type.launch(headless=True, **kwargs)
    return browser_type.launch(executable_path=browser_executable(), headless=True,
                               args=['--no-sandbox'], **kwargs)


def control(page, selector):
    """Use the real drawer toggle before interacting with its controls."""
    button = page.locator(selector)
    if not button.is_visible():
        page.locator('[data-system-toggle]').click()
    return button

