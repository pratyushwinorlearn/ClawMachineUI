from PIL import Image
from pathlib import Path
from shutil import move
src=Path("public/textures")
out=Path("blender/textures")
out.mkdir(exist_ok=True)
for name in ("powder.png","satin.png"):
    move(src/name,out/name)
# The vinyl and powder coat use the same grain at different strengths.
im=Image.open(out/"powder.png").convert('RGB')
im.convert('P',palette=Image.Palette.ADAPTIVE,colors=128).save(src/"powder.png",optimize=True)
