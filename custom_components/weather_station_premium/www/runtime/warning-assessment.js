/* Source-local warning evidence. Keep parity with warning_assessment.py. */
export const SOURCE_OK=['ready','unchanged','cache_hit'];
export function assessSpatial(s={}){
 const v2=s.assessment_version===2;
 const unresolved=v2?s.unresolved_potentially_relevant_count:s.excluded_missing_geometry;
 const pending=!Number.isInteger(unresolved)||unresolved<0||unresolved>0;
 const sourceOk=s.source_status==null||SOURCE_OK.includes(s.source_status);
 const covered=['event_match_proven','municipality_coverage_proven'].includes(s.authority_coverage_status);
 const complete=!pending&&sourceOk&&s.source_fresh!==false&&covered&&(!v2||s.evaluation_complete===true&&!s.output_truncated&&s.local_evaluation_complete===true);
 return {unresolved,source_ok:sourceOk,covered,complete,geography_limited:pending};
}
export function warningPeriod(x,now=Date.now()){
 if(['cancelled','historical','superseded'].includes(x.period))return x.period;
 const end=Date.parse(x.until||x.expires||x.ends||''),start=Date.parse(x.from||x.onset||x.effective||'');
 if(Number.isFinite(end)&&end<=now)return 'expired';
 if(Number.isFinite(start)&&start>now)return 'upcoming';
 return Number.isFinite(start)?'active':'unknown';
}
export const officialLevel=x=>Number.isInteger(x?.official_warning_level)&&x.official_warning_level>=1&&x.official_warning_level<=4&&x.official_level_basis==='CAP-DWD-2.1.14/AREA_COLOR'?x.official_warning_level:null;
export const levelLabel=x=>x?.level?'Warnstufe '+x.level+' von 4':'Warnstufe nicht angegeben';
