"""Independent reduction of the fitted grid/flex return path (no WSP source edits)."""
import json,sys
from playwright.sync_api import sync_playwright
html='''<!doctype html><style>
*{box-sizing:border-box}.overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:413px minmax(0,1fr);height:833px;width:1216px;gap:7px;align-items:stretch}
.grid{display:contents}.panel{display:flex;flex-direction:column;min-height:0;gap:3px;padding:6px;border:1px solid}
.chart{flex:1;min-height:28px}.sky{grid-column:span 2;align-self:stretch}.skybody,.skymap{display:flex;flex-direction:column;flex:1;min-height:0;gap:3px}.title{height:30px;flex:none}.data{height:33px;flex:none}.skymap>svg{width:100%;height:auto;flex:0 0 auto}.events{height:104px;flex:none}
[hidden]{display:none!important}
</style><div class=overview><div class=grid>'''+''.join('<div class=panel><div class=title>Instrument</div><div>Value</div><div class=chart>Chart</div></div>' for _ in range(6))+'''</div><div class="panel sky"><div class=title>Sun / Moon</div><div class=skybody><div class=data>Direction / Altitude</div><div class=skymap><svg viewBox="0 66 592 122"><path d="M0 100 L592 0" stroke="gold"/></svg><div class=events>Events</div></div></div></div></div>'''
with sync_playwright() as pw:
 b=pw.webkit.launch(headless=True);p=b.new_page(viewport={'width':1920,'height':1080});p.set_content(html)
 print(json.dumps(p.evaluate('''async()=>{const o=document.querySelector('.overview'),s=document.querySelector('.sky'),map=document.querySelector('.skymap'),rows=[],snap=()=>({grid:getComputedStyle(o).gridTemplateRows,sky:s.getBoundingClientRect().height,css:getComputedStyle(s).height});rows.push(snap());for(let i=0;i<5;i++){o.hidden=true;void s.offsetHeight;o.hidden=false;map.firstElementChild.outerHTML=map.firstElementChild.outerHTML;rows.push(snap());await new Promise(r=>requestAnimationFrame(r));rows.push(snap())}return rows}''')))
 b.close()
