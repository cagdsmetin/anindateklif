"""Reklam Merkezi: sahte Meta/Google ile uctan uca (ag yok, bellek ici Mongo)."""
import base64
import io
import json
import os
import sys

import pytest

pytest.importorskip("mongomock_motor")
os.environ.update(MONGO_URL="mongodb://localhost", DB_NAME="reklam_test", JWT_SECRET="yalniz-test-0123456789abcdef0123456789",
                  META_APP_ID="1", META_APP_SECRET="s", GOOGLE_ADS_CLIENT_ID="g", GOOGLE_ADS_CLIENT_SECRET="gs")
import motor.motor_asyncio as _m
from mongomock_motor import AsyncMongoMockClient
_m.AsyncIOMotorClient = AsyncMongoMockClient
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import reklam  # noqa: E402
import reklam_sahte as sahte  # noqa: E402
import server  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

BEN = {"user_id": "u1", "email": "a@example.com"}
kim = dict(BEN)


@pytest.fixture()
def c():
    import asyncio
    sahte.istekler.clear()
    sahte.hata.clear()
    sahte.tak(reklam, server)
    server._rate_buckets.clear()
    kim.clear()
    kim.update(BEN)
    server.app.dependency_overrides[server.get_current_user] = lambda: dict(kim)

    async def kur():
        for k in ("companies", *reklam.KOLEKSIYONLAR):
            await server.db[k].delete_many({})
        await server.db.companies.insert_one({"id": "c1", "userId": "u1", "sirketAdi": "Yıldız Cam"})
        await server.db.companies.insert_one({"id": "c2", "userId": "u2", "sirketAdi": "Başka"})
    asyncio.run(kur())
    yield TestClient(server.app, follow_redirects=False)
    server.app.dependency_overrides.clear()


def meta_kod(c):
    from urllib.parse import parse_qs, urlparse
    r = c.post("/api/reklam/meta/baslat", json={"companyId": "c1", "redirect": "http://localhost:8081/ads-intel"})
    state = parse_qs(urlparse(r.json()["url"]).query)["state"][0]
    d = c.get("/api/reklam/meta/donus", params={"state": state, "code": "x"})
    return parse_qs(urlparse(d.headers["location"]).query)["reklam_kod"][0]


def bagla(c):
    assert c.post("/api/reklam/baglan/tamamla", json={"companyId": "c1", "kod": meta_kod(c)}).status_code == 200
    assert c.post("/api/reklam/sec/meta", json={"companyId": "c1", "hesapId": "123456", "sayfaId": "5551"}).status_code == 200
    import asyncio
    asyncio.run(server.db.reklam_baglantilari.insert_one({
        "id": "g1", "userId": "u1", "companyId": "c1", "platform": "google", "status": "active", "kisiId": "k", "kisiAdi": "a@example.com",
        "token_enc": server._google_encrypt("gizli-google"), "yenileme_enc": server._google_encrypt("y"), "bitis": "2999",
        "hesapId": "7770001111", "hesapAdi": "G", "paraBirimi": "TRY", "yoneticiId": ""}))


def taslak(c, **ek):
    g = {"companyId": "c1", "amac": "whatsapp", "konu": "Cam balkon yapıyoruz", "iller": ["Yalova"], "kanallar": ["facebook", "instagram", "google"],
         "telefon": "0532 123 45 67", "site": "www.yildizcam.com", "gunlukButce": 150, "gun": 7, **ek}
    r = c.post("/api/reklam/hazirla", json=g)
    assert r.status_code == 200, r.text
    return r.json()


def gorsel(c, i, olcu=(1200, 900)):
    from PIL import Image
    b = io.BytesIO()
    Image.new("RGB", olcu, (90, 120, 150)).save(b, "PNG")
    return c.post(f"/api/reklam/ilan/{i}/gorsel", json={"veri": base64.b64encode(b.getvalue()).decode()})


def test_baglanti_yalniz_baslatan_oturumda_tamamlanir(c):
    kod = meta_kod(c)
    kim.update(user_id="u2")
    assert c.post("/api/reklam/baglan/tamamla", json={"companyId": "c2", "kod": kod}).status_code == 400
    kim.update(user_id="u1")
    assert c.post("/api/reklam/baglan/tamamla", json={"companyId": "c1", "kod": kod}).status_code == 200
    assert c.post("/api/reklam/baglan/tamamla", json={"companyId": "c1", "kod": kod}).status_code == 400  # tek kullanim


