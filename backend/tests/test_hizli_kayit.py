"""Hızlı kayıt (Kasa + Alacak/Verecek tek giriş): gerçek server.py, bellek içi sahte Mongo.
Çalıştırma: python -m pytest tests/test_hizli_kayit.py -n0 (mongomock-motor gerekir)."""
import asyncio
import os
import sys

import pytest

mm = pytest.importorskip("mongomock_motor")
os.environ.update(MONGO_URL="mongodb://localhost", DB_NAME="hizli_test", JWT_SECRET="test-only-secret-0123456789abcdef0123456789")
import motor.motor_asyncio as _m  # noqa: E402

_m.AsyncIOMotorClient = mm.AsyncMongoMockClient
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import server as S  # noqa: E402
from fastapi import HTTPException  # noqa: E402

PATRON = {"user_id": "u1"}
PERSONEL = {"user_id": "u1", "is_staff": True, "staff_role": "staff", "actual_user_id": "p1"}
_n = iter(range(10_000))


def calistir(coro_fn):
    async def _():
        for k in ("kasa", "tahsilat", "tedarikciler", "tedarikci_hareket", "customers", "companies", "hizli_kayit", "kasa_recurring", "quotes"):
            await S.db[k].delete_many({})
        await S.db.companies.insert_one({"id": "c1", "userId": "u1", "sirketAdi": "A"})
        await coro_fn()
    asyncio.run(_())


def kayit(islem, tutar=1000, user=PATRON, **k):
    k.setdefault("istekId", f"istek-{next(_n):08d}")
    return S.create_hizli_kayit(S.HizliKayitCreate(companyId="c1", islem=islem, tutar=tutar, tarih="2026-12-20", **k), user)


async def tum(k):
    return await S.db[k].find({}, {"_id": 0}).to_list(100)


async def hata(coro):
    with pytest.raises(HTTPException) as e:
        await coro
    return e.value.status_code


def test_kisisiz_para_yalniz_kasaya():
    async def t():
        await kayit("aldim")
        await kayit("verdim", kategori="Kira", hesap="Ziraat")
        a, b = await tum("kasa")
        assert (a["tur"], b["tur"], b["kategori"], b["hesap"]) == ("gelir", "gider", "Kira", "Ziraat")
        assert not await tum("tahsilat") and not await tum("tedarikciler")
    calistir(t)


def test_alacak_sonra_tahsilat_ayni_kisi():
    async def t():
        await S.db.customers.insert_one({"id": "m1", "userId": "u1", "companyId": "c1", "firma": "İnci Işık", "telefon": "0532"})
        await kayit("alacak", 5000, kisi="inci ışık", vadeTarihi="2027-01-10")
        r = await kayit("aldim", 2000, kisi="İNCİ IŞIK", hesap="POS", yontem="Kart")
        borc, tah = await tum("tahsilat")
        assert borc["customerId"] == tah["customerId"] == "m1" and tah["musteriAdi"] == "İnci Işık" and borc["vadeTarihi"] == "2027-01-10"
        (k,) = await tum("kasa")
        assert (k["id"], k["tur"], k["tutar"], k["hesap"], k["yontem"], k["tahsilatId"]) == (r["kasaId"], "gelir", 2000, "POS", "Kart", tah["id"])
    calistir(t)


def test_verecek_ve_odeme():
    async def t():
        await kayit("verecek", 8000, kisi="Demirci Ali")
        await kayit("verdim", 3000, kisi="demirci ali")
        assert len(await tum("tedarikciler")) == 1
        assert sorted((h["tur"], h["tutar"]) for h in await tum("tedarikci_hareket")) == [("alis", 8000), ("odeme", 3000)]
        (k,) = await tum("kasa")
        assert (k["tur"], k["tutar"]) == ("gider", 3000)
    calistir(t)


def test_ters_yonler_ayni_defterde_kalir():
    async def t():
        await kayit("alacak", 100, kisi="Ahmet")
        await kayit("verdim", 40, kisi="Ahmet")  # müşteriye para verdik: bize borcu artar
        assert not await tum("tedarikciler")
        assert [x["tur"] for x in await tum("tahsilat")] == ["borc", "borc"]
        await kayit("verecek", 100, kisi="Cam AŞ")
        await kayit("aldim", 30, kisi="Cam AŞ")  # tedarikçi para verdi: borcumuz artar
        assert [x["tur"] for x in await tum("tedarikci_hareket")] == ["alis", "alis"]
        assert sorted((k["tur"], k["tutar"]) for k in await tum("kasa")) == [("gelir", 30), ("gider", 40)]
        for k in await tum("kasa"):  # kasadan silmek cari ayağını da siler
            await S.delete_kasa_entry(k["id"], PATRON)
        assert len(await tum("tahsilat")) == len(await tum("tedarikci_hareket")) == 1 and not await tum("kasa")
    calistir(t)


def test_dovizli_borca_tl_odeme():
    async def t():
        await kayit("alacak", 100, kisi="Veli", paraBirimi="USD", kurTRY=40)
        await kayit("aldim", 2000, kisi="Veli", cariTutar=50, cariParaBirimi="USD", cariKurTRY=40)
        tah = [x for x in await tum("tahsilat") if x["tur"] == "tahsilat"][0]
        (k,) = await tum("kasa")
        assert (tah["tutar"], tah["paraBirimi"], k["tutar"], k["paraBirimi"]) == (50, "USD", 2000, "TRY")
    calistir(t)


