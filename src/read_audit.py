import io, json, re, sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

path = sys.argv[1]
s = open(path, encoding='utf-8-sig').read()
m = re.search(r'<pre id="out">(.*?)</pre>', s, re.S)
if not m:
    print('NO OUTPUT BLOCK')
    print(s[:2000])
    raise SystemExit(1)
raw = m.group(1).strip()
if raw == 'PENDING':
    print('AUDIT DID NOT FINISH')
    raise SystemExit(1)
raw = raw.replace('&quot;', '"').replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>')
d = json.loads(raw)

print('VP', d['vp'], 'scrollH', d['base']['scrollH'], 'heroH', d['base']['heroH'], 'vh', d['base']['vh'])
print('info', d['info'])
print('revealsHidden', d.get('revealsHidden'))
for k in ('overflowTop', 'overflowTeam', 'overflowBottom'):
    o = d.get(k)
    if not o:
        continue
    keep = [w for w in o['worst'] if not w['el'].startswith('div.marquee__track') and 'marquee' not in w['el']]
    print(k, 'docW', o['docScrollW'], 'clientW', o['clientW'], 'scrollXMoved', o.get('scrollXMoved'), 'count', o['count'])
    for w in keep[:4]:
        print('   ', w)
print()
print('--- hero stops ---')
for h in d['hero']:
    print('p=%.2f %s introOp=%.2f capOp=%.2f cap=%s' % (
        h['p'], h['phase'], h['introOpacity'], h['capOpacity'],
        (h['cap']['x'], h['cap']['y'], h['cap']['w'], h['cap']['h']) if h['cap'] else None))
    print('   title %.2f..%.2f  sub %.2f..%.2f  chips %.2f..%.2f  (from bottom)  hud %.2f..%.2f' % (
        1 - (h['title']['y'] + h['title']['h']) / d['vp']['h'], 1 - h['title']['y'] / d['vp']['h'],
        1 - (h['sub']['y'] + h['sub']['h']) / d['vp']['h'], 1 - h['sub']['y'] / d['vp']['h'],
        1 - (h['chips']['y'] + h['chips']['h']) / d['vp']['h'], 1 - h['chips']['y'] / d['vp']['h'],
        1 - (h['hud']['y'] + h['hud']['h']) / d['vp']['h'], 1 - h['hud']['y'] / d['vp']['h']))
print()
print('--- probes (dust off) ---')
for p in d['probes']:
    b = p.get('box') or {}
    print('p=%.2f cov=%.3f mean=%.1f max=%d' % (p['p'], p['coverage'], p['meanLum'], p['maxLum']))
    print('    group box L%.2f R%.2f B%.2f T%.2f   lit L%.2f R%.2f B%.2f T%.2f' % (
        b.get('left', 0), b.get('right', 0), b.get('bottom', 0), b.get('top', 0),
        p['litBox']['left'], p['litBox']['right'], p['litBox']['bottom'], p['litBox']['top']))
    if len(sys.argv) > 2:
        for q in p['perPart']:
            print('       %-8s L%.2f R%.2f B%.2f T%.2f  pos %s' % (
                q['name'], q['left'], q['right'], q['bottom'], q['top'], q['pos']))
print()
print('--- layout ---')
lay = d['layout']
print('members', lay['members']['count'], 'stats', lay['stats']['count'], 'cards', lay['cards']['count'],
      'chapterGrid', lay['chapterGrid']['count'])
print('shot', lay['shot'], 'name', lay['name'], 'pager', lay['pager'])
print('code', lay['code'][:2])
print('ch1', d['ch1'], 'ch6', d['ch6'])
