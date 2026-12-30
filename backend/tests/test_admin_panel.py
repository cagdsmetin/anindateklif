"""Yönetim Paneli uçları: gerçek server.py, bellek içi sahte Mongo ile.
Çalıştırma: python -m pytest tests/test_admin_panel.py -n0 (mongomock-motor + httpx gerekir)."""
import asyncio
import os
import sys
from datetime import datetime, timedelta, timezone

import pytest

mm = pytest.importorskip("mongomock_motor")
httpx = pytest.importorskip("httpx")
os.environ.update(MONGO_URL="mongodb://localhost", DB_NAME="admin_test",
                  JWT_SECRET="test-only-secret-0123456789abcdef0123456789", ADMIN_EMAILS="yonetici@example.com")
for k in ("RESEND_API_KEY", "IYZICO_BASE_URL"):
    os.environ.pop(k, None)
import motor.motor_asyncio as _m  # noqa: E402

_m.AsyncIOMotorClient = mm.AsyncMongoMockClient
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import server as S  # noqa: E402

NOW = datetime.now(timezone.utc)
iso = lambda d=0: (NOW + timedelta(days=d)).isoformat()  # noqa: E731
USERS = [
    dict(user_id="adm", email="yonetici@example.com"),
    dict(user_id="adm_staff", email="personel@example.com", staff_owner_user_id="adm", staff_role="admin"),
    dict(user_id="paid", email="a@example.com", subscription_plan="yearly", subscription_expires_at=iso(5)),
    dict(user_id="auto", email="b@example.com", subscription_plan="weekly", subscription_expires_at=iso(3), auto_renew=True, iyzico_sub_ref="x"),
    dict(user_id="free", email="c@example.com", monthly_quote_period=S._current_period_key(), monthly_quote_count=5),
    dict(user_id="free_staff", email="d@example.com", staff_owner_user_id="free", staff_role="staff"),
]


REAL_DB = S.db


async def seed():
    for n in await REAL_DB.list_collection_names():
        await REAL_DB[n].delete_many({})
    S._last_seen_marks.clear()
    for u in USERS:
        await REAL_DB.users.insert_one({"name": u["user_id"], "createdAt": iso(-2), "hashed_password": "GIZLI", **u})
    await REAL_DB.companies.insert_one(dict(id="c1", userId="paid", sirketAdi="Firma A", albertGenauClaimed=True))
    for i, uid in enumerate(("paid", "paid", "free")):
        await REAL_DB.quotes.insert_one(dict(id=f"q{i}", userId=uid, companyId="c1", createdAt=iso(-1)))
    for i, sb in enumerate((False, True, None)):
        doc = dict(user_id="paid", token=f"TOKEN{i}", checkout_form_content="FORM", plan="yearly", amount=2000.0, currency="TRY", status="paid", created_at=iso(-i))
        if sb is not None:
            doc["sandbox"] = sb
        await REAL_DB.subscription_payments.insert_one(doc)


def case(fn):
    def test():
        async def go():
            await seed()
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=S.app), base_url="http://t") as c:
                async def call(uid, method, path, status=200, **kw):
                    u = next(x for x in USERS if x["user_id"] == uid)
                    tok = S._make_access_token(u)
                    r = await c.request(method, f"/api{path}", headers={"Authorization": f"Bearer {tok}"}, **kw)
                    assert r.status_code == status, (path, r.status_code, r.text)
                    return r.json()
                await fn(call)
        asyncio.run(go())
    test.__name__ = fn.__name__
    return test


ADMIN_GETS = ["/admin/overview", "/admin/firms", "/admin/firms/paid", "/admin/payments", "/admin/campaigns", "/admin/system", "/admin/audit", "/admin/customers"]


@case
async def test_yetki(call):
    for p in ADMIN_GETS:
        await call("adm", "GET", p)
        await call("paid", "GET", p, 403)
        await call("adm_staff", "GET", p, 403)  # yöneticinin personeli yönetici DEĞİL
    assert (await call("adm", "GET", "/auth/me"))["is_platform_admin"] is True
    assert (await call("adm_staff", "GET", "/auth/me"))["is_platform_admin"] is False
    assert (await call("paid", "GET", "/auth/me"))["is_platform_admin"] is False


