# Tanıtım sayfaları: Anında Teklif nedir, neden tercih edilmeli, 3B Tasarım vitrini.
# Üretim uret.py içinden çağrılır. Görseller public/gorsel/ altında (3B sayfadan alınmış gerçek ekran görüntüleri).
from ortak import EK3B_YIL, TEKLIF_YIL, UCRETSIZ_TEKLIF, cta, e, ek3b_cumle, kazanc_kutu, modul_kutu, kirinti, sayfa, sss_html, sss_sema, tl, uygulama

# Düğme: giriş yapmış ziyaretçide ortak betik bunu "Panele git"e çevirir (ortak.py CTA_BETIK).
def dugme(metin="Hemen başla", yol="/register", sinif="buyuk", ek=""):
    return f'<a class="dugme {sinif}" href="{yol}" data-cta{ek}>{e(metin)}</a>'


def hero_cta(not_=True):
    s = f'<p class="l-cta-sira">{dugme()}<a class="dugme ikincil buyuk" href="/login" data-giris>Giriş yap</a></p>'
    if not_:
        s += f'<p class="kucuk">Kredi kartı gerekmez · Ücretsiz planda ayda {UCRETSIZ_TEKLIF} teklif · Web, iOS ve Android</p>'
    return s


def bant(baslik, metin, buton="Hemen başla", yol="/register"):
    return f'<aside class="cta l-bant"><h2>{e(baslik)}</h2><p>{e(metin)}</p><p>{dugme(buton, yol)}</p></aside>'


# ------------------------------------------------------------------ NEDİR
NEDIR_SSS = [
    ("Anında Teklif nedir?", "Anında Teklif; ustaların, bayilerin ve küçük işletmelerin saniyeler içinde logolu PDF fiyat teklifi hazırlayıp WhatsApp ile göndermesini, müşteri, cari hesap, kasa ve tahsilatı aynı yerde takip etmesini sağlayan bir teklif hazırlama uygulamasıdır."),
    ("Kimler için uygun?", "Teklif veren herkes için: perde, pergola, cam balkon ve doğrama bayileri, tadilat ve dekorasyon ustaları, teknik servisler, mobilya ve mutfak imalatçıları, ajanslar ve serbest çalışanlar."),
    ("Bilgisayara program kurmam gerekiyor mu?", "Hayır. Tarayıcıdan açarsınız; telefonda iOS ve Android uygulaması da vardır. Aynı hesapla her yerden aynı verilere ulaşırsınız."),
    ("Ücretsiz deneyebilir miyim?", f"Evet. Kredi kartı girmeden hesap açıp ayda {UCRETSIZ_TEKLIF} teklif hazırlayabilirsiniz."),
]

NE_ISE_YARAR = [
    ("Teklifi saniyelere indirir", "Kalemleri katalogdan seçer, miktarı girersiniz; tutar, KDV ve toplam hesaplanır, logolu PDF hazır olur."),
    ("Müşteriye anında ulaştırır", "Teklifi tek dokunuşla WhatsApp'tan, e-posta ile ya da PDF olarak iletirsiniz. Müşteri beklemez, rakipten önce siz ulaşırsınız."),
    ("Teklifin akıbetini gösterir", "Her teklifin durumu görünür: bekliyor, onaylandı, reddedildi. Hangi müşteriye ne zaman, ne teklif verdiğinizi unutmazsınız."),
    ("Parayı takip eder", "Onaylanan teklif müşterinin cari hesabına işlenir; tahsilatları kasaya kaydedersiniz. Kim ne kadar borçlu, ne kadar ödedi tek bakışta bilirsiniz."),
    ("Ekibi aynı yere toplar", "Personelinizi davet eder, yetkilerini belirlersiniz. Teklifler, müşteriler ve görevler herkesin telefonunda güncel kalır."),
    ("Ürünü gösterip ikna eder", "Pergola, cam tavan, giyotin cam gibi sistemlerde 3B tasarım çizer, müşterinin kendi fotoğrafına yerleştirir ve teklife ekleyebilirsiniz."),
]

