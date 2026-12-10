"""iPhone / Safari copies of the helper clips (owner 10 Dec 2026: smooth on iPhone and iOS).
Safari cannot show see-through VP9 WebM, so every public/app/helpers/video/*.webm also gets a plain H.264 MP4 twice as tall:
the picture (already multiplied by its see-through mask) on top, the mask in grey below. src/ui/stackPlayer.ts joins them
again with WebGL. Only clips whose MP4 is missing or older than the WebM are made.

python -X utf8 scripts/make_stack.py [name ...]
"""
import os, subprocess, sys
D = os.path.join(os.path.dirname(__file__), '..', 'public', 'app', 'helpers', 'video')
want = set(sys.argv[1:])
FILTER = ("[0]format=rgba,split[a][b];"
          "[a]geq=r='r(X,Y)*alpha(X,Y)/255':g='g(X,Y)*alpha(X,Y)/255':b='b(X,Y)*alpha(X,Y)/255',format=rgb24[c];"
          "[b]alphaextract,format=gray,format=rgb24[m];[c][m]vstack,format=yuv420p")
n = 0
for f in sorted(os.listdir(D)):
    if not f.endswith('.webm') or (want and f[:-5] not in want): continue
    src, out = os.path.join(D, f), os.path.join(D, f[:-5] + '.mp4')
    if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(src) and not want: continue
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-c:v', 'libvpx-vp9', '-i', src, '-filter_complex', FILTER,
                    '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-profile:v', 'main', '-movflags', '+faststart', '-an', out], check=True)
    n += 1; print(f[:-5], os.path.getsize(src), '->', os.path.getsize(out))
print(n, 'made')