def test_belirtec_hicbir_cevapta_yok(c):
    bagla(c)
    for y in ("durum/c1", "secenekler/meta/c1", "rapor/c1", "liste/c1"):
        r = c.get(f"/api/reklam/{y}")
        assert r.status_code == 200, r.text
        assert "gizli" not in r.text and "_enc" not in r.text


def test_personel_ve_baska_firma_giremez(c):
    bagla(c)
    t = taslak(c)
    kim.update(is_staff=True, staff_role="satis")
    assert c.get("/api/reklam/durum/c1").status_code == 403
    assert c.post(f"/api/reklam/ilan/{t['id']}/yayinla", json={"onayToplam": 1050, "onayParaBirimi": "TRY"}).status_code == 403
    kim.clear()
    kim.update(user_id="u2", email="b@example.com")
    assert c.get("/api/reklam/durum/c1").status_code == 404
    assert c.get(f"/api/reklam/ilan/{t['id']}").status_code == 404


def test_yayin_akisi(c):
    bagla(c)
    t = taslak(c)
    assert all(len(b) <= 30 for b in t["plan"]["googleBasliklar"])
    assert t["toplam"] == 1050 and sum(t["dagilim"].values()) == 150
    assert t["eksikler"] == ["Reklam için bir fotoğraf ya da video ekleyin."]
    assert gorsel(c, t["id"], (200, 200)).status_code == 400
    assert gorsel(c, t["id"]).json()["eksikler"] == []
    sahte.istekler.clear()
    y = f"/api/reklam/ilan/{t['id']}/yayinla"
    assert c.post(y, json={"onayToplam": 999, "onayParaBirimi": "TRY"}).status_code == 409
    assert not [i for i in sahte.istekler if i[0] == "POST"]
    r = c.post(y, json={"onayToplam": 1050, "onayParaBirimi": "TRY"})
    assert r.status_code == 200 and r.json()["durum"] == "yayinda", r.text
    yollar = [i[1] for i in sahte.istekler if i[0] == "POST"]
    # kampanya en son acilir
    acilis = [i[1] for i in sahte.istekler if i[0] == "POST" and i[2].get("status") == "ACTIVE"]
    assert acilis == ["444", "222", "111000999"]
    set_ = next(i[2] for i in sahte.istekler if i[1].endswith("/adsets"))
    assert set_["lifetime_budget"] == 90 * 7 * 100 and json.loads(set_["promoted_object"]) == {"page_id": "5551"}
    assert any(p.endswith("googleAds:mutate") for p in yollar)
    assert c.post(y, json={"onayToplam": 1050, "onayParaBirimi": "TRY"}).status_code == 400  # ikinci kez yayinlanmaz


def test_bir_platform_hata_alirsa_digeri_tekrar_acilmaz(c):
    bagla(c)
    t = taslak(c)
    gorsel(c, t["id"])
    y = f"/api/reklam/ilan/{t['id']}/yayinla"
    sahte.hata["googleAds:mutate"] = (400, {"error": {"message": "x", "details": [{"errors": [{"errorCode": {"a": "POLICY_FINDING"}, "message": "m"}]}]}})
    r = c.post(y, json={"onayToplam": 1050, "onayParaBirimi": "TRY"}).json()
    assert r["durum"] == "taslak" and "google" in r["hatalar"] and r["toplam"] == 60 * 7
    assert c.patch(f"/api/reklam/ilan/{t['id']}", json={"gunlukButce": 900}).status_code == 400
    assert c.delete(f"/api/reklam/ilan/{t['id']}").status_code == 400
    sahte.hata.clear()
    sahte.istekler.clear()
    r = c.post(y, json={"onayToplam": 420, "onayParaBirimi": "TRY"}).json()
    assert r["durum"] == "yayinda"
    assert not [i for i in sahte.istekler if i[1].endswith("/campaigns")]