ADIMLAR3 = [
    ("Hesabınızı açın", "E-posta ile üç dakikada kaydolun, firma adınızı ve logonuzu ekleyin."),
    ("Teklifi hazırlayın", "Müşteriyi ve kalemleri seçin, ölçüleri girin. PDF otomatik oluşur."),
    ("Gönderin ve takip edin", "WhatsApp'tan iletin; onay, cari ve tahsilat aynı panelde ilerlesin."),
]


def nedir_sayfasi():
    ise = "".join(f'<li class="l-kart"><h3>{e(b)}</h3><p>{e(a)}</p></li>' for b, a in NE_ISE_YARAR)
    ad = "".join(f"<li><span>{i + 1}</span><h3>{e(b)}</h3><p>{e(a)}</p></li>" for i, (b, a) in enumerate(ADIMLAR3))
    govde = f"""<section class="l-kahraman"><div class="kap l-iki">
<div><nav class="kirinti" aria-label="Konum"><a href="/">Ana sayfa</a> › Anında Teklif nedir?</nav>
<p class="rozet">Teklif hazırlama programı</p>
<h1>Anında Teklif nedir, ne işe yarar?</h1>
<p class="giris-metni">Anında Teklif, teklif veren işletmelerin işini hızlandıran bir uygulamadır: teklifi hazırlar, PDF'e çevirir, WhatsApp'tan gönderir; onaylanan işi cari hesaba, tahsilatı kasaya bağlar.</p>
{hero_cta()}</div>
<figure class="l-gorsel"><img src="/gorsel/3b-bioklimatik.jpg" width="1200" height="806" alt="Anında Teklif içinde çizilmiş 5 × 4 metre bioklimatik pergola 3B tasarımı" fetchpriority="high"><figcaption>Anında Teklif içindeki 3B tasarım: pergola ölçüsünü girin, çizim teklife eklensin.</figcaption></figure>
</div></section>
<div class="kap dar">
<div class="kisa-cevap"><strong>Kısaca:</strong> Anında Teklif; saniyeler içinde logolu PDF fiyat teklifi hazırlayan, WhatsApp ile gönderen ve müşteri, cari, kasa ve tahsilatı aynı yerde tutan bir uygulamadır. Web tarayıcısında, iOS'ta ve Android'de çalışır; ücretsiz başlanır.</div>
<h2>Ne işe yarar?</h2><ul class="l-izgara">{ise}</ul>
<h2>Üç adımda başlayın</h2><ol class="adimlar">{ad}</ol>
<p>{dugme("Ücretsiz hesap aç")}</p>
<h2>Kimler kullanır?</h2>
<ul class="etiketler"><li>Perde ve gölgelendirme bayileri</li><li>Pergola ve cam balkon firmaları</li><li>Alüminyum, PVC ve cam doğramacılar</li><li>Tadilat ve dekorasyon ustaları</li><li>Teknik servisler</li><li>Mobilya ve mutfak imalatçıları</li><li>Ajanslar ve serbest çalışanlar</li></ul>
<p>Sektörünüze özel örnekler için <a href="/sektorler.html">sektör sayfalarına</a> bakın.</p>
<h2>Daha fazlası</h2>
<ul class="kartlar"><li><a href="/neden-anindateklif.html"><h2>Neden Anında Teklif?</h2><p>Excel ve Word ile karşılaştırma, tercih etmeniz için altı sebep.</p></a></li>
<li><a href="/3b-tasarim.html"><h2>3B tasarım ve çizim</h2><p>Müşterinize ürünü çizerek gösterin; çizimi teklife ekleyin.</p></a></li>
<li><a href="/fiyatlar.html"><h2>Fiyatlar</h2><p>Ücretsiz plan, Teklif ve 3B Tasarım paketleri.</p></a></li></ul>
{sss_html(NEDIR_SSS)}
{bant("İlk teklifinizi şimdi hazırlayın", f"Ücretsiz hesapla ayda {UCRETSIZ_TEKLIF} teklif, kredi kartı gerekmez.")}
</div>"""
    sema = [uygulama(), kirinti([("Ana sayfa", "/"), ("Anında Teklif nedir?", "/nedir.html")]), sss_sema(NEDIR_SSS)]
    return sayfa("/nedir.html", "Anında Teklif Nedir, Ne İşe Yarar? | Teklif Hazırlama Programı",
                 "Anında Teklif nedir? Saniyeler içinde logolu PDF teklif hazırlayan, WhatsApp ile gönderen; müşteri, cari ve tahsilatı tek yerde toplayan, 3B çizim yapabilen teklif programı.",
                 govde, sema, ek_bas='<link rel="preload" as="image" href="/gorsel/3b-bioklimatik.jpg">')


