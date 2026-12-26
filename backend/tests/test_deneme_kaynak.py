"""3B denemenin kaynağı (ör. skyart) firmaya bir kez yazılır, yönetim detayında görünür.
Çalıştırma: python -m pytest tests/test_deneme_kaynak.py -n0 (mongomock-motor gerekir)."""
import asyncio
import os
import sys

import pytest

mm = pytest.importorskip("mongomock_motor")
os.environ.update(MONGO_URL="mongodb://localhost", DB_NAME="kaynak_test", JWT_SECRET="test-only-secret-0123456789abcdef0123456789")
import motor.motor_asyncio as _m  # noqa: E402

_m.AsyncIOMotorClient = mm.AsyncMongoMockClient
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import server as S  # noqa: E402
from pydantic import ValidationError  # noqa: E402

U = {"user_id": "u1"}


async def _deneme(did, kaynak):
    from datetime import datetime, timedelta, timezone
    await S.db.tasarim_deneme.insert_one({"id": did, "spec": {"sistem": "bioklimatik"}, "kaynak": kaynak, "userId": None,
                                          "expiresAt": datetime.now(timezone.utc) + timedelta(days=7)})


def test_kaynak_ilk_gelen_kalir():
    async def _():
        for k in ("tasarim_deneme", "companies"):
            await S.db[k].delete_many({})
        await S.db.companies.insert_one({"id": "c1", "userId": "u1", "sirketAdi": "A"})
        await _deneme("d0", None)
        await _deneme("d1", "skyart")
        await _deneme("d2", "baska")
        r = await S.tasarim3d_deneme_al("d0", "c1", U)
        c = await S.db.companies.find_one({"id": "c1"})
        assert r["spec"]["sistem"] == "bioklimatik" and c.get("kaynak") is None and c["tasarim3dDenemeBitis"]
        bitis = c["tasarim3dDenemeBitis"]
        await S.tasarim3d_deneme_al("d1", "c1", U)
        await S.tasarim3d_deneme_al("d2", "c1", U)
        c = await S.db.companies.find_one({"id": "c1"})
        assert c["kaynak"] == "skyart" and c["tasarim3dDenemeBitis"] == bitis
    asyncio.run(_())


def test_kaynak_bicimi_ve_firma_formu():
    spec = {"sistem": "bioklimatik"}
    assert S.Tasarim3dDenemeIn(spec=spec, kaynak="skyart").kaynak == "skyart"
    assert S.Tasarim3dDenemeIn(spec=spec).kaynak is None
    with pytest.raises(ValidationError):
        S.Tasarim3dDenemeIn(spec=spec, kaynak="<script>")
    assert "kaynak" not in S.CompanyCreate.model_fields  # firma formundan değiştirilemez
