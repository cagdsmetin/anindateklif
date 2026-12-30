"""Ücretli modüller: kilit, geçiş süresi, sepet fiyatı, ödeme. Gerçek server.py, sahte Mongo."""
import asyncio
import os
import sys
from datetime import timedelta

import pytest

mm = pytest.importorskip("mongomock_motor")
os.environ.update(MONGO_URL="mongodb://localhost", DB_NAME="modul_test", JWT_SECRET="test-only-secret-0123456789abcdef0123456789")
import motor.motor_asyncio as _m  # noqa: E402

_m.AsyncIOMotorClient = mm.AsyncMongoMockClient
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import server as S  # noqa: E402
from fastapi import HTTPException  # noqa: E402

U = {"user_id": "u1", "email": "a@example.com", "name": "A", "language": "tr"}
BAS = S.utc_now()


def sonra(gun):
    return (S.utc_now() + timedelta(days=gun)).isoformat()


def kac_gun(iso):
    return round((S._iso_utc(iso) - S.utc_now()).total_seconds() / 86400)


@pytest.fixture(autouse=True)
def acik(monkeypatch):
    monkeypatch.setattr(S, "MODUL_SATIS", True)
    monkeypatch.setattr(S, "IYZICO_API_KEY", "k")
    monkeypatch.setattr(S, "IYZICO_SECRET_KEY", "s")
    monkeypatch.setattr(S, "IYZICO_BASE_URL", "https://api.iyzipay.com")


def calistir(fn, **firma):
    async def _():
        for k in await S.db.list_collection_names():
            await S.db[k].delete_many({})
        await S.db.users.insert_one(dict(U))
        await S.db.companies.insert_one({"id": "c1", "userId": "u1", "sirketAdi": "A", **firma})
        await fn()
    asyncio.run(_())


async def firma():
    return await S.db.companies.find_one({"id": "c1"}, {"_id": 0})


async def kod(coro):
    with pytest.raises(HTTPException) as e:
        await coro
    return e.value.status_code


def kasa():
    return S.create_kasa_entry(S.KasaEntryCreate(companyId="c1", tur="gelir", kategori="X", tutar=5, tarih="2026-12-28"), U)


def test_kapali_kasa_okunur_ama_yazilmaz():
    async def t():
        await S.db.kasa.insert_one({"id": "k1", "userId": "u1", "companyId": "c1", "tur": "gelir", "kategori": "X", "tutar": 1, "tarih": "2026-01-01"})
        await S.db.kasa_recurring.insert_one({"id": "r1", "userId": "u1", "companyId": "c1", "tur": "gider", "kategori": "Kira", "tutar": 1, "gun": 1, "baslangic": "2026-10-01", "aktif": True})
        assert await kod(kasa()) == 403
        assert len(await S.list_kasa("c1", U)) == 1  # tekrarlayan da üretilmedi
        assert await kod(S.patch_kasa_recurring("r1", S.KasaRecurringPatch(tutar=9), U)) == 403
        await S.patch_kasa_recurring("r1", S.KasaRecurringPatch(aktif=False), U)
        await S.patch_kasa_recurring("r1", S.KasaRecurringPatch(aktif=False), U)
        await S.delete_kasa_entry("k1", U)
        await S.db.companies.update_one({"id": "c1"}, {"$set": {"kasaBitis": sonra(1)}})
        await kasa()
        await S.patch_kasa_recurring("r1", S.KasaRecurringPatch(aktif=True), U)
        assert len(await S.list_kasa("c1", U)) >= 3
    calistir(t)


def test_satis_kapaliyken_ve_ios_ta_kilit_yok(monkeypatch):
    async def t():
        tok = S._ios_app_request.set(True)
        try:
            await kasa()
            out = S._company_out(await firma(), U)
            assert out.kasaPaketi and out.reklamPaketi and not out.modulSatis
            assert await kod(S.modul_durum("c1", U)) == 403
        finally:
            S._ios_app_request.reset(tok)
        assert S._company_out(await firma(), U).modulSatis and not S._company_out(await firma(), U).kasaPaketi
        monkeypatch.setattr(S, "MODUL_SATIS", False)
        await kasa()
    calistir(t)


