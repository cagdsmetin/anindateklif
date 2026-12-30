#!/usr/bin/env python3
"""Yasal sayfaları üretir/günceller: kunye.html, mesafeli-satis.html, gizlilik.html (KVKK), footer linkleri.
Satıcı bilgisini aşağıdaki SATICI sözlüğüne yaz, sonra: python3 scripts/yasal_sayfalar.py
Boş alanlar sayfaya yazılmaz ve uyarı basılır (uydurma bilgi yayınlanmaz)."""
import re, pathlib, html, sys
PUB = pathlib.Path(__file__).resolve().parent.parent / "frontend" / "public"
sys.path.insert(0, str(PUB.parent / "scripts" / "seo"))
from ortak import FIYAT_TARIHI, MODUL_SATIS_TARIHI
MODUL = bool(MODUL_SATIS_TARIHI)
TARIH = MODUL_SATIS_TARIHI or FIYAT_TARIHI
SATICI = {
    "unvan": "SkyArt Group Gölgelendirme Sistemleri Sanayi ve Ticaret Anonim Şirketi",
    "adres": "Uskumruköy Mah. 1. Cad. No: 125 İç Kapı No: 9, Sarıyer / İstanbul",
    "vergi": "Sarıyer Vergi Dairesi, 7721597804",
    "mersis": "0772159780400001",
    "sicil": "İstanbul Ticaret Sicili Müdürlüğü, 456269-5",
    "telefon": "0850 606 05 32",
}
EPOSTA = "ncagdasm@gmail.com"
eksik = [k for k in ("unvan", "adres", "vergi", "telefon") if not SATICI[k]]
if eksik: print("UYARI: eksik satıcı alanı ->", ", ".join(eksik))
if eksik and MODUL: sys.exit("DURDU: satıcı bilgisi olmadan satış sözleşmesi yayınlanmaz.")

def satir(etiket, deger):
    return f"<tr><th scope='row'>{etiket}</th><td>{html.escape(deger)}</td></tr>" if deger else ""
def satici_tablo():
    return ("<table><tbody>" + satir("Unvan", SATICI["unvan"]) + satir("Adres", SATICI["adres"]) +
            satir("Vergi dairesi / No", SATICI["vergi"]) + satir("MERSİS No", SATICI["mersis"]) +
            satir("Ticaret sicil no", SATICI["sicil"]) +
            satir("Telefon", SATICI["telefon"]) +
            f"<tr><th scope='row'>E-posta</th><td><a href='mailto:{EPOSTA}'>{EPOSTA}</a></td></tr>"
            "<tr><th scope='row'>Web sitesi</th><td><a href='https://www.anindateklif.co/'>www.anindateklif.co</a></td></tr></tbody></table>")

kaynak = (PUB / "kullanim-sartlari.html").read_text(encoding="utf-8")
ust = kaynak[: kaynak.index("<main>")]
alt = kaynak[kaynak.index("</main>") + len("</main>"):]

def sayfa(dosya, baslik, aciklama, govde):
    h = ust
    h = re.sub(r"<title>.*?</title>", f"<title>{baslik} | Anında Teklif</title>", h)
    h = re.sub(r'(name="description" content=")[^"]*', r"\g<1>" + aciklama, h)
    h = re.sub(r'(property="og:description" content=")[^"]*', r"\g<1>" + aciklama, h)
    h = re.sub(r'(property="og:title" content=")[^"]*', r"\g<1>" + baslik + " | Anında Teklif", h)
    h = h.replace("kullanim-sartlari.html", dosya)
    h = re.sub(r'<script type="application/ld\+json">.*?</script>', "", h, flags=re.S)
    (PUB / dosya).write_text(h + f'<main><article class="kap"><h1>{baslik}</h1><p class="kunye">Son güncelleme: {TARIH}</p>{govde}</article></main>' + alt, encoding="utf-8")

sayfa("kunye.html", "Künye ve İletişim",
      "Anında Teklif hizmet sağlayıcı (künye) bilgileri ve iletişim: unvan, adres, vergi bilgisi, e-posta.",
      "<h2>Hizmet Sağlayıcı</h2>" + satici_tablo() +
      "<h2>Şikâyet ve Bildirim</h2><p>Hizmetle ilgili şikâyet, hukuka aykırı içerik bildirimi ve kişisel veri başvuruları için yukarıdaki e-posta adresine yazabilirsiniz. Başvurular en geç 30 gün içinde yanıtlanır.</p>"
      "<p><a href='/gizlilik.html'>Gizlilik Politikası</a> · <a href='/kullanim-sartlari.html'>Kullanım Şartları</a> · <a href='/mesafeli-satis.html'>Mesafeli Satış Sözleşmesi</a></p>")

