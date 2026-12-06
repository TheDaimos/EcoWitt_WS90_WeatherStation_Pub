from pathlib import Path
import re,base64,json
p=Path(__file__).resolve().parent
mods={'compass.js':'SpringCompass,compassSVG','history.js':'PERIODS,fetchHistory,num,rangeFor','weather-effects.js':'WeatherGlass,weatherMode,atmosphereMode,previewMarkup,mountPreview','astronomy.js':'celestial,phaseName,skySVG,moonSelection,moonHalo,solarLightPhase,azimuthDirection,solarContext,solarContextText','views.js':'VIEWS,viewCSS,selectPreset,initialPreset'};mods["weather-effects-plus.js"]="WeatherGlassPlus";mods["rain-setup.js"]="rainSetup,rainPackage,rainStatistics";mods["diagnostics.js"]="diagnosticCSS,diagnosticMarkup,updateDiagnostics,openDiagnostic,diagnosticPeriod,copyDiagnostic";mods["aie.js"]="aieCSS,aieMarkup,aieUpdate,aieIcon,aieClick,aieRain,aieCondition,aieState,aieEffect,aieLightning,journalSegments,cycleWeatherIconSize,aieDialog";mods['station-controls.js']='stationCSS,controlMarkup,mountControls,toggleControls,updateControls,WeatherCoverage,systemSnapshot,compactAstronomy,detailRefinementCSS,skyEvidenceCSS';mods['moon-material.js']='moonMaterialCSS';mods['premium-buttons.js']='premiumButtonCSS';mods['sky-evidence.js']='skyInterpretation';mods={'configuration-model.js':'CONFIG_ENTITY,CONFIG_EVENT,SOURCE_SPECS,PARAMETER_SPECS,HELPER_SPECS,SOURCE_STATES,normalizeConfiguration,entityId,sourceStatus,validateConfiguration,configurationState,initialConfiguration,effectiveCardConfig,helperOverlay,dewSourceEntity','configuration-center.js':'configurationCSS,configurationContent,configurationClick,updateConfigurationLive,centralHelperWrite,centralHelperGroup,saveConfiguration,exportConfiguration,parseConfigurationYAML,capabilities,nativeSetupMaybe,configurationDismiss,beginRoleEdit,automaticSensors',**mods};mods={'sensor-visibility.js':'supportsVisibility,roleVisible,visibilityControl,visibilityLine,toggleVisibility,displayHistory,displayPeriodKey,syncVisibility,visibilityCSS','sensor-ui.js':'localCardIdentity,sensorContext,groupOpen,bindSensorGroups,captureSensorView,restoreSensorView,sourceReady,sensorStatus',**mods};mods['lunar-refinement.js']='lunarRefinementCSS';chunks=[]
mods={**{k:v for k,v in mods.items() if k!='sensor-visibility.js'},'sensor-visibility.js':mods['sensor-visibility.js']}
mods['menu-elegance.js']='menuEleganceCSS,menuHome,menuBack,sensorOverview'
# Adapter must be defined before aie.js consumes it.
mods={k:v for k,v in [*[(k,v) for k,v in mods.items() if k not in {'aie.js','menu-elegance.js'}],('menu-elegance.js',mods['menu-elegance.js']),('aie.js',mods['aie.js'])]}
mods['premium-dropdown.js']='mountPremiumDropdowns'
mods['tests/native-demo.js']='installNativeDemo'
mods={'weather-catalog.js':'WEATHER_LABELS,WEATHER_DEFAULTS,WEATHER_EN,WEATHER_DETAILS,WEATHER_ALIASES,weatherSearchText','weather-artwork.js':'WEATHER_ARTWORK',**mods}
mods={k:v for k,v in [*[(k,v) for k,v in mods.items() if k!='aie.js'],('icon-library.js','iconPreferenceKey,iconPreferences,writeIconPreferences,iconMode,iconValid,iconPool,resolveWeatherIcon,iconLibraryCSS,iconLibrary,bindIconLibrary,bindIconFallback'),('aie.js',mods['aie.js'])]}
mods={'about.js':'LICENSE_TEXT,PRODUCT_NAME,displayStationTitle,aboutContent,projectHubContent,aboutCSS',**mods}
for fn,names in mods.items():
 s=(p/fn).read_text(encoding='utf-8')
 if fn=='station-controls.js':
  s=s.replace("new URL('./assets/system-chevron-silver.webp',import.meta.url).href",repr('data:image/webp;base64,'+base64.b64encode((p/'assets/system-chevron-silver.webp').read_bytes()).decode()))
 s=re.sub(r'^import .*?;\n','',s,flags=re.M)
 s=re.sub(r'\bexport (?=(?:async )?(?:class|function|const)\b)','',s)
 chunks.append('const {'+names+'}=(()=>{'+s+';return {'+names+'};})();')
legacy=(p/'weather-effects-classic.js').read_text(encoding='utf-8');legacy=re.sub(r'\bexport (?=(?:async )?(?:class|function|const)\b)','',legacy);chunks.append('const LegacyWeatherGlass=(()=>{'+legacy+';return WeatherGlass;})();')
card=re.sub(r'^import .*?;\n','',(p/'weather-station-premium.js').read_text(encoding='utf-8'),flags=re.M);assets={x.stem:('data:image/png;base64,' if x.suffix=='.png' else 'data:image/webp;base64,')+base64.b64encode(x.read_bytes()).decode() for x in sorted((p/'assets').iterdir()) if x.suffix in {'.webp','.png'}};card=card.replace('n=>new URL(`./assets/${n}.webp`,import.meta.url).href','n=>('+json.dumps(assets)+')[n]');html=(p/'demo.html').read_text(encoding='utf-8').replace("import {installNativeDemo} from './tests/native-demo.js';",'').replace("import './weather-station-premium.js';",'\n'.join(chunks)+'\n'+card);(p/'demo-standalone.html').write_text(html,encoding='utf-8')
print(p)
