"""Ziyaretçi adresi: Railway'in X-Real-IP başlığı, ara sunucu adresinden önce gelir."""
from starlette.requests import Request

import server


def _istek(**basliklar):
    h = [(k.replace("_", "-").encode(), v.encode()) for k, v in basliklar.items()]
    return Request({"type": "http", "headers": h, "client": ("10.0.0.9", 1)})


def test_gercek_adres_ara_sunucudan_once_gelir():
    assert server._client_ip(_istek(x_real_ip="88.1.2.3", x_forwarded_for="88.1.2.3, 152.0.0.7")) == "88.1.2.3"


def test_baslik_yoksa_son_halka_sonra_baglanti():
    assert server._client_ip(_istek(x_forwarded_for="1.1.1.1, 88.1.2.3")) == "88.1.2.3"
    assert server._client_ip(_istek()) == "10.0.0.9"
