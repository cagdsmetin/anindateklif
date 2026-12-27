"""Zip perde bayisi hediyesi: 1 ay Pro + 1 ay 3B Tasarım, kod ve hesap başına bir kez.
Çalıştırma: python -m pytest tests/test_bayi_hediye.py -n0 (mongomock-motor gerekir)."""
import asyncio
import os
import sys
from datetime import datetime, timedelta, timezone

import pytest

mm = pytest.importorskip("mongomock_motor")
os.environ.update(MONGO_URL="mongodb://localhost", DB_NAME="bayi_test", JWT_SECRET="test-only-secret-0123456789abcdef0123456789")
import motor.motor_asyncio as _m  # noqa: E402

_m.AsyncIOMotorClient = mm.AsyncMongoMockClient
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import server as S  # noqa: E402
from fastapi import HTTPException  # noqa: E402

K1, K2 = "ZBAAAAAAAAAA", "ZBBBBBBBBBBB"
_n = iter(range(10_000))


def calistir(f, monkeypatch, gecerli=(K1, K2), hata=None):
    class Yanit:
        def __init__(self, kod): self.kod = kod
        def raise_for_status(self): pass
        def json(self): return {"gecerli": self.kod in gecerli}

    def get(url, params, timeout):
        assert url == S.BAYI_HEDIYE_KONTROL and timeout
        if hata: raise hata
        return Yanit(params["kod"])
    monkeypatch.setattr(S.requests, "get", get)

    async def _():
        for k in ("users", "companies", "promo_redemptions", "promo_codes", "promo_campaigns"):
            await S.db[k].delete_many({})
        await f()
    asyncio.run(_())


async def uye(uid=None, **ek):
    u = {"user_id": uid or f"u{next(_n)}", "email": "a@example.com", **ek}
    await S.db.users.insert_one(dict(u))
    return u


async def oku(u): return await S.db.users.find_one({"user_id": u["user_id"]}, {"_id": 0})
def gun(iso): return round((datetime.fromisoformat(iso) - datetime.now(timezone.utc)).total_seconds() / 86400)
def kullan(u, kod): return S.redeem_promo_code(S.PromoRedeemRequest(code=kod), u)


async def reddedilir(co, kod):
    with pytest.raises(HTTPException) as e:
        await co
    assert e.value.status_code == kod


def test_firmasi_olan_uye(monkeypatch):
    async def _():
        u = await uye()
        await S.db.companies.insert_one({"id": "c1", "userId": u["user_id"], "sirketAdi": "A", "createdAt": "2026-01-01"})
        await S.db.companies.insert_one({"id": "c2", "userId": u["user_id"], "sirketAdi": "B", "createdAt": "2026-02-01"})
        assert (await kullan(u, K1.lower()))["tasarim3d"] is True
        d = await oku(u)
        assert gun(d["subscription_expires_at"]) == 30 and d["subscription_plan"] == "promo" and "hediye3b" not in d
        c1, c2 = [await S.db.companies.find_one({"id": i}, {"_id": 0}) for i in ("c1", "c2")]
        assert gun(c1["tasarim3dBitis"]) == 30 and S.ek3b_acik(c1) and not S.ek3b_acik(c2)
        await reddedilir(kullan(u, K1), 400)
        await reddedilir(kullan(await oku(u), K2), 400)  # aynı hesap ikinci bayi kodunu alamaz
        assert gun((await oku(u))["subscription_expires_at"]) == 30
        v = await uye()
        await reddedilir(kullan(v, K1), 400)  # kod başkasına geçmez
        assert "subscription_expires_at" not in await oku(v)
        await kullan(v, K2)  # reddedilen ikinci kod yanmamış olmalı
    calistir(_, monkeypatch)


def test_yeni_uye_ilk_firmada_3b_alir(monkeypatch):
    async def _():
        u = await uye()
        assert await S._redeem_kayitta(u, K1) is True
        assert (await oku(u))["hediye3b"] is True
        ilk = await S.create_company(S.CompanyCreate(sirketAdi="A"), u)
        assert ilk.tasarim3dPaketi and gun(ilk.tasarim3dBitis) == 30
        ikinci = await S.create_company(S.CompanyCreate(sirketAdi="B"), u)
        assert not ikinci.tasarim3dBitis and "hediye3b" not in await oku(u)
        assert [S.ek3b_acik(c) for c in await S.db.companies.find({"userId": u["user_id"]}).to_list(9)] == [True, False]
    calistir(_, monkeypatch)


def test_suren_haklarin_ustune_eklenir(monkeypatch):
    async def _():
        b = (datetime.now(timezone.utc) + timedelta(days=100)).isoformat()
        u = await uye(subscription_status="active", subscription_expires_at=b, subscription_plan=next(iter(S.SUBSCRIPTION_PLANS)))
        await S.db.companies.insert_one({"id": "c1", "userId": u["user_id"], "sirketAdi": "A", "tasarim3dBitis": b})
        await kullan(u, K1)
        d = await oku(u)
        assert gun(d["subscription_expires_at"]) == 130 and d["subscription_plan"] != "promo"
        assert gun((await S.db.companies.find_one({"id": "c1"}))["tasarim3dBitis"]) == 130
    calistir(_, monkeypatch)


def test_gecersiz_kod_ve_ulasilamayan_magaza(monkeypatch):
    async def gecersiz():
        u = await uye()
        await reddedilir(kullan(u, "ZBCCCCCCCCCC"), 404)
        await reddedilir(kullan({**u, "is_staff": True}, K1), 403)
        assert await S._redeem_kayitta(u, "ZBCCCCCCCCCC") is False and await S._redeem_kayitta(u, "") is False
        assert await S.db.promo_redemptions.count_documents({}) == 0
    calistir(gecersiz, monkeypatch)

    async def kapali():
        u = await uye()
        await reddedilir(kullan(u, K1), 503)
        assert await S._redeem_kayitta(u, K1) is False  # kayıt yine tamamlanır
        assert await S.db.promo_redemptions.count_documents({}) == 0 and "subscription_plan" not in await oku(u)
    calistir(kapali, monkeypatch, hata=S.requests.exceptions.ConnectTimeout())


def test_instagram_kampanyasi_degismedi(monkeypatch):
    async def _():
        await S.db.promo_redemptions.create_index([("code", 1), ("user_id", 1)], unique=True)
        u = await uye()
        assert await S._redeem_kayitta(u, "TEKLIF30") is True
        d = await oku(u)
        assert gun(d["subscription_expires_at"]) == 30 and "hediye3b" not in d
        await reddedilir(kullan(u, "TEKLIF30"), 400)
    calistir(_, monkeypatch)
