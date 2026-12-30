"""Teslim tutanağı: servis kaydı ve garanti kendiliğinden açılır, müşteri kaydedilir, yetki korunur."""
import asyncio
import os
import sys

import pytest

mm = pytest.importorskip("mongomock_motor")
os.environ.update(MONGO_URL="mongodb://localhost", DB_NAME="tutanak_test", JWT_SECRET="test-only-secret-0123456789abcdef0123456789")
import motor.motor_asyncio as _m  # noqa: E402

_m.AsyncIOMotorClient = mm.AsyncMongoMockClient
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import server as S  # noqa: E402
from fastapi import HTTPException  # noqa: E402

PATRON = {"user_id": "u1", "name": "Patron"}
YABANCI = {"user_id": "u2", "name": "Başkası"}


@pytest.fixture(autouse=True)
def _sabit_gun(monkeypatch):
    monkeypatch.setattr(S, "_bugun_tr", lambda: "2026-12-30")


def calistir(fn):
    async def _():
        for k in ("services", "companies", "customers", "delivery_reports"):
            await S.db[k].delete_many({})
        await S.db.companies.insert_one({"id": "c1", "userId": "u1", "sirketAdi": "A"})
        await S.db.companies.insert_one({"id": "c2", "userId": "u2", "sirketAdi": "B"})
        await fn()
    asyncio.run(_())


def yuk(**k):
    temel = dict(
        companyId="c1", musFirma="Örnek Kafe", musTelefon="0532", teslimTarihi="2026-12-30",
        kalemler=[{"urun": "Zip perde", "adet": "4"}, {"urun": "", "ozellik": ""}],
    )
    return S.TutanakIn(**{**temel, **k})


def test_garanti_ve_servis_kaydi_acilir():
    async def t():
        tt = await S.create_tutanak(yuk(), PATRON)
        assert (tt.tutanakNo, tt.garantiYil, tt.garantiBitis) == ("TT-2026-0001", 2, "2028-12-30")
        assert [k.urun for k in tt.kalemler] == ["Zip perde"]  # boş satır atılır
        sv = await S.db.services.find_one({"id": tt.serviceId})
        assert (sv["garantiBitis"], sv["bakimTarihi"], sv["servisTarihi"]) == ("2028-12-30", "2027-12-30", "2026-12-30")
        assert (sv["durum"], sv["tamamlanmaTarihi"], sv["tutanakId"], sv["urun"]) == ("Tamamlandı", "2026-12-30", tt.id, "Zip perde")
        assert [i["tur"] for i in sv["islemler"]] == ["olustu", "tutanak"]
        ikinci = await S.create_tutanak(yuk(musFirma="Başka Müşteri"), PATRON)
        assert ikinci.tutanakNo == "TT-2026-0002"
    calistir(t)


def test_eski_is_ve_ozel_garanti_suresi():
    async def t():
        tt = await S.create_tutanak(yuk(teslimTarihi="2024-02-29", garantiYil=5), PATRON)
        assert (tt.tutanakNo, tt.garantiBitis) == ("TT-2024-0001", "2029-02-28")
        sv = await S.db.services.find_one({"id": tt.serviceId})
        assert (sv["garantiBitis"], sv["bakimTarihi"]) == ("2029-02-28", "2027-02-28")  # geçmiş yıldönümleri atlanır
        # Süre sonradan değişirse servis kaydındaki garanti de değişir.
        tt = await S.update_tutanak(tt.id, yuk(teslimTarihi="2024-02-29", garantiYil=3), PATRON)
        assert tt.garantiBitis == "2027-02-28"
        assert (await S.db.services.find_one({"id": tt.serviceId}))["garantiBitis"] == "2027-02-28"
    calistir(t)


def test_garantisi_bitmis_eski_ise_bakim_yazilmaz():
    async def t():
        tt = await S.create_tutanak(yuk(teslimTarihi="2022-05-10"), PATRON)
        sv = await S.db.services.find_one({"id": tt.serviceId})
        assert (sv["garantiBitis"], sv["bakimTarihi"]) == ("2024-05-10", "")
    calistir(t)