def test_gecis_bir_kez_ve_abonelik_bitisine_kadar():
    async def t():
        await S.db.users.update_one({"user_id": "u1"}, {"$set": {"subscription_expires_at": sonra(200)}})
        await S.db.users.insert_one({"user_id": "u2", "email": "b@example.com"})
        await S.db.companies.insert_one({"id": "c2", "userId": "u2", "sirketAdi": "B"})
        await S._modul_gecis()
        c2 = await S.db.companies.find_one({"id": "c2"})
        assert kac_gun((await firma())["kasaBitis"]) == 200 and kac_gun(c2["reklamBitis"]) == 30
        await S.db.companies.update_one({"id": "c2"}, {"$set": {"kasaBitis": "2020"}})
        await S._modul_gecis()
        assert (await S.db.companies.find_one({"id": "c2"}))["kasaBitis"] == "2020"
    calistir(t)


def test_yeni_firma_denemesi_tek_sefer():
    async def t():
        await S.db.companies.delete_many({})
        y = lambda: S.create_company(S.CompanyCreate(sirketAdi="Yeni"), U)  # noqa: E731
        a = await y()
        assert a.kasaPaketi and kac_gun(a.kasaBitis) == 7
        assert not (await y()).kasaPaketi
        await S.db.companies.delete_many({})
        assert not (await y()).kasaPaketi
    calistir(t)


def test_sepet_fiyati():
    f = dict(S.MODUL_YILLIK)
    ay = {k: v / 10 for k, v in f.items()}
    h = S._sepet_tutari
    # onaylı tablo: aylık / yıllık
    for sec, a, y in ((["teklif"], 99, 990), (["kasa"], 49, 490), (["reklam"], 79, 790), (["tasarim3d"], 149, 1490),
                      (["teklif", "kasa"], 129, 1290), (["tasarim3d", "teklif"], 149, 1490), (["tasarim3d", "teklif", "kasa"], 198, 1980), (S.MODUL_SIRA, 277, 2770)):
        assert (h(ay, sec, "aylik"), h(f, sec, "yillik")) == (a, y), sec
    # Modül eklemek hiçbir zaman toplamı düşürmez.
    from itertools import combinations
    for n in range(1, 4):
        for c in combinations(S.MODUL_SIRA, n):
            for m in set(S.MODUL_SIRA) - set(c):
                assert h(f, [*c, m], "yillik") >= h(f, list(c), "yillik")


def test_3b_alan_teklif_icin_odemez():
    async def t():
        await S.db.users.update_one({"user_id": "u1"}, {"$set": {"monthly_quote_period": S._current_period_key(), "monthly_quote_count": 5}})
        dolu = await S.db.users.find_one({"user_id": "u1"}, {"_id": 0})
        assert await kod(S._enforce_and_increment_quota(dolu)) == 402
        await S.db.companies.update_one({"id": "c1"}, {"$set": {"tasarim3dBitis": sonra(5)}})
        await S._enforce_and_increment_quota(dolu)
        d = (await S.modul_durum("c1", U))["moduller"]["teklif"]
        assert d["acik"] and d["dahil"] and not d["alinabilir"]
        assert await kod(S.modul_checkout(istek(["teklif"], 990), U)) == 400
        # süresi yaklaşan eski abonelik için de ödeme çağrısı yok
        st = await S.subscription_status({**dolu, "subscription_plan": "yearly", "subscription_expires_at": sonra(3)})
        assert st.subscription_active and not st.renewal_due_soon and st.subscription_plan is None
        # yurt dışında 3B ayrı ektir: sabit $/€ abonelik TL fiyatına düşmez
        de = {**U, "country": "DE"}
        m = (await S.modul_durum("c1", de))["moduller"]["teklif"]
        assert not await S._teklif_acik(de) and not m["alinabilir"] and "dahil" not in m
        await S.db.companies.update_one({"id": "c1"}, {"$set": {"tasarim3dBitis": sonra(-1), "tasarim3dDenemeBitis": sonra(5)}})
        assert not await S._teklif_acik(U)  # biten paket ve ücretsiz deneme Teklif'i açmaz
    calistir(t)