sayfa("mesafeli-satis.html", "Mesafeli Satış Sözleşmesi ve Ön Bilgilendirme",
      "Anında Teklif abonelik satışı için ön bilgilendirme formu ve mesafeli satış sözleşmesi: satıcı, ücret, ödeme, yenileme, cayma ve iptal.",
      "<p>Bu metin, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği kapsamında, ücretli bir paket satın almadan önce size sunulan ön bilgilendirme ve sözleşme şartlarıdır. Ödeme ekranındaki onay kutusunu işaretleyerek bu metni okuduğunuzu ve kabul ettiğinizi beyan edersiniz.</p>"
      "<h2>1. Satıcı</h2>" + satici_tablo() +
      "<h2>2. Hizmetin Konusu ve Nitelikleri</h2><p>Anında Teklif uygulamasındaki ücretli paketlerin, seçilen süre boyunca kullanılması (dijital hizmet). Aylık alımda süre 30 gün, yıllık alımda 365 gündür. Süre bitmeden yapılan alımda yeni dönem kalan sürenin sonuna eklenir.</p>"
      "<ul><li><strong>Teklif:</strong> hesabın tamamında sınırsız teklif ve sözleşme taslağı hazırlama. 3B çizim içermez.</li>"
      "<li><strong>3B Tasarım:</strong> satın alma sırasında seçilen firmada 3B çizim ve teknik çizim. Teklif paketi, aynı süre boyunca ek ücretsiz içindedir. Çizimler teklif ve sunum amaçlıdır; statik hesap ya da resmî proje yerine geçmez.</li>"
      + ("<li><strong>Kasa &amp; Cari:</strong> seçilen firmada gelir gider, tahsilat ve cari hesap kaydı.</li><li><strong>Reklam Merkezi:</strong> seçilen firmada reklam hazırlama ve yayınlama. Google ve Meta'ya ödenen reklam bütçesi ücrete dahil değildir, ilgili platforma ayrıca ödenir.</li>" if MODUL else "") +
      "</ul><p>Sözleşme hazırlama özelliği genel bir taslak üretir; hukuki danışmanlık değildir. Paket kapsamı ve fiyatlar <a href='/fiyatlar.html'>Fiyatlar</a> sayfası ve ödeme ekranında gösterilir.</p>"
      "<h2>3. Ücret ve Ödeme</h2><p>Ücret, ödeme ekranında seçtiğiniz paket ve dönem için vergiler dahil gösterilen toplam tutardır; birlikte alım indirimi varsa bu toplama yansıtılır. Ödeme, iyzico güvenli ödeme sayfasında kredi/banka kartıyla yapılır; kart bilgileriniz bizde saklanmaz. Ödeme ekranında sunulduğunda havale/EFT ile de ödenebilir; ödeme ekranında gösterilen açıklama kodunun banka açıklamasına yazılması gerekir.</p>"
      "<h2>4. Yenileme</h2><p>Paketler <strong>otomatik olarak yenilenmez</strong> ve kartınızdan otomatik çekim yapılmaz. Dönem sonunda dilerseniz uygulamadan yeni bir ödeme yaparak süreyi uzatırsınız; yapmazsanız hesabınız ücretsiz plana döner ve verileriniz silinmez."
      + (" Süresi biten Kasa &amp; Cari ve Reklam Merkezi'nde eski kayıtlarınız görüntülenebilir kalır, yeni kayıt eklenemez." if MODUL else "") + "</p>"
      "<h2>5. İfa ve Teslim</h2><p>Hizmet, ödemenin onaylanmasının ardından hesabınızda etkinleştirilir. Kart ödemesinde bu anında, havale/EFT'de tutar hesabımıza geçip tarafımızca onaylandığında olur; fiziksel teslimat yoktur.</p>"
      "<h2>6. Cayma Hakkı</h2><p>Hizmet, ödeme onaylanınca hemen ifa edilmeye başlanan bir dijital hizmettir. Mesafeli Sözleşmeler Yönetmeliği m.15 uyarınca, tüketicinin onayıyla ifasına başlanan hizmetlerde cayma hakkı kullanılamaz. Ödeme ekranındaki onayla, hizmetin hemen başlamasını kabul ettiğinizi ve bu nedenle cayma hakkınızın bulunmadığını bildiğinizi beyan edersiniz. Hizmetin eksik veya hatalı sunulması halinde yasal haklarınız saklıdır.</p>"
      "<h2>7. İptal ve İade Talepleri</h2><p>Her türlü talebinizi " + EPOSTA + " adresine iletebilirsiniz.</p>"
      "<h2>8. Uyuşmazlık</h2><p>Uyuşmazlıklarda, parasal sınırlar dahilinde tüketicinin yerleşim yerindeki Tüketici Hakem Heyetleri ve Tüketici Mahkemeleri yetkilidir.</p>")

