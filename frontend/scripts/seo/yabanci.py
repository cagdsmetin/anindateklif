# Yabancı dil sayfaları: /de.html + /de/*, /en.html + /en/*. uret.py çağırır.
# `serve -s` uzantısız yolu SPA'ya düşürdüğü için burada da adresler .html'dir.
import json
import os
import re

import ortak
from ortak import AD, APP_ID, DESTEK_EPOSTA, ORG_ID, PLANLAR, SITE, UCRETSIZ_TEKLIF, e, html_metne, kirinti, kurulus, ld, sss_html, sss_sema
from yabanci_de import DE
from yabanci_en import EN

TARIH = "2026-12-20"  # yazıda "tarih" alanı yoksa
AYLAR = {"de": "Januar Februar März April Mai Juni Juli August September Oktober November Dezember".split(),
         "en": "January February March April May June July August September October November December".split()}
DILLER = [DE, EN]
# Backend BASE_WEEKLY_*/BASE_YEARLY_* (USD ve EUR aynı); kademe oranı TL fiyatlarından gelir.
HAFTA, YIL = 10.0, 400.0
TR_YOL = {"ana": "/", "3b": "/3b-tasarim.html", "fiyat": "/fiyatlar.html", "dene": "/3b-dene.html", "blog": "/blog.html", "gizlilik": "/gizlilik.html"}


def yazi_tarihi(y):
    return y.get("tarih", TARIH)


def yazi_yolu(d, y):
    return f"/{d['kod']}/blog/{y['slug']}.html"


def _esler():
    """yol → [(hreflang, yol)] — karşılığı olan bütün dillerin karşılıklı listesi."""
    gruplar = [{"tr": t, **{d["kod"]: d["y"][k] for d in DILLER}} for k, t in TR_YOL.items()]
    for y, z in zip(DE["yazilar"], EN["yazilar"]):
        assert y["es"] == z["es"], "DE ve EN yazıları aynı sırada olmalı"
        gruplar.append({"de": yazi_yolu(DE, y), "en": yazi_yolu(EN, z), **({"tr": f"/blog/{y['es']}.html"} if y["es"] else {})})
    return {yol: g for g in gruplar for yol in g.values()}


ESLER = _esler()


def hreflang(yol):
    g = ESLER.get(yol)
    if not g:
        return ""
    return "".join(f'<link rel="alternate" hreflang="{k}" href="{SITE}{v}">\n' for k, v in g.items()) + f'<link rel="alternate" hreflang="x-default" href="{SITE}{g["en"]}">\n'


def kayit(d):
    return f"/register?dil={d['kod']}"


def _para(d, n):
    s = f"{n:,.2f}" if n % 1 else f"{n:,.0f}"
    return s.translate(str.maketrans(",.", ".,")) + " €" if d["kod"] == "de" else "$" + s


def planlar():
    h0, y0 = PLANLAR[0][1], PLANLAR[0][2]
    return [(k.replace(" kişi", ""), HAFTA * h / h0, YIL * y / y0) for k, h, y, _ in PLANLAR]


def _uygulama(d):
    b = "EUR" if d["kod"] == "de" else "USD"
    _, h, y = planlar()[0]
    return {"@type": "SoftwareApplication", "@id": APP_ID, "name": AD, "url": SITE + d["y"]["ana"], "applicationCategory": "BusinessApplication",
            "operatingSystem": "Web", "inLanguage": ["de", "en", "it", "tr"], "publisher": {"@id": ORG_ID}, "description": d["ana"]["aciklama"],
            "featureList": [f"{x}: {a}" for _, x, a in d["ana"]["oz"]],
            "offers": [{"@type": "Offer", "name": d["fiyat"]["ucretsiz"], "price": "0", "priceCurrency": b},
                       {"@type": "Offer", "name": d["fiyat"]["sutun"][1], "price": f"{h:g}", "priceCurrency": b},
                       {"@type": "Offer", "name": d["fiyat"]["sutun"][2], "price": f"{y:g}", "priceCurrency": b}]}