def test_eksik_varsa_is_acik_kalir():
    async def t():
        tt = await S.create_tutanak(yuk(eksikler=[{"aciklama": "Profil çizik", "tarih": "2027-01-08"}, {"aciklama": " "}]), PATRON)
        sv = await S.db.services.find_one({"id": tt.serviceId})
        assert (sv["durum"], sv["tamamlanmaTarihi"], len(tt.eksikler)) == ("Devam ediyor", "", 1)
        assert "Profil çizik (2027-01-08)" in sv["aciklama"]
        tt = await S.update_tutanak(tt.id, yuk(), PATRON)
        sv = await S.db.services.find_one({"id": tt.serviceId})
        assert (sv["durum"], sv["tamamlanmaTarihi"]) == ("Tamamlandı", "2026-12-30")
        assert [i["tur"] for i in sv["islemler"]] == ["olustu", "tutanak", "durum"]
    calistir(t)


def test_elle_girilen_bakim_tarihi_ezilmez():
    async def t():
        tt = await S.create_tutanak(yuk(), PATRON)
        await S.db.services.update_one({"id": tt.serviceId}, {"$set": {"bakimTarihi": "2027-06-01"}})
        await S.update_tutanak(tt.id, yuk(teslimTarihi="2026-12-20"), PATRON)
        sv = await S.db.services.find_one({"id": tt.serviceId})
        assert (sv["bakimTarihi"], sv["garantiBitis"]) == ("2027-06-01", "2028-12-20")
    calistir(t)


def test_mevcut_servis_kaydina_baglanir():
    async def t():
        sv = await S.create_service(S.ServiceCreate(companyId="c1", baslik="Pergola montajı", musFirma="Örnek Kafe"), PATRON)
        tt = await S.create_tutanak(yuk(serviceId=sv.id), PATRON)
        assert tt.serviceId == sv.id and await S.db.services.count_documents({}) == 1
        assert (await S.db.services.find_one({"id": sv.id}))["garantiBitis"] == "2028-12-30"
    calistir(t)


def test_musteri_kaydi():
    async def t():
        await S.db.customers.insert_one({"id": "m0", "userId": "u1", "companyId": "c1", "firma": "Kayıtlı Müşteri", "telefon": "111"})
        await S.create_tutanak(yuk(musFirma="Kayıtlı Müşteri", musTelefon="999"), PATRON)
        await S.create_tutanak(yuk(musYetkili="Ayşe", montajAdresi="Sahil Yolu 45"), PATRON)
        kayitlar = {c["firma"]: c async for c in S.db.customers.find({})}
        assert set(kayitlar) == {"Kayıtlı Müşteri", "Örnek Kafe"}
        assert kayitlar["Kayıtlı Müşteri"]["telefon"] == "111"  # kayıtlı müşteriye dokunulmaz
        assert (kayitlar["Örnek Kafe"]["yetkili"], kayitlar["Örnek Kafe"]["adres"]) == ("Ayşe", "Sahil Yolu 45")
    calistir(t)


def test_kontroller_istege_bagli_ve_temizlenir():
    async def t():
        tt = await S.create_tutanak(yuk(), PATRON)
        assert (tt.urunTipleri, tt.kontroller) == ([], {})
        tt = await S.update_tutanak(tt.id, yuk(urunTipleri=["zip"], kontroller={"zip-0": "u", "zip-1": "x"}), PATRON)
        assert (tt.urunTipleri, tt.kontroller) == (["zip"], {"zip-0": "u"})
    calistir(t)


def test_yetki_ve_silme():
    async def t():
        tt = await S.create_tutanak(yuk(), PATRON)
        for cagri in (
            S.create_tutanak(yuk(), YABANCI),
            S.update_tutanak(tt.id, yuk(), YABANCI),
            S.delete_tutanak(tt.id, YABANCI),
            S.list_tutanaklar("c1", YABANCI),
            S.update_tutanak(tt.id, yuk(companyId="c2"), PATRON),
        ):
            with pytest.raises(HTTPException):
                await cagri
        sv2 = await S.create_service(S.ServiceCreate(companyId="c2", baslik="Yabancı iş"), YABANCI)
        with pytest.raises(HTTPException):
            await S.create_tutanak(yuk(serviceId=sv2.id), PATRON)
        assert len(await S.list_tutanaklar("c1", PATRON)) == 1
        await S.delete_tutanak(tt.id, PATRON)
        sv = await S.db.services.find_one({"id": tt.serviceId})
        assert (sv["tutanakId"], sv["garantiBitis"]) == ("", "2028-12-30")  # garanti takibi kalır
        assert await S.list_tutanaklar("c1", PATRON) == []
    calistir(t)
