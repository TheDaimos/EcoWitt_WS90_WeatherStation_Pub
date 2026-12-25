"""Source-local evidence and validity; parity with frontend/warning-assessment.js."""
from datetime import datetime


def assess_spatial(s):
    v2 = s.get('assessment_version') == 2
    unresolved = s.get('unresolved_potentially_relevant_count' if v2 else 'excluded_missing_geometry')
    pending = type(unresolved) is not int or unresolved < 0 or unresolved > 0
    source_ok = s.get('source_status') is None or s.get('source_status') in ('ready','unchanged','cache_hit')
    covered = s.get('authority_coverage_status') in ('event_match_proven','municipality_coverage_proven')
    complete = not pending and source_ok and s.get('source_fresh') is not False and covered and (
        not v2 or s.get('evaluation_complete') is True and not s.get('output_truncated') and s.get('local_evaluation_complete') is True)
    return dict(unresolved=unresolved,source_ok=source_ok,covered=covered,complete=complete,geography_limited=pending)


def warning_period(x,now_ms):
    if x.get('period') in ('cancelled','historical','superseded'):
        return x['period']
    def stamp(value):
        try:
            parsed = datetime.fromisoformat(str(value).replace('Z','+00:00'))
            return parsed.timestamp()*1000 if parsed.tzinfo else None
        except (ValueError,TypeError,OverflowError):
            return None
    end = stamp(x.get('until') or x.get('expires') or x.get('ends'))
    start = stamp(x.get('from') or x.get('onset') or x.get('effective'))
    if end is not None and end <= now_ms:
        return 'expired'
    if start is not None and start > now_ms:
        return 'upcoming'
    return 'active' if start is not None else 'unknown'


def catalogue_resolution(raw):
    """Normalize actual WR pool catalogue into the existing local warning seam."""
    if (raw.get('schema')!='weather_router.consumer.warning_center.v1' or raw.get('contract_version')!=1
            or raw.get('provider_id')!='dwd' or raw.get('status')!='available' or not isinstance(raw.get('events'),list)):
        raise ValueError('warning_catalogue_invalid')
    return dict(schema='weather_router.consumer.resolution.v1',contract_version=1,capability='weather.warning.official',status='ready',
        provenance={'provider_id':'dwd','source_class':'warning'},resource={'type':'hazard_feed','payload':{
            'events':[e for e in raw['events'] if e.get('relevance')=='local'],'spatial_filter':raw.get('spatial_filter',{})}},
        freshness={'stale':raw.get('source_stale') is True,'fetched_at':raw.get('last_success_at')})
