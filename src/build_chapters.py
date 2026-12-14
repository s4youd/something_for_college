import re
import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

SRC = 'src/guide.html'
OUT = 'src/chapters.html'

s = open(SRC, encoding='utf-8').read()

NAMES = ['مصطفى', 'سيد', 'ملك', 'صديق', 'اسماعيل', 'رقيه', 'روضه', 'حسين']


def match_div(text, start):
    """Return end index (exclusive) of the <div> block starting at `start`."""
    i = start
    depth = 0
    while True:
        nxt_open = text.find('<div', i)
        nxt_close = text.find('</div>', i)
        if nxt_close == -1:
            raise ValueError('unbalanced div')
        if nxt_open != -1 and nxt_open < nxt_close:
            depth += 1
            i = nxt_open + 4
        else:
            depth -= 1
            i = nxt_close + 6
            if depth == 0:
                return i


def top_level_divs(fragment):
    """Yield (start, end) of top-level <div> blocks in fragment."""
    i = 0
    while True:
        j = fragment.find('<div', i)
        if j == -1:
            return
        k = match_div(fragment, j)
        yield j, k
        i = k


def clean_common(t):
    t = t.replace(' gx-reveal', '')
    t = t.replace('class="gx-', 'class="')
    return t


def variant_for(card_html):
    if '⚙️' in card_html:
        return 'what', 'الوظيفة'
    if '🔬' in card_html:
        return 'line', 'سطر بسطر'
    if '💡' in card_html:
        return 'why', 'ليه كده'
    if '🔗' in card_html:
        return 'links', 'الروابط'
    return 'what', ''


chapters = []