def test_meta_yarida_kalirsa_kampanya_silinir(c):
    bagla(c)
    t = taslak(c, kanallar=["facebook"])
    gorsel(c, t["id"])
    sahte.hata["/adcreatives"] = (400, {"error": {"code": 100, "message": "x", "error_user_msg": "Sayfaya WhatsApp bağlı değil"}})
    r = c.post(f"/api/reklam/ilan/{t['id']}/yayinla", json={"onayToplam": 1050, "onayParaBirimi": "TRY"}).json()
    assert r["hatalar"]["meta"] == "Sayfaya WhatsApp bağlı değil"
    assert ("DELETE", "111000999") in [(i[0], i[1]) for i in sahte.istekler]
    assert not [i for i in sahte.istekler if i[2].get("status") == "ACTIVE"]


def test_google_site_ister_ve_telefon_denetlenir(c):
    bagla(c)
    t = taslak(c, site="", kanallar=["google"])
    assert any("web sitesi" in e for e in t["eksikler"])
    assert c.patch(f"/api/reklam/ilan/{t['id']}", json={"site": "javascript:alert(1)"}).status_code == 400
    assert c.patch(f"/api/reklam/ilan/{t['id']}", json={"telefon": "123"}).status_code == 400


def test_rapor_ve_durdurma(c):
    bagla(c)
    r = c.get("/api/reklam/rapor/c1").json()
    assert not r["uyarilar"] and r["iletisim"] == 30 and len(r["gunler"]) == 7 and len(r["kampanyalar"]) == 3
    assert c.post("/api/reklam/kampanya/durum", json={"companyId": "c1", "platform": "meta", "kampanyaId": "111000111", "aktif": False}).status_code == 200
    k = next(k for k in c.get("/api/reklam/rapor/c1").json()["kampanyalar"] if k["id"] == "111000111")
    assert k["durum"] == "durduruldu"
    sahte.durumlar["111000111"] = "ACTIVE"


def test_suresi_dolan_baglanti(c):
    bagla(c)
    sahte.hata["act_123456"] = (400, {"error": {"code": 190, "message": "expired"}})
    d = c.get("/api/reklam/durum/c1").json()
    assert d["meta"]["status"] == "expired" and d["google"]["status"] == "active"


def test_veri_silme_imzasi(c):
    import hashlib, hmac
    bagla(c)
    g = base64.urlsafe_b64encode(json.dumps({"user_id": "9001"}).encode()).decode().rstrip("=")
    s = base64.urlsafe_b64encode(hmac.new(b"s", g.encode(), hashlib.sha256).digest()).decode().rstrip("=")
    if reklam.os.environ["META_APP_SECRET"]:
        assert c.post("/api/reklam/meta/veri-sil", data={"signed_request": "AAAA." + g}).status_code == 400
        assert c.post("/api/reklam/meta/veri-sil", data={"signed_request": f"{s}.{g}"}).status_code == 200
    assert not c.get("/api/reklam/durum/c1").json()["meta"]["bagli"]


def test_mcp_yalniz_taslak(c):
    import asyncio
    bagla(c)
    sahte.istekler.clear()
    r = asyncio.run(server.reklam_mcp_taslak(dict(BEN), "c1", {
        "amac": "site", "konu": "Cam balkon", "kanallar": ["google"], "site": "yildizcam.com", "gunlukButce": 100, "gun": 5, "plan": sahte.PLAN}))
    assert r["taslakKaydedildi"] and r["toplamButce"] == 500 and not sahte.istekler


def test_fikir_ve_mcp_sonuc(c):
    import asyncio
    r = c.post("/api/reklam/fikir", json={"companyId": "c1"})
    assert r.status_code == 200 and len(r.json()["fikirler"]) == 4
    assert c.post("/api/reklam/fikir", json={"companyId": "c2"}).status_code in (403, 404)
    assert asyncio.run(server.reklam_mcp_sonuc(dict(BEN), "c1", {}))["kampanyalar"] == []
    bagla(c)
    sahte.istekler.clear()
    server_rapor = asyncio.run(server.reklam_mcp_sonuc(dict(BEN), "c1", {"gun": 30}))
    assert server_rapor["kampanyalar"] and "id" not in server_rapor["kampanyalar"][0]
    assert "gizli" not in json.dumps(server_rapor, ensure_ascii=False)


def giden(parca):
    return [v for m, y, v, _ in sahte.istekler if m == "POST" and parca in y]


