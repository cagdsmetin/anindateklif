"""Havale/EFT ile modül: talep, yönetici onayı, sınırlar. Gerçek server.py, sahte Mongo."""
import asyncio

import pytest

pytest.importorskip("mongomock_motor")
from test_moduller import S, U, acik, firma, istek, kac_gun, kod, sonra  # noqa: E402,F401
from fastapi import HTTPException  # noqa: E402

IBAN = "TR330006100519786457841326"  # herkese açık örnek IBAN
ADMIN = {"user_id": "adm", "email": "yonetici@example.com"}


@pytest.fixture(autouse=True)
def ortam(monkeypatch):
    monkeypatch.setattr(S, "ADMIN_EMAILS", {ADMIN["email"]})
    monkeypatch.setattr(S, "MODUL_SATIS", False)  # kart satışı kapalıyken de çalışır
    monkeypatch.setattr(S, "_bg", lambda c: BG.append(c))
    BG.clear()
    MAIL.clear()

    async def mail(konu, govde):
        MAIL.append((konu, govde))
        return True
    monkeypatch.setattr(S, "_send_admin_email", mail)


BG, MAIL = [], []


def uc(yol, metod):
    return next(r.endpoint for r in S.api_router.routes if r.path.endswith(yol) and metod in r.methods)


async def karar(k, islem, neden=""):
    from admin_panel import HavaleKararIn
    return await uc("/admin/havale/{kod}", "POST")(k, HavaleKararIn(islem=islem, neden=neden), ADMIN)


async def hesap(*ek, iban="tr33 0006 1005 1978 6457 8413 26", unvan="Örnek A.Ş.", aktif=True):
    """ek: (para, iban, swift)"""
    from admin_panel import HavaleHesapIn
    liste = [("TRY", iban, "")] + list(ek)
    return await uc("/admin/havale", "PUT")(HavaleHesapIn(unvan=unvan, aktif=aktif, hesaplar=[
        {"para": p, "iban": i, "swift": w, "banka": "Banka"} for p, i, w in liste]), ADMIN)


async def bosalt():
    while BG:
        await BG.pop(0)


def calistir(fn, ac=True):
    async def _():
        for k in await S.db.list_collection_names():
            await S.db[k].delete_many({})
        await S.db.subscription_payments.create_index("acik_talep", unique=True, sparse=True)
        await S.db.user_notifications.create_index("key", unique=True)
        await S.db.users.insert_many([dict(U), dict(ADMIN)])
        await S.db.companies.insert_one({"id": "c1", "userId": "u1", "sirketAdi": "A <b>"})
        if ac:
            await hesap()
        await fn()
        for c in BG:
            c.close()
    asyncio.run(_())


def talep(**k):
    return S.modul_havale(istek(k.pop("moduller", ["tasarim3d"]), k.pop("fiyat", 1490), k.pop("donem", "yillik")), k.pop("user", U))


def test_talep_kendiliginden_acmaz_onay_bir_kez_acar():
    async def t():
        r = await talep()
        assert r["hesaplar"][0]["iban"] == IBAN and r["tutar"] == 1490 and r["kod"].startswith("AT") and "token" not in r
        assert not (await firma()).get("tasarim3dBitis")
        await bosalt()
        n = await S.db.user_notifications.find_one({"userId": "adm"})
        assert r["kod"] in n["mesaj"] and len(MAIL) == 1 and "<b>" not in MAIL[0][1]
        d = await uc("/admin/havale", "GET")(ADMIN)
        assert [x["kod"] for x in d["talepler"]] == [r["kod"]]
        await karar(r["kod"], "onayla")
        assert kac_gun((await firma())["tasarim3dBitis"]) == 365
        assert await kod(karar(r["kod"], "onayla")) == 409
        assert await kod(karar(r["kod"], "reddet")) == 409
        assert kac_gun((await firma())["tasarim3dBitis"]) == 365
        o = await S.db.subscription_payments.find_one({"havale_kodu": r["kod"]})
        assert o["status"] == "paid" and o["onaylayan"] == ADMIN["email"] and "acik_talep" not in o
        assert (await S.modul_durum("c1", U))["havale_talebi"] is None
        await bosalt()
        assert (await S.db.user_notifications.find_one({"userId": "u1"}))["kind"] == "abonelik"  # iOS'ta gizli tür
        await talep()  # yenileme talebi açılabilir
    calistir(t)


