import re

s = open('src/guide.html', encoding='utf-8').read()
i = s.find('<section id="screen-1"')
j = s.find('<section id="screen-2"')
sec = s[i:j]
print(sec[:7000])
print('\n\n=== IMAGE SRCS ===')
for m in re.finditer(r'<img[^>]*src="([^"]+)"', s):
    print(m.group(1))
print('\n=== PAGER ===')
for m in re.finditer(r'<a[^>]*class="gx-btn"[^>]*>.*?</a>', s, re.S):
    print(m.group(0)[:200])
