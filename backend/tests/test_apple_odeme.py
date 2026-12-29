"""Uygulama içi satın alma: sahte kök sertifikayla imzalanmış işlemler, gerçek doğrulayıcı."""
import asyncio
import base64
import datetime as dt
import time

import pytest

pytest.importorskip("mongomock_motor")
pytest.importorskip("appstoreserverlibrary")
import jwt  # noqa: E402
from cryptography import x509  # noqa: E402
from cryptography.hazmat.primitives import hashes, serialization  # noqa: E402
from cryptography.hazmat.primitives.asymmetric import ec  # noqa: E402

import test_moduller as T  # noqa: E402
import apple_odeme as A  # noqa: E402

S = T.S
acik = T.acik  # modül satışını açan otomatik hazırlık


def _sertifika(ad, anahtar, ust=None, ust_anahtar=None, ca=False, oid=None):
    simdi = dt.datetime.now(dt.timezone.utc)
    isim = lambda x: x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME, x)])  # noqa: E731
    b = (x509.CertificateBuilder().subject_name(isim(ad)).issuer_name(ust.subject if ust else isim(ad))
         .public_key(anahtar.public_key()).serial_number(x509.random_serial_number())
         .not_valid_before(simdi - dt.timedelta(days=1)).not_valid_after(simdi + dt.timedelta(days=30))
         .add_extension(x509.BasicConstraints(ca=ca, path_length=None), True))
    b = (b.add_extension(x509.SubjectKeyIdentifier.from_public_key(anahtar.public_key()), False)
         .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key((ust_anahtar or anahtar).public_key()), False)
         .add_extension(x509.KeyUsage(not ca, False, False, False, False, ca, ca, False, False), True))
    if oid:
        b = b.add_extension(x509.UnrecognizedExtension(x509.ObjectIdentifier(oid), b"\x05\x00"), False)
    return b.sign(ust_anahtar or anahtar, hashes.SHA256())


K = [ec.generate_private_key(ec.SECP256R1()) for _ in range(3)]
KOK = _sertifika("Kok", K[0], ca=True)
ARA = _sertifika("Ara", K[1], KOK, K[0], True, "1.2.840.113635.100.6.2.1")
UC = _sertifika("Uc", K[2], ARA, K[1], False, "1.2.840.113635.100.6.11.1")
DER = serialization.Encoding.DER


def imzala(veri, anahtar=None):
    return jwt.encode({"signedDate": int(time.time() * 1000), **veri}, anahtar or K[2], algorithm="ES256",
                      headers={"x5c": [base64.b64encode(c.public_bytes(DER)).decode() for c in (UC, ARA, KOK)]})


def islem(kimlik, no="1", urun="modul.teklif_kasa.yillik", ortam="Production", **ek):
    return imzala({"transactionId": no, "productId": urun, "bundleId": A.PAKET_ADI, "appAccountToken": kimlik,
                   "environment": ortam, "type": "Non-Renewing Subscription", "price": 2500000, "currency": "TRY", **ek})


def bildirim(tur, icerik):
    return A.AppleBildirim(signedPayload=imzala({"notificationType": tur, "notificationUUID": "n", "version": "2.0", "data": {
        "bundleId": A.PAKET_ADI, "appAppleId": 123, "environment": "Production", "signedTransactionInfo": icerik}}))


@pytest.fixture(autouse=True)
def apple(monkeypatch):
    monkeypatch.setattr(A, "ACIK", True)
    monkeypatch.setattr(A, "APP_ID", 123)
    asil = A._dogrulayici
    monkeypatch.setattr(A, "_dogrulayici", lambda o: asil(o, [KOK.public_bytes(DER)], False))


def uc(yol, yontem):
    return next(r.endpoint for r in S.api_router.routes if r.path.endswith(yol) and yontem in r.methods)


URUN, ISLEM, BILDIRIM = uc("/moduller/apple", "GET"), uc("/moduller/apple/islem", "POST"), uc("/apple/bildirim", "POST")
gonder = lambda j, u=T.U: ISLEM(A.AppleIslem(imzali=j), u)  # noqa: E731


async def bitis():
    u = await S.db.users.find_one({"user_id": "u1"})
    return (await T.firma()).get("kasaBitis"), u.get("subscription_expires_at")


def test_satin_alma_bir_kez_eklenir_iade_geri_alir():
    async def t():
        k = (await URUN("c1", T.U))["kimlik"]
        await S.db.companies.update_one({"id": "c1"}, {"$set": {"kasaBitis": T.sonra(10)}})
        for _ in range(2):
            assert (await gonder(islem(k)))["ok"]
        await BILDIRIM(bildirim("ONE_TIME_CHARGE", islem(k)))
        assert [T.kac_gun(x) for x in await bitis()] == [375, 365]
        for _ in range(2):
            await BILDIRIM(bildirim("REFUND", islem(k, revocationDate=1)))
        assert [T.kac_gun(x) for x in await bitis()] == [10, 0]
        assert not (await gonder(islem(k)))["ok"]  # iade edilen işlem yeniden kullanılamaz
        assert T.kac_gun((await bitis())[0]) == 10
        assert await S.db.subscription_payments.count_documents({}) == 1
    T.calistir(t)


def test_sahte_imza_baska_hesap_ve_bilinmeyen_urun():
    async def t():
        k = (await URUN("c1", T.U))["kimlik"]
        assert await T.kod(gonder(jwt.encode({"productId": "x"}, "a" * 32, algorithm="HS256"))) == 400
        yabanci = ec.generate_private_key(ec.SECP256R1())
        assert await T.kod(gonder(imzala({"transactionId": "9", "bundleId": A.PAKET_ADI, "environment": "Production"}, yabanci))) == 400
        assert await T.kod(gonder(islem(k, bundleId="com.baska"))) == 400
        assert await T.kod(gonder(islem(k), {**T.U, "user_id": "u2"})) == 403
        assert await T.kod(gonder(islem("00000000-0000-0000-0000-000000000000"))) == 403
        assert await T.kod(gonder(islem(k, urun="modul.yok.yillik"))) == 400
        assert (await bitis()) == (None, None)
    T.calistir(t)


def test_deneme_islemi_bir_gun_ve_kapali_bayrak(monkeypatch):
    async def t():
        k = (await URUN("c1", T.U))["kimlik"]
        await gonder(islem(k, urun="modul.kasa.yillik", ortam="Sandbox"))
        assert T.kac_gun((await bitis())[0]) == 1
        await S.db.companies.update_one({"id": "c1"}, {"$set": {"kasaPaketi": True}})
        assert not [u for u in (await URUN("c1", T.U))["urunler"] if "kasa" in u["sepet"]]
        monkeypatch.setattr(A, "ACIK", False)
        assert await T.kod(gonder(islem(k))) == 404 and await T.kod(URUN("c1", T.U)) == 404
    T.calistir(t)


def test_apple_ulasilamazsa_tekrar_denenir(monkeypatch):
    from appstoreserverlibrary.signed_data_verifier import VerificationException, VerificationStatus

    class Kapali:
        def verify_and_decode_transaction(self, _):
            raise VerificationException(VerificationStatus.RETRYABLE_VERIFICATION_FAILURE)
    monkeypatch.setattr(A, "_dogrulayici", lambda o: Kapali())
    T.calistir(lambda: _503())


async def _503():
    assert await T.kod(gonder("x" * 30)) == 503


def test_gercek_kok_sertifika_yerinde():
    kok = x509.load_der_x509_certificate((A.SERTIFIKALAR / "AppleRootCA-G3.cer").read_bytes())
    assert kok.fingerprint(hashes.SHA256()).hex() == "63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179"
