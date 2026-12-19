"""Reklam testleri ve yerel onizleme icin sahte Meta / Google Ads / yapay zeka.
Hicbir istek disari cikmaz; gonderilen istekler `istekler` listesinde toplanir."""
import json
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from urllib.parse import urlparse

istekler = []
hata = {}  # yol parcasi -> (status, govde)
durumlar = {"111000111": "ACTIVE", "111000222": "PAUSED", "777001": "ENABLED"}

PLAN = {
    "ad": "Kış bahçesi reklamı",
    "metinler": [
        {"baslik": "Balkonunuz kışın da sizin", "metin": "Yağmurda, rüzgârda balkonunuzu kapatmayın, kullanın. Ölçünüze göre cam balkon yapıyor, montajı biz hallediyoruz. Fiyat almak için WhatsApp'tan yazın."},
        {"baslik": "Ücretsiz keşif için yazın", "metin": "Balkonunuza gelelim, ölçelim, fiyatını yerinde söyleyelim. Bize WhatsApp'tan yazmanız yeterli."},
        {"baslik": "Evinize bir oda daha", "metin": "Kullanmadığınız balkonu dört mevsim oturulan bir yere çeviriyoruz. Fotoğrafını gönderin, size bilgi verelim."},
    ],
    "googleBasliklar": ["Cam Balkon Yapımı", "Ücretsiz Keşif ve Ölçü", "Ölçüye Özel Cam Balkon", "Yalova Cam Balkon", "Montaj Dahil Hizmet", "Hemen Fiyat Alın",
                        "Bu başlık kesinlikle otuz karakterden uzundur"],
    "googleAciklamalar": ["Balkonunuzu dört mevsim kullanın. Ölçü, üretim ve montaj tek elden.", "Keşif için hemen arayın, yerinde ölçüp fiyat verelim.",
                          "Isı camlı ve katlanır seçenekler. Size uygun olanı birlikte seçelim."],
    "anahtarKelimeler": ["cam balkon fiyatları", "yalova cam balkon", "katlanır cam balkon", "balkon kapatma"],
    "haricKelimeler": ["iş ilanı", "ikinci el"], "metaPayi": 60, "ozelKategori": "YOK",
    "neden": "Cam balkon arayanlar Google'da hazır müşteridir. Instagram'da ise fotoğraf görünce isteyenlere ulaşırsınız.",
    "gorselOnerisi": "Yaptığınız bir balkonun gündüz çekilmiş, içeriden görünen fotoğrafı.",
}


class Cevap:
    def __init__(self, govde, status=200):
        self._g, self.status_code = govde, status
        self.content = json.dumps(govde).encode()
        self.text = self.content.decode()

    def json(self):
        return self._g


def _gunluk():
    bugun = datetime.now(timezone(timedelta(hours=3))).date()
    v = [62, 85.5, 78, 110, 96.4, 131, 88]
    return [(bugun - timedelta(days=6 - i)).isoformat() for i in range(7)], v


def istek(method, url, params=None, data=None, json=None, headers=None, timeout=None):
    import json as J
    u = urlparse(url)
    yol = u.path.split("/", 2)[2]
    veri = json or data or params or {}
    istekler.append((method, yol, veri, headers or {}))
    for k, (st, g) in hata.items():
        if k in yol:
            return Cevap(g, st)
    if "graph.facebook" in u.netloc:
        return Cevap(_meta(method, yol, veri))
    return Cevap(_google(yol, veri))