def _ust(d, yol):
    m, y = d["menu"], d["y"]
    g = ESLER.get(yol, {})
    dil = "".join(f'<a href="{g.get(k, v)}" hreflang="{k}" lang="{k}">{k.upper()}</a>' for k, v in (("tr", "/"), ("de", "/de.html"), ("en", "/en.html")) if k != d["kod"])
    return f"""<header class="ust"><div class="kap">
<a class="marka" href="{y['ana']}"><img src="/icon-192.png" alt="" width="32" height="32"><span>Anında <b>Teklif</b></span></a>
<nav aria-label="{d['anamenu']}">{"".join(f'<a href="{y[k]}">{m[k]}</a>' for k in ("3b", "fiyat", "blog"))}{dil}</nav>
<div class="ust-eylem"><a class="giris" href="/login?dil={d['kod']}" data-giris>{d['giris']}</a><a class="dugme" href="{kayit(d)}" data-cta>{d['basla']}</a></div>
</div></header>"""


def _alt(d):
    m, y = d["menu"], d["y"]
    return f"""<footer class="alt"><div class="kap">
<div><a class="marka" href="{y['ana']}"><img src="/icon-192.png" alt="" width="28" height="28"><span>Anında <b>Teklif</b></span></a><p>{d['slogan']}</p></div>
<div><h2>{d['urun']}</h2>{"".join(f'<a href="{y[k]}">{m[k]}</a>' for k in ("3b", "fiyat", "dene", "blog"))}</div>
<div><h2>{d['iletisim']}</h2><a href="mailto:{DESTEK_EPOSTA}">{DESTEK_EPOSTA}</a><a href="{y['gizlilik']}">{m['gizlilik']}</a></div>
<div><h2>{d['diller']}</h2><a href="/de.html" hreflang="de" lang="de">Deutsch</a><a href="/en.html" hreflang="en" lang="en">English</a><a href="/" hreflang="tr" lang="tr">Türkçe</a></div>
</div><p class="telif kap">© 2026 Anında Teklif</p></footer>"""


def sayfa(d, yol, baslik, aciklama, govde, semalar, og_tur="website", gorsel="/gorsel/blog-pergola.jpg", tarih=TARIH):
    graf = {"@context": "https://schema.org", "@graph": [{**kurulus(), "areaServed": ["TR", "DE", "AT", "CH", "GB", "IE", "US", "AU"], "knowsLanguage": ["tr", "en", "de", "it"], "description": d["slogan"]},
            {"@type": "WebPage", "@id": SITE + yol, "url": SITE + yol, "name": baslik, "inLanguage": d["kod"], "dateModified": tarih}] + semalar}
    betik = ortak.CTA_BETIK.replace("Panele git", d["panel"])
    return f"""<!DOCTYPE html>
<html lang="{d['kod']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(baslik)}</title>
<meta name="description" content="{e(aciklama)}">
<link rel="canonical" href="{SITE}{yol}">
{hreflang(yol)}<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta name="theme-color" content="#0B1220">
<meta property="og:type" content="{og_tur}">
<meta property="og:site_name" content="{AD}">
<meta property="og:locale" content="{d['yerel']}">
<meta property="og:title" content="{e(baslik)}">
<meta property="og:description" content="{e(aciklama)}">
<meta property="og:url" content="{SITE}{yol}">
<meta property="og:image" content="{SITE}{gorsel}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="675">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico">
<link rel="apple-touch-icon" href="/icon-192.png">
<link rel="stylesheet" href="/seo.css">
{ld(graf)}
</head>
<body class="statik">
{_ust(d, yol)}
<main>{govde}</main>
{_alt(d)}
<div class="l-yapisik"><a class="dugme" href="{kayit(d)}" data-cta>{d['basla']}</a><a class="dugme ikincil" href="/login?dil={d['kod']}" data-giris>{d['giris']}</a></div>{betik}
</body>
</html>
"""


def _kirinti(d, *ogeler):
    return f'<nav class="kirinti" aria-label="{d["konum"]}"><a href="{d["y"]["ana"]}">{d["menu"]["ana"]}</a>' + "".join(f' › <a href="{y}">{e(a)}</a>' if y else f" › {e(a)}" for a, y in ogeler) + "</nav>"


def _kir_sema(d, *ogeler):
    return kirinti([(d["menu"]["ana"], d["y"]["ana"]), *ogeler])


def _adim(l):
    return '<ol class="adimlar">' + "".join(f"<li><span>{i + 1}</span><h3>{e(b)}</h3><p>{e(a)}</p></li>" for i, (b, a) in enumerate(l)) + "</ol>"


