"""Build only the allowlisted, offline pages for this personal site. No server required."""
import re
from pathlib import Path
from html import escape as h
from shutil import copyfile
try:
    from notes import NOTES   # the notes are kept out of the public repository; without them the Notes section is off
except ImportError:
    NOTES = None

PRIVATE = Path(__file__).resolve().parents[1]
SOURCE = PRIVATE / 'inputs' if (PRIVATE / 'inputs').is_dir() else PRIVATE.parent   # portrait, icons, doodles, CV
SITE = PRIVATE / "site"
ASSETS = SITE / "assets"
ASSETS.mkdir(exist_ok=True, parents=True)
for source, dest in [('jingrong-guan-web.jpg', 'portrait.jpg'), ('puppy-and-bunny.png', 'doodles.png')]:
    copyfile(SOURCE / source, ASSETS / dest)

# The site icon: the character 景 in two versions (Jingrong's design, 2026-12-24), dark on light for a light system
# setting and light on dark for a dark one. favicon.svg holds both and switches with prefers-color-scheme; the PNGs
# carry media attributes for browsers without SVG icons; favicon.ico and the Apple icon use the light version.
def site_icons():
    import base64, io
    from PIL import Image
    def square(name, pad):
        im = Image.open(SOURCE / name).convert('RGB')
        cx, cy, side = 1080, 1090, round(1150 * pad)   # glyph box (505, 526)–(1655, 1655) in the 2160 px originals
        return im.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2))
    tight = {v: square(f'icon-{v}.png', 1.12) for v in ('light', 'dark')}
    def png(img, n):
        b = io.BytesIO(); img.resize((n, n), Image.LANCZOS).save(b, 'PNG'); return b.getvalue()
    for v, img in tight.items(): (ASSETS / f'favicon-{v}.png').write_bytes(png(img, 64))
    tight['light'].save(ASSETS / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
    (ASSETS / 'favicon.ico').chmod(0o644)
    (ASSETS / 'apple-touch-icon.png').write_bytes(png(square('icon-light.png', 1.45), 180))
    data = {v: base64.b64encode(png(img, 128)).decode() for v, img in tight.items()}
    (ASSETS / 'favicon.svg').write_text(f"""<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 128 128">
<style>.d{{display:none}}@media (prefers-color-scheme: dark){{.l{{display:none}}.d{{display:inline}}}}</style>
<image class="l" width="128" height="128" xlink:href="data:image/png;base64,{data['light']}"/>
<image class="d" width="128" height="128" xlink:href="data:image/png;base64,{data['dark']}"/>
</svg>
""", encoding='utf-8')
site_icons()

EMAIL = 'jingrong.guan@u.northwestern.edu'
ARXIV = 'https://arxiv.org/abs/2610.33419'
PDF = 'https://arxiv.org/pdf/2610.33419'
DOI = 'https://doi.org/10.48550/arXiv.2610.33419'   # arXiv's DataCite DOI (asked for, 2026-12-19)
STORY = 'https://www.shanghaitech.edu.cn/en/2026/0609/c1260a1123896/page.htm'
TITLE = 'Online Covariance Estimation for Averaged Stochastic Gradient Descent on Riemannian Manifolds'
AUTHORS = ''   # set below, once out() is defined: each author links to a homepage
BIB = """@misc{guan2026online,
  author = {Guan, Jingrong and Jiang, Liwei and Na, Sen},
  title = {Online Covariance Estimation for Averaged Stochastic Gradient Descent on {Riemannian} Manifolds},
  year = {2026},
  archivePrefix = {arXiv},
  eprint = {2610.33419},
  primaryClass = {stat.ML},
  url = {https://arxiv.org/abs/2610.33419}
}"""
(ASSETS/'guan2026online.bib').write_text(BIB+'\n',encoding='utf8')
# The CV supplied by Jingrong on 2026-12-19 (Updated December 2026); served at uploads/, as on Hongpei Li's site.
CV_FILE = 'uploads/Jingrong_Guan_CV.pdf'
# Notes are kept (src/notes.py) but hidden until there are more of them (2026-12-19): no menu item, no pages.
SHOW_NOTES = False and NOTES is not None
(SITE / 'uploads').mkdir(exist_ok=True)
copyfile(SOURCE / 'Jingrong_Guan_CV.pdf', SITE / CV_FILE)
# Shown in the footer of every page. Update when content changes.
UPDATED = 'December 2026'

def out(href, label, mark=False, cls=''):
    # External links carry no arrow mark (decision 2026-12-17); `mark` is ignored.
    return f'<a href="{href}" class="{cls}" target="_blank" rel="noopener noreferrer">{label}</a>'

def pet(what):
    return f'<span aria-hidden="true" class="pet {what}"></span>'

def svg(paths, view='0 0 24 24', cls='icon'):
    return f'<svg class="{cls}" aria-hidden="true" viewBox="{view}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{paths}</svg>'

moon = svg('<path d="M20 14.6A9 9 0 0 1 9.4 3.9a8.7 8.7 0 1 0 10.6 10.7Z"/>',cls='icon moon')
asleep = svg('''<circle cx="15" cy="16" r="13" fill="#ffeda7" stroke="none"/>
<g stroke="#4b305f" stroke-width="1.4"><path d="M9 14q-1 9 6 9t6-9 M9 20q-5 2-4-4 2-8 10-8t10 8q1 6-4 4 M10 15q1.5 2 3 0 M17 15q1.5 2 3 0 M13 20q2 1 2-2 0 3 2 2"/>
<path d="M14 18h2l-1 1Z"/></g><path d="M24 8h3l-3 3h3 M28 2h4l-4 4h4" stroke-width="1.25"/>''','0 0 34 32','sleep')
paw = svg('<g stroke="none" fill="currentColor"><ellipse cx="4" cy="10" rx="2.1" ry="3"/><ellipse cx="9" cy="5.5" rx="2.4" ry="3.4"/><ellipse cx="15.5" cy="5.5" rx="2.4" ry="3.4"/><ellipse cx="20.5" cy="10" rx="2.1" ry="3"/><path d="M5 17q7-13 14 0 2 6-4 4-3-1-6 0-6 2-4-4"/></g>')
close = svg('<path d="M6 6l12 12M18 6 6 18"/>')
# Contact icons: Font Awesome Free 7.3.1 (envelope from the regular set; GitHub, LinkedIn and
# Google Scholar from the brands set). Icons licensed CC BY 4.0, https://fontawesome.com/license/free.
# Brand marks are used only to link to the owner's own profiles.
def fa(view_w, view_h, d):
    return f'<svg class="icon brand" aria-hidden="true" focusable="false" viewBox="0 0 {view_w} {view_h}"><path fill="currentColor" d="{d}"/></svg>'
ICONS = {
  'Email': fa(512, 512, 'M61.4 64C27.5 64 0 91.5 0 125.4 0 126.3 0 127.1 .1 128L0 128 0 384c0 35.3 28.7 64 64 64l384 0c35.3 0 64-28.7 64-64l0-256-.1 0c0-.9 .1-1.7 .1-2.6 0-33.9-27.5-61.4-61.4-61.4L61.4 64zM464 192.3L464 384c0 8.8-7.2 16-16 16L64 400c-8.8 0-16-7.2-16-16l0-191.7 154.8 117.4c31.4 23.9 74.9 23.9 106.4 0L464 192.3zM48 125.4C48 118 54 112 61.4 112l389.2 0c7.4 0 13.4 6 13.4 13.4 0 4.2-2 8.2-5.3 10.7L280.2 271.5c-14.3 10.8-34.1 10.8-48.4 0L53.3 136.1c-3.3-2.5-5.3-6.5-5.3-10.7z'),
  'GitHub': fa(512, 512, 'M216.5 362.5c-66-8-112.5-55.5-112.5-117 0-25 9-52 24-70-6.5-16.5-5.5-51.5 2-66 20-2.5 47 8 63 22.5 19-6 39-9 63.5-9s44.5 3 62.5 8.5c15.5-14 43-24.5 63-22 7 13.5 8 48.5 1.5 65.5 16 19 24.5 44.5 24.5 70.5 0 61.5-46.5 108-113.5 116.5 17 11 28.5 35 28.5 62.5l0 52C323 491.5 335.5 500 350.5 494 441 459.5 512 369 512 257 512 115.5 397 0 255.5 0S0 115.5 0 257c0 111 70.5 203 165.5 237.5 13.5 5 26.5-4 26.5-17.5l0-40c-7 3-16 5-24 5-33 0-52.5-18-66.5-51.5-5.5-13.5-11.5-21.5-23-23-6-.5-8-3-8-6 0-6 10-10.5 20-10.5 14.5 0 27 9 40 27.5 10 14.5 20.5 21 33 21s20.5-4.5 32-16c8.5-8.5 15-16 21-21z'),
  'LinkedIn': fa(448, 512, 'M416 32L31.9 32C14.3 32 0 46.5 0 64.3L0 447.7C0 465.5 14.3 480 31.9 480L416 480c17.6 0 32-14.5 32-32.3l0-383.4C448 46.5 433.6 32 416 32zM135.4 416l-66.4 0 0-213.8 66.5 0 0 213.8-.1 0zM102.2 96a38.5 38.5 0 1 1 0 77 38.5 38.5 0 1 1 0-77zM384.3 416l-66.4 0 0-104c0-24.8-.5-56.7-34.5-56.7-34.6 0-39.9 27-39.9 54.9l0 105.8-66.4 0 0-213.8 63.7 0 0 29.2 .9 0c8.9-16.8 30.6-34.5 62.9-34.5 67.2 0 79.7 44.3 79.7 101.9l0 117.2z'),
  'Google Scholar': fa(512, 512, 'M390.9 298.5s0 .1 .1 .1c9.2 19.4 14.4 41.1 14.4 64-.1 82.5-66.9 149.4-149.4 149.4S106.7 445.1 106.7 362.7c0-22.9 5.2-44.6 14.4-64 1.7-3.6 3.6-7.2 5.6-10.7 4.4-7.6 9.4-14.7 15-21.3 27.4-32.6 68.5-53.3 114.4-53.3 33.6 0 64.6 11.1 89.6 29.9 9.1 6.9 17.4 14.7 24.8 23.5 5.6 6.6 10.6 13.8 15 21.3 2 3.4 3.8 7 5.5 10.5l-.1-.1zm26.4-18.8c-30.1-58.4-91-98.4-161.3-98.4s-131.2 40-161.3 98.4l-94.7-77 256-202.7 256 202.7-94.7 77.1 0-.1z'),
}
LINKS = [('GitHub','https://github.com/JingrongGuan'),
         ('LinkedIn','https://www.linkedin.com/in/jingrong-frank-guan/'),
         ('Google Scholar','https://scholar.google.com/citations?user=zz5e_eoAAAAJ')]

def social(email=False):
    items = [('Email', f'mailto:{EMAIL}')] if email else []
    items += LINKS
    def one(label, url):
        attrs = '' if url.startswith('mailto:') else ' target="_blank" rel="noopener noreferrer"'
        return f'<a href="{url}" title="{label}" aria-label="{label}"{attrs}>{ICONS[label]}</a>'
    return '<div class="social">' + ''.join(one(*item) for item in items) + '</div>'

def nav(active):
    menu = []
    for key in ('Home','Research')+(('Notes',) if SHOW_NOTES else ())+('Experience','Misc'):
        dest = 'index' if key=='Home' else key.lower()
        current = ' aria-current="page"' if active==key else ''
        menu.append(f'<a href="{dest}.html"{current}>{key}</a>')
    if CV_FILE:
        cv = out(CV_FILE,'CV',True)
    else:
        cv = '<button type="button" aria-haspopup="dialog" data-dialog="cv">CV</button>'
    return f'''<header class="masthead">
    <div class="shell top">
      <a class="name" href="index.html">Jingrong Guan</a>
      <nav aria-label="Main" id="nav">{''.join(menu)}{cv}</nav>
      <button type="button" id="theme" aria-label="Dark mode" aria-pressed="false" title="Dark mode">{moon}{asleep}</button>
      <button type="button" id="toggle" aria-label="Navigation" aria-expanded="false" aria-controls="nav"><span></span><span></span><span></span></button>
    </div>
    </header>'''

def profile():
    return f'''<aside class="profile" aria-label="Contact information">
      <div class="picture">{pet("bunny")}<img src="assets/portrait.jpg" width="1080" height="1440" alt="Jingrong Guan" fetchpriority="high"></div>
      <div class="affiliation"><strong>Northwestern University</strong><span>PhD student, IEMS</span></div>
      <div class="email"><a href="mailto:{EMAIL}">{EMAIL.replace("@","@<wbr>")}</a></div>
      {social(email=True)}
    </aside>'''

def dialog(key,title,body):
    return f'''<dialog id="{key}" aria-labelledby="{key}-heading">
      <div class="dialog-head"><h2 id="{key}-heading">{title}</h2>
      <button type="button" data-close aria-label="Close">{close}</button></div>{body}</dialog>'''

AUTHORS = (f'<a class="author self" href="index.html"><strong>Jingrong Guan</strong></a>, '
           f'{out("https://liwei-jiang97.github.io/", "Liwei Jiang", cls="author")}, and {out("https://senna1128.github.io/", "Sen Na", cls="author")}')

def cite_dialog():
    return dialog('cite','Cite this preprint', f'''<pre tabindex="0"><code id="bib">{h(BIB)}</code></pre>
        <div class="actions"><button type="button" class="primary" id="copy">{paw}<span aria-live="polite">Copy BibTeX</span></button>
        <a download href="assets/guan2026online.bib">Download .bib</a></div><div id="copy-help" role="status"></div>''')

def cv_dialog():
    return dialog('cv','Curriculum vitae',f'''<p>For a copy of my CV, please email me at <a class="address" href="mailto:{EMAIL}?subject=CV%20request">{EMAIL}</a>.</p>
      <p><a href="experience.html">Education, research and teaching →</a></p>''') if not CV_FILE else ''

def toplink():   # every page uses the floating rabbit button instead
    return ''

def page(slug, label, active, body, side=False, cite=False, geom=False, note=False):
    progress = f'<div class="progress" aria-hidden="true"><div>{pet("dog")}</div></div>' if note else ''
    title = h(label)+' · Jingrong Guan' if slug!='index' else 'Jingrong Guan'
    html=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https://jingrongguan.goatcounter.com; font-src 'self'; connect-src https://jingrongguan.goatcounter.com; base-uri 'none'; form-action 'none'; object-src 'none'">
<title>{title}</title>
<link rel="icon" href="assets/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" href="assets/favicon-light.png" media="(prefers-color-scheme: light)">
<link rel="icon" type="image/png" href="assets/favicon-dark.png" media="(prefers-color-scheme: dark)">
<link rel="icon" type="image/svg+xml" href="assets/favicon.svg">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<script src="assets/site.js"></script>
<script data-goatcounter="https://jingrongguan.goatcounter.com/count" async src="assets/goatcounter.js"></script>
<link rel="stylesheet" href="assets/site.css">
{'<script defer src="assets/explainer.js"></script>' if geom else ''}{'<script defer src="assets/results.js"></script>' if slug == 'paper' else ''}
</head>
<body id="top" class="page-{slug}{' reading' if note else ''}">
<a class="skip" href="#main">Skip to content</a>
{nav(active)}
{progress}
<div class="shell layout{' columns' if side else ''}">
{profile() if side else ''}
<main id="main">{body}</main>
</div>
<a class="float-top" href="#top" aria-label="Back to top"><span class="rabbit-arrow" aria-hidden="true">↑</span></a>
<footer class="site-footer"><div class="shell foot">
  <p>© 2026 Jingrong Guan<span class="dot" aria-hidden="true">·</span>Last updated {UPDATED}</p>
  {social(email=True)}
</div></footer>
{'' if CV_FILE else cv_dialog()}
{cite_dialog() if cite else ''}
</body>
</html>
'''
    # Clean addresses, as GitHub Pages serves them: research.html is linked as "research", index.html as "./".
    # site.js adds .html back when the files are opened from disk (file://), so the local preview still works.
    html = re.sub(r'href="index\.html(#[^"]*)?"', lambda m: 'href="./' + (m.group(1) or '') + '"', html)
    html = re.sub(r'href="([a-z0-9-]+)\.html(#[^"]*)?"', lambda m: 'href="' + m.group(1) + (m.group(2) or '') + '"', html)
    # A version tag on scripts and styles: browsers keep these for a while, so a changed file gets a new address.
    import hashlib
    html = re.sub(r'(src|href)="assets/([a-z-]+\.(?:css|js))"', lambda m: f'{m.group(1)}="assets/{m.group(2)}?v=' + hashlib.sha256((ASSETS/m.group(2)).read_bytes()).hexdigest()[:8] + '"', html)
    (SITE/(slug+'.html')).write_text(html,encoding='utf-8')

def tools():
    return f'''<div class="paper-tools">{out(PDF,'PDF')}{out(ARXIV,'arXiv')}
      <button type="button" aria-haspopup="dialog" data-dialog="cite">Cite</button>{out(DOI,'DOI')}</div>'''

# Newest first. The home page shows five; a "View all" button reveals the rest.
NEWS = [('2026-10','Oct 2026',f"My new paper with Liwei Jiang and Sen Na, {out(ARXIV,TITLE)}, is now available on arXiv."),
        ('2026-09','Sep 2026','<strong>I began my PhD in Industrial Engineering and Management Sciences at Northwestern University.</strong>'),
        ('2026-06','Jun 2026','<strong>I graduated from ShanghaiTech University with a B.S. in Mathematics and Applied Mathematics.</strong>')]
page('index','Home','Home',f'''
  <div class="columns home-top profile-right">
  <div class="home-intro">
  <header class="intro"><h1>Jingrong Guan</h1>
</header>
  <section class="bio">
    <p class="intro-text">I am a first-year PhD student in the {out("https://www.mccormick.northwestern.edu/industrial/", "Department of Industrial Engineering and Management Sciences (IEMS)")} at {out("https://www.northwestern.edu/", "Northwestern University")}. I received my B.S. degree in Mathematics and Applied Mathematics from {out("https://www.shanghaitech.edu.cn/eng/", "ShanghaiTech University")} in 2026, under the supervision of Professor {out("https://willingjiang.github.io/", "Shixiao Jiang")}. In 2025, I visited the {out("https://statistics.berkeley.edu/", "Department of Statistics")} and the {out("https://ieor.berkeley.edu/", "Department of Industrial Engineering and Operations Research")} at {out("https://www.berkeley.edu/", "UC Berkeley")} as an exchange student. I have also been fortunate to be mentored by Professor {out("https://senna1128.github.io/", "Sen Na")} at {out("https://www.gatech.edu/", "Georgia Tech")}.</p>
    <h2>Research Interests</h2>
    <p>My research lies at the intersection of <strong>stochastic optimization</strong>, <strong>statistical inference</strong>, and <strong>machine learning</strong>, with a focus on the theoretical foundations of these methods. I am also interested in their applications to large language models and diffusion models, and in their computational efficiency in practice.</p>
  </section>
  </div>
  {profile()}
  </div>
  <section class="news" aria-labelledby="news-heading">
    <div class="section-head"><h2 id="news-heading">Recent News</h2></div>
    <ul class="timeline" id="news-list" data-visible="5">{''.join(f'<li><time datetime="{iso}">{label}</time><span class="tl" aria-hidden="true"></span><div>{text}</div></li>' for iso,label,text in NEWS)}</ul>
  </section>
  <section class="selected" aria-labelledby="selected-heading">
    <div class="section-head"><h2 id="selected-heading">Selected Research</h2><a href="research.html" class="all-link">All research <span aria-hidden="true">→</span></a></div>
    <article class="pub-row">
      <div class="pub-line"><h3><a href="research.html">{TITLE}</a></h3>{tools()}</div>
      <div class="pub-line"><p class="pub-authors">{AUTHORS}</p><p class="pub-venue">Preprint<span class="dot" aria-hidden="true">·</span>2026</p></div>
    </article>
  </section>''',cite=True)

page('research','Research','Research',f'''
 <h1>Research</h1>
 <div class="year-row">
   <div class="year"><h2>2026</h2><span>1 paper</span></div>
   <article class="publication">
     <div class="paper-head"><h3>{TITLE}</h3>{tools()}</div>
     <div class="paper-body">
       <div>
         <p class="authors">{AUTHORS}</p>
         <p class="venue">Preprint</p>
         <p class="abstract">We develop two online estimators of the asymptotic covariance of averaged Riemannian SGD. Both use vector transport to combine information across changing tangent spaces without computing a Riemannian Hessian.</p>
       </div>
       <a class="visual" href="paper.html" aria-label="Interactive illustration of the method" title="Click for the interactive illustration">
         <div id="strip" aria-hidden="true"></div>
       </a>
     </div>
   </article>
 </div>''',cite=True,geom=True)

def sim_data():
    import csv
    import json
    rows = list(csv.DictReader(open(Path(__file__).resolve().parent.parent / 'review' / 'sim' / 'g31_200runs_summary.csv')))
    col = lambda k: [round(float(r[k]), 4) for r in rows]
    return json.dumps({'n': [int(r['n']) for r in rows], 'errOL': col('mean_err_ol'), 'errNOL': col('mean_err_nol'),
                       'covOL': col('cov_ol'), 'covNOL': col('cov_nol'), 'covOracle': col('cov_oracle'),
                       'regOL': col('region_cov_ol'), 'regNOL': col('region_cov_nol'), 'regOracle': col('region_cov_oracle'),
                       'lenOL': col('mean_len_ol'), 'lenNOL': col('mean_len_nol'), 'lenOracle': len_oracle(), 'errByM': err_by_m()}, separators=(',', ':'))

def len_oracle():   # 2 * 1.959964 * sigma_oracle / sqrt(n), the oracle interval of review/sim/g31c.c
    import csv
    return [round(float(r['len_oracle']), 5) for r in csv.DictReader(open(Path(__file__).resolve().parent.parent / 'review' / 'sim' / 'g31_oracle_length.csv'))]

def err_by_m():   # the paper's Figure 4 setting: G(3,1), G(7,2), G(10,3), gap 1, c = 1, 2, 5, 200 runs each (review/sim/gpk.c)
    import csv
    out = {}
    f = Path(__file__).resolve().parent.parent / 'review' / 'sim' / 'gpk_error_by_c.csv'
    if not f.exists(): return out
    for r in csv.DictReader(open(f)):
        d = out.setdefault(r['manifold'], {}).setdefault(r['c'], {'ol': [], 'nol': []}); d['ol'].append(round(float(r['err_ol']), 4)); d['nol'].append(round(float(r['err_nol']), 4))
    return out

def err_by_c():   # the same 200 runs' error for batch constants c = 1, 2, 5 (review/sim/g31c.c)
    import csv
    out = {}
    for r in csv.DictReader(open(Path(__file__).resolve().parent.parent / 'review' / 'sim' / 'g31_200runs_error_by_c.csv')):
        d = out.setdefault(r['c'], {'ol': [], 'nol': []}); d['ol'].append(round(float(r['err_ol']), 4)); d['nol'].append(round(float(r['err_nol']), 4))
    return out

page('paper',TITLE, 'Research', f'''
 <div class="bread"><a href="research.html">← Research</a></div>
 <article class="paper-note">
 <h1>{TITLE}</h1>
 <p class="based">An interactive companion to our paper with Liwei Jiang and Sen Na · {out(ARXIV,'arXiv')} · {out(PDF,'PDF')}</p>
 <p class="lead">Averaged Riemannian SGD is a widely used method for stochastic optimization on Riemannian manifolds. Building on the asymptotic normality of the averaged iterate in the tangent space at the optimum <a class="cite-ref" href="#ref-2">[2]</a>, we propose online batch-means estimators of its asymptotic covariance. They are updated with each new sample and need neither the Riemannian Hessian nor the total sample size in advance. With them, we carry out online statistical inference on manifolds. The animation below first illustrates how the estimator is built.</p>
 <figure class="experiment explainer" id="explainer">
  <div class="ex-bar">
    <div class="viz-variant" role="group" aria-label="Batch means">
      <button type="button" data-variant="NOL" aria-pressed="true">Non-overlapping</button>
      <button type="button" data-variant="OL" aria-pressed="false">Overlapping</button>
    </div>
    <div class="ex-ctrl"><button type="button" class="ex-pause" aria-label="Play"></button><input type="range" class="ex-seek" min="0" max="1000" step="1" value="0" aria-label="Position in the animation"></div>
  </div>
  <div class="ex-stage"><svg class="geometry" viewBox="0 0 960 690" role="img" aria-label="Animation"></svg></div>
  <ul class="viz-key ex-key" aria-label="Key">
    <li><span class="sw dot k-x"></span>iterates <span class="sym"><span class="mv">x</span><sub><span class="mv">n</span></sub></span></li><li><span class="sw dot k-est"></span>averaged iterates <span class="sym"><span class="mv tilde">x</span><sub><span class="mv">n</span></sub></span></li><li><span class="sw dot k-cur"></span>batch means <span class="sym"><span class="mv">c</span><sub><span class="mv">n</span></sub></span></li><li><span class="sw dot k-true"></span>true parameter <span class="sym"><span class="mv">x</span><sub><span class="mrm">⋆</span></sub></span></li><li><span class="sw line k-est"></span>covariance estimator <span class="sym"><span class="mrm tilde">Σ</span><sub><span class="mv">n</span></sub></span></li><li><span class="sw line k-true"></span>true covariance <span class="sym"><span class="mrm">Σ</span></span></li>
  </ul>
  <figcaption>Here the batches start at <span class="mv">m</span><sup><span class="mrm">2</span></sup>, as in the example of the paper's Section 3.1. The animation shows how averaged Riemannian SGD runs, how the estimator is built, and how its error is measured. The numerical results follow below.</figcaption>
 </figure>
 <section class="results">
  <h2>Estimating Σ</h2>
  <p>We run experiments on streaming PCA. The plots below show the results on three manifolds of different dimensions, <span class="mrm">G(3, 1)</span>, <span class="mrm">G(7, 2)</span> and <span class="mrm">G(10, 3)</span> (see <a class="cite-ref" href="#ref-1">[1]</a> for the setting). Each setting is run 200 times; we plot the log of the mean error of the transported estimate against the true covariance, <span class="mrm">log</span> <span class="mbb">E</span><span class="mrm">∥</span><span class="mrm">Γ</span><sup><span class="mrm">−1</span></sup><span class="mrm tilde">Σ</span><sub><span class="mv">n</span></sub><span class="mrm">Γ − Σ∥</span><sub><span class="mrm">op</span></sub>, versus <span class="mrm">log</span> <span class="mv">n</span>, with batches starting at <span class="mv">a</span><sub><span class="mv">m</span></sub><span class="mrm"> = ⌊</span><span class="mv">c</span><span class="mrm"> </span><span class="mv">m</span><sup><span class="mv">β</span></sup><span class="mrm">⌋</span> (<span class="mv">c</span> can be 1, 2 or 5). The dashed lines have slope −1/8.</p>
  <figure class="plotfig" data-plots="err0 err1 err2" tabindex="0" role="slider" aria-label="Sample size" aria-valuemin="100" aria-valuemax="300000">
   <div class="c-pick" role="group" aria-label="Batch constant c"><span class="c-lab"><span class="mv">c</span> =</span><button type="button" data-c="1" aria-pressed="true">1</button><button type="button" data-c="2" aria-pressed="false">2</button><button type="button" data-c="5" aria-pressed="false">5</button><input type="range" class="c-range" min="0" max="2" step="1" value="0" aria-label="Batch constant c"></div>
   <div class="plot-grid three"></div><p class="plot-read" aria-hidden="true"></p>
  </figure>
  <h2>Inference</h2>
  <p>Using the estimated asymptotic covariance, we report how often the 95% confidence interval for a scalar function covers its true value and how long the interval is, and how often the 95% confidence region for <span class="mv">x</span><sub><span class="mrm">⋆</span></sub> on the manifold covers it (see <a class="cite-ref" href="#ref-1">[1]</a> for the setting). Dashed: the oracle, which uses the true <span class="mrm">Σ</span>.</p>
  <figure class="plotfig" data-plots="cov len reg" tabindex="0" role="slider" aria-label="Sample size" aria-valuemin="100" aria-valuemax="300000">
   <div class="plot-grid three"></div><p class="plot-read" aria-hidden="true"></p>
  </figure>
  <script type="application/json" id="sim-data">{sim_data()}</script>
 </section>
 <section class="refs">
  <h2>References</h2>
  <ol>
   <li id="ref-1">Jingrong Guan, Liwei Jiang, and Sen Na. {out(ARXIV,TITLE)}. arXiv:2610.33419, 2026.</li>
   <li id="ref-2">Nilesh Tripuraneni, Nicolas Flammarion, Francis Bach, and Michael I. Jordan. {out('https://arxiv.org/abs/1802.09128','Averaging Stochastic Gradient Descent on Riemannian Manifolds')}. In <em>Proceedings of the 31st Conference on Learning Theory</em>, PMLR 75, pp. 650–687, 2018.</li>
  </ol>
 </section>
 </article>''',geom=True)

ims = out('https://ims.shanghaitech.edu.cn/ims_en/','Institute of Mathematical Sciences',True)
iems = out('https://www.mccormick.northwestern.edu/industrial/','Department of Industrial Engineering and Management Sciences',True)
stats = out('https://statistics.berkeley.edu/','Department of Statistics')
ieor = out('https://ieor.berkeley.edu/','Department of Industrial Engineering &amp; Operations Research')
sen = out('https://senna1128.github.io/','Prof. Sen Na',True)

def row(subject,period,description):
    return f'''<li><div class="entry"><h3>{subject}</h3><span class="dates">{period}</span></div>{description}</li>'''

# Teaching: one line per course: instructor, then the terms, newest first.
XUE = out('https://ims.shanghaitech.edu.cn/ims_en/2019/0722/c4742a43857/page.htm','Boqing Xue')
SKODLERACK = out('https://www.skodleracks.co.uk/','Daniel Skodlerack')
TEACHING = [('MATH1212: Probability and Mathematical Statistics I', XUE, 'Spring 2026, Fall 2025'),
            ('MATH1112: Linear Algebra I', SKODLERACK, 'Fall 2024')]
# The PhD cohort, by family name; a name links to a personal homepage where there is one.
COHORT = [('Yaqin','Chen','https://chen-yaqin.github.io/'), ('Yunyujie','Du',None), ('Jinrui','Huang',None), ('Hongpei','Li','https://hongpeili.github.io/'), 
          ('Chenyang','Wang',None), ('Yichen','Yu',None), ('Frances','Yuan',None), ('Kaiyan','Zheng','https://katherynzheng.github.io/')]
COHORT_HTML = ''.join(f'<li>{(f"<a href=\"{url}\"><strong>{given} {family}</strong></a>" if url == "index.html" else out(url, given + " " + family)) if url else given + " " + family}</li>' for given, family, url in sorted(COHORT, key=lambda c: (c[1], c[0])))
page('experience','Experience','Experience',f'''
  <section><h1>Education</h1>
    <ul class="entries">
      {row("Northwestern University","Sep 2026 – Present",f'<details class="cohort"><summary>PhD student in Industrial Engineering and Management Sciences</summary><div class="cohort-box"><p class="cohort-head">My cohort</p><ul>{COHORT_HTML}</ul></div></details><p class="schools">{iems}</p>')}
      {row("ShanghaiTech University","Sep 2022 – June 2026",f'<p>B.S. in Mathematics and Applied Mathematics</p><p class="schools">{ims}</p>')}
      {row("University of California, Berkeley","Jan 2025 – Oct 2025",f'<p>Exchange student in Berkeley Global Access Program</p><p class="schools">{stats} and {ieor}</p>')}
    </ul>
  </section>
  <section><h2>Research Experience</h2>
    <div class="xp">
      <h3>Georgia Institute of Technology</h3>
      <p class="xp-dates">Apr 2025 — Present</p>
      <p class="xp-with">With {sen}</p>
      <p class="xp-summary">Study the theory and methodology of stochastic optimization, focusing on constrained problems, and develop methods for statistical inference and uncertainty quantification in stochastic optimization.</p>
    </div>
  </section>
  <section><h2>Teaching Experience</h2>
    <div class="entry ta-head"><h3>Teaching Assistant</h3><span class="ta-school">ShanghaiTech University</span></div>
    <ul class="ta-courses">{''.join(f'<li><p class="course">{course}</p><p class="instructor">Instructor: {who} <span class="term">({terms})</span></p></li>' for course,who,terms in TEACHING)}</ul>
  </section>''')

# Photo Gallery, grouped by place. To add a real photo, put it in site/assets/gallery/<slug>/ and list it in
# PHOTOS as (file name, caption, date taken). The date is 'YYYY-MM-DD', 'YYYY-MM' or 'YYYY'; it is shown when
# the photo is opened, and a place's page groups its photos by date, so repeat visits stay apart.
# A place with no listed photos shows five illustrated placeholders. Each place also gets its own page,
# gallery-<slug>.html, with every photo. Places are listed in alphabetical order.
PLACES = sorted([('berkeley','Berkeley','California, USA','tower'),
          ('shanghai','Shanghai','China','skyline'),
          ('dalian','Dalian','Liaoning, China','sea'),
          ('atlanta','Atlanta','Georgia, USA','city'),
          ('evanston','Evanston','Illinois, USA','shore'),
          ('lake-geneva','Lake Geneva','Wisconsin, USA','lake'),
          ('madison','Madison','Wisconsin, USA','dome'),
          ('chicago','Chicago','Illinois, USA','river')], key=lambda place: place[1].lower()) + [('other','Other places','Here and there','dome')]
# Photos of 'other' also give their own place: ('file.jpg', 'caption', 'YYYY-MM-DD', 'Madison, Wisconsin, USA').
# Files live in site/assets/gallery/<place>/, made from the folders in ~/Desktop/homepage/gallery as 1800px JPEGs with
# no metadata. Dates come from each photo's EXIF; the Atlanta files carry none, so theirs comes from the time in the file name.
PHOTOS = {
  'atlanta': [('atl-1796490174.jpg','Rainbow steps under the Klaus Advanced Computing Building','2026-12-05'),
              ('atl-1796490300.jpg','Tech Tower against a blue sky','2026-12-05'),
              ('atl-1796490365.jpg','Padlocks on a fence above the highway','2026-12-05'),
              ('atl-1796490562.jpg','A glass tower with the Georgia Tech logo','2026-12-05'),
              ('atl-1796490743.jpg','Fifth Street NW in autumn','2026-12-05'),
              ('atl-1796490816.jpg','Red and gold leaves on a city street','2026-12-05'),
              ('atl-1796525138.jpg','A mural along a campus wall','2026-12-05'),
              ('atl-1796525383.jpg','A Georgia Tech atrium in the evening','2026-12-05'),
              ('atl-1796525645.jpg','Sunset over the city','2026-12-05')],
  'berkeley': [('img_0859.jpg','A brick building on campus','2025-01-18'),
               ('img_0874.jpg','City lights under an orange dusk','2025-01-18'),
               ('img_0882.jpg','The bay at sunset, from the hills','2025-01-19'),
               ('img_1297.jpg','A sailboat on the bay at dusk','2025-02-25'),
               ('img_2806.jpg','Sather Tower','2025-07-08'),
               ('bk-8fc96a81.jpg','Sather Tower behind cherry blossoms',''),
               ('bk-9ef7aa27.jpg','A squirrel among fallen petals',''),
               ('img_2686.jpg','Sunset through the fog over the hills','2025-06-25')],
  'chicago': [('img_9662.jpg','Under the elevated tracks','2026-09-21'),
              ('img_9710.jpg','An alley in black and white','2026-09-21'),
              ('img_9718.jpg','The Chicago River','2026-09-21'),
              ('img_0846.jpg','Bottles stacked behind a bar','2026-10-24'),
              ('img_0857.jpg','Looking down a downtown street','2026-10-24'),
              ('img_0873.jpg','Cloud Gate','2026-10-24'),
              ('img_0895.jpg','The skyline across the water at night','2026-10-24')],
  # Evanston's September photos are edited copies whose files carry the edit date (Sept 23); the dates here are the
  # days the originals were taken (Sept 6 and 7), from the earlier, unedited files.
  'evanston': [('img_1299.jpg','Sailboats on the beach, the skyline beyond','2026-09-06'),
               ('img_9178.jpg','A sailboat on Lake Michigan','2026-09-06'),
               ('img_1296.jpg','Painted rocks at the water\'s edge','2026-09-06'),
               ('img_1295.jpg','An afternoon on the lawn by the lake','2026-09-06'),
               ('img_1277.jpg','Sunrise over Lake Michigan','2026-09-07'),
               ('img_1276.jpg','First light on the shore','2026-09-07'),
               ('img_1278.jpg','A lifeguard chair at dawn','2026-09-07'),
               ('img_0804.jpg','A hazy morning by the lake, Chicago in the distance','2026-10-22'),
               ('img_1286.jpg','Rocks on the shore under a storm sky','2026-11-13')],
  'lake-geneva': [('img_1388.jpg','Sunlight on the water beside a pier','2026-11-21'),
                  ('img_1395.jpg','Gulls over red leaves','2026-11-21'),
                  ('img_1401.jpg','Piers at dusk','2026-11-21'),
                  ('img_3058.jpg','Rocks and glittering water','2026-12-15'),
                  ('img_3071.jpg','Empty docks in winter light','2026-12-15'),
                  ('img_3073.jpg','The sun setting over the lake','2026-12-15')],
  # The two Dalian bridge views, the Shanghai photos and some Other places photos carry no date of their own (their
  # file times are copy times), so they show none. Liangshan (July 2023, as Jingrong gave it) is now two photos in Other places.
  'madison': [('img_2259.jpg','The Wisconsin State Capitol from State Street','2026-12-15'),
              ('4c604d19.jpg','Bascom Hall and the Lincoln statue',''),
              ('img_2313.jpg','Looking up through an atrium','')],
  'dalian': [('img_4671.jpg','A sika deer among the trees','2024-08-15'),
             ('img_4674.jpg','A deer face to face','2024-08-15'),
             ('6e3c1128.jpg','A sea bridge seen from the hills',''),
             ('img_6362.jpg','The bridge across the bay',''),
             ('533e2895.jpg','The sun setting beside the bridge',''),
             ('0627abf2.jpg','A cable-stayed bridge at dusk',''),
             ('60e942da.jpg','A gull over the evening sea',''),
             ('0f841d89.jpg','Lamps along the seafront at sunset',''),
             ('8234a372.jpg','A Ferris wheel by a ship-shaped wall','')],
  'shanghai': [('img_2157.jpg','Sunset behind a tower',''),
               ('shanghai02.jpg','The Bund at dusk, across the river',''),
               ('shanghai03.jpg','Tulips below the Oriental Pearl Tower','')],
  'other': [('img_3585.jpg','The Golden Gate Bridge on a grey day','2025-09-27','San Francisco, California, USA'),
            ('img_0465.jpg','The Golden Gate Bridge at dusk','2024-01-22','San Francisco, California, USA'),
            ('img_0659.jpg','A lone tree at sunset by Lake Michigan','2026-10-17','Milwaukee, Wisconsin, USA'),
            ('img_2554.jpg','White houses on a hillside','2023-07','Liangshan, Sichuan, China'),
            ('img_2029.jpg','Painted carvings on an old wall','2023-07','Liangshan, Sichuan, China'),
            ('img_2855.jpg','Tianchi, the crater lake','','Changbai Mountain, Jilin, China'),
            ('f3ba31cf.jpg','Sunset over the sea','','Weihai, Shandong, China')],
}
# The slideshows on Misc show every photo, best first (my pick); a place's own page keeps them in date order.
# In the gallery the puppy (Jingrong) peeks over every place; the bunny (his girlfriend) only over the places they
# have been to together.
TOGETHER = {'chicago', 'evanston', 'lake-geneva', 'madison', 'other'}
RANK = {
  'atlanta': ['atl-1796525645.jpg','atl-1796490300.jpg','atl-1796490174.jpg','atl-1796525138.jpg','atl-1796490816.jpg',
              'atl-1796490562.jpg','atl-1796490743.jpg','atl-1796490365.jpg','atl-1796525383.jpg'],
  'berkeley': ['bk-8fc96a81.jpg','img_2686.jpg','img_1297.jpg','img_0882.jpg','img_2806.jpg','img_0874.jpg','bk-9ef7aa27.jpg','img_0859.jpg'],
  'chicago': ['img_0895.jpg','img_9718.jpg','img_0873.jpg','img_9710.jpg','img_0857.jpg','img_9662.jpg','img_0846.jpg'],
  'dalian': ['533e2895.jpg','0627abf2.jpg','60e942da.jpg','img_6362.jpg','0f841d89.jpg','6e3c1128.jpg','img_4674.jpg','8234a372.jpg','img_4671.jpg'],
  'evanston': ['img_1277.jpg','img_1276.jpg','img_0804.jpg','img_9178.jpg','img_1286.jpg','img_1278.jpg','img_1299.jpg','img_1296.jpg','img_1295.jpg'],
  'lake-geneva': ['img_3073.jpg','img_1401.jpg','img_3071.jpg','img_3058.jpg','img_1395.jpg','img_1388.jpg'],
  'madison': ['img_2259.jpg','4c604d19.jpg','img_2313.jpg'],
  'shanghai': ['shanghai02.jpg','shanghai03.jpg','img_2157.jpg'],
  'other': ['img_2855.jpg','img_0465.jpg','img_2554.jpg','f3ba31cf.jpg','img_0659.jpg','img_3585.jpg','img_2029.jpg'],
}
MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

def taken(date):
    """'2026-10-17' -> 'October 17, 2026'; '2026-10' -> 'October 2026'; '' -> ''."""
    if not date: return ''
    parts = [int(x) for x in date.split('-')]
    if len(parts) == 3: return f'{MONTHS[parts[1]-1]} {parts[2]}, {parts[0]}'
    if len(parts) == 2: return f'{MONTHS[parts[1]-1]} {parts[0]}'
    return str(parts[0])

def scene(kind, v, wide=False, flip=False):
    """A small decorative drawing used only as a placeholder. v (0, 1, 2) varies the composition."""
    import random
    r = random.Random(kind + str(v)); g = '<g fill="currentColor">'
    hz = 150 - 12 * v
    if kind in ('skyline', 'city', 'river'):
        x = 0
        while x < 300:
            w = min(r.randint(16, 34), 320 - x); h = r.randint(30, 95 if kind != 'skyline' else 120)
            g += f'<rect x="{x}" y="{hz-h}" width="{w-3}" height="{h}" rx="1.5"/>'; x += w
        if kind == 'skyline': g += f'<rect x="{150+30*v}" y="{hz-150}" width="10" height="150"/><circle cx="{155+30*v}" cy="{hz-110}" r="13"/>'
        if kind == 'river': g += f'<path d="M0 {hz+8} Q160 {hz+30} 320 {hz+12} V200 H0Z" opacity=".55"/>'
    elif kind == 'bridge':
        g += f'<rect x="{70+20*v}" y="{hz-110}" width="9" height="140"/><rect x="{220+20*v}" y="{hz-110}" width="9" height="140"/>'
        g += f'<path d="M0 {hz-40} Q{75+20*v} {hz-110} {75+20*v} {hz-110} Q{150+20*v} {hz-20} {225+20*v} {hz-110} Q{280} {hz-60} 320 {hz-45}" fill="none" stroke="currentColor" stroke-width="4"/><rect x="0" y="{hz-8}" width="320" height="7"/>'
    elif kind == 'tower':
        g += f'<rect x="{150+25*v}" y="{hz-125}" width="22" height="125"/><path d="M{147+25*v} {hz-125} L{161+25*v} {hz-150} L{175+25*v} {hz-125}Z"/>'
        g += ''.join(f'<circle cx="{40+60*i+r.randint(-8,8)}" cy="{hz-14}" r="{r.randint(14,22)}"/>' for i in range(5))
    elif kind == 'dome':
        g += f'<rect x="{110+15*v}" y="{hz-40}" width="110" height="40"/><path d="M{130+15*v} {hz-40} Q{165+15*v} {hz-115} {200+15*v} {hz-40}Z"/><rect x="{162+15*v}" y="{hz-128}" width="6" height="20"/>'
    elif kind in ('lighthouse', 'shore'):
        x = 230 - 60 * v if kind == 'lighthouse' else 60 + 50 * v
        g += f'<path d="M{x} {hz} L{x+6} {hz-90} L{x+18} {hz-90} L{x+24} {hz}Z"/><rect x="{x+3}" y="{hz-104}" width="18" height="14" rx="2"/>'
        if kind == 'shore': g += ''.join(f'<circle cx="{180+40*i}" cy="{hz-16}" r="{r.randint(14,24)}"/>' for i in range(3))
    elif kind == 'sea':
        g += f'<path d="M{90+40*v} {hz-6} h70 l-12 14 h-48Z"/><rect x="{118+40*v}" y="{hz-40}" width="4" height="34"/><path d="M{122+40*v} {hz-40} l26 26 h-26Z"/>'
    elif kind == 'lake':
        g += ''.join(f'<path d="M{20+62*i+r.randint(-6,6)} {hz} l18 -{r.randint(40,70)} l18 {r.randint(40,70)}Z"/>' for i in range(5))
    g += '</g>'
    water = kind in ('sea', 'lake', 'shore', 'lighthouse', 'bridge', 'river')
    gx, gw = (-110, 540) if wide else (0, 320)
    ground = f'<rect x="{gx}" y="{hz}" width="{gw}" height="{200-hz}" fill="currentColor" opacity="{0.35 if water else 0.8}"/>'
    g = g.replace('V200 H0Z', 'V200 H0Z')
    sun = f'<circle cx="{60+100*v}" cy="{45+10*v}" r="16" class="sun"/>'
    box = '-110 -10 540 230' if wide else '0 -40 320 240'
    body = f'<g transform="matrix(-1 0 0 1 320 0)">{sun}{ground}{g}</g>' if flip else sun + ground + g
    return f'<svg viewBox="{box}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">{body}</svg>'

def place_photos(slug, i, kind):
    """(inner markup, caption) for every photo of a place: the listed photos, or five placeholders."""
    if PHOTOS.get(slug):
        # by date, undated last; Other places by place first
        bydate = lambda x: (x[2] == '', x[2])
        listed = sorted(PHOTOS[slug], key=(lambda x: (x[3],) + bydate(x)) if slug == 'other' else bydate)
        where = lambda x: f' data-place="{h(x[3])}"' if len(x) > 3 else ''
        from PIL import Image
        size = lambda x: Image.open(SITE / 'assets' / 'gallery' / slug / x[0]).size
        return [(f'<span class="card" data-caption="{h(x[1])}" data-date="{h(taken(x[2]))}"{where(x)} data-src="assets/gallery/{slug}/{x[0]}"><img src="assets/gallery/{slug}/{x[0]}" width="{size(x)[0]}" height="{size(x)[1]}" alt="{h(x[1])}" loading="lazy"></span>', x[1], x[2], x[3] if len(x) > 3 else '', x[0]) for x in listed]
    spot = ' data-place="Place to be added"' if slug == 'other' else ''
    return [(f'<span class="card placeholder tone-{i % 5}" data-caption="Placeholder {k+1}" data-date=""{spot}><span class="art sky-{k % 3}">{scene(kind, k % 3, flip=k >= 3)}</span><span class="ph-tag">Placeholder</span></span>', f'Placeholder {k+1}', '', '', '') for k in range(5)]

def gallery():
    """One place per row: a slideshow with the place's name as a script watermark that writes itself across the photos. Each place links to a page with all of its photos."""
    rows = ''
    for i, (slug, name, region, kind) in enumerate(PLACES):
        photos = place_photos(slug, i, kind); n = len(photos)
        at = {p[4]: k for k, p in enumerate(photos) if p[4]}           # file -> its number on the place's page
        order = [at[f] for f in RANK.get(slug, []) if f in at]
        order += [k for k in range(n) if k not in order]                # anything not ranked yet goes last
        m = n
        slides = ''.join(f'<a class="photo g-slide{" active" if j == 0 else ""}" href="gallery-{slug}.html#photo-{k+1}" aria-label="{name}, photo {k+1} of {n}"{"" if j == 0 else " tabindex=\"-1\" aria-hidden=\"true\""}>{photos[k][0]}</a>' for j, k in enumerate(order))
        dots = ''.join(f'<button type="button" aria-label="Show photo {k+1} of {m}" aria-pressed="{"true" if k == 0 else "false"}"><span>{k+1:02d}</span><i></i></button>' for k in range(m))
        rows += f'''<article class="g-place" id="place-{slug}" aria-labelledby="name-{slug}">
      <header class="g-place-head"><h3 id="name-{slug}">{name}</h3><span class="g-region">{region}</span></header>
      <div class="g-show{" pair" if slug in TOGETHER else ""}">
        <span aria-hidden="true" class="pet dog g-pet g-dog"></span>{'<span aria-hidden="true" class="pet bunny g-pet g-bunny"></span>' if slug in TOGETHER else ""}
        <div class="g-stage" role="region" aria-roledescription="slideshow" aria-label="Photos of {name}">{slides}</div>
        <button type="button" class="g-nav prev" aria-label="Previous photo of {name}">←</button>
        <button type="button" class="g-nav next" aria-label="Next photo of {name}">→</button>
      </div>
      <div class="g-foot">
        <div class="g-dots{" many" if m > 8 else ""}" role="group" aria-label="Choose a photo of {name}">{dots}</div>
        <a class="g-all" href="gallery-{slug}.html" aria-label="All {n} photos of {name}">All {n} photos <span aria-hidden="true">→</span></a>
      </div>
    </article>'''
    return f'''<section class="gallery" id="gallery" aria-label="Photos by place">
    <div class="g-places">{rows}</div>
  </section>'''

def lightbox():
    return f'''<dialog id="lightbox" aria-label="Photo viewer">
      <div class="lb-stage"><div id="lb-view"></div>
        <button type="button" class="lb-nav" id="lb-prev" aria-label="Previous photo">←</button>
        <button type="button" class="lb-nav" id="lb-next" aria-label="Next photo">→</button>
        <button type="button" class="lb-close" data-close aria-label="Close">{close}</button></div>
      <div class="lb-meta"><p><span id="lb-place"></span><span id="lb-date"></span></p><p class="lb-sub"><span id="lb-count"></span></p></div></dialog>'''

def place_pages():
    for i, (slug, name, region, kind) in enumerate(PLACES):
        photos = place_photos(slug, i, kind); n = len(photos)
        prev, nxt = PLACES[i-1], PLACES[(i+1) % len(PLACES)]
        groups = []   # consecutive photos of one date form a group; on Other places, of one place
        for k, (inner, cap, d, where, _) in enumerate(photos):
            key = where if slug == 'other' else d
            if not groups or groups[-1][0] != key: groups.append((key, d, []))
            groups[-1][2].append((k, inner, d))
        grid = ''
        for key, d, items in groups:
            count = f'{len(items)} photo{"s" if len(items) != 1 else ""}'
            if slug == 'other':
                city, _, rest = key.partition(', ')
                head = f'<h2 class="pl-date">{h(city)}<span>{h(rest)} · {count}</span></h2>'
            elif d:
                head = f'<h2 class="pl-date"><time datetime="{d}">{taken(d)}</time><span>{count}</span></h2>'
            else:
                head = ''   # undated photos: no heading, no date
            cells = ''.join(f'<button type="button" class="photo{" ph" if "placeholder" in inner else ""}" id="photo-{k+1}" aria-label="Open photo {k+1} of {n}{", taken " + taken(pd) if pd else ""}">{inner}</button>' for k, inner, pd in items)
            grid += f'<section class="pl-visit{"" if head else " undated"}">{head}<div class="pl-grid">{cells}</div></section>'
        page(f'gallery-{slug}', name, 'Misc', f'''
  <a class="crumb" href="misc.html#place-{slug}"><span aria-hidden="true">←</span> Photo Gallery</a>
  <header class="pl-head" data-name="{name}" data-region="{region}"><h1>{name}</h1><p class="g-region">{region} · {n} photos</p></header>
  {grid}
  <nav class="pl-pager" aria-label="Other places"><a href="gallery-{prev[0]}.html"><span aria-hidden="true">←</span> {prev[1]}</a><a href="gallery-{nxt[0]}.html">{nxt[1]} <span aria-hidden="true">→</span></a></nav>
  {lightbox()}''')

awards = [('Outstanding Graduate Honor','Jun 2026'),('Undergraduate Summer Research Program Scholarship','Jun 2026'),
          ('Special Scholarship for the Undergraduate Exchange Program','Jun 2025'),
          ('Outstanding Student Award','Dec 2025, Dec 2024, Dec 2023')]
page('misc','Misc','Misc',f'''
  <div class="misc-top">
  <section><h1>Awards</h1>
    <ul class="awards">{''.join(f'<li><strong>{award}</strong>, ShanghaiTech University, {date}</li>' for award,date in awards)}</ul>
  </section>
  <section class="atlas" aria-labelledby="gallery-heading"><h2 id="gallery-heading">Photo Gallery</h2>
    <p class="atlas-note">Traces of the cities I have lived in, studied in, or wandered through.</p>
    <ul class="atlas-list">{''.join(f'<li><a href="#place-{slug}"><span class="atlas-mark script" aria-hidden="true">{name}</span><span class="atlas-name">{name}</span><span class="atlas-region">{region}</span></a></li>' for slug, name, region, _ in PLACES)}</ul>
  </section>
  </div>
  {gallery()}''')
place_pages()

groups = [('Analysis',['mathematical-analysis','real-analysis','complex-analysis']),
          ('Linear Algebra',['linear-algebra']),
          ('Probability and Statistics',['probability','statistics']),
          ('Optimization',['linear-programming','convex-optimization']),
          ('Randomized Numerical Linear Algebra',['randnla'])]
order = [slug for _, slugs in groups for slug in slugs]
assert NOTES is None or set(order)==set(NOTES)
def note_row(slug):
    return f'''<li><a href="{slug}.html"><span class="nl-name">{NOTES[slug][0]}</span><span class="nl-arrow" aria-hidden="true">→</span></a></li>'''
catalog = '' if not SHOW_NOTES else ''.join(f'''<section class="subject"><h2>{name}</h2><ul class="note-list">{"".join(note_row(slug) for slug in slugs)}</ul></section>''' for name,slugs in groups)
if not SHOW_NOTES:   # remove pages of an earlier build, so nothing links to or serves them
    for slug in ['notes']+order: (SITE/(slug+'.html')).unlink(missing_ok=True)
if SHOW_NOTES: page('notes','Notes','Notes',f'''<h1>Notes</h1>
  <p class="notes-intro">Notes on what I have learned over the years and what I am still learning, mostly on the mathematical foundations.</p>
  {catalog}''')

for i,slug in enumerate(order if SHOW_NOTES else []):
    topic,title,question,background,figure,parts,summary=NOTES[slug]
    next_slug={'linear-algebra':'randnla','randnla':'linear-algebra','convex-optimization':'notes'}.get(slug, order[(i+1)%len(order)])
    next_text='All notes' if next_slug=='notes' else NOTES[next_slug][0]
    steps=''.join(f'<section><h3>{name}</h3><p>{para}</p></section>' for name,para in parts)
    page(slug,title,'Notes',f'''
      <div class="bread"><div><a href="notes.html">← Notes</a><span class="divider">/</span>{topic}</div></div>
      <article class="worked">
        <h1>{h(title)}</h1>
        <p class="lead">{question}</p>
        <p class="background"><strong>Background</strong> {background}</p>
        <div class="lesson"><figure>{figure}</figure><div>{steps}</div></div>
        <p class="takeaway">{summary}</p>
        <footer class="reading-end">{toplink()}<a href="{next_slug}.html">{next_text} →</a></footer>
      </article>''',note=True)

page('404','Page not found',None,f'''
  <section class="missing">
    <div>{pet('dog')}{pet('bunny')}</div>
    <span class="error-number">404</span>
    <h1>Page not found</h1>
    <p>Oops! Looks like we took a wrong turn.</p>
    <a href="index.html" class="primary">← &nbsp; Back to Home</a>
  </section>''')
print(f'Built {len(list(SITE.glob("*.html")))} local HTML pages.')