# ------------------------------------------------------------------ NEDEN
NEDEN = [
    ("⚡", "Hız: saniyeler, saatler değil", "Excel'de her teklifi baştan düzenlemek, PDF'e çevirmek, WhatsApp'a atmak 20-30 dakikadır. Burada kalemleri seçip gönderirsiniz."),
    ("📐", "Toplamı program hesaplar", "m², metre ya da adedi girersiniz; satır tutarı, iskonto, KDV ve genel toplam hesaplanır. Albert Genau ve Zip Perde bayi modüllerinde fiyat en ve boydan gelir."),
    ("💬", "WhatsApp ile gönderim", "Müşterileriniz zaten orada. Teklif PDF'i tek dokunuşla sohbete düşer; e-posta ve indirme de hazır."),
    ("🧾", "Teklif, cari ve kasa tek yerde", "Onaylanan teklif cariye, tahsilat kasaya işlenir. Ayrı tablo, ayrı defter tutmazsınız."),
    ("🧊", "3B çizimle ikna", "Müşteriye ürünü ölçüleriyle çizip kendi bahçesinin fotoğrafına yerleştirirsiniz; teklif görsel olarak da kazanır."),
    ("📱", "Her cihazda, her yerde", "Sahada telefonda, ofiste bilgisayarda aynı hesap. Kurulum yok, verileriniz bulutta ve her gece yedeklenir."),
]

KARSILASTIRMA = [
    ("Teklif hazırlama süresi", "Her seferinde baştan düzenleme", "Kalem seç, gönder"),
    ("PDF ve logo", "Elle biçimlendirme", "Otomatik, logolu şablonlar"),
    ("Tutar, iskonto, KDV", "Elle formül, sık hata", "Miktarı girince hesaplanır"),
    ("WhatsApp'a gönderme", "Dosyayı kaydet, ekle, gönder", "Tek dokunuş"),
    ("Teklif durumu", "Akılda ya da kağıtta", "Bekliyor / onaylandı / reddedildi"),
    ("Müşteri cari ve tahsilat", "Ayrı tablo", "Aynı uygulamada"),
    ("Ekip çalışması", "Dosya paylaşımı, sürüm karmaşası", "Personel daveti, yetki, ortak veri"),
    ("Ürün çizimi", "Yok", "3B tasarım ve fotoğrafa yerleştirme (3B Tasarım paketi)"),
]