def test_yarida_kalan_onay_iki_kez_sure_eklemez(monkeypatch):
    async def t():
        r = await talep(fiyat=149, donem="aylik")
        asil = S._modul_odemesini_isle

        async def patlar(p, i):
            await S._modul_haklarini_uzat(p["user_id"], p["company_id"], p["sepet"], 30, p["token"], "monthly")
            raise RuntimeError("koptu")
        monkeypatch.setattr(S, "_modul_odemesini_isle", patlar)
        with pytest.raises(RuntimeError):
            await karar(r["kod"], "onayla")
        monkeypatch.setattr(S, "_modul_odemesini_isle", asil)
        assert await kod(S.modul_havale_iptal("c1", U)) == 409
        await karar(r["kod"], "onayla")
        assert kac_gun((await firma())["tasarim3dBitis"]) == 30
    calistir(t)


def test_tek_acik_talep_iptal_ret_ve_gunluk_sinir():
    async def t():
        r = await talep()
        assert await kod(talep()) == 409
        await S.modul_havale_iptal("c1", U)
        assert await kod(karar(r["kod"], "onayla")) == 409  # iptal edilen onaylanamaz
        r = await talep(moduller=["teklif"], fiyat=990)
        await karar(r["kod"], "reddet", "Para gelmedi")
        assert not S._is_subscription_active(await S.db.users.find_one({"user_id": "u1"}))
        for _ in range(3):
            await talep()
            await S.modul_havale_iptal("c1", U)
        assert await kod(talep()) == 429
    calistir(t)


def test_ayni_anda_iki_talep_tek_kayit():
    async def t():
        s = await asyncio.gather(talep(), talep(), return_exceptions=True)
        assert await S.db.subscription_payments.count_documents({"status": S.HAVALE_BEKLIYOR}) == 1
        assert sum(isinstance(x, HTTPException) for x in s) == 1
    calistir(t)


def test_sinirlar(monkeypatch):
    async def t():
        assert await kod(talep(fiyat=1)) == 409
        assert await kod(talep(moduller=["kasa"], fiyat=490)) == 400  # şu an herkese açık
        assert await kod(talep(user={**U, "is_staff": True})) == 403
        assert await kod(talep(user={**U, "user_id": "u2"})) == 404
        x = S._ios_app_request.set(True)
        assert await kod(talep()) == 403
        S._ios_app_request.reset(x)
        monkeypatch.setattr(S, "MODUL_SATIS", True)
        r = await talep(moduller=["teklif", "kasa"], fiyat=1290)
        await karar(r["kod"], "onayla")
        assert kac_gun((await firma())["kasaBitis"]) == 365
        assert S._is_subscription_active(await S.db.users.find_one({"user_id": "u1"}))
    calistir(t)


def test_hesap_yokken_kapali_ve_iban_denetimi():
    async def t():
        assert (await S.modul_durum("c1", U))["havale_acik"] is False
        assert await kod(talep()) == 503
        assert await kod(hesap(iban="TR330006100519786457841327")) == 422
        assert await kod(hesap(unvan=" ")) == 422
        await hesap(aktif=False)
        assert await kod(talep()) == 503
        await hesap()
        assert (await S.modul_durum("c1", U))["havale_acik"] is True
        assert IBAN not in str(await S.db.admin_audit.find({}).to_list(None))
    calistir(t, ac=False)


def test_uclar_yalniz_yoneticiye():
    for y, m in (("/admin/havale", "GET"), ("/admin/havale", "PUT"), ("/admin/havale/{kod}", "POST")):
        r = next(r for r in S.api_router.routes if r.path.endswith(y) and m in r.methods)
        assert any(d.call.__name__ == "admin_user" for d in r.dependant.dependencies)