for n in range(1, 9):
    m = re.search(r'<section[^>]*id="screen-%d"[^>]*>' % n, s)
    nxt = re.search(r'<section[^>]*id="screen-%d"' % (n + 1), s)
    end = nxt.start() if nxt else s.find('</main>', m.end())
    sec = s[m.end():end]
    sec = sec[:sec.rfind('</section>')] if '</section>' in sec else sec

    chip = re.search(r'<span class="gx-chip">(.*?)</span>', sec, re.S).group(1).strip()
    name = re.search(r'<h2 class="gx-student">(.*?)</h2>', sec, re.S).group(1).strip()
    topic = re.search(r'<p class="gx-topic">(.*?)</p>', sec, re.S).group(1).strip()
    files = re.search(r'<p class="gx-files">(.*?)</p>', sec, re.S).group(1).strip()
    intro = re.search(r'<p class="gx-intro[^"]*">(.*?)</p>', sec, re.S).group(1).strip()
    figure_m = re.search(r'<figure class="gx-figure[^"]*">(.*?)</figure>', sec, re.S)
    figure = figure_m.group(1).strip() if figure_m else ''
    quote_m = re.search(r'<div class="gx-quote[^"]*">(.*?)</div>', sec, re.S)
    quote = quote_m.group(1).strip() if quote_m else ''
    pager_m = re.search(r'<div class="gx-pager">(.*?)</div>', sec, re.S)
    pager = pager_m.group(1).strip() if pager_m else ''

    # body between figure and quote
    body_start = figure_m.end() if figure_m else sec.find('</p>', sec.find('gx-intro'))
    body_end = quote_m.start() if quote_m else (pager_m.start() if pager_m else len(sec))
    body = sec[body_start:body_end]

    blocks = []
    for a, b in top_level_divs(body):
        blk = body[a:b].strip()
        if not blk.startswith('<div'):
            continue
        cls = re.search(r'class="([^"]*)"', blk).group(1) if 'class=' in blk[:40] else ''
        if 'gx-code' in cls:
            inner = blk[blk.find('>') + 1:blk.rfind('</div>')]
            path = re.search(r'<span class="gx-code-path">(.*?)</span>', inner, re.S)
            path = path.group(1).strip() if path else ''
            pre = re.search(r'<pre dir="ltr">.*?</pre>', inner, re.S).group(0)
            blocks.append(('code', path, pre))
        elif 'gx-card' in cls:
            inner = blk[blk.find('>') + 1:blk.rfind('</div>')]
            h3 = re.search(r'<h3>(.*?)</h3>', inner, re.S)
            icon = re.search(r'<span class="ico">(.*?)</span>', h3.group(1), re.S).group(1) if h3 else ''
            title = re.sub(r'<span class="ico">.*?</span>', '', h3.group(1)).strip() if h3 else ''
            rest = inner[h3.end():].strip() if h3 else inner
            var, label = variant_for(icon)
            blocks.append(('card', (icon, title, label, var), rest))

    # figure
    fig_html = ''
    if figure:
        img = re.search(r'<img([^>]*)>', figure)
        cap = re.search(r'<figcaption>(.*?)</figcaption>', figure, re.S)
        img_attrs = img.group(1)
        src = re.search(r'src="([^"]+)"', img_attrs).group(1).replace('./', 'assets/')
        alt = re.search(r'alt="([^"]*)"', img_attrs)
        alt = alt.group(1) if alt else ''
        fig_html = (
            '<figure class="shot" data-reveal>\n'
            '  <div class="shot__frame">\n'
            '    <div class="shot__notch"></div>\n'
            '    <img src="%s" alt="%s" loading="lazy" decoding="async">\n'
            '  </div>\n'
            '  <figcaption class="shot__cap">%s</figcaption>\n'
            '</figure>' % (src, alt, cap.group(1).strip() if cap else '')
        )

    # quote
    quote_html = ''
    if quote:
        qt = re.search(r'<p class="gx-quote-en"[^>]*>(.*?)</p>', quote, re.S)
        if qt:
            quote_html = (
                '<figure class="quote" data-reveal>\n'
                '  <span class="quote__mark" aria-hidden="true">&ldquo;</span>\n'
                '  <blockquote class="quote__text" dir="ltr">%s</blockquote>\n'
                '  <figcaption>Quote</figcaption>\n'
                '</figure>' % qt.group(1).strip()
            )

    # pager
    prev = re.search(r'<a[^>]*href="#(\d+)"[^>]*>\s*←\s*الشاشة اللي قبلها\s*</a>', pager)
    nxt_l = re.search(r'<a[^>]*href="#(\d+)"[^>]*>\s*الشاشة اللي بعدها\s*←\s*</a>', pager)
    pager_html = ['<nav class="pager" aria-label="التنقل بين الشاشات">']
    if prev:
        pager_html.append(
            '<a class="pager__link pager__link--prev" href="#ch%s"><span class="pager__arrow">←</span><span class="pager__label">الشاشة اللي قبلها</span></a>'
            % prev.group(1)
        )
    else:
        pager_html.append('<span></span>')
    if nxt_l:
        pager_html.append(
            '<a class="pager__link pager__link--next" href="#ch%s"><span class="pager__label">الشاشة اللي بعدها</span><span class="pager__arrow">←</span></a>'
            % nxt_l.group(1)
        )
    else:
        pager_html.append(
            '<a class="pager__link pager__link--next" href="#team"><span class="pager__label">كل الفريق</span><span class="pager__arrow">↑</span></a>'
        )
    pager_html.append('</nav>')
    pager_html = '\n      '.join(pager_html)

    code_blocks = []
    card_blocks = []
    for kind, meta, payload in blocks:
        if kind == 'code':
            label = meta if meta else 'code'
            code_blocks.append(
                '<div class="code" data-reveal>\n'
                '  <div class="code__head">\n'
                '    <span class="dot dot--r"></span><span class="dot dot--y"></span><span class="dot dot--g"></span>\n'
                '    <span class="code__path">%s</span>\n'
                '    <button class="code__copy" type="button" aria-label="نسخ الكود">نسخ</button>\n'
                '  </div>\n'
                '  <div class="code__scroll">%s</div>\n'
                '</div>' % (label, payload)
            )
        else:
            icon, title, label, var = meta
            card_blocks.append(
                '<article class="card card--%s" data-reveal>\n'
                '  <header class="card__head">\n'
                '    <span class="card__icon">%s</span>\n'
                '    <h3>%s</h3>\n'
                '    <span class="card__tag">%s</span>\n'
                '  </header>\n'
                '  <div class="card__body">%s</div>\n'
                '</article>' % (var, icon, title, label, payload)
            )

    chapter = []
    chapter.append('<section class="chapter" id="ch%d" data-accent="%d" data-num="%02d">' % (n, n, n))
    chapter.append('  <div class="chapter__grid">')
    chapter.append('    <aside class="chapter__rail" aria-hidden="true">')
    chapter.append('      <span class="chapter__num" data-count="%d">%02d</span>' % (n, n))
    chapter.append('      <span class="chapter__rule"></span>')
    chapter.append('      <span class="chapter__of">/ 08</span>')
    chapter.append('    </aside>')
    chapter.append('    <div class="chapter__col">')
    chapter.append('      <header class="chapter__head" data-reveal>')
    chapter.append('        <span class="chip">%s</span>' % chip)
    chapter.append('        <h2 class="chapter__name" data-split>%s</h2>' % name)
    chapter.append('        <p class="chapter__topic">%s</p>' % topic)
    chapter.append('        <p class="chapter__files">%s</p>' % files)
    chapter.append('      </header>')
    chapter.append('      <p class="chapter__intro" data-reveal>%s</p>' % intro)
    if fig_html:
        chapter.append(fig_html)
    if code_blocks:
        chapter.append('<div class="stack stack--code">')
        for cb in code_blocks:
            chapter.append(cb)
        chapter.append('</div>')
    if card_blocks:
        chapter.append('<div class="stack stack--cards">')
        for cb in card_blocks:
            chapter.append(cb)
        chapter.append('</div>')
    if quote_html:
        chapter.append(quote_html)
    chapter.append(pager_html)
    chapter.append('    </div>')
    chapter.append('  </div>')
    chapter.append('</section>')
    chapters.append('\n'.join(chapter))

out = '\n\n'.join(chapters)
out = out.replace('class="gx-', 'class="')
out = out.replace(' gx-reveal', '')
out = out.replace('./assets/', 'assets/')
open(OUT, 'w', encoding='utf-8').write(out)
print('written', OUT, len(out), 'bytes,', out.count('<section'), 'chapters')