def test_kalan_teklif_suresi_3b_alinca_yanmaz_iadede_geri_doner():
    async def t():
        bitis = lambda: S.db.users.find_one({"user_id": "u1"})  # noqa: E731
        await S.db.users.update_one({"user_id": "u1"}, {"$set": {"subscription_plan": "yearly", "subscription_expires_at": sonra(100)}})
        for _ in range(2):
            await S._modul_haklarini_uzat("u1", "c1", ["tasarim3d"], 365, "i1", "yearly")
        assert kac_gun((await bitis())["subscription_expires_at"]) == 465 and kac_gun((await firma())["tasarim3dBitis"]) == 365
        await S._modul_haklarini_geri_al("u1", "c1", ["tasarim3d"], 365, "i1")
        assert kac_gun((await bitis())["subscription_expires_at"]) == 100
    calistir(t)


def istek(moduller, fiyat, donem="yillik"):
    return S.ModulCheckoutRequest(company_id="c1", moduller=moduller, donem=donem, beklenen_fiyat=fiyat,
                                  buyer_identity_number="11111111111", billing_address="x", billing_city="y")


def test_odeme_dort_modulu_bir_kez_uzatir(monkeypatch):
    kayit = {}

    async def sahte(user, payload, plan, tutar, para, *a, ek_kayit=None, **k):
        kayit.update(user_id="u1", token="t1", plan=plan, amount=tutar, currency=para, status="pending", sandbox=False, **ek_kayit)
        await S.db.subscription_payments.insert_one(dict(kayit))
        return S.SubscriptionCheckoutResponse(token="t1")
    monkeypatch.setattr(S, "_tek_odeme_baslat", sahte)

    async def t():
        await S.db.companies.update_one({"id": "c1"}, {"$set": {"kasaBitis": sonra(10)}})
        assert await kod(S.modul_checkout(istek(S.MODUL_SIRA, 1), U)) == 409
        d = await S.modul_durum("c1", U)
        assert d["hepsi"] == {"aylik": 277, "yillik": 2770} and d["kalan_indirim_3b"] == 0
        await S.modul_checkout(istek(["tasarim3d", "kasa", "teklif", "reklam"], 2770), U)
        assert kayit["sepet"] == ["tasarim3d", "kasa", "reklam"] and kayit["amount"] == 2770
        for _ in range(2):
            await S._modul_odemesini_isle(kayit, "p1")
        c, u = await firma(), await S.db.users.find_one({"user_id": "u1"})
        assert [kac_gun(x) for x in (c["kasaBitis"], c["reklamBitis"], c["tasarim3dBitis"])] == [375, 365, 365]
        assert await S._teklif_acik(u) and (await S.db.subscription_payments.find_one({}))["status"] == "paid"
    calistir(t)


def test_satin_alma_sinirlari(monkeypatch):
    async def t():
        assert await kod(S.modul_checkout(istek(["kasa"], 490), {**U, "is_staff": True})) == 403
        assert await kod(S.modul_checkout(istek(["kasa"], 490), {**U, "user_id": "u9"})) == 404
        assert await kod(S.modul_checkout(istek(["teklif"], 990), {**U, "auto_renew": True})) == 400
        assert await kod(S.modul_checkout(istek(["teklif"], 990), {**U, "language": "de"})) == 400
        await S.db.companies.update_one({"id": "c1"}, {"$set": {"kasaPaketi": True}})
        assert await kod(S.modul_checkout(istek(["kasa"], 490), U)) == 400
        monkeypatch.setattr(S, "IYZICO_BASE_URL", "https://sandbox-api.iyzipay.com")
        assert await kod(S.modul_checkout(istek(["reklam"], 790), U)) == 503
        assert [p.id for p in (await S.subscription_status(U)).plans] == ["yearly"]
        assert "weekly" in [p.id for p in (await S.subscription_status({**U, "language": "de"})).plans]
    calistir(t)