@case
async def test_ozet_ve_liste(call):
    o = await call("adm", "GET", "/admin/overview")
    assert (o["firma"], o["personel"], o["teklif30"], o["teklifToplam"]) == (3, 2, 3, 3)
    assert o["abonelik"] == dict(ucretli=2, hediye=0, limitsiz=0, bitmis=0, yok=1)
    assert [x["user_id"] for x in o["bitiyor"]] == ["paid"]  # otomatik yenilenen uyarılmaz
    assert [x["ad"] for x in o["agBekleyen"]] == ["Firma A"]
    assert o["gelir"] == {"TRY": 2000.0} and o["odemeTestModu"]  # test/bilinmeyen gelir sayılmaz
    assert len(o["kayitSerisi"]) == 30 and sum(x["n"] for x in o["kayitSerisi"]) == 3
    assert len(o["firmaAylik"]) == 12 and o["firmaAylik"][-1]["n"] == 3 and o["firmaAylik"][0]["n"] == 0  # kümülatif
    assert sum(x["n"] for x in o["teklifAylik"]) == 3 and list(o["gelirAylik"]) == ["TRY"]
    assert sum(x["n"] for x in o["gelirAylik"]["TRY"]) == 2000.0
    assert [(x["user_id"], x["n"]) for x in o["enCokTeklif"]] == [("paid", 2), ("free", 1)]
    assert len(o["teklifSaat"]) == 4 and all(len(r) == 7 for r in o["teklifSaat"]) and sum(map(sum, o["teklifSaat"])) == 3
    assert o["hedef"] == 0
    await call("adm", "PUT", "/admin/target", json={"hedef": 25})
    await call("paid", "PUT", "/admin/target", 403, json={"hedef": 1})
    await call("adm", "PUT", "/admin/target", 422, json={"hedef": -1})
    assert (await call("adm", "GET", "/admin/overview"))["hedef"] == 25
    assert sum(x["n"] for x in (await call("adm", "GET", "/admin/firms/paid"))["teklifAylik"]) == 2
    f = {x["user_id"]: x for x in await call("adm", "GET", "/admin/firms")}
    assert f["paid"]["sirketler"] == [{"id": "c1", "ad": "Firma A", "basvurdu": True, "moduller": []}] and f["free"]["sirketler"] == []
    assert set(f) == {"paid", "auto", "free"} and f["paid"]["teklif"] == 2 and f["free"]["personelEposta"] == ["d@example.com"]


def test_son_12_ay_yil_donumu():
    m = S.sys.modules["admin_panel"]._last_months(datetime(2026, 1, 31, 22, 0, tzinfo=timezone.utc))  # İstanbul'da 1 Şubat
    assert (m[0], m[-2], m[-1], len(m)) == ("2025-03", "2026-01", "2026-02", 12)


@case
async def test_gizli_alan_sizmaz(call):
    for p in ADMIN_GETS:
        t = str(await call("adm", "GET", p))
        assert not any(x in t for x in ("GIZLI", "TOKEN", "FORM")), p


@case
async def test_abonelik(call):
    P = "/admin/firms/{}/subscription"
    await call("adm", "POST", P.format("free"), json={"islem": "uzat", "gun": 30})
    d = await call("adm", "GET", "/admin/firms/free")
    assert d["abonelik"] == "hediye" and d["kotaKullanilan"] == 5
    await call("adm", "POST", P.format("free"), json={"islem": "kota_sifirla"})
    assert (await call("adm", "GET", "/admin/firms/free"))["kotaKullanilan"] == 0
    await call("adm", "POST", P.format("paid"), json={"islem": "uzat", "gun": 10})
    d = await call("adm", "GET", "/admin/firms/paid")
    assert d["plan"] == "yearly" and (datetime.fromisoformat(d["bitis"]) - NOW).days >= 14
    await call("adm", "POST", P.format("paid"), json={"islem": "bitir"})
    assert (await call("adm", "GET", "/admin/firms/paid"))["abonelik"] == "bitmis"
    await call("adm", "POST", P.format("paid"), 400, json={"islem": "bitir"})
    await call("adm", "POST", P.format("auto"), 409, json={"islem": "bitir"})
    await call("adm", "POST", P.format("adm"), 400, json={"islem": "uzat"})
    await call("adm", "POST", P.format("free"), 422, json={"islem": "uzat", "gun": 0})


