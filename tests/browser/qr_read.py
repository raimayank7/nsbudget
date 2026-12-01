"""Reads the QR drawn on a page, with the same reader that the app uses (the qr package), in Node."""
import os, re, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
CODE = """
import decodeQR from 'qr/decode.js';
let s = ''; for await (const c of process.stdin) s += c;
const { n, on } = JSON.parse(s), z = 6, w = n * z, data = new Uint8Array(w * w * 4).fill(255);
for (const [x, y] of on) for (let a = 0; a < z; a++) for (let b = 0; b < z; b++) { const i = ((y * z + b) * w + x * z + a) * 4; data[i] = data[i + 1] = data[i + 2] = 0; }
process.stdout.write(decodeQR({ width: w, height: w, data }));
"""


def read(page):
    import json
    size, path = page.evaluate("(() => { const s = document.querySelector('.qr'); return [+s.getAttribute('viewBox').split(' ')[2], s.querySelector('path').getAttribute('d')] })()")
    on = [[int(a), int(b)] for a, b in re.findall(r'M(\d+) (\d+)h', path)]
    r = subprocess.run(['node', '--input-type=module', '-e', CODE], input=json.dumps({'n': size, 'on': on}).encode(), capture_output=True, cwd=os.path.abspath(HERE + '/../..'), timeout=60)
    if r.returncode:
        raise RuntimeError(r.stderr.decode()[-400:])
    return r.stdout.decode()