def test_anlat_ve_hedefleme(c):
    bagla(c)
    r = c.post("/api/reklam/anlat", json={"companyId": "c1", "metin": "istanbul izmir bursa bodrum mugla pergola günlük 100 tl"}).json()
    assert r["iller"] == ["İstanbul", "İzmir", "Bursa", "Muğla"] and r["ilceler"] == []  # Bodrum zaten Mugla'nin icinde
    assert "Çeşme, İzmir" in r["onerilenIlceler"] and r["gunlukButce"] == 100
    t = taslak(c, iller=["Bursa"], ilceler=["Bodrum, Muğla", "Çeşme, İzmir"], ilgiler=["BMW", "Golf", "Villa bölgesi"], kelimeler=["pergola"])
    assert t["plan"]["anahtarKelimeler"][0] == "pergola"
    k = c.get(f"/api/reklam/ilan/{t['id']}/kitle").json()
    assert k["bulunamayan"] == ["Villa bölgesi"] and len(k["bulunan"]) == 2
    gorsel(c, t["id"])
    assert c.post(f"/api/reklam/ilan/{t['id']}/yayinla", json={"onayToplam": 1050, "onayParaBirimi": "TRY"}).json()["durum"] == "yayinda"
    h = json.loads(giden("/adsets")[0]["targeting"])
    assert len(h["geo_locations"]["cities"]) == 2 and len(h["geo_locations"]["regions"]) == 1 and "countries" not in h["geo_locations"]
    assert [x["id"] for x in h["flexible_spec"][0]["interests"]] == ["6003", "6003"]
    yer = [o for o in giden("googleAds:mutate")[0]["mutateOperations"] if "location" in str(o)]
    assert len(yer) == 3


def test_bulunamayan_ilce_para_harcatmaz(c):
    bagla(c)
    t = taslak(c, iller=[], ilceler=["Olmayan, Muğla"], kanallar=["facebook"])
    gorsel(c, t["id"])
    r = c.post(f"/api/reklam/ilan/{t['id']}/yayinla", json={"onayToplam": 1050, "onayParaBirimi": "TRY"}).json()
    assert r["durum"] == "taslak" and "Olmayan" in r["hatalar"]["meta"] and not giden("/campaigns")


def test_video(c, tmp_path):
    import shutil
    import subprocess
    if not shutil.which("ffmpeg"):
        pytest.skip("ffmpeg yok")
    t = taslak(c, kanallar=["facebook"])
    k = tmp_path / "k.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=640x360:d=33:r=10", "-f", "lavfi", "-i", "sine=d=33",
                    "-preset", "ultrafast", str(k)], check=True)
    yol = f"/api/reklam/ilan/{t['id']}/video"
    assert "bağlayın" in c.post(yol, content=k.read_bytes()).json()["detail"]
    bagla(c)
    assert c.post(yol, content=b"#EXTM3U\nhttp://127.0.0.1/x").status_code == 400
    r = c.post(yol, content=k.read_bytes())
    assert r.status_code == 200, r.text
    r = r.json()
    assert r["video"]["sure"] == 30 and r["video"]["kesildi"] and r["eksikler"] == []
    izle = c.get("/api/" + r["videoUrl"].split("/api/")[1], headers={"Range": "bytes=0-99"})
    assert izle.status_code == 206 and len(izle.content) == 100
    (tmp_path / "s.mp4").write_bytes(c.get("/api/" + r["videoUrl"].split("/api/")[1]).content)
    bilgi = subprocess.run(["ffmpeg", "-i", str(tmp_path / "s.mp4")], capture_output=True, text=True).stderr
    assert "1080x1350" in bilgi and "Audio: aac" in bilgi
    assert c.post(f"/api/reklam/ilan/{t['id']}/yayinla", json={"onayToplam": 1050, "onayParaBirimi": "TRY"}).json()["durum"] == "yayinda"
    v = json.loads(giden("/adcreatives")[0]["object_story_spec"])["video_data"]
    assert v["video_id"] == "555777" and v["image_hash"] == "abc123" and v["call_to_action"]["type"] == "WHATSAPP_MESSAGE"


def test_fotograf_videonun_yerine_gecer(c):
    import asyncio
    bagla(c)
    t = taslak(c, kanallar=["facebook"])
    asyncio.run(server.db.reklamlar.update_one({"id": t["id"]}, {"$set": {"video": {"id": "555777", "hesapId": "123456", "sure": 5}}}))
    assert "video" not in gorsel(c, t["id"]).json()
    assert any(m == "DELETE" and "advideos" in y for m, y, _, _ in sahte.istekler)