@case
async def test_aski_ve_silme(call):
    P = "/admin/firms/{}/account"
    await call("adm", "POST", P.format("free"), json={"islem": "askiya_al", "neden": "test"})
    await call("free", "GET", "/auth/me", 401)
    await call("free_staff", "GET", "/auth/me", 401)
    await call("adm", "POST", "/admin/impersonate/free")
    await call("adm", "POST", P.format("free"), json={"islem": "askidan_al"})
    await call("free_staff", "GET", "/auth/me")
    for m, p, kw in (("POST", P.format("auto"), {"json": {"islem": "askiya_al"}}), ("DELETE", "/admin/customers/auto", {})):
        await call("adm", m, p, 409, **kw)  # karttan çekim sürerken kapatılamaz
    await call("adm", "DELETE", "/admin/customers/free")
    await call("free_staff", "GET", "/auth/me", 401)
    await call("adm", "POST", "/admin/customers/free/restore")
    await call("adm", "POST", P.format("free"), 503, json={"islem": "sifre_maili"})
    assert (await call("adm", "GET", "/admin/firms/free"))["islemler"]


@case
async def test_oturum_kapat(call):
    tok = S.jwt.encode({"sub": "free", "type": "access", "jti": "j", "iss": S.JWT_ISSUER, "aud": S.JWT_AUDIENCE,
                        "iat": NOW - timedelta(minutes=5), "exp": NOW + timedelta(days=1)}, S.JWT_SECRET, algorithm=S.JWT_ALGORITHM)
    await S.get_current_user(f"Bearer {tok}")
    await call("adm", "POST", "/admin/firms/free/account", json={"islem": "oturumlari_kapat"})
    with pytest.raises(S.HTTPException):
        await S.get_current_user(f"Bearer {tok}")


@case
async def test_kampanya_ve_kod(call):
    C = "/admin/campaigns/"
    await call("free", "POST", "/promo/redeem", json={"code": "TEKLIF30"})  # koddaki varsayılan çalışır
    assert (await call("adm", "GET", "/admin/campaigns"))[0]["used"] == 1
    await call("adm", "PUT", C + "TEKLIF30", json={"duration_days": 30, "max_uses": 1000, "active": False})
    await call("paid", "POST", "/promo/redeem", 404, json={"code": "TEKLIF30"})
    await call("adm", "PUT", C + "YENIYIL", json={"duration_days": 15, "max_uses": 1, "active": True})
    await call("paid", "POST", "/promo/redeem", json={"code": "yeniyil"})
    await call("auto", "POST", "/promo/redeem", 400, json={"code": "YENIYIL"})  # kontenjan doldu
    await call("adm", "PUT", C + "a!", 422, json={"duration_days": 1, "max_uses": 1})
    code = (await call("adm", "POST", "/admin/promo-codes", json={"count": 1, "duration_days": 5}))[0]["code"]
    await call("adm", "DELETE", f"/admin/promo-codes/{code}")
    await call("adm", "DELETE", f"/admin/promo-codes/{code}", 404)


@case
async def test_duyuru_hedefi_ve_kayit(call):
    B = "/admin/notifications/broadcast"
    base = {"baslik": "B", "mesaj": "M", "push": False}
    got = {h: (await call("adm", "POST", B, json={**base, "hedef": h}))["recipients"] for h in ("hepsi", "ucretli", "abonesiz", "bitiyor")}
    assert got == {"hepsi": 6, "ucretli": 2, "abonesiz": 1, "bitiyor": 1}
    assert (await call("adm", "POST", B, json={**base, "user_id": "free"}))["recipients"] == 1
    await call("adm", "POST", B, 422, json={**base, "hedef": "hediye"})
    await call("adm", "PATCH", "/admin/companies/c1/tasarim3d-paketi", json={"enabled": True})
    await call("adm", "PUT", "/admin/firms/paid/note", json={"note": "arandı"})
    log = await call("adm", "GET", "/admin/audit")
    assert {"duyuru", "modul", "not"} <= {x["action"] for x in log}
    assert (await call("adm", "GET", "/admin/firms/paid"))["not"] == "arandı"