def _meta(method, yol, v):
    if yol == "oauth/access_token":
        return {"access_token": "gizli-meta", "expires_in": 5184000}
    if yol == "me":
        return {"id": "9001", "name": "Deneme Kullanıcı"}
    if yol == "me/permissions":
        return {"data": [{"permission": p, "status": "granted"} for p in ("ads_management", "pages_show_list")]}
    if yol == "me/adaccounts":
        return {"data": [{"account_id": "123456", "name": "Yıldız Cam Reklam", "currency": "TRY", "account_status": 1}]}
    if yol == "me/accounts":
        return {"data": [{"id": "5551", "name": "Yıldız Cam", "instagram_business_account": {"id": "1784", "username": "yildizcam"}},
                         {"id": "5552", "name": "Yıldız Yapı"}]}
    if yol == "search" and v["type"] == "adinterest":
        return {"data": [{"id": "6003", "name": v["q"] + " (ilgi)"}] if v["q"] != "Villa bölgesi" else [{"id": "1", "name": "Başka şey"}]}
    if yol == "search" and "city" in str(v["location_types"]):
        il = {"Bodrum": "Muğla Province", "Çeşme": "İzmir Province", "Urla": "İzmir Province", "Sarıyer": "İstanbul Province", "Beykoz": "İstanbul Province"}.get(v["q"])
        return {"data": [{"key": "99" + str(len(v["q"])), "name": v["q"], "type": "city", "region": il, "country_code": "TR"}] if il else []}
    if yol.endswith("/advideos"):
        return {"success": True}
    if yol == "555777":
        return {"status": {"video_status": "ready"}}
    if yol == "search":
        return {"data": [{"key": "3460", "name": v["q"], "type": "region", "country_code": "TR"}]}
    if method == "DELETE":
        return {"success": True}
    if yol.endswith("/adimages"):
        return {"images": {"bytes": {"hash": "abc123"}}}
    if method == "POST" and yol.endswith(("/campaigns", "/adsets", "/adcreatives", "/ads")):
        return {"id": {"campaigns": "111000999", "adsets": "222", "adcreatives": "333", "ads": "444"}[yol.split("/")[-1]]}
    if method == "POST":
        if v.get("status"):
            durumlar[yol] = v["status"]
        return {"success": True}
    if yol.endswith("/campaigns"):
        return {"data": [
            {"id": "111000111", "name": "Cam balkon", "status": durumlar["111000111"], "objective": "OUTCOME_ENGAGEMENT"},
            {"id": "111000222", "name": "Yaz kampanyası", "status": durumlar["111000222"], "objective": "OUTCOME_TRAFFIC"}]}
    if yol.endswith("/ads"):
        return {"data": [{"campaign_id": "111000111", "effective_status": "ACTIVE"}]}
    if yol.endswith("/insights"):
        g, t = _gunluk()
        if v.get("level") == "campaign":
            return {"data": [
                {"campaign_id": "111000111", "spend": "530.90", "impressions": "18400", "reach": "9200", "inline_link_clicks": "312",
                 "actions": [{"action_type": "onsite_conversion.messaging_conversation_started_7d", "value": "23"}]},
                {"campaign_id": "111000222", "spend": "120.00", "impressions": "4100", "reach": "2600", "inline_link_clicks": "12"}]}
        if v.get("time_increment"):
            return {"data": [{"date_start": a, "spend": str(b)} for a, b in zip(g, t)]}
        return {"data": [{"reach": "10800"}]}
    if yol.startswith("act_"):
        return {"account_status": 1, "currency": "TRY", "balance": "4250", "funding_source": "1",
                "funding_source_details": {"display_string": "Visa *4821"}}
    return {"id": yol, "account_id": "123456"}


def _google(yol, v):
    if yol.endswith("listAccessibleCustomers"):
        return {"resourceNames": ["customers/7770001111"]}
    if yol.endswith("geoTargetConstants:suggest"):
        ad = v["locationNames"]["names"][0]
        il = {"Bodrum": "Mugla", "Çeşme": "Izmir", "Urla": "Izmir", "Sarıyer": "Istanbul", "Beykoz": "Istanbul"}.get(ad)
        if il:
            return {"geoTargetConstantSuggestions": [{"geoTargetConstant": {"resourceName": "geoTargetConstants/1012", "targetType": "City", "name": ad,
                                                                           "canonicalName": f"{ad},{il},Turkiye"}}]}
        return {"geoTargetConstantSuggestions": [{"geoTargetConstant": {"resourceName": "geoTargetConstants/21177", "targetType": "Province"}}]}
    if yol.endswith("googleAds:mutate"):
        out = []
        for o in v["mutateOperations"]:
            ad = next(iter(o))
            if ad == "campaignOperation" and "update" in o[ad]:
                durumlar["777001"] = o[ad]["update"]["status"]
            out.append({ad.replace("Operation", "Result"): {"resourceName": "customers/7770001111/campaigns/777999"}})
        return {"mutateOperationResponses": out}
    q = v.get("query", "")
    if "customer_client" in q:
        return {"results": [{"customerClient": {"id": "7770001111", "descriptiveName": "Yıldız Cam Google", "currencyCode": "TRY", "status": "ENABLED"}}]}
    if "billing_setup" in q:
        return {"results": [{"billingSetup": {"status": "APPROVED"}}]}
    if "segments.date" in q:
        g, t = _gunluk()
        return {"results": [{"campaign": {"id": "777001"}, "segments": {"date": a},
                             "metrics": {"costMicros": str(int(b * 5e5)), "impressions": "210", "clicks": "14", "phoneCalls": "1"}} for a, b in zip(g, t)]}
    return {"results": [{"campaign": {"id": "777001", "name": "Google arama", "status": durumlar["777001"], "primaryStatus": "ELIGIBLE"},
                         "campaignBudget": {"amountMicros": "60000000"}}]}


