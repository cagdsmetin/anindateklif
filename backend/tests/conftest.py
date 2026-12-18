"""Test altyapısı: kayıt/giriş hız sınırı (IP başına) paylaşılan test sunucusunda testleri kilitlemesin diye
her istek ayrı bir sahte istemci IP'siyle gider (sunucu X-Forwarded-For'un son halkasını kullanır).
Üretim koduna dokunmaz; hız sınırı üretimde aynen çalışır. Modül/oturum kapsamlı fixture'lar da
etkilensin diye yama içe aktarma anında yapılır (autouse fixture bunlardan sonra çalışırdı)."""
import random

import requests

_orijinal = requests.sessions.Session.request


def _istek(self, method, url, **kw):
    h = dict(kw.pop("headers", None) or {})
    h.setdefault("X-Forwarded-For", ".".join(str(random.randint(1, 254)) for _ in range(4)))
    return _orijinal(self, method, url, headers=h, **kw)


requests.sessions.Session.request = _istek
