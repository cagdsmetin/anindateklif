"""Yabancı dil: kayıt dili saklanır, hesap e-postaları ve teklif Excel'i o dilde çıkar.
Çalıştırma: python -m pytest tests/test_dil.py -n0 (mongomock-motor + httpx gerekir)."""
import asyncio
import io
import os
import sys

import pytest

mm = pytest.importorskip("mongomock_motor")
httpx = pytest.importorskip("httpx")
os.environ.update(MONGO_URL="mongodb://localhost", DB_NAME="dil_test", JWT_SECRET="test-only-secret-0123456789abcdef0123456789")
import motor.motor_asyncio as _m  # noqa: E402

_m.AsyncIOMotorClient = mm.AsyncMongoMockClient
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import openpyxl  # noqa: E402
import server as S  # noqa: E402


class _Yanit:
    status_code = 200
    text = ""


@pytest.mark.parametrize("gonderilen,beklenen,konu", [
    ("de", "de", "E-Mail-Adresse bestätigen"), ("en", "en", "Verify your email"),
    ("tr", "tr", "E-postanı Doğrula"), ("xx", "tr", "E-postanı Doğrula"), (None, "tr", "E-postanı Doğrula"),
])
def test_kayit_dili(monkeypatch, gonderilen, beklenen, konu):
    giden = []
    monkeypatch.setattr(S, "RESEND_API_KEY", "test")
    monkeypatch.setattr(S.requests, "post", lambda url, **kw: (giden.append(kw["json"]), _Yanit())[1])
    monkeypatch.setattr(S, "validate_email", lambda *_a, **_k: None)  # ağda alan adı sorgulanmasın
    posta = f"kisi-{gonderilen}-{beklenen}@example.com"
    govde = {"email": posta, "password": "Deneme-1234", "name": "Deneme"}
    if gonderilen:
        govde["language"] = gonderilen

    async def calis():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=S.app), base_url="http://t") as c:
            return await c.post("/api/auth/register", json=govde, headers={"X-Forwarded-For": f"10.0.0.{len(posta)}"})

    r = asyncio.run(calis())
    assert r.status_code == 201, r.text[:200]
    assert r.json()["user"]["language"] == beklenen
    assert [m for m in giden if konu in m.get("subject", "")], giden


def test_excel_dili():
    q = {"teklifNo": "1", "tarih": "2026-12-20", "paraBirimi": "EUR", "iskonto": 10, "iskontoTutar": 5, "kdvOrani": 19, "kdvTutar": 9,
         "genelToplam": 54, "notlar": "Tarih", "items": [{"urunAdi": "Dach", "adet": 1, "birimFiyat": 50}]}
    yazi = lambda d: {str(c.value) for r in openpyxl.load_workbook(io.BytesIO(S.build_quote_xlsx({}, q, d))).active.iter_rows() for c in r if c.value}  # noqa: E731
    assert {"ANGEBOT", "MwSt. (19%)", "RABATT (10%)", "GESAMTBETRAG"} <= yazi("de")
    assert {"TEKLİF FORMU", "KDV (%19)", "İSKONTO (%10)"} <= yazi("tr")
    assert not {"KDV (%19)", "GENEL TOPLAM", "Müşteri Adı"} & yazi("en")
