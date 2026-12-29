"""Modüllerin App Store'dan (uygulama içi satın alma) alınması.

Ürünler yenilenmeyen aboneliktir: web'deki gibi süre biter, kendiliğinden para çekilmez.
Telefon Apple'ın imzaladığı işlemi gönderir; imza burada doğrulanmadan hak yazılmaz.
MODUL_APPLE=1 ve APPLE_APP_ID (App Store Connect'teki sayısal kimlik) girilmedikçe kapalıdır.
"""
import logging
import os
import uuid
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import Depends, HTTPException, Query
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

logger = logging.getLogger("server")
ACIK = os.environ.get("MODUL_APPLE", "").strip() == "1"
APP_ID = int(os.environ.get("APPLE_APP_ID", "0").strip() or 0)
PAKET_ADI = "com.anindateklif.app"
SERTIFIKALAR = Path(__file__).parent / "apple_sertifika"
# App Store incelemesi ve TestFlight canlı sunucuya deneme (Sandbox) işlemi gönderir;
# para alınmadığı için hak bir günlük verilir.
DENEME_GUN = 1
_SEPET = {"teklif": ["teklif"], "kasa": ["kasa"], "reklam": ["reklam"], "tasarim3d": ["tasarim3d"],
          "teklif_kasa": ["teklif", "kasa"], "hepsi": ["teklif", "kasa", "reklam", "tasarim3d"]}
URUNLER = {f"modul.{ad}.{donem}": (sepet, donem) for ad, sepet in _SEPET.items() for donem in ("aylik", "yillik")}
_AD_ALANI = uuid.UUID("5f0c4f5e-3f0b-4d52-9a55-0b8f6a3a7c11")


def _dogrulayici(ortam: str, kokler=None, cevrimici: bool = True):
    from appstoreserverlibrary.models.Environment import Environment
    from appstoreserverlibrary.signed_data_verifier import SignedDataVerifier
    kokler = kokler or [p.read_bytes() for p in sorted(SERTIFIKALAR.glob("*.cer"))]
    return SignedDataVerifier(kokler, cevrimici, Environment(ortam), PAKET_ADI, APP_ID or None)


def _coz(yontem: str, imzali: str):
    """Önce canlı, sonra deneme ortamı. Hiçbiri tutmazsa 400."""
    for ortam in ("Production", "Sandbox"):
        try:
            return getattr(_dogrulayici(ortam), yontem)(imzali)
        except Exception as e:  # VerificationException ve bozuk veri
            son = e
            if getattr(getattr(e, "status", None), "name", "") == "RETRYABLE_VERIFICATION_FAILURE":
                raise HTTPException(status_code=503, detail="Apple'a şu an ulaşılamıyor. Satın almanız duruyor, birazdan tekrar deneyin.")
    logger.warning(f"[apple] imza doğrulanamadı: {type(son).__name__} {getattr(son, 'status', '')}")
    raise HTTPException(status_code=400, detail="Satın alma doğrulanamadı.")


class AppleIslem(BaseModel):
    imzali: str = Field(min_length=20, max_length=20000)


class AppleBildirim(BaseModel):
    signedPayload: str = Field(min_length=20, max_length=60000)