def _cta_sira(d):
    return f'<p class="l-cta-sira"><a class="dugme buyuk" href="{kayit(d)}" data-cta>{d["basla"]}</a><a class="dugme ikincil buyuk" href="{d["y"]["dene"]}">{d["ana"]["dene"]}</a></p>'


def _bant(d):
    b, m = d["ana"]["bant"]
    return f'<aside class="cta l-bant"><h2>{e(b)}</h2><p>{e(m)}</p><p><a class="dugme buyuk" href="{d["y"]["dene"]}">{d["ana"]["dene"]}</a></p></aside>'


def ana(d):
    a = d["ana"]
    kart = "".join(f'<li class="l-kart"><span class="l-ikon" aria-hidden="true">{i}</span><h3>{e(b)}</h3><p>{e(m)}</p></li>' for i, b, m in a["oz"])
    gal = d["b3"]["gal"][0]
    g = f"""<section class="l-kahraman"><div class="kap l-iki"><div><p class="rozet">{e(a['rozet'])}</p><h1>{e(a['h1'])}</h1><p class="giris-metni">{e(a['giris'])}</p>{_cta_sira(d)}<p class="kucuk">{e(a['not'])}</p></div>
<figure class="l-gorsel"><img src="/gorsel/blog-havuz.jpg" width="1200" height="675" alt="{e(gal[1])}" fetchpriority="high"></figure></div></section>
<div class="kap"><h2>{e(a['adimBas'])}</h2>{_adim(a['adimlar'])}
<h2>{e(a['ozBas'])}</h2><ul class="l-izgara">{kart}</ul>
<section class="l-vitrin"><div><h2>{e(d['b3']['h1'])}</h2><p>{e(d['b3']['giris'])}</p><p><a class="dugme ikincil buyuk" href="{d['y']['3b']}">{e(d['menu']['3b'])}</a></p></div><img src="/gorsel/blog-cam.jpg" width="1200" height="675" loading="lazy" alt="{e(d['b3']['gal'][3][1])}"></section>
<h2>{e(a['kimBas'])}</h2>{a['kim']}
{sss_html(d['sss'], d['sssBas'])}{_bant(d)}</div>"""
    return sayfa(d, d["y"]["ana"], a["baslik"], a["aciklama"], g, [_uygulama(d), sss_sema(d["sss"])], gorsel="/gorsel/blog-havuz.jpg")


def uc_boyut(d):
    b = d["b3"]
    gal = "".join(f'<figure class="l-gal"><img src="/gorsel/3b-{k}.jpg" width="1200" height="806" loading="lazy" alt="{e(x)}, 3D"><figcaption><strong>{e(x)}</strong><span>{e(m)}</span></figcaption></figure>' for k, x, m in b["gal"])
    g = f"""<section class="l-kahraman"><div class="kap">{_kirinti(d, (d['menu']['3b'], None))}<div class="l-merkez"><h1>{e(b['h1'])}</h1><p class="giris-metni">{e(b['giris'])}</p>{_cta_sira(d)}</div>
<figure class="l-ana-gorsel"><img src="/gorsel/blog-pergola.jpg" width="1200" height="675" alt="{e(b['gal'][0][1])}, 3D" fetchpriority="high"></figure></div></section>
<div class="kap"><h2>{e(b['adimBas'])}</h2>{_adim(b['adimlar'])}<h2>{e(b['galBas'])}</h2><div class="l-galeri">{gal}</div>
<h2>{e(b['ozBas'])}</h2><ul class="liste l-tik">{"".join(f"<li>{e(x)}</li>" for x in b['oz'])}</ul>{sss_html(b['sss'], d['sssBas'])}{_bant(d)}</div>"""
    return sayfa(d, d["y"]["3b"], b["baslik"], b["aciklama"], g, [_uygulama(d), _kir_sema(d, (d["menu"]["3b"], d["y"]["3b"])), sss_sema(b["sss"])])


