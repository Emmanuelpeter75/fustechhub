# Run from the project root. Makes the two app icons from public\logo.png.
Add-Type -AssemblyName System.Drawing
$src = "apps\platform\public\logo.png"
$out = "apps\platform\public\icons"
New-Item -ItemType Directory -Force $out | Out-Null
$img = [System.Drawing.Image]::FromFile((Resolve-Path $src))
foreach ($size in 192, 512) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.Clear([System.Drawing.Color]::FromArgb(14, 23, 38))
  $g.InterpolationMode = 'HighQualityBicubic'
  $pad = [int]($size * 0.12)
  $box = $size - 2 * $pad
  $scale = [Math]::Min($box / $img.Width, $box / $img.Height)
  $w = [int]($img.Width * $scale); $h = [int]($img.Height * $scale)
  $g.DrawImage($img, [int](($size - $w) / 2), [int](($size - $h) / 2), $w, $h)
  $bmp.Save((Join-Path (Resolve-Path $out) "icon-$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
$img.Dispose()
Write-Host "Done: icon-192.png and icon-512.png created."