EUR, USD = "TR060006100519786457841327", "TR760006100519786457841328"  # uydurma, kontrol haneleri tutar
DE = {**U, "language": "de", "country": "DE"}


def abone(user=DE, fiyat=400, para="EUR"):
    return S.abone_havale(S.AboneHavaleRequest(buyer_identity_number="DE12345", billing_address="Str. 1", billing_city="Berlin",
                                               beklenen_fiyat=fiyat, para=para), user)


def test_yurt_disi_abonelik_kendi_hesabina():
    async def t():
        assert (await S.abone_havale_durum(DE))["acik"] is False  # euro hesabı yok
        await hesap(("EUR", EUR, ""), ("USD", USD, ""))
        assert (await S.abone_havale_durum(DE))["acik"] is False and await kod(abone()) == 503  # SWIFT yok
        await hesap(("EUR", EUR, "abcdtrisxxx"), ("USD", USD, "ABCDTRIS"))
        await S.db.users.update_one({"user_id": "u1"}, {"$set": {"language": "de", "country": "DE"}})
        assert (await S.abone_havale_durum({**DE, "language": "en"}))["para"] == "USD"
        assert await kod(abone(fiyat=399)) == 409 and await kod(abone(para="USD")) == 409
        assert await kod(abone(user=U, fiyat=990, para="TRY")) == 503  # Türkiye bu yoldan almaz
        assert await kod(abone(user={**DE, "is_staff": True})) == 403
        r = await abone()
        assert (r["hesaplar"], r["para"], r["tutar"]) == ([{"iban": EUR, "swift": "ABCDTRISXXX", "banka": "Banka"}], "EUR", 400)
        assert await kod(abone()) == 409
        d = (await uc("/admin/havale", "GET")(ADMIN))["talepler"][0]
        assert d["para"] == "EUR" and d["firma"] == "A <b>"
        await karar(r["kod"], "onayla")
        u = await S.db.users.find_one({"user_id": "u1"})
        assert kac_gun(u["subscription_expires_at"]) == 365 and u["subscription_plan"] == "yearly"
        assert await kod(karar(r["kod"], "onayla")) == 409
        await bosalt()
        assert (await S.db.user_notifications.find_one({"userId": "u1"}))["baslik"] == "Ihr Abonnement ist aktiv"
        r = await abone(user={**DE, "language": "en"}, para="USD")
        assert [h["iban"] for h in r["hesaplar"]] == [USD]
        await S.abone_havale_iptal(DE)
        x = S._ios_app_request.set(True)
        assert await kod(abone()) == 403
        S._ios_app_request.reset(x)
    calistir(t)


def test_birden_cok_banka_ve_eski_kayit():
    async def t():
        assert await kod(hesap(("EUR", IBAN, ""))) == 422  # aynı IBAN iki kez
        assert await kod(hesap(("EUR", EUR, "X1"))) == 422
        # ilk sürümün tek hesaplı kaydı çalışmaya devam eder
        await S.db.app_settings.replace_one({"_id": "havale"}, {"_id": "havale", "iban": IBAN, "unvan": "Örnek", "banka": "B", "aktif": True})
        d = await uc("/admin/havale", "GET")(ADMIN)
        assert d["hesap"]["hesaplar"] == [{"para": "TRY", "iban": IBAN, "banka": "B", "swift": ""}]
        assert (await talep())["hesaplar"][0]["iban"] == IBAN
        await S.db.subscription_payments.update_one({}, {"$set": {"havale_hesabi": {"iban": IBAN, "unvan": "Örnek", "banka": "B"}}})
        assert (await S.modul_durum("c1", U))["havale_talebi"]["hesaplar"][0]["banka"] == "B"
        await S.modul_havale_iptal("c1", U)
        await hesap(("TRY", EUR, ""), ("USD", USD, ""))
        assert [h["iban"] for h in (await talep())["hesaplar"]] == [IBAN, EUR]
        assert (await S.modul_durum("c1", DE))["havale_acik"] is False
    calistir(t)