def fiyat(d):
    f = d["fiyat"]
    n = UCRETSIZ_TEKLIF
    sat = f'<tr><td>{f["ucretsiz"]}</td><td colspan="2">{f["ucretsizNot"].format(n=n)}</td></tr>' + "".join(f"<tr><td>{k} {f['kisi']}</td><td>{_para(d, h)}</td><td><strong>{_para(d, y)}</strong></td></tr>" for k, h, y in planlar())
    g = f"""<div class="kap dar">{_kirinti(d, (f['h1'], None))}<h1>{f['h1']}</h1><p class="giris-metni">{f['giris'].format(n=n)}</p>
<table class="fiyat"><thead><tr>{"".join(f"<th>{x}</th>" for x in f['sutun'])}</tr></thead><tbody>{sat}</tbody></table><p>{f['not']}</p>
{_cta_sira(d)}{sss_html(d['sss'], d['sssBas'])}</div>"""
    return sayfa(d, d["y"]["fiyat"], f["baslik"], f["aciklama"], g, [_uygulama(d), _kir_sema(d, (f["h1"], d["y"]["fiyat"]))])


def dene(d):
    x = d["dene"]
    g = f"""<div class="kap">{_kirinti(d, (d['menu']['3b'], d['y']['3b']), (d['menu']['dene'], None))}<h1>{e(x['h1'])}</h1><p class="giris-metni">{e(x['giris'])}</p>
<style>.d-cerceve{{position:relative;height:min(78vh,820px);min-height:560px;border:1px solid var(--cizgi);border-radius:16px;overflow:hidden;background:#100904}}.d-cerceve iframe{{width:100%;height:100%;border:0;display:block}}@media (max-width:860px){{.d-cerceve{{height:82vh;margin:0 -8px}}}}</style>
<div class="d-cerceve"><iframe src="/tasarim3d/index.html?dene=1&amp;dil={d['kod']}" title="{e(x['ic'])}"></iframe></div>{x['alt']}</div>"""
    return sayfa(d, d["y"]["dene"], x["baslik"], x["aciklama"], g, [_uygulama(d), _kir_sema(d, (d["menu"]["3b"], d["y"]["3b"]), (d["menu"]["dene"], d["y"]["dene"]))])


def blog(d):
    b = d["blog"]
    kart = "".join(f'<li><a href="{yazi_yolu(d, y)}"><img src="/gorsel/{y["g"]}" width="1200" height="675" alt="{e(y["alt"])}"{"" if i < 2 else " loading=lazy"}><div><span class="b-etiket">{e(y["etiket"])}</span><h2>{e(y["h1"])}</h2><p>{e(y["aciklama"])}</p></div></a></li>' for i, y in enumerate(d["yazilar"]))
    g = f'<div class="kap">{_kirinti(d, ("Blog", None))}<h1>{e(b["h1"])}</h1><p class="giris-metni">{e(b["giris"])}</p><ul class="b-kartlar">{kart}</ul>{_bant(d)}</div>'
    return sayfa(d, d["y"]["blog"], b["baslik"], b["aciklama"], g, [_kir_sema(d, ("Blog", d["y"]["blog"]))], tarih=max(map(yazi_tarihi, d["yazilar"])))


def yazi(d, y):
    yol, n = yazi_yolu(d, y), len(d["yazilar"])
    i = d["yazilar"].index(y)
    ilg = "".join(f'<li><a href="{yazi_yolu(d, z)}">{e(z["h1"])}</a></li>' for z in (d["yazilar"][(i + k) % n] for k in (1, 2, 3)))
    kelime = len(html_metne(y["govde"].replace("<", " <")).split())
    trh = yazi_tarihi(y)
    yil, ay, gun = trh.split("-")
    cb, cm = d["blog"]["cta"]
    g = f"""<article class="kap dar">{_kirinti(d, ("Blog", d['y']['blog']), (y['h1'], None))}<h1>{e(y['h1'])}</h1>
<p class="kunye">{d['ekip']} · <time datetime="{trh}">{d['tarih'].format(g=int(gun), a=AYLAR[d['kod']][int(ay) - 1], y=yil)}</time> · {max(2, round(kelime / 200))} {d['dk']}</p>
<div class="kisa-cevap"><strong>{d['kisa']}</strong> {y['kisa']}</div>
<figure class="b-kapak"><img src="/gorsel/{y['g']}" width="1200" height="675" alt="{e(y['alt'])}" fetchpriority="high"><figcaption>{e(y['alt'])}, {d['gorselNot']}</figcaption></figure>
{y['govde']}{sss_html(y['sss'], d['sssBas'])}
<aside class="cta"><h2>{e(cb)}</h2><p>{e(cm)}</p><a class="dugme buyuk" href="{d['y']['dene']}">{d['menu']['dene']}</a></aside>
<nav class="ilgili" aria-label="{d['ilgili']}"><h2>{d['ilgili']}</h2><ul class="liste">{ilg}</ul></nav></article>"""
    makale = {"@type": "BlogPosting", "@id": SITE + yol + "#yazi", "headline": y["baslik"], "description": y["aciklama"], "inLanguage": d["kod"], "datePublished": trh, "dateModified": trh,
              "wordCount": kelime, "author": {"@type": "Organization", "name": d["ekip"], "url": SITE + d["y"]["ana"]}, "publisher": {"@id": ORG_ID}, "mainEntityOfPage": SITE + yol, "image": f"{SITE}/gorsel/{y['g']}"}
    return sayfa(d, yol, y["baslik"], y["aciklama"], g, [makale, _kir_sema(d, ("Blog", d["y"]["blog"]), (y["h1"], yol)), sss_sema(y["sss"])], "article", "/gorsel/" + y["g"], trh)