sayfa("hakkimizda.html", "Hakkımızda",
      "Anında Teklif'i kim geliştiriyor, ne işe yarar ve bize nasıl ulaşırsınız: SkyArt Group Gölgelendirme Sistemleri A.Ş.",
      "<p>Anında Teklif; ustaların, bayilerin ve küçük işletmelerin fiyat teklifi hazırlayıp müşterisine göndermesi, müşteri ve tahsilat takibini aynı yerde yapması için geliştirilmiş bir uygulamadır. Web tarayıcısında, iOS'ta ve Android'de çalışır.</p>"
      "<h2>Kimiz?</h2><p>Uygulamanın sahibi ve hizmet sağlayıcısı, İstanbul Sarıyer merkezli <strong>" + html.escape(SATICI["unvan"]) + "</strong>'dir.</p>"
      "<h2>Ne sunuyoruz?</h2><ul><li>Logolu PDF fiyat teklifi hazırlama ve WhatsApp ya da e-posta ile gönderme</li><li>Tekliften sözleşme taslağı oluşturma</li><li>Müşteri, cari hesap, kasa ve tahsilat takibi</li><li>Pergola, cam tavan, giyotin cam ve zip perde için 3B çizim</li></ul>"
      "<p>Ücretsiz planla başlayabilirsiniz. Ücretli paketler <a href='/fiyatlar.html'>Fiyatlar</a> sayfasındadır.</p>"
      "<h2>Şirket ve İletişim Bilgileri</h2>" + satici_tablo())

sayfa("teslimat-iade.html", "Teslimat ve İade Şartları",
      "Anında Teklif ücretli paketlerinde teslimat, hizmetin açılması, iptal, cayma ve iade şartları.",
      "<p>Anında Teklif'te satılan paketler dijital hizmettir. Bu sayfa <a href='/mesafeli-satis.html'>Mesafeli Satış Sözleşmesi</a>'ndeki teslimat ve iade şartlarını özetler.</p>"
      "<h2>1. Teslimat</h2><p>Fiziksel ürün gönderilmez, kargo ücreti yoktur. Hizmet hesabınızda elektronik olarak açılır:</p>"
      "<ul><li><strong>Kartla ödemede:</strong> ödeme onaylanınca hemen açılır.</li><li><strong>Havale/EFT'de:</strong> tutar hesabımıza geçip tarafımızca onaylanınca açılır.</li></ul>"
      "<p>Ödemeniz alındığı halde paketiniz açılmadıysa aşağıdaki iletişim bilgilerinden bize yazın.</p>"
      "<h2>2. Süre ve Yenileme</h2><p>Aylık alımda süre 30 gün, yıllık alımda 365 gündür. Paketler otomatik olarak yenilenmez, kartınızdan kendiliğinden çekim yapılmaz.</p>"
      "<h2>3. Cayma Hakkı</h2><p>Hizmet, onayınızla ödeme sonrasında hemen başlayan bir dijital hizmettir. Mesafeli Sözleşmeler Yönetmeliği m.15 uyarınca, tüketicinin onayıyla ifasına başlanan hizmetlerde cayma hakkı kullanılamaz. Bu bilgi ödeme ekranında da onayınıza sunulur.</p>"
      "<h2>4. İptal ve İade</h2><p>Hizmetin eksik ya da hatalı sunulması, mükerrer ödeme alınması veya ödemesi alınan paketin açılmaması halinde yasal haklarınız saklıdır. İade talebinizi, hesabınızın e-posta adresini ve ödeme tarihini yazarak <a href='mailto:" + EPOSTA + "'>" + EPOSTA + "</a> adresine iletebilirsiniz.</p>"
      "<p>Kabul edilen iadeler, ödemenin yapıldığı yönteme yapılır: kart ödemeleri aynı karta, havale/EFT ödemeleri bildirdiğiniz banka hesabına. Tutarın karta yansıma süresi bankanıza bağlıdır.</p>"
      "<h2>5. İletişim</h2>" + satici_tablo())

