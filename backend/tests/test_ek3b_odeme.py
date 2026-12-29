"""3B Tasarım eki satın alma: fiyat, ilk 20 firma, tek sefer işleme, süre.
Çalıştırma: python -m pytest tests/test_ek3b_odeme.py -n0 (mongomock-motor gerekir)."""
import asyncio
import io
import json
import os
import sys
import types
from datetime import datetime, timedelta, timezone

import pytest

mm = pytest.importorskip("mongomock_motor")
os.environ.update(MONGO_URL="mongodb://localhost", DB_NAME="ek3b_test", JWT_SECRET="test-only-secret-0123456789abcdef0123456789")
import motor.motor_asyncio as _m  # noqa: E402

_m.AsyncIOMotorClient = mm.AsyncMongoMockClient
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import server as S  # noqa: E402
from fastapi import HTTPException  # noqa: E402

U = {"user_id": "u1", "email": "a@example.com", "name": "Ali Veli"}
ISTEK, SONUC = [], {}


@pytest.fixture(autouse=True)
def iyzico(monkeypatch):
    ISTEK.clear(); SONUC.clear(); SONUC.update(status="success", paymentStatus="SUCCESS", paymentId="p1")

    class Baslat:
        def create(self, req, _):
            ISTEK.append(req)
            return io.StringIO(json.dumps({"status": "success", "token": f"t{len(ISTEK)}", "paymentPageUrl": "https://odeme.test"}))

    class Oku:
        def retrieve(self, req, _):
            return io.StringIO(json.dumps(SONUC))
    monkeypatch.setitem(sys.modules, "iyzipay", types.SimpleNamespace(CheckoutFormInitialize=Baslat, CheckoutForm=Oku))
    monkeypatch.setattr(S, "EK3B_ILK_ADET", 20); monkeypatch.setattr(S, "IYZICO_API_KEY", "x"); monkeypatch.setattr(S, "IYZICO_SECRET_KEY", "x")
    monkeypatch.setattr(S, "IYZICO_BASE_URL", "https://api.iyzipay.com")


async def _sifirla(**firma):
    for k in ("companies", "subscription_payments", "users"):
        await S.db[k].delete_many({})
    await S.db.users.insert_one({"user_id": "u1"})
    await S.db.companies.insert_one({"id": "c1", "userId": "u1", "sirketAdi": "A", **firma})


def _istek(fiyat, cid="c1"):
    return S.Ek3bCheckoutRequest(company_id=cid, beklenen_fiyat=fiyat, buyer_identity_number="11111111111", billing_address="x", billing_city="y")


async def _firma():
    return await S.db.companies.find_one({"id": "c1"}, {"_id": 0})


def test_satin_alma_bir_kez_islenir_ve_sure_uzar():
    async def _():
        await _sifirla()
        d = await S.ek3b_durum("c1", U)
        assert (d["fiyat"], d["kalan_indirim"], d["acik"], d["odeme_acik"]) == (1450.0, 20, False, True)
        await S.ek3b_checkout(_istek(1450), U)
        assert ISTEK[0]["price"] == "1450.00" and ISTEK[0]["currency"] == "TRY"
        assert not S.ek3b_acik(await _firma())  # ödeme bitmeden açılmaz
        r = await S.subscription_callback("t1")
        assert "status=success&ek=3b" in r.headers["location"]
        ilk = await _firma()
        assert S._company_out(ilk, U).tasarim3dPaketi
        assert 364 <= (datetime.fromisoformat(ilk["tasarim3dBitis"]) - datetime.now(timezone.utc)).days <= 365
        await S.subscription_callback("t1")
        assert (await _firma())["tasarim3dBitis"] == ilk["tasarim3dBitis"]
        SONUC["status"] = "failure"  # sonradan gelen hatalı bildirim ödenmiş kaydı bozmaz
        await S.subscription_callback("t1")
        assert (await S.db.subscription_payments.find_one({"token": "t1"}))["status"] == "paid"
        SONUC["status"] = "success"
        # ikinci yıl: normal fiyat, kalan sürenin üstüne eklenir; genel abonelik değişmez
        assert (await S.ek3b_durum("c1", U))["fiyat"] == 1490.0
        with pytest.raises(HTTPException) as e:
            await S.ek3b_checkout(_istek(1450), U)
        assert e.value.status_code == 409
        await S.ek3b_checkout(_istek(1490), U)
        await S.subscription_callback("t2")
        assert (datetime.fromisoformat((await _firma())["tasarim3dBitis"]) - datetime.now(timezone.utc)).days >= 729
        assert "subscription_expires_at" not in await S.db.users.find_one({"user_id": "u1"})
    asyncio.run(_())


def test_basarisiz_odeme_acmaz():
    async def _():
        await _sifirla()
        await S.ek3b_checkout(_istek(1450), U)
        SONUC["paymentStatus"] = "FAILURE"
        assert "status=failed" in (await S.subscription_callback("t1")).headers["location"]
        assert not S.ek3b_acik(await _firma()) and (await S.ek3b_durum("c1", U))["kalan_indirim"] == 20
    asyncio.run(_())


def test_ilk_20_firmadan_sonra_normal_fiyat():
    async def _():
        await _sifirla()
        await S.db.subscription_payments.insert_many(
            [{"plan": S.EK3B_PLAN, "status": "paid", "sandbox": False, "company_id": f"x{i}"} for i in range(19)]
            + [{"plan": S.EK3B_PLAN, "status": "paid", "sandbox": True, "company_id": "deneme"}])
        assert await S._ek3b_fiyat("c1") == (1450.0, 1)
        await S.db.subscription_payments.insert_one({"plan": S.EK3B_PLAN, "status": "paid", "sandbox": False, "company_id": "x19"})
        assert await S._ek3b_fiyat("c1") == (1490.0, 0)
    asyncio.run(_())


def test_kapali_durumlar(monkeypatch):
    async def _():
        await _sifirla()
        async def kod(istek, u=U):
            with pytest.raises(HTTPException) as e:
                await S.ek3b_checkout(istek, u)
            return e.value.status_code
        assert await kod(_istek(1450), {**U, "is_staff": True}) == 403
        assert await kod(_istek(1450), {**U, "user_id": "baskasi"}) == 404
        t = S._ios_app_request.set(True)
        assert await kod(_istek(1450)) == 403
        S._ios_app_request.reset(t)
        monkeypatch.setattr(S, "IYZICO_BASE_URL", "https://sandbox-api.iyzipay.com")
        assert await kod(_istek(1450)) == 503 and not (await S.ek3b_durum("c1", U))["odeme_acik"]
        assert not ISTEK
        gecmis = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
        assert not S.ek3b_acik({"tasarim3dBitis": gecmis}) and S.ek3b_acik({"tasarim3dPaketi": True})
        assert "tasarim3dBitis" not in S.CompanyCreate.model_fields
    asyncio.run(_())