def _uygulama_metni(kod):
    """Gizlilik metni uygulama sözlüğünden gelir (privacy.*), iki yerde ayrı metin tutulmaz."""
    ad = "i18n-de.ts" if kod == "de" else "i18n.tsx"
    s = open(os.path.join(os.path.dirname(__file__), "..", "..", "src", "lib", ad), encoding="utf-8").read()
    s = s[s.index(f"const {kod}: "):]
    s = s[s.index("privacy: {"):]
    s = s[:s.index("\n  },")]
    al = {}
    for k, _, v in re.findall(r"^\s*\"?(s\d+)\"?:\s*(['\"])(.*)\2,?$", s, re.M):
        al[k] = json.loads('"' + v.replace("\\'", "'").replace('\\"', '"').replace('"', '\\"') + '"')
    assert len(al) >= 33, (kod, len(al))
    return al


def gizlilik(d):
    t, x = _uygulama_metni(d["kod"]), d["gizlilik"]
    p = lambda k: f"<p>{e(t[k])}</p>"
    ul = lambda *k: "<ul>" + "".join(f"<li>{e(t[i])}</li>" for i in k) + "</ul>"
    h = lambda k: f"<h2>{e(re.sub(r'^[0-9]+[.] *', '', t[k]))}</h2>"
    g = (f'<article class="kap dar">{_kirinti(d, (d["menu"]["gizlilik"], None))}<h1>{e(x["baslik"])}</h1><p class="kunye">{e(t["s003"])}</p>{p("s004")}{h("s005")}{p("s006")}'
         f'{h("s007")}{ul("s008", "s009", "s010", "s011", "s012")}{h("s013")}{ul("s014", "s015", "s016", "s017", "s018")}{h("s019")}{p("s020")}{h("s031")}{ul("s032", "s033", "s034")}'
         f'<h2>{e(x["cerez"][0])}</h2><p>{e(x["cerez"][1])}</p>{h("s021")}{p("s022")}{h("s023")}<p>{e(x["hak"])}</p>{h("s025")}{p("s026")}{h("s027")}{p("s028")}</article>')
    return sayfa(d, d["y"]["gizlilik"], f"{x['baslik']} | {AD}", x["aciklama"], g, [])


def hepsi():
    """[(yol, html)]"""
    c = []
    for d in DILLER:
        c += [(d["y"]["ana"], ana(d)), (d["y"]["3b"], uc_boyut(d)), (d["y"]["fiyat"], fiyat(d)), (d["y"]["dene"], dene(d)), (d["y"]["blog"], blog(d)), (d["y"]["gizlilik"], gizlilik(d))]
        c += [(yazi_yolu(d, y), yazi(d, y)) for y in d["yazilar"]]
    return c


def yollar():
    return [v for d in DILLER for v in (*d["y"].values(), *(yazi_yolu(d, y) for y in d["yazilar"]))]


def tarihler():
    """yol → lastmod (sitemap)."""
    t = {y: TARIH for y in yollar()}
    for d in DILLER:
        t.update({yazi_yolu(d, y): yazi_tarihi(y) for y in d["yazilar"]})
        t[d["y"]["blog"]] = max(map(yazi_tarihi, d["yazilar"]))
    return t
