/* V3.6.11 DEV: native host of the shared frontend; report the actually loaded class. */
const EXPECTED_FRONTEND='3.6.11';
const TAG='weather-station-premium',PANEL='weather-station-premium-panel';
const RESOURCE=new URL('./runtime/weather-station-premium.js?v=3.6.11',import.meta.url).href;
let loaded;
function ensureCard(){return loaded??=(customElements.get(TAG)?Promise.resolve():import(RESOURCE)).then(()=>customElements.whenDefined(TAG));}
class WeatherStationPremiumPanel extends HTMLElement{
 constructor(){super();this.attachShadow({mode:'open'});this._card=null;this._hass=null;this._panel=null;this._connected=false;this._failed=false;}
 connectedCallback(){this._connected=true;this._shell();this._status();this._start();}
 disconnectedCallback(){this._connected=false;this._card?.remove();this._card=null;}
 set hass(value){this._hass=value;if(this._card)this._card.hass=value;this._status();this._start();}
 get hass(){return this._hass;}
 set panel(value){this._panel=value;if(this._card)this._configure();this._start();}
 get panel(){return this._panel;}
 set narrow(value){this._narrow=value;}
 set route(value){this._route=value;}
 _shell(){if(this.shadowRoot.querySelector('main'))return;this.shadowRoot.innerHTML=`<style>:host{display:block;width:100%;height:100%;box-sizing:border-box;overflow:auto;background:var(--primary-background-color,#0a1018)}main{box-sizing:border-box;min-height:100%;width:100%;padding:0}weather-station-premium{display:block;width:100%}.host-status{padding:10px 16px;font:14px/1.45 var(--paper-font-body1_-_font-family,system-ui);color:var(--primary-text-color);background:var(--secondary-background-color)}.host-status[hidden]{display:none}.host-status a{color:var(--primary-color)}</style><div class="host-status" role="status" aria-live="polite" hidden></div><main aria-label="Weather Station Premium"></main>`;}
 async _start(){if(!this._connected||!this._hass||this._card||this._starting||this._failed)return;this._starting=true;try{await ensureCard();if(!this._connected)return;const card=document.createElement(TAG);this._card=card;this._configure();card.hass=this._hass;this.shadowRoot.querySelector('main').append(card);this._status();}catch{this._failed=true;this._status();}finally{this._starting=false;}}
 _configure(){const config=this._panel?.config?.card_config||{type:'custom:weather-station-premium'};const signature=JSON.stringify(config);if(this._configSignature===signature&&this._card?._config)return;this._configSignature=signature;this._card?.setConfig(structuredClone(config));}
 _status(){if(!this._connected)return;this._shell();const box=this.shadowRoot.querySelector('.host-status');let text='';if(this._failed)text='Weather Station Premium konnte nicht geladen werden. Home Assistant im Browser vollständig neu laden.';else if(!this._hass||this._hass.connection?.connected===false)text='Keine Verbindung zu Home Assistant. Angezeigte Werte können veraltet sein.';else if(this._card&&this._card.frontendVersion!==EXPECTED_FRONTEND+' DEV')text='Geladenes Frontend: '+(this._card.frontendVersion||'unbekannt')+'; erwartet '+EXPECTED_FRONTEND+' DEV. Bereits registrierte Kartenklasse bleibt bis zum vollständigen Browser-Neuladen aktiv. Falls noch ein alter manueller WSP-Ressourceneintrag existiert, ausschließlich diesen entfernen und Browser neu laden.';else{const c=this._hass.states?.['sensor.wetterstation_konfiguration']?.attributes;if(c?.backend!=='native')text='Native Weather-Station-Premium-Integration unter Geräte & Dienste einrichten bzw. kontrollierte Migration prüfen.';else if(!c.setup?.ready)text='Native interne Entitäten werden initialisiert. Integrationsstatus unter Geräte & Dienste prüfen.';}box.textContent=text;box.hidden=!text;}
}
if(!customElements.get(PANEL))customElements.define(PANEL,WeatherStationPremiumPanel);
