#!/usr/bin/env python3
"""Bundles src/ and the vendored three.js into one self-contained page: lollop.html for local play, index.html for the website."""
import pathlib, re
root = pathlib.Path(__file__).parent
files = {('three' if p.stem == 'three.module' else p.stem): p for d in ('vendor/three', 'src') for p in sorted((root / d).glob('*.js'))}
IMPORT = re.compile(r"""^[ \t]*import\s*(?:(\*\s*as\s+\w+)|\{([^}]*)\})\s*from\s*['"]([^'"]+)['"];?""", re.M)
IMPORT1 = re.compile(r"""import\s*(?:(\*\s*as\s+\w+)|\{([^}]*)\})\s*from\s*['"]([^'"]+)['"];?""")
REEXP = re.compile(r"""^export\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"];?""", re.M)
EXPORT = re.compile(r"^export\s*\{([^}]*)\};?", re.M)
DECL = re.compile(r"^export\s+((?:const|let|class|function\*?)\s+)(\w+)", re.M)
name = lambda spec: 'three' if spec == 'three' else pathlib.PurePosixPath(spec).stem.replace('three.module', 'three')
var = lambda n: '$' + re.sub(r'\W', '_', n)
pairs = lambda t: [re.split(r'\s+as\s+', x.strip()) for x in re.sub(r'//.*', '', t).split(',') if x.strip()]
done, out = [], []
def add(n):
    if n in done: return
    done.append(n); src = files[n].read_text(); ex = []
    def imp(m):
        d = name(m[3]); add(d)
        if m[1]: return f"const {m[1].split()[-1]} = {var(d)};"
        return 'const { ' + ', '.join(': '.join(p) for p in pairs(m[2])) + f' }} = {var(d)};'
    def reexp(m):
        d = name(m[2]); add(d); ex.extend(f'{p[-1]}: {var(d)}.{p[0]}' for p in pairs(m[1])); return ''
    src = REEXP.sub(reexp, src)
    src = (IMPORT1 if files[n].parent.name == 'src' else IMPORT).sub(imp, src)
    src = EXPORT.sub(lambda m: ex.extend(f'{p[-1]}: {p[0]}' for p in pairs(m[1])) or '', src)
    src = DECL.sub(lambda m: ex.append(m[2]) or m[1] + m[2], src)
    out.append(f'// ---- {n}\nconst {var(n)} = await (async () => {{\n{src}\nreturn {{ {", ".join(ex)} }};\n}})();' if n == 'main' else f'// ---- {n}\nconst {var(n)} = (() => {{\n{src}\nreturn {{ {", ".join(ex)} }};\n}})();')
add('main')
js = '\n'.join(out).replace('</script', '<\\/script')
page = (root / 'src/index.html').read_text().replace('<!--GAME-->', '<script type="module">\n' + js + '\n</script>')
APP = '<link rel="icon" href="icon.png"><link rel="apple-touch-icon" href="icon.png"><link rel="manifest" href="manifest.webmanifest"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Lollop"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'
(root / 'lollop.html').write_text(page.replace('<!--APP-->', ''))   # single file, for playing locally
(root / 'index.html').write_text(page.replace('<!--APP-->', APP))   # website version, with home-screen icon
print('lollop.html and index.html', (root / 'index.html').stat().st_size // 1024, 'KB,', len(done), 'modules')
