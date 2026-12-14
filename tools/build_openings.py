"""Puts tools/opening_lines.txt into offline_pwa/train-data.js (between the LINES markers)."""
import json, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
lines = {}
for row in (root / 'tools/opening_lines.txt').read_text(encoding='utf-8').splitlines():
    if not row.strip() or row.startswith('#'):
        continue
    if row.startswith('== '):
        opening, line, en, es, share = row[3:].split('|')
        cur = [line, en, es, int(share), []]
        lines.setdefault(opening, []).append(cur)
    else:
        parts = row.split('|')
        assert len(parts) == 3, row
        cur[4].append(parts)

q = lambda v: json.dumps(v, ensure_ascii=False)
body = []
for opening, ls in lines.items():
    rows = []
    for line, en, es, share, moves in ls:
        ms = ',\n'.join('        ' + q(m) for m in moves)
        rows.append('      [%s, %s, %s, %d, [\n%s]]' % (q(line), q(en), q(es), share, ms))
    body.append('    %s: [\n%s]' % (opening, ',\n'.join(rows)))

block = ('  /* LINES: built from tools/opening_lines.txt by tools/build_openings.py; edit that file, not this block.\n'
         '     Each line: id, names, how many moves it shares with the main line, then [move, why EN, why ES]. */\n'
         '  const LINES = {\n' + ',\n'.join(body) + '\n  };\n'
         '  for (const op of OPENINGS) {\n'
         '    const main = LINES[op.id][0][4];\n'
         '    op.lines = LINES[op.id].map(([id, en, es, share, rest]) => {\n'
         '      const all = main.slice(0, share).concat(rest);\n'
         '      return { id, title: { en, es }, share, moves: all.map((m) => m[0]).join(\' \'), why: all.map((m) => ({ en: m[1], es: m[2] })) };\n'
         '    });\n'
         '  }\n'
         '  /* end of LINES */\n')

f = root / 'offline_pwa/train-data.js'
s = f.read_bytes().decode('utf-8')
nl = '\r\n' if '\r\n' in s else '\n'
s = s.replace('\r\n', '\n')
if '/* LINES:' in s:
    s = re.sub(r'  /\* LINES:.*?/\* end of LINES \*/\n', lambda m: block, s, flags=re.S)
else:
    s = s.replace('  const data = { LESSONS', block + '\n  const data = { LESSONS', 1)
f.write_bytes(s.replace('\n', nl).encode('utf-8'))
print(len(lines), 'openings,', sum(len(v) for v in lines.values()), 'lines,', sum(len(l[4]) for v in lines.values() for l in v), 'notes')
