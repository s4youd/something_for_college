import re, io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

s = open('src/guide.html', encoding='utf-8').read()
i = s.find('<section class="screen gx-screen" id="screen-1">')
print(s[:i][:9000])