def test_ayni_istek_iki_kez_yazilmaz():
    async def t():
        a = await kayit("aldim", kisi="Ahmet", istekId="sabit-istek-1")
        b = await kayit("aldim", kisi="Ahmet", istekId="sabit-istek-1")
        assert b["tekrar"] and a["id"] == b["id"]
        assert len(await tum("kasa")) == len(await tum("tahsilat")) == 1
    calistir(t)


def test_gecersizler_ve_yeniden_deneme():
    async def t():
        for k in (dict(tutar=0), dict(tutar=float("nan")), dict(tutar=-5), dict(paraBirimi="GBP"), dict(vadeTarihi="2026-2-30")):
            assert await hata(kayit("aldim", **k)) == 422
        assert await hata(kayit("alacak")) == 422  # kişisiz alacak olmaz
        assert await hata(kayit("bagis")) == 422
        assert await hata(kayit("alacak", istekId="duzelt-istek")) == 422
        await kayit("alacak", kisi="Ahmet", istekId="duzelt-istek")
        assert len(await tum("tahsilat")) == 1
    calistir(t)


def test_ayni_adli_iki_musteri_sorulur():
    async def t():
        for i in ("m1", "m2"):
            await S.db.customers.insert_one({"id": i, "userId": "u1", "companyId": "c1", "firma": "Ahmet"})
        assert await hata(kayit("aldim", kisi="Ahmet")) == 409
        await kayit("aldim", kisi="Ahmet", customerId="m2")
        assert (await tum("tahsilat"))[0]["customerId"] == "m2"
    calistir(t)


def test_cariye_islemeden_ve_personel():
    async def t():
        await kayit("verdim", kisi="Ahmet", kategori="Maaş", cariyeIsle=False)
        await kayit("verdim", kisi="Ahmet", user=PERSONEL)
        assert not await tum("tedarikciler") and not await tum("tahsilat")
        assert all(k["musteriAdi"] == "Ahmet" for k in await tum("kasa"))
        assert await hata(kayit("verecek", kisi="Ahmet", user=PERSONEL)) == 403
        await kayit("alacak", kisi="Ayşe", user=PERSONEL)
        assert (await tum("tahsilat"))[0]["personelId"]
    calistir(t)


def test_baska_firmanin_kaydina_ulasilmaz():
    async def t():
        await S.db.tedarikciler.insert_one({"id": "t9", "userId": "baska", "companyId": "c9", "firma": "X"})
        assert await hata(kayit("verdim", kisi="X", tedarikciId="t9")) == 404
        assert await hata(S.create_hizli_kayit(S.HizliKayitCreate(companyId="c1", istekId="yabanci-1", islem="aldim", tutar=1, tarih="2026-12-20"), {"user_id": "baska"})) in (403, 404)
    calistir(t)


def test_silinen_tekrarlayan_kayit_geri_gelmez():
    async def t():
        bugun = S._istanbul_today()
        await S.create_kasa_recurring(S.KasaRecurringCreate(companyId="c1", tur="gider", kategori="Kira", tutar=10, gun=1, baslangic=bugun.replace(day=1).isoformat()), PATRON)
        (k,) = await S.list_kasa("c1", PATRON)
        await S.delete_kasa_entry(k.id, PATRON)
        assert await S.list_kasa("c1", PATRON) == []
    calistir(t)


def test_ayni_istek_farkli_icerik_sessizce_yutulmaz():
    async def t():
        await kayit("aldim", 500, kisi="Veli", istekId="ayni-istek", kurTRY=1)
        assert (await kayit("aldim", 500, kisi="Veli", istekId="ayni-istek", kurTRY=2))["tekrar"]
        assert await hata(kayit("aldim", 800, kisi="Ali", istekId="ayni-istek")) == 409
        assert [k["tutar"] for k in await tum("kasa")] == [500]
    calistir(t)


def test_adas_musteriler_karismaz():
    async def t():
        for i in ("m1", "m2"):
            await S.db.customers.insert_one({"id": i, "userId": "u1", "companyId": "c1", "firma": "Ahmet", "telefon": ""})
        await kayit("alacak", kisi="Ahmet", customerId="m1")
        assert await hata(kayit("aldim", kisi="Ahmet")) == 409
        await kayit("verecek", kisi="Ahmet", customerId="m1")
        await kayit("verecek", kisi="Ahmet", customerId="m2")
        await kayit("verdim", kisi="Ahmet", customerId="m2")
        ted = {d["id"]: d["customerId"] for d in await tum("tedarikciler")}
        assert sorted(ted.values()) == ["m1", "m2"]
        (odeme,) = [h for h in await tum("tedarikci_hareket") if h["tur"] == "odeme"]
        assert ted[odeme["tedarikciId"]] == "m2"
    calistir(t)


def test_idsiz_eski_kayit_ayni_hesapta_kalir():
    async def t():
        for i in ("m1", "m2"):
            await S.db.customers.insert_one({"id": i, "userId": "u1", "companyId": "c1", "firma": "Ahmet", "telefon": ""})
        await S.create_tahsilat_entry(S.TahsilatEntryCreate(companyId="c1", musteriAdi="Ahmet", tur="borc", tutar=10, tarih="2026-12-01"), PATRON)
        await kayit("aldim", kisi="Ahmet")
        assert {x["customerId"] for x in await tum("tahsilat")} == {""}
    calistir(t)