NEDEN_SSS = [
    ("Excel veya Word ile aynı işi yapamaz mıyım?", "Yapabilirsiniz; ancak her teklifte biçim, hesap ve gönderim işini elle yaparsınız. Anında Teklif aynı işi saniyelere indirir ve teklifi müşteri, cari ve tahsilatla bağlar. İsterseniz önce <a href=\"/teklif-olustur.html\">kayıtsız teklif oluşturucuyu</a> deneyin."),
    ("Ücretsiz plan yeterli mi?", f"Başlamak ve denemek için evet: ayda {UCRETSIZ_TEKLIF} teklif ücretsiz. Sınırsız teklif yıllık {tl(TEKLIF_YIL)}, 3B çizimle birlikte yıllık {tl(EK3B_YIL)}; ayrıntılar <a href=\"/fiyatlar.html\">fiyatlar</a> sayfasında."),
    ("Verilerim güvende mi?", "Veriler bulutta saklanır ve her gece yedeklenir. Ayrıntılar <a href=\"/gizlilik.html\">gizlilik politikasında</a>."),
    ("3B tasarım pakete dahil mi?", "Tersi geçerli: 3B Tasarım paketini alan, Teklif'i ek ücretsiz kullanır. Yalnız Teklif alanda 3B çizim açılmaz. Tarayıcıda <a href=\"/3b-tasarim.html\">3B tasarımı deneyebilirsiniz</a>."),
]


def neden_sayfasi():
    kart = "".join(f'<li class="l-kart"><span class="l-ikon" aria-hidden="true">{i}</span><h3>{e(b)}</h3><p>{e(a)}</p></li>' for i, b, a in NEDEN)
    satir = "".join(f"<tr><th scope=\"row\">{e(a)}</th><td>{e(b)}</td><td class=\"l-biz\">{e(c)}</td></tr>" for a, b, c in KARSILASTIRMA)
    govde = f"""<section class="l-kahraman"><div class="kap dar">
<nav class="kirinti" aria-label="Konum"><a href="/">Ana sayfa</a> › Neden Anında Teklif?</nav>
<p class="rozet">Neden tercih edilmeli?</p>
<h1>Teklif işini neden Anında Teklif ile yapmalısınız?</h1>
<p class="giris-metni">Teklif verirken kaybedilen zaman, kaybedilen müşteridir. Anında Teklif, teklifi hızlandırır; işin devamını (onay, cari, tahsilat) aynı yerde tutar.</p>
{hero_cta()}</div></section>
<div class="kap dar">
<h2>Altı somut sebep</h2><ul class="l-izgara">{kart}</ul>
<h2>Excel ve Word ile karşılaştırma</h2>
<table class="l-tablo"><thead><tr><th></th><th>Excel / Word</th><th class="l-biz">Anında Teklif</th></tr></thead><tbody>{satir}</tbody></table>
<h2>Önce ücretsiz deneyin</h2>
<p>Ücretsiz planda ayda {UCRETSIZ_TEKLIF} teklif hazırlarsınız; beğenmezseniz hiçbir şey ödemezsiniz. Beğenirseniz sınırsız teklif yıllık {tl(TEKLIF_YIL)}, 3B çizimle birlikte yıllık {tl(EK3B_YIL)}.</p>
<p>{dugme("Ücretsiz hesap aç")} <a class="dugme ikincil buyuk" href="/fiyatlar.html">Fiyatları gör</a></p>
{sss_html(NEDEN_SSS)}
{bant("Teklif vermeyi kolaylaştırın", f"Hesap açmak üç dakika. Ücretsiz planda ayda {UCRETSIZ_TEKLIF} teklif.")}
</div>"""
    sema = [uygulama(), kirinti([("Ana sayfa", "/"), ("Neden Anında Teklif?", "/neden-anindateklif.html")]), sss_sema(NEDEN_SSS)]
    return sayfa("/neden-anindateklif.html", "Neden Anında Teklif? Excel'e Göre Avantajları | Teklif Programı",
                 "Teklif hazırlamak için neden Anında Teklif? Hız, KDV ve toplam hesabı, WhatsApp gönderimi, cari ve tahsilat takibi, 3B çizim. Excel ve Word ile karşılaştırma.",
                 govde, sema)


