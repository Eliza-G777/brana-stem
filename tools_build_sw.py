# Writes sw.js with the list of files to keep for offline use. Run: python3 tools_build_sw.py
import pathlib, hashlib, json
root = pathlib.Path(__file__).parent
files = ['/', '/index.html', '/manifest.webmanifest', '/404.html']
for d in ('assets', 'content'):
    for p in sorted((root / d).rglob('*')):
        if p.is_file() and p.suffix in ('.js', '.css', '.json', '.png', '.svg'):
            files.append('/' + p.relative_to(root).as_posix())
h = hashlib.sha1()
for f in files[1:]:
    h.update((root / f.lstrip('/')).read_bytes())
version = h.hexdigest()[:10]
tpl = (root / 'sw.template.js').read_text()
(root / 'sw.js').write_text(tpl.replace("'__VERSION__'", json.dumps(version)).replace("'__FILES__'", json.dumps(files, indent=1)))
print('sw.js version', version, 'files', len(files))
