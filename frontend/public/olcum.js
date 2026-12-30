// Çerez onaylı ölçüm yükleyicisi (GA4 + Microsoft Clarity). Onay verilmeden hiçbir şey yüklenmez.
// <script src="/olcum.js" defer data-ga="G-…" data-clarity="…" data-gizlilik="/gizlilik.html"></script>
// data-yalniz="/,/landing": yalnız bu yollarda ölçer (uygulama ekranları dışarıda kalır)
// data-oturum="anahtar": bu localStorage anahtarı doluysa (giriş yapmış kullanıcı) hiç çalışmaz
// data-olay="ad": sayfa açılınca bir olay gönderir (ör. form teşekkür sayfası)
(function () {
  var s = document.currentScript, d = s.dataset, K = "olcum_onay";
  var oku = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var yaz = function (v) { try { localStorage.setItem(K, v); } catch (e) {} };
  window.analitik = function () {}; // onay yoksa olaylar düşer
  if (navigator.webdriver || (d.oturum && oku(d.oturum))) return;
  var yollar = d.yalniz ? d.yalniz.split(",") : null;
  var izinliYol = function () { return !yollar || yollar.indexOf(location.pathname) > -1; };
  if (!izinliYol()) return;

  var METIN = {
    tr: ["Ziyaretleri ölçmek için Google Analytics ve Microsoft Clarity çerezleri kullanmak istiyoruz. Reddederseniz site aynen çalışır.", "Kabul et", "Reddet", "Ayrıntılar", "Çerez tercihleri"],
    en: ["We would like to use Google Analytics and Microsoft Clarity cookies to measure visits. The site works the same if you decline.", "Accept", "Reject", "Details", "Cookie settings"],
    de: ["Wir möchten Cookies von Google Analytics und Microsoft Clarity zur Besuchsmessung verwenden. Die Website funktioniert auch bei Ablehnung.", "Akzeptieren", "Ablehnen", "Details", "Cookie-Einstellungen"],
    es: ["Queremos usar cookies de Google Analytics y Microsoft Clarity para medir las visitas. El sitio funciona igual si las rechaza.", "Aceptar", "Rechazar", "Detalles", "Preferencias de cookies"],
    it: ["Vorremmo usare i cookie di Google Analytics e Microsoft Clarity per misurare le visite. Il sito funziona anche se rifiuta.", "Accetta", "Rifiuta", "Dettagli", "Preferenze cookie"]
  };
  var T = METIN[(document.documentElement.lang || "tr").slice(0, 2)] || METIN.en;

  function betik(src) { var e = document.createElement("script"); e.async = true; e.src = src; document.head.appendChild(e); }

  function yukle() {
    if (d.ga) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { dataLayer.push(arguments); };
      gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
      gtag("js", new Date());
      gtag("config", d.ga);
      betik("https://www.googletagmanager.com/gtag/js?id=" + d.ga);
    }
    if (d.clarity) {
      window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
      clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });
      betik("https://www.clarity.ms/tag/" + d.clarity);
    }
    window.analitik = function (ad) {
      if (!izinliYol()) return;
      if (window.gtag) gtag("event", ad);
      if (window.clarity) clarity("event", ad);
    };
    if (d.olay) analitik(d.olay);
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a) return;
      var h = a.getAttribute("href");
      if (/wa\.me|api\.whatsapp\.com/.test(h)) analitik("whatsapp_tikla");
      else if (h.indexOf("tel:") === 0) analitik("telefon_tikla");
      else if (h.indexOf("mailto:") === 0) analitik("eposta_tikla");
      else if (/\/register(\b|$)/.test(h)) analitik("kayit_tikla");
    }, true);
    // tek sayfalı uygulamada izinli yoldan çıkılınca ölçümü kapat
    if (yollar && d.ga) ["pushState", "replaceState"].forEach(function (ad) {
      var eski = history[ad];
      history[ad] = function (durum, baslik, url) {
        if (url) window["ga-disable-" + d.ga] = yollar.indexOf(new URL(url, location.href).pathname) < 0;
        return eski.apply(this, arguments);
      };
    });
  }

  function cerezSil() {
    var alan = location.hostname.split("."), alanlar = ["", "; domain=" + location.hostname];
    if (alan.length > 2) alanlar.push("; domain=." + alan.slice(1).join("."));
    alanlar.push("; domain=." + location.hostname);
    document.cookie.split("; ").forEach(function (c) {
      var ad = c.split("=")[0];
      if (/^(_ga|_gid|_clck|_clsk)/.test(ad)) alanlar.forEach(function (a) { document.cookie = ad + "=; path=/; max-age=0" + a; });
    });
  }

  function bant() {
    if (document.getElementById("olcum-bant")) return;
    var k = document.createElement("div");
    k.id = "olcum-bant";
    k.setAttribute("role", "dialog");
    k.setAttribute("aria-label", T[4]);
    k.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:640px;margin:0 auto;padding:16px;border-radius:12px;background:#111;color:#fff;font:400 14px/1.45 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)";
    var p = document.createElement("p");
    p.style.cssText = "margin:0 0 12px;color:#fff";
    p.textContent = T[0] + " ";
    if (d.gizlilik) {
      var a = document.createElement("a");
      a.href = d.gizlilik; a.textContent = T[3]; a.style.cssText = "color:#fff;text-decoration:underline";
      p.appendChild(a);
    }
    var sira = document.createElement("div");
    sira.style.cssText = "display:flex;gap:10px";
    [["hayir", T[2]], ["evet", T[1]]].forEach(function (x) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = x[1]; b.dataset.onay = x[0];
      b.style.cssText = "flex:1;min-height:44px;border:1px solid #fff;border-radius:8px;background:#fff;color:#111;font:600 15px system-ui,sans-serif;cursor:pointer";
      b.onclick = function () {
        var once = oku(K);
        yaz(x[0]); k.remove();
        if (x[0] === "evet" && once !== "evet") yukle();
        if (x[0] === "hayir" && once === "evet") { if (d.ga) window["ga-disable-" + d.ga] = true; cerezSil(); location.reload(); }
      };
      sira.appendChild(b);
    });
    k.appendChild(p); k.appendChild(sira);
    document.body.appendChild(k);
  }

  var onay = oku(K);
  if (onay === "evet") yukle();
  else if (onay !== "hayir") bant();

  // onayı geri alma yolu: sayfa altında küçük bir bağlantı
  var alt = document.querySelector("footer");
  if (alt) {
    var t = document.createElement("button");
    t.type = "button"; t.id = "olcum-tercih"; t.textContent = T[4];
    t.style.cssText = "display:block;margin:12px auto;background:none;border:0;padding:8px;color:inherit;font:inherit;font-size:13px;text-decoration:underline;cursor:pointer";
    t.onclick = bant;
    alt.appendChild(t);
  }
})();
