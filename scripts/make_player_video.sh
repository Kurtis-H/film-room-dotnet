#!/usr/bin/env bash
# The test game video for the browser player tests: 65 s at 29.97 fps, VP9 in
# WebM (Playwright's Chromium has no H.264). ffmpeg's geq filter draws each
# frame's number from its frame counter N, as 16 black or white blocks over a
# white-then-black stripe; the same layout the .NET video tests use.
set -euo pipefail
out="${1:-src/FilmRoom.Api/wwwroot/media/test-game.webm}"
mkdir -p "$(dirname "$out")"
ffmpeg -y -v error -f lavfi \
  -i "color=gray:s=320x180:r=30000/1001:d=65,format=gray,geq=lum='if(lt(Y\,60)\,255*bitand(floor(N/pow(2\,floor(X/20)))\,1)\,if(lt(Y\,80)\,255*lt(X\,160)\,128))'" \
  -c:v libvpx-vp9 -b:v 0 -crf 32 -deadline realtime -cpu-used 8 -g 60 -pix_fmt yuv420p "$out"
echo "wrote $out"