def register(S) -> None:
    def acik_mi() -> None:
        if not (ACIK and APP_ID and S.MODUL_SATIS):
            raise HTTPException(status_code=404, detail="Satın alma henüz açık değil.")

    async def isle(t: Any, user_id: Optional[str] = None) -> Dict[str, Any]:
        """Doğrulanmış işlemi hakka çevirir. Aynı işlem kaç kez gelirse gelsin süre bir kez eklenir."""
        urun = URUNLER.get(t.productId or "")
        if not urun:
            raise HTTPException(status_code=400, detail="Bilinmeyen ürün.")
        hesap = await S.db.apple_hesap.find_one({"id": str(t.appAccountToken or "")}, {"_id": 0})
        if not hesap or (user_id and hesap["user_id"] != user_id):
            raise HTTPException(status_code=403, detail="Bu satın alma başka bir hesaba ait.")
        islem = f"apple:{t.transactionId}"
        if t.revocationDate:
            await geri_al(islem)
            return {"ok": False, "iade": True}
        sepet, donem = urun
        ortam = t.environment.value if t.environment else t.rawEnvironment
        gun = S.MODUL_GUN[donem] if ortam == "Production" else DENEME_GUN
        # Kayıt haktan önce yazılır: iade, hak yarıda kalsa da ne geri alınacağını bilir.
        kayit = {"token": islem, "user_id": hesap["user_id"], "company_id": hesap["company_id"], "plan": S.MODUL_PLAN,
                 "sepet": sepet, "donem": donem, "gun": gun, "provider": "apple", "sandbox": ortam != "Production",
                 "amount": (t.price or 0) / 1000, "currency": t.currency or "", "payment_id": str(t.transactionId),
                 "status": "pending", "created_at": S.utc_now_iso()}
        await S.db.subscription_payments.update_one({"token": islem}, {"$setOnInsert": kayit}, upsert=True)
        mevcut = await S.db.subscription_payments.find_one({"token": islem}, {"_id": 0})
        if mevcut["status"] == "refunded":
            return {"ok": False, "iade": True}
        if not await S._modul_haklarini_uzat(hesap["user_id"], hesap["company_id"], sepet, mevcut["gun"], islem,
                                             "yearly" if donem == "yillik" else "monthly"):
            logger.error(f"[apple] ödeme alındı ama firma bulunamadı: {hesap['company_id']} {islem}")
        await S.db.subscription_payments.update_one({"token": islem, "status": "pending"}, {"$set": {"status": "paid"}})
        return {"ok": True}

    async def geri_al(islem: str) -> None:
        """İade: yalnız bu işlemin eklediği gün düşülür, bir kez."""
        k = await S.db.subscription_payments.find_one({"token": islem}, {"_id": 0})
        if not k:
            return
        await S._modul_haklarini_geri_al(k["user_id"], k["company_id"], k["sepet"], k["gun"], islem)
        await S.db.subscription_payments.update_one({"token": islem}, {"$set": {"status": "refunded", "refunded_at": S.utc_now_iso()}})

    @S.api_router.get("/moduller/apple")
    async def apple_urunleri(company_id: str = Query(...), user=Depends(S.get_current_user)):
        acik_mi()
        company = await S._own_company(user, company_id)
        # Apple işlemine iliştirilen kimlik: bildirim geldiğinde hangi firma olduğunu söyler.
        kimlik = str(uuid.uuid5(_AD_ALANI, f"{user['user_id']}:{company_id}"))
        await S.db.apple_hesap.update_one({"id": kimlik}, {"$setOnInsert": {
            "id": kimlik, "user_id": user["user_id"], "company_id": company_id, "created_at": S.utc_now_iso()}}, upsert=True)
        durum = await S._modul_durumlari(user, company)
        return {"kimlik": kimlik, "moduller": durum, "urunler": [
            {"id": pid, "sepet": sepet, "donem": donem} for pid, (sepet, donem) in URUNLER.items()
            if all(not durum[m]["suresiz"] and not (m == "teklif" and user.get("auto_renew")) for m in sepet)]}

    @S.api_router.post("/moduller/apple/islem")
    async def apple_islemi(payload: AppleIslem, user=Depends(S.get_current_user)):
        """Satın alma sonrası ve "satın almaları geri yükle" aynı ucu kullanır."""
        acik_mi()
        return await isle(await run_in_threadpool(_coz, "verify_and_decode_transaction", payload.imzali), user["user_id"])

    @S.api_router.post("/apple/bildirim")
    async def apple_bildirimi(payload: AppleBildirim):
        """App Store Server Notifications V2. Hata dönülürse Apple tekrar dener."""
        acik_mi()
        b = await run_in_threadpool(_coz, "verify_and_decode_notification", payload.signedPayload)
        tur = b.notificationType.value if b.notificationType else b.rawNotificationType
        if tur in ("REFUND", "REVOKE", "ONE_TIME_CHARGE") and b.data and b.data.signedTransactionInfo:
            t = await run_in_threadpool(_coz, "verify_and_decode_transaction", b.data.signedTransactionInfo)
            if tur == "ONE_TIME_CHARGE":
                try:
                    await isle(t)
                except HTTPException as e:  # tekrar denemek sonucu değiştirmez
                    logger.error(f"[apple] bildirim işlenemedi: {e.detail} {t.transactionId}")
            else:
                await geri_al(f"apple:{t.transactionId}")
        return {"ok": True}
