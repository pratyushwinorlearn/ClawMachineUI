param([string]$Blender='C:\Program Files\Blender Foundation\Blender 5.1\blender.exe')
$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot\.."
New-Item -ItemType Directory -Force .work | Out-Null
foreach ($phase in 'machine','toys','thumbs','all') {
    & $Blender -b -t 8 --factory-startup --python-exit-code 1 -P blender/scripts/build.py -- $phase
    if ($LASTEXITCODE) { throw "Blender stopped at $phase" }
    if ($phase -in 'machine','toys') {
        Copy-Item "public/models/$phase.glb" ".work/$phase.glb"
        & node_modules/.bin/gltfpack.cmd -i ".work/$phase.glb" -o "public/models/$phase.glb" -cc -km -kn -vp 16
        if ($LASTEXITCODE) { throw "Mesh compression failed" }
    }
}
ffmpeg -y -loglevel error -i blender/renders/product.png -vf "scale=1920:1080,crop=960:1080" -q:v 2 public/preview.jpg
python scripts/pack.py