# gizlilik: bölüm 1, 4, 6, 7 yenile
g = (PUB / "gizlilik.html").read_text(encoding="utf-8")
if "KVKK m.11" not in g:
    def rep(bas, son, yeni):
        global g
        i, j = g.index(bas), g.index(son)
        g = g[:i] + yeni + g[j:]
    rep("<h2>1. Veri Sorumlusu</h2>", "<h2>2. Topladığımız Veriler</h2>",
        "<h2>1. Veri Sorumlusu</h2><p>6698 sayılı KVKK kapsamında, hesap, ödeme ve kullanım verileriniz bakımından veri sorumlusu Anında Teklif'tir (<a href='/kunye.html'>künye ve iletişim bilgileri</a>). Uygulamaya kendi müşterilerinize ait girdiğiniz kayıtlar bakımından veri sorumlusu siz, veri işleyen biziz.</p>"
        "<p>Bu metin KVKK m.10 kapsamındaki aydınlatma metnidir.</p>")
    rep("<h2>5. Çerezler", "<h2>5. Çerezler", "")  # no-op güvenliği
    g = g.replace("Verileriniz reklam amacıyla",
        "Abonelik ödemesi iyzico ödeme kuruluşu üzerinden alınır; kart bilgileri iyzico'da kalır, bizde saklanmaz. Verileriniz reklam amacıyla")
    rep("<h2>6. Veri Saklama ve Güvenlik</h2>", "<h2>8. Çocukların",
        "<h2>6. Hukuki Sebep, Saklama ve Güvenlik</h2><p>Verileriniz KVKK m.5/2 kapsamında sözleşmenin kurulması ve ifası, hukuki yükümlülüklerin yerine getirilmesi ve meşru menfaatimiz (güvenlik) hukuki sebeplerine dayanılarak işlenir. AI Asistan isteğe bağlı bir özelliktir; kullandığınızda yazdığınız mesajlar 2. ve 4. bölümlerde anlatıldığı şekilde yapay zeka sağlayıcısına iletilir. Verileriniz hesabınız aktif olduğu sürece saklanır; hesabın silinmesiyle, yasal saklama yükümlülüğü olanlar (ör. fatura ve ödeme kayıtları, 10 yıl) dışında silinir veya anonim hale getirilir. Hesabınızı uygulama içinden veya e-posta ile sildirebilirsiniz. Şifreler geri döndürülemez biçimde (bcrypt ile hash) saklanır, iletim HTTPS ile yapılır.</p>"
        "<h2>7. Haklarınız (KVKK m.11) ve Başvuru</h2><p>Veri sahibi olarak: (a) verilerinizin işlenip işlenmediğini öğrenme, (b) işlenmişse bilgi talep etme, (c) amacını ve amaca uygun kullanılıp kullanılmadığını öğrenme, (ç) yurt içi/yurt dışında aktarıldığı üçüncü kişileri bilme, (d) eksik veya yanlış işlenmişse düzeltilmesini isteme, (e) KVKK m.7 çerçevesinde silinmesini veya yok edilmesini isteme, (f) bu işlemlerin aktarıldığı üçüncü kişilere bildirilmesini isteme, (g) otomatik sistemlerle analiz sonucu aleyhinize bir sonuca itiraz etme, (ğ) kanuna aykırı işlenmesi nedeniyle zarara uğramanız halinde tazminat talep etme haklarına sahipsiniz.</p>"
        "<p>Başvurularınızı kimliğinizi doğrulayacak bilgilerle <a href='mailto:" + EPOSTA + "'>" + EPOSTA + "</a> adresine iletebilirsiniz; en geç 30 gün içinde yanıtlanır. Memnun kalmazsanız Kişisel Verileri Koruma Kurulu'na şikâyet hakkınız saklıdır.</p>")
    g = g.replace("Son güncelleme: 6 Kasım 2026", f"Son güncelleme: {TARIH}")
    (PUB / "gizlilik.html").write_text(g, encoding="utf-8")

# footer linkleri (tüm statik sayfalar)
eski = '<a href="/kullanim-sartlari.html">Kullanım şartları</a>'
yeni = eski + '<a href="/kunye.html">Künye</a><a href="/mesafeli-satis.html">Mesafeli satış</a>'
n = 0
for p in PUB.rglob("*.html"):
    t = p.read_text(encoding="utf-8")
    if eski in t and 'href="/kunye.html"' not in t:
        p.write_text(t.replace(eski, yeni), encoding="utf-8"); n += 1
print("footer güncellenen:", n)

sm = PUB / "sitemap.xml"; s = sm.read_text(encoding="utf-8")
for d in ("kunye.html", "mesafeli-satis.html", "hakkimizda.html", "teslimat-iade.html"):
    if d not in s:
        s = s.replace("</urlset>", f"<url><loc>https://www.anindateklif.co/{d}</loc><lastmod>2026-12-19</lastmod><priority>0.4</priority></url>\n</urlset>")
sm.write_text(s, encoding="utf-8")