def test_reklam_kapisi():
    async def t():
        assert await kod(S.create_ad_watchlist_item(S.AdWatchItemCreate(companyId="c1", terim="pergola"), U)) == 403
        assert await kod(S.reklam_mcp_taslak(U, "c1", {})) == 403
        assert await S.list_ad_watchlist("c1", U) == []
    calistir(t)


def test_yurt_disi_kilitlenmez():
    async def t():
        c, de = await firma(), {**U, "country": "DE"}
        assert S.modul_acik(de, c, "kasa") and not S.modul_acik({**U, "country": "TR"}, c, "kasa")
        assert not S._company_out(c, de).modulSatis
    calistir(t)


def test_satis_kapaliyken_3b_ve_teklif_kartla_alinir(monkeypatch):
    """iyzico formu açılır, dönüşte modül açılır; ücretsiz olan Kasa/Reklam satılmaz."""
    import io
    import json
    import types
    istekler = []

    class Baslat:
        def create(self, r, o):
            istekler.append((r, o))
            return io.StringIO(json.dumps({"status": "success", "token": "tk", "paymentPageUrl": "https://ornek.test/ode"}))

    class Sorgu:
        def retrieve(self, r, o):
            return io.StringIO(json.dumps({"status": "success", "paymentStatus": "SUCCESS", "paymentId": "p1"}))
    monkeypatch.setitem(sys.modules, "iyzipay", types.SimpleNamespace(CheckoutFormInitialize=Baslat, CheckoutForm=Sorgu))
    monkeypatch.setattr(S, "MODUL_SATIS", False)

    async def t():
        assert await kod(S.modul_checkout(istek(["kasa"], 490), U)) == 400
        assert await kod(S.modul_checkout(istek(["tasarim3d", "reklam"], 2280), U)) == 400
        assert not istekler
        r = await S.modul_checkout(istek(["tasarim3d"], 1490), U)
        assert r.payment_page_url and istekler[0][0]["paidPrice"] == "1490.00" and istekler[0][1]["base_url"] == "api.iyzipay.com"
        for _ in range(2):
            y = await S.subscription_callback(token="tk")
            assert "status=success" in y.headers["location"]
        assert kac_gun((await firma())["tasarim3dBitis"]) == 365
    calistir(t)


@pytest.mark.parametrize("basliklar,satis_acik,kilitli", [
    ({"x-app-platform": "ios"}, True, False),                    # eski iPhone sürümü: her şey açık
    ({"x-app-platform": "ios", "x-app-iap": "1"}, True, True),   # satın alabilen sürüm: webdeki gibi
    ({"x-app-platform": "ios", "x-app-iap": "1"}, False, False),  # Apple satışı kapalı: kilit yok
])
def test_iphone_kilidi_yalniz_satin_alabilen_surumde(monkeypatch, basliklar, satis_acik, kilitli):
    monkeypatch.setattr(S.apple_odeme, "ACIK", satis_acik)
    monkeypatch.setattr(S.apple_odeme, "APP_ID", 1)

    class Istek:
        headers = basliklar

    async def t():
        async def sonraki(_):
            assert S.modul_acik(U, {"id": "c1"}, "kasa") is (not kilitli)
            assert S._company_out(await firma(), U).modulSatis is kilitli
        await S._mark_ios_app(Istek(), sonraki)
    calistir(t)