# ------------------------------------------------------------------ 3B
GALERI = [
    ("bioklimatik", "Bioklimatik pergola", "Ayarlanabilir lamelli çatı; ölçü, renk ve montaj tipi seçilir."),
    ("zip", "Zip perde", "Dört cepheyi zip perdeyle kapatın; kumaş rengini seçin, açıp kapatarak gösterin."),
    ("giyotin", "Giyotin cam", "Paneller yukarı-aşağı hareket eder; cam tipi ve profil rengi seçilir."),
    ("camTavan", "Cam tavan", "Açılır cam tavan; sürme paneller açılıp kapanırken müşterinize gösterilir."),
    ("pavyon", "Cam pavyon / kış bahçesi", "Büyük ölçekli yapılar: beşik çatı, sürme ve giyotin cepheler birlikte."),
]

ADIM3B = [
    ("Çizin", "Sistemi seçin, ölçüleri girin, renk ve cam tipini belirleyin. Plan görünümünde modül, bina ve duvar çizin; 3B'de her açıdan döndürün."),
    ("Müşterinin yerine koyun", "Yapının kurulacağı yerin fotoğrafını yükleyin; çizim gerçek ölçüsüyle fotoğrafa oturur, ışık ve ufuk ayarlanır."),
    ("Teklife ekleyin", "Tasarım, yerinde görünüm ve teknik çizimler teklif PDF'ine girer; müşteri ne alacağını görerek karar verir."),
]

OZELLIK3B = [
    "Anlatın, çizelim: \"6'ya 4 bioklimatik pergola, önü zip perde, antrasit\" yazın ya da söyleyin, çizim kurulsun",
    "Hazır çevreler: villa önü, havuz başı, bahçe, otopark, apartman balkonu, çatı terası",
    "Güneş ve gölge: 24 şehir, ay ve saat seçerek gölgenin nereye düştüğünü görme",
    "10 farklı sistem: cam tavan, sabit cam tavan, sabit tavan, pergola, bioklimatik pergola, giyotin cam, zip perde, sürme ve katlanır sistemler, cam pavyon",
    "Üstten plan editörü: modül, bina, duvar ve obje çizin; kenarlar birbirine yapışır, açılı köşe kesilir",
    "RAL Classic renk kataloğu, cam tipleri ve doku seçimi",
    "Açıp kapama animasyonu: sürme, giyotin, katlanır, zip ve tavan hareketleri",
    "Ön, yan, üst ve içeri görünümler; ölçü yazıları",
    "Müşterinin fotoğrafına yerleştirme, ışık ayarı",
    "Çizimin teklif PDF'ine eklenmesi",
    "Telefonda ve bilgisayarda aynı arayüz",
]

SSS3B = [
    ("3B tasarım ücretsiz mi?", ek3b_cumle() + " <a href=\"/3b-dene.html\">Tarayıcıdaki denemede</a> kayıt gerekmez; denemeden hesap açan firma 3B Tasarım'ı 7 gün ücretsiz kullanır. <a href=\"/paket-3b\">Paketi buradan satın alabilirsiniz</a>."),
    ("Hangi ürünleri çizebilirim?", "Cam tavan, sabit cam/kompozit tavan, pergola, bioklimatik pergola, giyotin cam, zip perde, sürme ve katlanır sistemler ile cam pavyon/kış bahçesi."),
    ("Çizim teklife nasıl girer?", "Tasarımı kaydettiğinizde teklif kalemine bağlanır; teklif PDF'inde tasarım, yerinde görünüm ve plan/cephe çizimleri yer alır."),
    ("Telefonda çalışır mı?", "Evet. Hem tarayıcıda hem iOS ve Android uygulamasında kullanılır; dokunmatik ekranda parmakla döndürüp yakınlaştırırsınız."),
]