def test_oneriler():
    def k(i, **e):
        return {"platform": "meta", "id": i, "ad": i, "durum": "yayinda", "acik": True, "paraBirimi": "TRY", "harcama": 100, "gosterim": 1000,
                "kisi": 900, "tiklama": 30, "iletisim": 10, "iletisimAmacli": True, **e}
    def tur(*l):
        return [(o["tur"], o["kampanyaId"]) for o in reklam.oneriler({"kampanyalar": list(l)})]
    assert tur(k("a"), k("b", iletisim=0, harcama=200)) == [("durdur", "b")]
    assert tur(k("a"), k("b", iletisim=0, harcama=20)) == []           # veri az, karar yok
    assert tur(k("a"), k("b", iletisim=0, harcama=900, iletisimAmacli=False)) == []  # site reklami kiyaslanmaz
    assert tur(k("a", gosterim=9000, kisi=9000, tiklama=10)) == [("yenile", "a")]
    assert tur(k("a", durum="sorunlu")) == [("odeme", "a")]


def google_durum(c):
    from urllib.parse import parse_qs, urlparse
    q = parse_qs(urlparse(c.post("/api/reklam/google/baslat", json={"companyId": "c1", "redirect": "http://localhost:8081/ads-intel"}).json()["url"]).query)
    assert q["redirect_uri"] == ["https://www.anindateklif.co/baglan-google.html"] and q["access_type"] == ["offline"]
    return q["state"][0]


def test_google_baglanma(c, monkeypatch):
    """Tek dokunusla baglanma: izin -> donus -> tamamla. Vazgecme ve hata ekranda aciklanir."""
    from urllib.parse import parse_qs, urlparse
    govde = {"access_token": "a", "refresh_token": "r", "expires_in": 3600, "scope": "openid " + reklam.GOOGLE_SCOPE}
    kimlik = {"aud": "g", "iss": "https://accounts.google.com", "exp": 4102444800, "sub": "9", "email": "a@example.com"}
    monkeypatch.setattr(reklam.requests, "post", lambda url, **k: sahte.Cevap({**govde, "id_token": server.jwt.encode(kimlik, "x" * 32, algorithm="HS256")}))

    def don(**q):
        return c.get("/api/reklam/google/donus", params=q).headers["location"]
    assert don(state=google_durum(c), error="access_denied").endswith("reklam_hata=iptal")
    assert don(state="bozuk", code="x").endswith("reklam_hata=sure")
    meta = parse_qs(urlparse(c.post("/api/reklam/meta/baslat", json={"companyId": "c1", "redirect": "http://localhost:8081/ads-intel"}).json()["url"]).query)
    assert meta["redirect_uri"] == ["https://www.anindateklif.co/baglan-meta.html"]
    assert don(state=meta["state"][0], code="x").endswith("reklam_hata=sure")  # Meta durumu Google'da gecmez
    kod = parse_qs(urlparse(don(state=google_durum(c), code="x")).query)["reklam_kod"][0]
    assert c.post("/api/reklam/baglan/tamamla", json={"companyId": "c1", "kod": kod}).json() == {"platform": "google"}
    assert c.get("/api/reklam/durum/c1").json()["google"]["bagli"] is True
    kimlik["aud"] = "baskasi"
    assert don(state=google_durum(c), code="x").endswith("reklam_hata=baglanti")
    kimlik["aud"], govde["scope"] = "g", "openid"
    assert don(state=google_durum(c), code="x").endswith("reklam_hata=izin")


def test_google_aciklamasi_yarim_cumle_birakmaz():
    uzun = "Antalya'da bioklimatik pergola çözümleri. Ürünlerimizi incelemek için web sitemizi ziyaret edebilirsiniz."
    r = reklam.plan_temizle({"googleAciklamalar": [uzun, "Keşif ücretsiz. Hemen arayın."]})
    assert r["googleAciklamalar"] == ["Antalya'da bioklimatik pergola çözümleri.", "Keşif ücretsiz. Hemen arayın."]
    tek = "a" * 20 + " " + "kelime " * 20
    r = reklam.plan_temizle({"googleAciklamalar": [tek, "Kısa."]})["googleAciklamalar"]
    assert len(r) == 2 and all(0 < len(x) <= 90 for x in r)
