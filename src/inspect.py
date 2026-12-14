import re

s = open('src/guide.html', encoding='utf-8').read()
print('LEN', len(s))
for m in list(re.finditer(r'<([a-zA-Z0-9]+)([^>]*)>', s))[:160]:
    tag = m.group(1)
    attrs = m.group(2)
    c = re.search(r'class="([^"]*)"', attrs)
    i = re.search(r'id="([^"]*)"', attrs)
    print(tag, ('#' + i.group(1)) if i else '', ('.' + c.group(1).replace(' ', '.')) if c else '')
