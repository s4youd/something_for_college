import re, io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

s = open('src/guide.html', encoding='utf-8').read()
m = re.search(r'<section[^>]*id="screen-1"[^>]*>', s)
print('OPEN TAG:', m.group(0), 'at', m.start())
j = s.find('<section', m.end())
sec = s[m.start():j if j != -1 else len(s)]
print('SECTION LEN', len(sec))
print(sec[:9000])
