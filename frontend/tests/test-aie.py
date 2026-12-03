"""Chromium integration tests on the actual self-contained demo; HA service calls are simulated."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch, control
import sys
p=Path(__file__).resolve().parents[1];out=Path(sys.argv[1]) if len(sys.argv)>1 else p/'previews';out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=launch(pw.chromium);page=b.new_page(viewport={'width':1366,'height':900},reduced_motion='reduce');page.set_default_timeout(12000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.evaluate("()=>{const store=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},configurable:true})}");page.set_content((p/'demo-standalone.html').read_text(encoding='utf-8'),timeout=30000);page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-aie-open]')",timeout=15000)
 page.evaluate("document.querySelector('main').style.width='100%'")
 for w,h in [(1920,1080),(1366,900),(1024,768),(820,1180),(600,900),(390,844),(320,640)]:
  page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(200);assert page.locator('.aie-primary').inner_text().upper().startswith('NEBELVERDACHT'),page.locator('.aie-primary').inner_text();assert page.locator('[data-aie-open]').count()==3
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
  # Ensure the three header groups do not overlap; the wide layout is truly centered.
  a=page.evaluate('''()=>{let q=s=>demoCard.shadowRoot.querySelector(s).getBoundingClientRect();return ['.aie-brand','.aie-center','.system-controls','header'].map(s=>{let b=q(s);return [b.left,b.top,b.right,b.bottom,b.width]})}''');
  if w>=1366:assert abs((a[1][0]+a[1][2])/2-(a[3][0]+a[3][2])/2)<2 and a[0][2]<=a[1][0] and a[1][2]<=a[2][0],(w,a)
  for name in ['.aie-center','.system-controls']:
   assert page.locator(name).is_visible()
  if w in (1366,820,390):page.locator('ha-card').screenshot(path=str(out/f'v2.1.0-{w}.png'),timeout=15000)
  print('responsive',w,flush=True)
 page.set_viewport_size({'width':1366,'height':900});page.evaluate('window.scrollTo(0,0)')
 for preset in ['master','one_pager','clean','climate','wind','rain','astronomy','ambient']:
  page.evaluate(f"demoCard._setPreset('{preset}')");assert page.locator('.aie-primary').is_visible();assert page.locator('[data-diag-gear]').is_visible();assert control(page,'[data-status]').text_content().strip()=='15/15 verfügbar';print('view',preset,flush=True)
 page.evaluate("demoCard._setPreset('master')");page.locator('ha-card').screenshot(path=str(out/'v2.1.0-master.png'));page.evaluate("demoCard._setPreset('one_pager')")
 # Primary opens journal, secondary opens current detail.
 if page.evaluate('demoCard._systemOpen'):page.locator('[data-system-toggle]').click()
 page.locator('.aie-primary').click();page.locator('.aie-journal-row').first.wait_for();assert page.locator('.aie-journal-row').count()>2;page.locator('[data-aie-hours="168"]').click();page.locator('.aie-journal-row').first.wait_for();assert page.locator('[data-aie-hours="168"]').get_attribute('aria-pressed')=='true';page.locator('.menu').screenshot(path=str(out/'v2.1.0-journal.png'));page.locator('[data-aie-tab=analysis]').click();assert page.get_by_text('Warum dieser Zustand?',exact=True).is_visible();page.locator('[data-close-menu]').click()
 page.locator('.aie-secondary').first.click();assert page.locator('.aie-current-cards').is_visible();page.locator('[data-close-menu]').click()
 # Settings + state suppression + threshold overrides + effect assignments.
 page.locator('[data-diag-gear]').click();page.locator('.menu').screenshot(path=str(out/'v2.1.0-settings.png'));page.locator('[data-aie-toggle="input_boolean.wsp_aie_pause"]').click();assert page.locator('.aie-primary').inner_text().upper().startswith('AIE PAUSIERT');page.locator('[data-aie-toggle="input_boolean.wsp_aie_pause"]').click();assert page.locator('.aie-primary').inner_text().upper().startswith('NEBELVERDACHT');page.locator('[data-aie-tab=states]').click();page.locator('[data-aie-toggle="input_boolean.wsp_aie_hide_fog_possible"]').click();assert page.locator('.aie-primary').inner_text().upper().startswith('TAU MÖGLICH');page.locator('[data-aie-toggle="input_boolean.wsp_aie_hide_fog_possible"]').click();assert page.locator('.aie-primary').inner_text().upper().startswith('NEBELVERDACHT')
 page.locator('[data-aie-tab=parameters]').click();page.locator('[data-aie-param=rh]').fill('97');page.locator('[data-aie-save=parameters]').click();assert page.evaluate("JSON.parse(demoHass.states['input_text.wsp_aie_parameters'].state).rh") == 97;page.locator('[data-aie-reset=parameters]').click();assert page.evaluate("demoHass.states['input_text.wsp_aie_parameters'].state")=='{}'
 page.locator('[data-aie-tab=effects]').click();page.locator('[data-aie-effect=fog]').select_option('clear');page.locator('[data-aie-save=effects]').click();assert page.evaluate('demoCard._glass.mode')=='clear';page.locator('[data-aie-effect=fog]').select_option('auto');page.locator('[data-aie-save=effects]').click();assert page.evaluate('demoCard._glass.mode')=='fog'
 page.locator('[data-aie-tab=icons]').click();assert page.locator('[data-aie-icon]').count()==38;assert page.locator('[data-aie-icon]:disabled').count()==2;page.locator('[data-aie-target]').select_option('temperature');page.locator('[data-aie-icon="aie-06-temperaturanzeige"]').click();assert page.locator('[data-aie-feedback]').inner_text()=='Gespeichert';assert page.locator('[data-icon-size-toggle=temperature] img').get_attribute('src')==page.locator('[data-aie-icon="aie-06-temperaturanzeige"] img').get_attribute('src');page.locator('.menu').screenshot(path=str(out/'v2.1.0-iconwahl.png'));page.locator('[data-aie-reset=icon]').click();assert page.locator('[data-aie-feedback]').inner_text()=='Standardmotiv wiederhergestellt.';page.locator('[data-close-menu]').click()
 # State and glass change from the simulated HA authoritative state, not binary wet flag.
 for mode,expected in [('rain','rain'),('dew','dew'),('frost','frost'),('fog','fog'),('snow','snow'),('stars','clear')]:
  page.evaluate(f"changeWeather('{mode}')");assert page.evaluate('demoCard._glass.mode')==expected,(mode,page.evaluate('demoCard._glass.mode'))
 page.evaluate("changeWeather('fog')")
 # Verify existing shared icon sizes and astronomy overlay interaction still reachable.
 page.locator('[data-icon-size-toggle=temperature]').click();assert page.locator('.icon-size-overlay').inner_text();page.locator('[data-lunar-toggle]').click();page.locator('.moon-cycle').wait_for();page.locator('[data-lunar-toggle]').click();page.locator('.moon-cycle').wait_for(state='hidden')
 # No errors from any interaction.
 assert not errors,errors;print('AIE browser checks passed: 7 viewport widths, all 8 presets, journal, current/analysis, pause, state filtering, thresholds, effects, icon selection, regression controls.',flush=True);b.close()