FIKIRLER = {"fikirler": [
    {"baslik": "Kışın da oturulan balkon", "konu": "Cam balkonla soğukta bile kullanılan balkon. Ölçüye göre yapıyoruz.", "neden": "Aralıkta balkonlar boş kalır, ihtiyaç tam şimdi hissedilir."},
    {"baslik": "Rüzgârı kesen perde", "konu": "Zip perdeyle rüzgâr ve yağmur dışarıda kalır. Kafe ve teraslar için.", "neden": "İşletmeler kışın dış alanını kaybetmek istemez."},
    {"baslik": "Tek parmakla açılan cam", "konu": "Sürme cam sistemi: yer kaplamaz, kolay açılır.", "neden": "Dar balkonu olanların en büyük derdi yer."},
    {"baslik": "Öncesi ve sonrası", "konu": "Yaptığımız balkonların önceki ve sonraki halini gösteriyoruz.", "neden": "Gerçek iş fotoğrafı güven verir."}]}


ANLATIM = {
    "amac": "whatsapp", "konu": "Lüks konut, villa ve oteller için pergola.", "kampanya": "",
    "iller": ["istanbul", "İZMİR", "Bursa", "Muğla"], "ilceler": ["Bodrum, Muğla"],
    "onerilenIlceler": ["Sarıyer, İstanbul", "Beykoz, İstanbul", "Çeşme, İzmir", "Urla, İzmir", "Bodrum, Muğla"],
    "ilgiler": ["BMW", "Golf", "Luxury goods"], "kelimeler": ["pergola", "pergola fiyatları"],
    "kanallar": ["facebook", "instagram", "google"], "yasMin": 18, "yasMax": 65, "gunlukButce": 100, "gun": 7,
    "not": "Arabası BMW olanlar tek tek seçilemez, BMW ile ilgilenenlere gösterilir."}


def yukle(url, **k):
    istekler.append(("POST", url.split("/", 4)[-1], {a: b for a, b in (k.get("data") or {}).items()}, {}))
    if url.endswith("/advideos"):
        k["files"]["source"][1].read()
        return Cevap({"id": "555777"})
    return Cevap({})


class SahteZeka:
    def __init__(self):
        self.messages = self

    def create(self, **kw):
        import json as J
        if "output_config" in kw:
            alan = kw["output_config"]["format"]["schema"]["properties"]
            t = J.dumps(FIKIRLER if "fikirler" in alan else ANLATIM if "onerilenIlceler" in alan else PLAN, ensure_ascii=False)
        else:
            t = "• Son 7 günde reklamlarınızı yaklaşık 10.800 kişi gördü, 23 kişi size yazdı.\n• En iyi çalışan reklamınız \"Cam balkon\". Bunu açık tutun.\n• Sonuçları değiştirmeden önce birkaç gün daha bekleyin."
        return SimpleNamespace(stop_reason="end_turn", content=[SimpleNamespace(type="text", text=t)])


def tak(reklam, server):
    """Modullerdeki dis cagrilari sahteleriyle degistirir."""
    import requests as R
    reklam.requests = SimpleNamespace(
        request=istek, RequestException=R.RequestException,
        get=lambda url, params=None, timeout=None: istek("GET", url, params=params),
        post=yukle)
    server._anthropic_client = SahteZeka()
