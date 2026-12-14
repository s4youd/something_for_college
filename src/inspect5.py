import re, io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

s = open('src/guide.html', encoding='utf-8').read()

for n in range(1, 9):
    m = re.search(r'<section[^>]*id="screen-%d"[^>]*>' % n, s)
    nxt = re.search(r'<section[^>]*id="screen-%d"' % (n + 1), s)
    j = nxt.start() if nxt else s.find('</main>')
    sec = s[m.start():j]
    chip = re.search(r'<span class="gx-chip">(.*?)</span>', sec, re.S)
    name = re.search(r'<h2 class="gx-student">(.*?)</h2>', sec, re.S)
    pager = re.search(r'<div class="gx-pager">(.*?)</div>', sec, re.S)
    print('--- screen', n)
    print('chip:', chip.group(1) if chip else None)
    print('name:', name.group(1) if name else None)
    print('pager:', repr(pager.group(1).strip()) if pager else None)
    print('has quote:', 'gx-quote' in sec)
    print('topic:', re.search(r'<p class="gx-topic">(.*?)</p>', sec, re.S).group(1)[:160])
