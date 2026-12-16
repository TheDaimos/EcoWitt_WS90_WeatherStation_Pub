from pathlib import Path
import re,base64,json
p=Path(__file__).resolve().parent
mods={'compass.js':'SpringCompass,compassSVG','history.js':'PERIODS,fetchHistory,num,rangeFor','astro-catalog.js':'ASTRO_CATALOG_AS_OF,ASTRO_WINDOW,METEOR_SHOWERS,METEOR_STYLES,LUNAR_ECLIPSES,SOLAR_ECLIPSES,SEASONS,RARE_EVENTS,COMETS,SKY_PREVIEW_GROUPS,MOON_DEFINITIONS','weather-astro.js':'SKY_PREFS_KEY,readSkyPrefs,writeSkyPrefs,altAz,moonDistanceKm,inWindowMD,showerProfile,skyStatus,SkyShow,astroHintsOn,setAstroHints','weather-effects-extras.js':'WeatherExtras,ANCHOR_TILES,ANCHOR_ICONS,adventStart,seasonOf','glass-window.js':'glassWindowCSS','weather-effects.js':'WeatherGlass,weatherMode,atmosphereMode,previewMarkup,mountPreview','astronomy.js':'celestial,phaseName,skySVG,moonSelection,moonHalo,solarLightPhase,azimuthDirection,solarContext,solarContextText','views.js':'VIEWS,viewCSS,selectPreset,initialPreset'};mods["weather-effects-plus.js"]="WeatherGlassPlus";mods["rain-setup.js"]="rainSetup,rainPackage,rainStatistics";mods["diagnostics.js"]="diagnosticCSS,diagnosticMarkup,updateDiagnostics,openDiagnostic,diagnosticPeriod,copyDiagnostic";mods["aie.js"]="aieCSS,aieMarkup,aieUpdate,aieIcon,aieClick,aieRain,aieCondition,aieState,aieEffect,aieLightning,journalSegments,cycleWeatherIconSize,aieDialog";mods['station-controls.js']='stationCSS,controlMarkup,mountControls,toggleControls,updateControls,WeatherCoverage,systemSnapshot,compactAstronomy,detailRefinementCSS,skyEvidenceCSS';mods['moon-material.js']='moonMaterialCSS';mods['premium-buttons.js']='premiumButtonCSS';mods['sky-evidence.js']='skyInterpretation';mods={'configuration-model.js':'CONFIG_ENTITY,CONFIG_EVENT,SOURCE_SPECS,PARAMETER_SPECS,HELPER_SPECS,SOURCE_STATES,normalizeConfiguration,entityId,sourceStatus,validateConfiguration,configurationState,initialConfiguration,effectiveCardConfig,helperOverlay,dewSourceEntity','configuration-center.js':'configurationCSS,configurationContent,configurationClick,updateConfigurationLive,centralHelperWrite,centralHelperGroup,saveConfiguration,exportConfiguration,parseConfigurationYAML,capabilities,nativeSetupMaybe,configurationDismiss,beginRoleEdit,automaticSensors',**mods};mods={'sensor-visibility.js':'supportsVisibility,roleVisible,visibilityControl,visibilityLine,toggleVisibility,displayHistory,displayPeriodKey,syncVisibility,visibilityCSS','sensor-ui.js':'localCardIdentity,sensorContext,groupOpen,bindSensorGroups,captureSensorView,restoreSensorView,sourceReady,sensorStatus',**mods};mods['lunar-refinement.js']='lunarRefinementCSS';mods['glass-window.js']='glassWindowCSS,lunarDragCSS,bindLunarDrag,lunarGlassCSS,bindLunarGlass,glassInstrumentsOn,setGlassInstruments,syncGlassInstruments,syncHumidity';mods['weather-astro.js']+=',skyBadgeCSS,skyBadgeMarkup,skyEffectsClick,skyEffectsContent,updateSkyBadge';chunks=[]
mods={**{k:v for k,v in mods.items() if k!='sensor-visibility.js'},'sensor-visibility.js':mods['sensor-visibility.js']}
mods['menu-elegance.js']='menuEleganceCSS,menuHome,menuBack,sensorOverview'
# Adapter must be defined before aie.js consumes it.
mods={k:v for k,v in [*[(k,v) for k,v in mods.items() if k not in {'aie.js','menu-elegance.js'}],('menu-elegance.js',mods['menu-elegance.js']),('aie.js',mods['aie.js'])]}
mods['pro-diagnostics.js']='openProDiagnostics,proDiagnosticClick,proDiagnosticCSS,proDiagnosticProbe,proDiagnosticSelect,proDiagnosticReport,rememberProDiagnosticParent,restoreProDiagnosticParent,forgetProDiagnosticParent'
mods['premium-dropdown.js']='mountPremiumDropdowns'
mods['tests/native-demo.js']='installNativeDemo'
# V3.7.2/V3.7.4: language system (aie.js reads EXTRA_STATES at evaluation) and the fireworks calendar check of the card
mods={'weather-words.js':'funOn,setFun,phaseKey,lightPhase,WORD_STATES,EXTRA_STATES,holiday,occasion,stateWord,occasionWord,mottoWord,shortFits,fitNames,WORDS_CSS','fireworks/calendar.js':'fireworksIntensity',**mods}
mods={'weather-catalog.js':'WEATHER_LABELS,WEATHER_DEFAULTS,WEATHER_EN,WEATHER_DETAILS,WEATHER_ALIASES,weatherSearchText','weather-artwork.js':'WEATHER_ARTWORK',**mods}
mods={k:v for k,v in [*[(k,v) for k,v in mods.items() if k!='aie.js'],('icon-library.js','iconPreferenceKey,iconPreferences,writeIconPreferences,iconMode,iconValid,iconPool,resolveWeatherIcon,iconLibraryCSS,iconLibrary,bindIconLibrary,bindIconFallback'),('aie.js',mods['aie.js'])]}
mods={'about.js':'LICENSE_TEXT,PRODUCT_NAME,displayStationTitle,aboutContent,projectHubContent,aboutNavigation,licenseContent,aboutCSS,bindDashboardTips',**mods}
for fn,names in mods.items():
 s=(p/fn).read_text(encoding='utf-8')
 if fn=='station-controls.js':
  s=s.replace("new URL('./assets/system-chevron-silver.webp',import.meta.url).href",repr('data:image/webp;base64,'+base64.b64encode((p/'assets/system-chevron-silver.webp').read_bytes()).decode()))
 if fn=='weather-effects.js':
  # V3.7.3: the effect preview's chevron and info artwork are embedded like all other artwork (no asset folder)
  for n in ['system-chevron-silver','info']:
   t=f"new URL('./assets/{n}.webp',import.meta.url).href";assert s.count(t)==1;s=s.replace(t,repr('data:image/webp;base64,'+base64.b64encode((p/'assets'/f'{n}.webp').read_bytes()).decode()))
 if fn=='weather-astro.js':
  amap={n:'data:image/webp;base64,'+base64.b64encode((p/'assets'/n).read_bytes()).decode() for n in [f'moon-{i}.webp' for i in range(8)]+['astronomy/blood-moon/'+x.name for x in sorted((p/'assets/astronomy/blood-moon').glob('*.webp'))]}
  t="n=>new URL('./assets/'+n,import.meta.url).href";assert s.count(t)==1;s=s.replace(t,'n=>('+json.dumps(amap)+')[n]')
 if fn=='glass-window.js':
  # V3.5.6: the standalone demo has no asset folder; the gold eye icons are embedded like all other artwork.
  t="btn.dataset.base+(on?'sensor-eye-open.png':'sensor-eye-closed.png')";assert s.count(t)==1
  eye=lambda n:'data:image/png;base64,'+base64.b64encode((p/'assets'/n).read_bytes()).decode()
  s=s.replace(t,'(on?'+json.dumps(eye('sensor-eye-open.png'))+':'+json.dumps(eye('sensor-eye-closed.png'))+')')
 s=re.sub(r'^import .*?;\n','',s,flags=re.M)
 s=re.sub(r'\bexport (?=(?:async )?(?:class|function|const)\b)','',s)
 chunks.append('const {'+names+'}=(()=>{'+s+';return {'+names+'};})();')
