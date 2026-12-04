"""Reproducible, aspect-preserving derivatives of the existing WSP logo."""
from pathlib import Path
from PIL import Image
R=Path(__file__).resolve().parents[1]
source=Image.open(R/'frontend/assets/weather.webp').convert('RGBA')
target=R/'custom_components/weather_station_premium/brand';target.mkdir(exist_ok=True)
for size,name in [(256,'icon.png'),(512,'icon@2x.png')]:
    scaled=source.copy();scaled.thumbnail((size,size),Image.Resampling.LANCZOS)
    canvas=Image.new('RGBA',(size,size),(0,0,0,0));canvas.alpha_composite(scaled,((size-scaled.width)//2,(size-scaled.height)//2));canvas.save(target/name,optimize=True)