def sistem3b_sayfasi():
    gal = "".join(
        f'<figure class="l-gal"><img src="/gorsel/3b-{k}.jpg" width="1200" height="806" loading="lazy" alt="{e(b)} 3B tasarımı, Anında Teklif"><figcaption><strong>{e(b)}</strong><span>{e(a)}</span></figcaption></figure>'
        for k, b, a in GALERI)
    ad = "".join(f"<li><span>{i + 1}</span><h3>{e(b)}</h3><p>{e(a)}</p></li>" for i, (b, a) in enumerate(ADIM3B))
    oz = "".join(f"<li>{e(x)}</li>" for x in OZELLIK3B)
    govde = f"""<section class="l-kahraman"><div class="kap">
<nav class="kirinti" aria-label="Konum"><a href="/">Ana sayfa</a> › 3B tasarım</nav>
<div class="l-merkez"><p class="rozet">3B tasarım ve çizim</p>
<h1>3B çizimi kendiniz yapın, müşterinin yanında gösterin</h1>
<p class="giris-metni">Pergola, cam tavan, giyotin cam, zip perde ve daha fazlasını ölçüleriyle 3B çizin; müşterinin kendi fotoğrafına yerleştirin. Tasarımcıyı beklemezsiniz; müşteri değişiklik isterse orada yaparsınız. Teklif ve sözleşme aynı pakette.</p>
<p class="l-cta-sira"><a class="dugme buyuk" href="/3b-dene.html">Çizimini kendin yap, hemen başla</a><a class="dugme ikincil buyuk" href="#kazanc">Ne kazandırır?</a></p>
<p class="kucuk">Canlı denemede kayıt gerekmez · <a href="#3b-fiyat">3B Tasarım yıllık {tl(EK3B_YIL)}, Teklif dahil</a></p></div>
<figure class="l-ana-gorsel"><img src="/gorsel/3b-arayuz.jpg" width="1500" height="900" alt="Anında Teklif 3B tasarım arayüzü: sistem seçimi ve bioklimatik pergola çizimi" fetchpriority="high"></figure>
</div></section>
<div class="kap">
<div class="kap dar" style="padding:0">{kazanc_kutu()}</div>
<h2>Üç adımda çizimden teklife</h2><ol class="adimlar">{ad}</ol>
<h2>Neler çizebilirsiniz?</h2><div class="l-galeri">{gal}</div>
<div class="kap dar" style="padding:0"><h2>Özellikler</h2><ul class="liste l-tik">{oz}</ul>
<p>{dugme("Hemen başla")} <a class="dugme ikincil buyuk" href="/3b-dene.html">3B tasarımı dene</a></p>
{modul_kutu()}
{sss_html(SSS3B)}</div>
{bant("Müşterinize ürünü görerek karar verdirin", "Üyeliksiz deneyin; denemeden hesap açarsanız 3B Tasarım 7 gün ücretsiz.", "3B tasarımı dene", "/3b-dene.html")}
</div>"""
    sema = [uygulama(), kirinti([("Ana sayfa", "/"), ("3B tasarım", "/3b-tasarim.html")]), sss_sema(SSS3B)]
    return sayfa("/3b-tasarim.html", "3B Pergola, Cam Tavan ve Zip Perde Tasarım Programı | Anında Teklif",
                 "Pergola, bioklimatik pergola, cam tavan, giyotin cam, zip perde ve kış bahçesini ölçüleriyle 3B çizin, müşterinin fotoğrafına yerleştirin, çizimi teklif PDF'ine ekleyin.",
                 govde, sema, ek_bas='<link rel="preload" as="image" href="/gorsel/3b-arayuz.jpg">')


