"""Build the self-contained WSP demo from the tracked frontend sources."""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).resolve().parents[1] / "frontend" / "build-demo.py"), run_name="__main__")