legacy=(p/'weather-effects-classic.js').read_text(encoding='utf-8');legacy=re.sub(r'\bexport (?=(?:async )?(?:class|function|const)\b)','',legacy);chunks.append('const LegacyWeatherGlass=(()=>{'+legacy+';return WeatherGlass;})();')
card=re.sub(r'^import .*?;\n','',(p/'weather-station-premium.js').read_text(encoding='utf-8'),flags=re.M);assets={x.stem:('data:image/png;base64,' if x.suffix=='.png' else 'data:image/webp;base64,')+base64.b64encode(x.read_bytes()).decode() for x in sorted((p/'assets').iterdir()) if x.suffix in {'.webp','.png'}};assets.update({'astronomy/emblems/'+x.stem:'data:image/webp;base64,'+base64.b64encode(x.read_bytes()).decode() for x in sorted((p/'assets/astronomy/emblems').glob('*.webp'))});card=card.replace('n=>new URL(`./assets/${n}.webp`,import.meta.url).href','n=>('+json.dumps(assets)+')[n]');html=(p/'demo.html').read_text(encoding='utf-8').replace("import {installNativeDemo} from './tests/native-demo.js';",'').replace("import './weather-station-premium.js';",'\n'.join(chunks)+'\n'+card);(p/'demo-standalone.html').write_text(html,encoding='utf-8')
print(p)