# ------------------------------------------------------------------ CSS
LANDING_CSS = """
.l-kahraman{padding:34px 0 30px;background:radial-gradient(70% 90% at 50% 0,rgba(59,130,246,.28),transparent),radial-gradient(40% 60% at 90% 20%,rgba(218,119,86,.14),transparent)}
.l-kahraman h1{margin-top:12px}
.l-iki{display:grid;grid-template-columns:1.05fr 1fr;gap:34px;align-items:center}
.l-gorsel,.l-ana-gorsel,.l-gal{margin:0}.l-gorsel img,.l-ana-gorsel img,.l-gal img{width:100%;height:auto;display:block;border-radius:18px;border:1px solid var(--cizgi);box-shadow:0 24px 60px rgba(0,0,0,.45);background:#140c06}
.l-gorsel figcaption{font-size:13px;color:var(--soluk);margin-top:10px}
.l-merkez{text-align:center;max-width:820px;margin:0 auto 26px}.l-merkez .giris-metni{margin-left:auto;margin-right:auto}
.l-ana-gorsel{max-width:1000px;margin:0 auto}
.l-cta-sira{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0 8px}.l-merkez .l-cta-sira{justify-content:center}
.l-cta-sira .dugme.buyuk,.dugme.buyuk{margin:0}
.l-izgara{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}
.l-kart{background:var(--kart);border:1px solid var(--cizgi);border-radius:16px;padding:20px;transition:transform .2s,border-color .2s}
.l-kart:hover{transform:translateY(-3px);border-color:rgba(59,130,246,.55)}
.l-kart p{margin:0;color:var(--soluk);font-size:15px}.l-ikon{display:grid;place-items:center;width:42px;height:42px;border-radius:12px;background:rgba(59,130,246,.15);font-size:21px;margin-bottom:10px}
.l-galeri{display:grid;grid-template-columns:repeat(2,1fr);gap:16px;margin:16px 0}
.l-gal:first-child{grid-column:1/-1}
.l-gal figcaption{padding:10px 2px 0}.l-gal figcaption strong{display:block;color:#fff}.l-gal figcaption span{color:var(--soluk);font-size:14px}
.l-tik{list-style:none;padding:0}.l-tik li{padding-left:28px;position:relative}.l-tik li:before{content:"✓";position:absolute;left:0;color:#34D399;font-weight:800}
.l-tablo{display:table}.l-tablo th[scope=row]{background:transparent;color:#fff;font-weight:600}.l-tablo thead th{background:var(--yumusak)}
.l-tablo .l-biz{background:rgba(59,130,246,.12);color:#fff}.l-tablo thead .l-biz{background:#1D4ED8}
.l-bant{margin:46px 0}.l-bant .dugme{margin-top:4px}
.l-vitrin{display:grid;grid-template-columns:1fr 1.15fr;gap:28px;align-items:center;margin:48px 0}
.l-vitrin img{width:100%;height:auto;border-radius:18px;border:1px solid var(--cizgi);box-shadow:0 20px 50px rgba(0,0,0,.4)}
.l-vitrin h2{margin-top:0}
.l-sayilar{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:24px 0}
.l-sayilar div{background:var(--kart);border:1px solid var(--cizgi);border-radius:14px;padding:14px 16px}.l-sayilar b{display:block;font-size:26px;color:#fff}.l-sayilar span{font-size:13px;color:var(--soluk)}
.l-yapisik{display:none}
.ust .dugme{white-space:nowrap}.ust nav{gap:20px}
@media (max-width:860px){.ust-eylem{display:none}.ust nav{order:3;flex-basis:100%;overflow-x:auto;padding-bottom:8px}.l-iki,.l-vitrin{grid-template-columns:1fr}.l-galeri{grid-template-columns:1fr}.l-kahraman{padding-top:22px}.dugme.buyuk{flex:1 1 100%;text-align:center}.l-cta-sira{flex-direction:column}
.l-yapisik{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:6;gap:10px;padding:10px 14px calc(10px + env(safe-area-inset-bottom));background:rgba(11,18,32,.96);border-top:1px solid var(--cizgi);backdrop-filter:blur(10px)}
.l-yapisik .dugme{flex:1;text-align:center;padding:12px}.l-yapisik .ikincil{flex:0 0 auto}body.statik{padding-bottom:70px}}
@media (max-width:480px){.ust-eylem .giris{display:none}.ust .kap{gap:10px}.kap{padding:0 16px}h2{margin-top:34px}}
@media (prefers-reduced-motion:reduce){.l-kart{transition:none}}
"""
