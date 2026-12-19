# /3b-dene.html — 3B aracın üyeliksiz denemesini (/tasarim3d/index.html?dene=1) sarar.
# Yer → ölçü → sistem → 3B; ekleme ve teklif için üyelik kapısı aracın kendisindedir.
DENEME_BASLIK = "Ücretsiz 3B Pergola Çizimi Denemesi (Kayıtsız) | Anında Teklif"
DENEME_ACIKLAMA = "Pergola, bioklimatik pergola, cam tavan, giyotin cam ve zip perdeyi tarayıcıda 3B çizmeyi deneyin. Yeri, ölçüyü ve sistemi seçin, 3B model kurulsun. Kayıt gerekmez."


def deneme_govde():
    return """<div class="kap">
<nav class="kirinti" aria-label="Konum"><a href="/">Ana sayfa</a> › <a href="/3b-tasarim.html">3B tasarım</a> › Deneme</nav>
<h1>3B pergola çizimini deneyin</h1>
<p class="giris-metni">Yeri, ölçüyü ve sistemi seçin; 3B modeliniz ekranda kurulsun. Kayıt gerekmez.</p>
<style>.d-cerceve{position:relative;height:min(78vh,820px);min-height:560px;border:1px solid var(--cizgi);border-radius:16px;overflow:hidden;background:#100904}.d-cerceve iframe{width:100%;height:100%;border:0;display:block}
@media (max-width:860px){.d-cerceve{height:82vh;margin:0 -8px}}</style>
<div class="d-cerceve"><iframe id="d3b" src="/tasarim3d/index.html?dene=1" title="3B çizim denemesi"></iframe></div>
<h2>Nasıl denerim?</h2>
<ol class="liste"><li>Yapılacak yeri seçin: ev, bahçe, teras ya da boş alan.</li><li>Yaklaşık en ve derinliği girin.</li><li>Sistemi seçin; modeli parmakla ya da fareyle döndürün, rengini değiştirin.</li></ol>
<p>Cam, perde, ışık ya da ikinci sistem eklemek ve teklif hazırlamak için üye olursunuz; denemede kurduğunuz tasarım hesabınızda açılır. Cümleyle tarif ederek çizim de üyelikte. Deneme tasarımı 7 gün saklanır, sonra silinir.</p>
<p>Nelerin çizilebildiğini <a href="/3b-tasarim.html">3B tasarım</a> sayfasında, adım adım anlatımı <a href="/blog/pergola-cizim-programi.html">pergola çizim programı</a> yazımızda bulursunuz. Çizimler ön tasarımdır, imalat çizimi değildir.</p>
</div>"""
