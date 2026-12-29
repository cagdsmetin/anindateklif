"""Servis detay paneli: işlem geçmişi, tamamlanma tarihi, eski istemci uyumu."""
import asyncio
import os
import sys

import pytest

mm = pytest.importorskip("mongomock_motor")
os.environ.update(MONGO_URL="mongodb://localhost", DB_NAME="servis_test", JWT_SECRET="test-only-secret-0123456789abcdef0123456789")
import motor.motor_asyncio as _m  # noqa: E402

_m.AsyncIOMotorClient = mm.AsyncMongoMockClient
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import server as S  # noqa: E402
from fastapi import HTTPException  # noqa: E402

PATRON = {"user_id": "u1", "name": "Patron"}
YABANCI = {"user_id": "u2", "name": "Başkası"}


def calistir(fn):
    async def _():
        for k in ("services", "companies"):
            await S.db[k].delete_many({})
        await S.db.companies.insert_one({"id": "c1", "userId": "u1", "sirketAdi": "A"})
        await fn()
    asyncio.run(_())


def yuk(**k):
    return S.ServiceCreate(companyId="c1", baslik="Motor arızası", **k)


def test_gecmis_ve_tamamlanma():
    async def t():
        sv = await S.create_service(yuk(urun="Zip perde", tutar=1500), PATRON)
        assert (sv.urun, sv.tutar, [i["tur"] for i in sv.islemler]) == ("Zip perde", 1500, ["olustu"])
        sv = await S.add_service_note(sv.id, S.ServiceNoteCreate(metin=" Parça söküldü "), PATRON)
        sv = await S.update_service_status(sv.id, S.ServiceStatusUpdate(durum="Tamamlandı"), PATRON)
        assert [(i["tur"], i["metin"]) for i in sv.islemler] == [("olustu", ""), ("not", "Parça söküldü"), ("durum", "Tamamlandı")]
        assert sv.islemler[1]["kim"] == "Patron" and sv.tamamlanmaTarihi == S._bugun_tr()
        sv = await S.update_service_status(sv.id, S.ServiceStatusUpdate(durum="Tamamlandı"), PATRON)
        assert len(sv.islemler) == 3
        sv = await S.update_service_status(sv.id, S.ServiceStatusUpdate(durum="Açık"), PATRON)
        assert sv.tamamlanmaTarihi == ""
    calistir(t)


def test_eski_istemci_yeni_alanlari_silmez():
    async def t():
        sv = await S.create_service(yuk(urun="Pergola", tutar=900), PATRON)
        await S.add_service_note(sv.id, S.ServiceNoteCreate(metin="not"), PATRON)
        sv = await S.update_service(sv.id, yuk(aciklama="yeni"), PATRON)
        assert (sv.urun, sv.tutar, sv.aciklama, len(sv.islemler)) == ("Pergola", 900, "yeni", 2)
    calistir(t)


def test_eski_kayit_ve_yetki():
    async def t():
        await S.db.services.insert_one({"id": "s0", "userId": "u1", "companyId": "c1", "baslik": "Eski", "durum": "Açık"})
        sv = await S.add_service_note("s0", S.ServiceNoteCreate(metin="ilk not"), PATRON)
        assert len(sv.islemler) == 1
        for metin, kim, kod in (("x", YABANCI, 404), ("   ", PATRON, 422)):
            with pytest.raises(HTTPException) as e:
                await S.add_service_note("s0", S.ServiceNoteCreate(metin=metin), kim)
            assert e.value.status_code == kod
    calistir(t)
