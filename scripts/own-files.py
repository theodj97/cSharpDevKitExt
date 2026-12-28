"""Fails if any file inside the .vsix is byte-equal to a file of an installed C# Dev Kit.
Usage: python3 -I scripts/own-files.py <vsix> <csdevkit folder>"""
import hashlib, pathlib, sys, zipfile

vsix, devkit = sys.argv[1], pathlib.Path(sys.argv[2])
theirs = {hashlib.sha256(f.read_bytes()).hexdigest(): f for f in devkit.rglob('*') if f.is_file() and f.stat().st_size}
if not theirs:
    sys.exit(f'no files found in {devkit}')
with zipfile.ZipFile(vsix) as z:
    mine = [n for n in z.namelist() if n.startswith('extension/') and not n.endswith('/')]
    same = [(n, theirs[h]) for n in mine if (h := hashlib.sha256(z.read(n)).hexdigest()) in theirs]
for name, other in same:
    print(f'SAME {name} = {other}')
print(f'{len(mine)} packaged files compared with {len(theirs)} Dev Kit files: {len(same)} equal')
sys.exit(1 if same else 0)
