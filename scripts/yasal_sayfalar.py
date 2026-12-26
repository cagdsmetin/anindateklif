#!/usr/bin/env python3
"""Yasal sayfaları üretir/günceller: kunye.html, mesafeli-satis.html, gizlilik.html (KVKK), footer linkleri.
Satıcı bilgisini aşağıdaki SATICI sözlüğüne yaz, sonra: python3 scripts/yasal_sayfalar.py
Boş alanlar sayfaya yazılmaz ve uyarı basılır (uydurma bilgi yayınlanmaz)."""
import re, pathlib, html
PUB = pathlib.Path(__file__).resolve().parent.parent / "frontend" / "public"
TARIH = "19 Aralık 2026"
SATICI = {
    "unvan": "",            # örn. Çağdaş Metin  /  X Ltd. Şti.
    "adres": "",
    "vergi": "",            # vergi dairesi + vergi no (veya TC)
    "mersis": "",           # varsa
    "telefon": "",
}
EPOSTA = "ncagdasm@gmail.com"
eksik = [k for k in ("unvan", "adres", "vergi", "telefon") if not SATICI[k]]
if eksik: print("UYARI: eksik satıcı alanı ->", ", ".join(eksik))

def satir(etiket, deger):
    return f"<tr><th scope='row'>{etiket}</th><td>{html.escape(deger)}</td></tr>" if deger else ""
def satici_tablo():
    return ("<table><tbody>" + satir("Unvan / Ad soyad", SATICI["unvan"]) + satir("Adres", SATICI["adres"]) +
            satir("Vergi dairesi / No", SATICI["vergi"]) + satir("MERSİS No", SATICI["mersis"]) +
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
      "<p>Bu metin, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği kapsamında, ücretli abonelik veya 3B Tasarım eki satın almadan önce size sunulan ön bilgilendirme ve sözleşme şartlarıdır. Ödeme ekranındaki onay kutusunu işaretleyerek bu metni okuduğunuzu ve kabul ettiğinizi beyan edersiniz.</p>"
      "<h2>1. Satıcı</h2>" + satici_tablo() +
      "<h2>2. Hizmetin Konusu ve Nitelikleri</h2><p>Anında Teklif uygulamasında sınırsız teklif hazırlama ve ilgili özelliklerin, seçilen plan süresi boyunca kullanılması (dijital hizmet). 3B Tasarım eki ayrıca satın alınır; seçilen firma için 1 yıl boyunca 3B çizim ve teknik çizim özelliklerini açar, abonelik süresini değiştirmez. Plan kapsamı ve fiyatlar <a href='/fiyatlar.html'>Fiyatlar</a> sayfası ve ödeme ekranında gösterilir.</p>"
      "<h2>3. Ücret ve Ödeme</h2><p>Ücret, ödeme ekranında seçtiğiniz plana göre (haftalık veya yıllık, ekip büyüklüğüne bağlı) vergiler dahil gösterilen tutardır. 3B Tasarım ekinin ücreti yıllıktır ve ödeme ekranında vergiler dahil gösterilir; ilk yıl indirimi uygulanırsa sonraki yılın fiyatı da aynı ekranda yazar. Ödeme, iyzico güvenli ödeme sayfasında kredi/banka kartıyla yapılır; kart bilgileriniz bizde saklanmaz.</p>"
      "<h2>4. Yenileme</h2><p>Abonelik <strong>otomatik olarak yenilenmez</strong> ve kartınızdan otomatik çekim yapılmaz; bu, 3B Tasarım eki için de geçerlidir. Dönem sonunda dilerseniz uygulamadan yeni bir ödeme yaparak süreyi uzatırsınız; yapmazsanız hesabınız ücretsiz plana döner ve verileriniz silinmez.</p>"
      "<h2>5. İfa ve Teslim</h2><p>Hizmet, ödemenin onaylanmasının ardından hesabınızda anında etkinleştirilir; fiziksel teslimat yoktur.</p>"
      "<h2>6. Cayma Hakkı</h2><p>Hizmet, ödeme sonrası anında ifa edilen bir dijital hizmettir. Mesafeli Sözleşmeler Yönetmeliği m.15 uyarınca, tüketicinin onayıyla ifasına başlanan hizmetlerde cayma hakkı kullanılamaz. Ödeme ekranındaki onayla, hizmetin hemen başlamasını kabul ettiğinizi ve bu nedenle cayma hakkınızın bulunmadığını bildiğinizi beyan edersiniz. Hizmetin eksik veya hatalı sunulması halinde yasal haklarınız saklıdır.</p>"
      "<h2>7. İptal ve İade Talepleri</h2><p>Her türlü talebinizi " + EPOSTA + " adresine iletebilirsiniz.</p>"
      "<h2>8. Uyuşmazlık</h2><p>Uyuşmazlıklarda, parasal sınırlar dahilinde tüketicinin yerleşim yerindeki Tüketici Hakem Heyetleri ve Tüketici Mahkemeleri yetkilidir.</p>")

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
for d in ("kunye.html", "mesafeli-satis.html"):
    if d not in s:
        s = s.replace("</urlset>", f"<url><loc>https://www.anindateklif.co/{d}</loc><lastmod>2026-12-19</lastmod><priority>0.4</priority></url>\n</urlset>")
sm.write_text(s, encoding="utf-8")
