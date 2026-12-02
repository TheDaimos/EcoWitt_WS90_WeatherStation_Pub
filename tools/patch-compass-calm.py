"""Apply the DEV 1 calm-state fix to a verified V1.2.0 compass.js copy."""
from pathlib import Path
import sys
p=Path(sys.argv[1])
s=p.read_text()
old="if(!Number.isFinite(angle)||speed===0){this.stop();this._compassVisualAzimuth=undefined;this.needle.setAttribute('opacity','.25');return;}"
new="""if(!Number.isFinite(angle)||speed===0){
      // Do not discard the displayed angle when the station reports calm or a missing sample.
      // The next actual wind sample must animate from the last visible bearing.
      this.stop();this._compassTargetAzimuth=this._compassVisualAzimuth;
      if(!Number.isFinite(this._compassVisualAzimuth)&&Number.isFinite(angle)){
        this._compassVisualAzimuth=norm(angle);this._compassTargetAzimuth=norm(angle);
        this.needle.setAttribute('transform',`rotate(${norm(angle)} 140 140)`);
      }
      this.needle.setAttribute('opacity','.25');return;
    }"""
if s.count(old)!=1:
    raise SystemExit("Expected V1.2.0 source not found; no changes made")
p.write_text(s.replace(old,new))
