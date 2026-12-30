"""Yönetim Paneli uçları (yalnız platform yöneticisi, bkz. server._require_admin).

Özet, firma listesi/detayı, abonelik ve hesap işlemleri, ödemeler, kampanya
kodları, sistem durumu ve işlem kaydı. Firma silme/geri alma, modül anahtarları,
destek girişi, hediye kodu, duyuru ve yedek uçları server.py'dedir.

Her değiştiren işlem admin_audit koleksiyonuna yazılır.
"""
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Literal, Optional

from fastapi import Depends, HTTPException, Query
from pydantic import BaseModel, Field

AUDIENCE_LABELS = {
    "hepsi": "tüm kullanıcılar", "ucretli": "ücretli aboneler", "hediye": "hediye süresi olanlar",
    "abonesiz": "aboneliği olmayanlar", "bitiyor": "7 gün içinde bitenler",
}
MODULES = {
    "albertGenauEnabled": "Albert Genau", "zipPerdeEnabled": "Zip Perde",
    "asistanPaketi": "Asistanla Teklif", "tasarim3dPaketi": "3B Tasarım",
    "kasaPaketi": "Kasa & Cari", "reklamPaketi": "Reklam Merkezi",
}
NOT_DELETED = {"$in": [None, ""]}
TR = timezone(timedelta(hours=3))


class SubscriptionAction(BaseModel):
    islem: Literal["uzat", "bitir", "yenileme_kapat", "kota_sifirla"]
    gun: int = Field(default=30, ge=1, le=3650)


class AccountAction(BaseModel):
    islem: Literal["askiya_al", "askidan_al", "sifre_maili", "dogrulama_maili", "eposta_onayla", "oturumlari_kapat"]
    neden: str = Field(default="", max_length=300)


class NoteIn(BaseModel):
    note: str = Field(default="", max_length=4000)


class CampaignIn(BaseModel):
    duration_days: int = Field(ge=1, le=3650)
    max_uses: int = Field(ge=1, le=1_000_000)
    active: bool = True


class TargetIn(BaseModel):
    hedef: int = Field(ge=0, le=1_000_000)


def _dt(raw: Any) -> Optional[datetime]:
    if not raw:
        return None
    if isinstance(raw, str):
        try:
            raw = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        except ValueError:
            return None
    if not isinstance(raw, datetime):
        return None
    return raw if raw.tzinfo else raw.replace(tzinfo=timezone.utc)


def _iso(raw: Any) -> Optional[str]:
    d = _dt(raw)
    return d.isoformat() if d else None


def _month(raw: Any) -> str:
    """Kaydın İstanbul saatine göre ayı (YYYY-AA); tarih yoksa boş."""
    d = _dt(raw)
    return d.astimezone(TR).strftime("%Y-%m") if d else ""


def _last_months(now: datetime, n: int = 12) -> List[str]:
    d = now.astimezone(TR)
    top = d.year * 12 + d.month - 1
    return [f"{i // 12}-{i % 12 + 1:02d}" for i in range(top - n + 1, top + 1)]


def _month_floor(months: List[str]) -> str:
    """İlk ayın sorgu sınırı. Kayıtlar UTC olduğundan bir gün pay bırakılır."""
    return (datetime.fromisoformat(f"{months[0]}-01T00:00:00+00:00") - timedelta(days=1)).isoformat()


class BankaHesabi(BaseModel):
    para: Literal["TRY", "EUR", "USD"]
    iban: str = Field(max_length=40)
    banka: str = Field(default="", max_length=80)
    swift: str = Field(default="", max_length=20)


class HavaleHesapIn(BaseModel):
    hesaplar: List[BankaHesabi] = Field(max_length=12)
    unvan: str = Field(default="", max_length=160)
    aktif: bool = False


class HavaleKararIn(BaseModel):
    islem: Literal["onayla", "reddet"]
    neden: str = Field(default="", max_length=300)


def register(S) -> None:
    db, router = S.db, S.api_router

    async def admin_user(user=Depends(S.get_current_user)) -> Dict[str, Any]:
        S._require_admin(user)
        return user

    def sub_kind(u: Dict[str, Any]) -> str:
        """limitsiz | ucretli | hediye | bitmis | yok"""
        if (u.get("email") or "").strip().lower() in S.FREE_ACCESS_EMAILS:
            return "limitsiz"
        if S._is_subscription_active(u):
            return "ucretli" if u.get("subscription_plan") in S.SUBSCRIPTION_PLANS else "hediye"
        return "bitmis" if u.get("subscription_expires_at") else "yok"

    def ends_soon(u: Dict[str, Any], days: int = 7) -> bool:
        exp = _dt(u.get("subscription_expires_at"))
        now = S.utc_now()
        return bool(exp and now < exp <= now + timedelta(days=days)
                    and not u.get("auto_renew") and sub_kind(u) != "limitsiz")

    async def owners(extra: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        """Firma sahibi hesapları; yöneticinin kendi hesabı hariç."""
        docs = await db.users.find(
            {"staff_owner_user_id": NOT_DELETED, "deleted_at": NOT_DELETED, **(extra or {})},
            {"_id": 0, "hashed_password": 0, "picture": 0},
        ).sort("createdAt", -1).to_list(10000)
        return [d for d in docs if (d.get("email") or "").strip().lower() not in S.ADMIN_EMAILS]

    async def owner_or_404(uid: str) -> Dict[str, Any]:
        u = await db.users.find_one({"user_id": uid}, {"_id": 0, "hashed_password": 0})
        if not u or u.get("staff_owner_user_id"):
            raise HTTPException(404, "Firma hesabı bulunamadı")
        if (u.get("email") or "").strip().lower() in S.ADMIN_EMAILS:
            raise HTTPException(400, "Yönetici hesabı buradan değiştirilemez")
        return u

    async def audience(hedef: str, user_id: str = "") -> List[str]:
        if user_id:
            u = await owner_or_404(user_id)
            return [] if u.get("deleted_at") else [u["user_id"]]
        if hedef == "hepsi":
            return [u["user_id"] async for u in db.users.find(
                {"deleted_at": NOT_DELETED, "suspended_at": None}, {"_id": 0, "user_id": 1}) if u.get("user_id")]
        tests = {
            "ucretli": lambda u: sub_kind(u) == "ucretli", "hediye": lambda u: sub_kind(u) == "hediye",
            "abonesiz": lambda u: sub_kind(u) in ("yok", "bitmis"), "bitiyor": ends_soon,
        }
        return [u["user_id"] for u in await owners({"suspended_at": None}) if tests[hedef](u)]

    globals()["audience"] = audience

    async def quote_stats() -> Dict[str, Dict[str, Any]]:
        month = S.utc_now().astimezone(TR).strftime("%Y-%m")
        rows = await db.quotes.aggregate([
            {"$match": {"deletedAt": None}},
            {"$group": {"_id": "$userId", "n": {"$sum": 1}, "last": {"$max": "$createdAt"},
                        "month": {"$sum": {"$cond": [{"$gte": ["$createdAt", month]}, 1, 0]}}}},
        ]).to_list(None)
        return {r["_id"]: r for r in rows}

    # ---------------- Özet ----------------
    @router.get("/admin/overview")
    async def admin_overview(user=Depends(admin_user)):
        now = S.utc_now()
        today = now.astimezone(TR).date()
        days = [(today - timedelta(days=i)).isoformat() for i in range(29, -1, -1)]
        # Günler İstanbul saatine göre; kayıtlar UTC. Bir gün pay bırakılır.
        months = _last_months(now)
        since = _month_floor(months)
        us = await owners()
        stats = await quote_stats()
        own_ids = {u["user_id"] for u in us}

        signups, quotes = dict.fromkeys(days, 0), dict.fromkeys(days, 0)
        quotes_m = dict.fromkeys(months, 0)
        # Teklif saatleri: 4 dilim (0-8, 8-12, 12-18, 18-24) x haftanın 7 günü, İstanbul saati, son 12 ay.
        hours = [[0] * 7 for _ in range(4)]
        top: Dict[str, int] = {}
        for u in us:
            d = _dt(u.get("createdAt"))
            key = d.astimezone(TR).date().isoformat() if d else ""
            if key in signups:
                signups[key] += 1
        async for q in db.quotes.find({"createdAt": {"$gte": since}, "deletedAt": None}, {"_id": 0, "createdAt": 1, "userId": 1}):
            d = _dt(q.get("createdAt"))
            key = d.astimezone(TR).date().isoformat() if d else ""
            if q.get("userId") not in own_ids:
                continue
            if d:
                loc = d.astimezone(TR)
                hours[0 if loc.hour < 8 else 1 if loc.hour < 12 else 2 if loc.hour < 18 else 3][loc.weekday()] += 1
            if key[:7] in quotes_m:
                quotes_m[key[:7]] += 1
            if key in quotes:
                quotes[key] += 1
                top[q["userId"]] = top.get(q["userId"], 0) + 1
        signup_months = [_month(u.get("createdAt")) for u in us]

        kinds = {k: 0 for k in ("ucretli", "hediye", "limitsiz", "bitmis", "yok")}
        active30 = 0
        edge = now - timedelta(days=30)
        for u in us:
            kinds[sub_kind(u)] += 1
            seen = [x for x in (_dt(u.get("last_seen_at")), _dt(stats.get(u["user_id"], {}).get("last"))) if x]
            active30 += int(bool(seen) and max(seen) >= edge)

        comp = {c["userId"]: c async for c in db.companies.find({}, {"_id": 0, "userId": 1, "sirketAdi": 1, **dict.fromkeys(MODULES, 1), "albertGenauClaimed": 1})}

        def row(u):
            return {"user_id": u["user_id"], "ad": (comp.get(u["user_id"]) or {}).get("sirketAdi") or u.get("name") or u.get("email"),
                    "email": u.get("email", ""), "bitis": _iso(u.get("subscription_expires_at")), "kayit": _iso(u.get("createdAt"))}

        revenue: Dict[str, float] = {}
        revenue_m: Dict[str, Dict[str, float]] = {}
        async for p in db.subscription_payments.find({"status": "paid", "sandbox": False}, {"_id": 0, "amount": 1, "currency": 1, "created_at": 1}):
            cur = p.get("currency") or "TRY"
            revenue[cur] = round(revenue.get(cur, 0) + float(p.get("amount") or 0), 2)
            serie = revenue_m.setdefault(cur, dict.fromkeys(months, 0.0))
            if _month(p.get("created_at")) in serie:
                serie[_month(p.get("created_at"))] += float(p.get("amount") or 0)

        return {
            "firma": len(us), "aktif30": active30, "abonelik": kinds,
            "yeni7": sum(signups[d] for d in days[-7:]), "yeni30": sum(signups.values()),
            "teklif30": sum(quotes.values()), "teklifToplam": sum(v["n"] for k, v in stats.items() if k in own_ids),
            "personel": await db.users.count_documents({"staff_owner_user_id": {"$nin": [None, ""]}, "deleted_at": NOT_DELETED}),
            "kayitSerisi": [{"gun": d, "n": signups[d]} for d in days],
            "teklifSerisi": [{"gun": d, "n": quotes[d]} for d in days],
            "firmaAylik": [{"gun": m, "n": sum(1 for x in signup_months if x <= m)} for m in months],
            "teklifAylik": [{"gun": m, "n": quotes_m[m]} for m in months],
            "gelirAylik": {cur: [{"gun": m, "n": round(v, 2)} for m, v in serie.items()] for cur, serie in revenue_m.items()},
            "enCokTeklif": [{"user_id": u["user_id"], "ad": row(u)["ad"], "n": top[u["user_id"]]}
                            for u in sorted((u for u in us if u["user_id"] in top), key=lambda u: -top[u["user_id"]])[:5]],
            "gelir": revenue, "odemeTestModu": "sandbox" in S.IYZICO_BASE_URL,
            "teklifSaat": hours, "hedef": int((await db.admin_settings.find_one({"_id": "panel"}) or {}).get("hedef") or 0),
            "moduller": [{"key": k, "ad": v, "n": sum(1 for uid, c in comp.items() if uid in own_ids and c.get(k))} for k, v in MODULES.items()],
            "bitiyor": [row(u) for u in us if ends_soon(u)],
            "agBekleyen": [row(u) for u in us if (comp.get(u["user_id"]) or {}).get("albertGenauClaimed") and not (comp.get(u["user_id"]) or {}).get("albertGenauEnabled")],
            "dogrulanmamis": [row(u) for u in us if S._email_pending(u)],
            "askida": [row(u) for u in us if u.get("suspended_at")],
            "havaleBekleyen": await db.subscription_payments.count_documents({"status": {"$in": [S.HAVALE_BEKLIYOR, "havale_isleniyor"]}}),
            "sonKayitlar": [row(u) for u in us[:6]],
        }

    @router.put("/admin/target")
    async def admin_target(payload: TargetIn, user=Depends(admin_user)):
        """Panodaki göstergenin hedefi: ulaşılmak istenen ücretli abone sayısı. 0 hedefi kaldırır."""
        await db.admin_settings.update_one({"_id": "panel"}, {"$set": {"hedef": payload.hedef}}, upsert=True)
        await S._admin_audit(user, "sistem", f"Ücretli abone hedefi {payload.hedef} olarak kaydedildi" if payload.hedef else "Ücretli abone hedefi kaldırıldı")
        return {"ok": True}

    # ---------------- Firmalar ----------------
    @router.get("/admin/firms")
    async def admin_firms(user=Depends(admin_user)):
        us = await owners()
        stats = await quote_stats()
        staff: Dict[str, List[str]] = {}
        async for p in db.users.find({"staff_owner_user_id": {"$nin": [None, ""]}, "deleted_at": NOT_DELETED},
                                     {"_id": 0, "staff_owner_user_id": 1, "email": 1}):
            staff.setdefault(p["staff_owner_user_id"], []).append(p.get("email", ""))
        comps: Dict[str, List[Dict[str, Any]]] = {}
        async for c in db.companies.find({}, {"_id": 0, "id": 1, "userId": 1, "sirketAdi": 1, "albertGenauClaimed": 1, **dict.fromkeys(MODULES, 1)}):
            comps.setdefault(c["userId"], []).append(c)
        out = []
        for u in us:
            uid, cs, q = u["user_id"], comps.get(u["user_id"], []), stats.get(u["user_id"], {})
            seen = [x for x in (_dt(u.get("last_seen_at")), _dt(q.get("last"))) if x]
            out.append({
                "user_id": uid, "firma": ", ".join(c.get("sirketAdi") or "" for c in cs if c.get("sirketAdi")),
                "ad": u.get("name", ""), "email": u.get("email", ""), "telefon": u.get("phone", ""),
                "kayit": _iso(u.get("createdAt")), "sonGorulme": max(seen).isoformat() if seen else None,
                "abonelik": sub_kind(u), "plan": u.get("subscription_plan"), "bitis": _iso(u.get("subscription_expires_at")),
                "otoYenileme": bool(u.get("auto_renew")), "bitiyor": ends_soon(u),
                "teklif": q.get("n", 0), "teklifAy": q.get("month", 0),
                "personel": len(staff.get(uid, [])), "personelEposta": staff.get(uid, []),
                "sirketler": [{"id": c["id"], "ad": c.get("sirketAdi") or "", "basvurdu": bool(c.get("albertGenauClaimed")),
                               "moduller": [k for k in MODULES if c.get(k)]} for c in cs if c.get("id")],
                "moduller": [k for k in MODULES if any(c.get(k) for c in cs)],
                "agBekliyor": any(c.get("albertGenauClaimed") and not c.get("albertGenauEnabled") for c in cs),
                "dogrulanmamis": S._email_pending(u), "askida": bool(u.get("suspended_at")), "not": bool(u.get("admin_note")),
            })
        return out

    @router.get("/admin/firms/{uid}")
    async def admin_firm_detail(uid: str, user=Depends(admin_user)):
        u = await owner_or_404(uid)
        counts = {}
        for key, col, q in (("teklif", "quotes", {"deletedAt": None}), ("musteri", "customers", {}), ("servis", "services", {}),
                            ("katalog", "catalog", {}), ("kasa", "kasa", {}), ("tahsilat", "tahsilat", {}),
                            ("sozlesme", "contracts", {}), ("fatura", "invoices", {})):
            counts[key] = await db[col].count_documents({"userId": uid, **q})
        comps = await db.companies.find({"userId": uid}, {"_id": 0, "id": 1, "sirketAdi": 1, "telefon": 1, "adres": 1, "email": 1, "kaynak": 1,
                                                         "albertGenauClaimed": 1, **dict.fromkeys(MODULES, 1)}).to_list(50)
        staff = await db.users.find({"staff_owner_user_id": uid, "deleted_at": NOT_DELETED},
                                    {"_id": 0, "user_id": 1, "name": 1, "email": 1, "staff_role": 1, "last_seen_at": 1}).to_list(200)
        pays = await db.subscription_payments.find({"user_id": uid}, PAY_FIELDS).sort("created_at", -1).to_list(50)
        log = await db.admin_audit.find({"target_user_id": uid}, {"_id": 0, "detail": 0}).sort("at", -1).to_list(30)
        quota = await S._get_quota_state(u)
        lastq = await db.quotes.find({"userId": uid, "deletedAt": None}, {"_id": 0, "createdAt": 1}).sort("createdAt", -1).to_list(1)
        quotes_m = dict.fromkeys(_last_months(S.utc_now()), 0)
        async for q in db.quotes.find({"userId": uid, "deletedAt": None, "createdAt": {"$gte": _month_floor(list(quotes_m))}}, {"_id": 0, "createdAt": 1}):
            if _month(q.get("createdAt")) in quotes_m:
                quotes_m[_month(q.get("createdAt"))] += 1
        seen = [x for x in (_dt(u.get("last_seen_at")), _dt(lastq[0].get("createdAt")) if lastq else None) if x]
        return {
            "user_id": uid, "ad": u.get("name", ""), "email": u.get("email", ""), "telefon": u.get("phone", ""),
            "dil": u.get("language", "tr"), "kayit": _iso(u.get("createdAt")), "sonGorulme": max(seen).isoformat() if seen else None,
            "dogrulanmamis": S._email_pending(u), "sifreli": await has_password(uid),
            "girisYontemi": [n for n, k in (("Google", "google_sub"), ("Apple", "apple_sub")) if u.get(k)],
            "askida": bool(u.get("suspended_at")), "askiNedeni": u.get("suspended_reason", ""), "silindi": bool(u.get("deleted_at")),
            "abonelik": sub_kind(u), "plan": u.get("subscription_plan"), "bitis": _iso(u.get("subscription_expires_at")),
            "otoYenileme": bool(u.get("auto_renew") and u.get("iyzico_sub_ref")), "hediyeKodu": u.get("promo_code"),
            "kotaKullanilan": quota["count"], "kotaLimit": quota["free_limit"],
            "teklifAylik": [{"gun": m, "n": n} for m, n in quotes_m.items()],
            "sayilar": counts, "not": u.get("admin_note", ""),
            "firmalar": [{**c, **{k: bool(c.get(k)) for k in MODULES}, "albertGenauClaimed": bool(c.get("albertGenauClaimed"))} for c in comps],
            "personel": [{**p, "last_seen_at": _iso(p.get("last_seen_at"))} for p in staff],
            "odemeler": [pay_out(p) for p in pays], "islemler": log,
        }

    async def has_password(uid: str) -> bool:
        d = await db.users.find_one({"user_id": uid}, {"_id": 0, "hashed_password": 1}) or {}
        return bool(d.get("hashed_password"))

    @router.post("/admin/firms/{uid}/subscription")
    async def admin_firm_subscription(uid: str, payload: SubscriptionAction, user=Depends(admin_user)):
        u = await owner_or_404(uid)
        label = await S._account_label(uid)
        if payload.islem == "uzat":
            until = await S._apply_promo_days(u, "YONETICI", payload.gun)
            summary = f"{label}: {payload.gun} gün Pro eklendi (yeni bitiş {until.astimezone(TR):%d.%m.%Y})"
        elif payload.islem == "bitir":
            S._block_if_auto_renew(u)
            if not S._is_subscription_active(u) or sub_kind(u) == "limitsiz":
                raise HTTPException(400, "Bitirilecek aktif bir abonelik yok")
            await db.users.update_one({"user_id": uid}, {"$set": {
                "subscription_status": "ended", "subscription_expires_at": S.utc_now_iso()}})
            summary = f"{label}: Pro erişimi sonlandırıldı"
        elif payload.islem == "yenileme_kapat":
            if not u.get("iyzico_sub_ref") or not u.get("auto_renew"):
                raise HTTPException(400, "Otomatik yenilenen bir abonelik yok")
            await S._cancel_auto_renew(u)
            summary = f"{label}: otomatik yenileme kapatıldı"
        else:
            await db.users.update_one({"user_id": uid}, {"$set": {
                "monthly_quote_period": S._current_period_key(), "monthly_quote_count": 0}})
            summary = f"{label}: aylık ücretsiz teklif sayacı sıfırlandı"
        await S._admin_audit(user, "abonelik", summary, uid, {"onceki_bitis": _iso(u.get("subscription_expires_at"))})
        return {"ok": True, "mesaj": summary}

    @router.post("/admin/firms/{uid}/account")
    async def admin_firm_account(uid: str, payload: AccountAction, user=Depends(admin_user)):
        u = await owner_or_404(uid)
        label, act = await S._account_label(uid), payload.islem
        if act == "askiya_al":
            S._block_if_auto_renew(u)
            await db.users.update_one({"user_id": uid}, {"$set": {
                "suspended_at": S.utc_now_iso(), "suspended_reason": payload.neden.strip()}})
            summary = f"{label}: hesap askıya alındı"
        elif act == "askidan_al":
            await db.users.update_one({"user_id": uid}, {"$unset": {"suspended_at": "", "suspended_reason": ""}})
            summary = f"{label}: hesap yeniden açıldı"
        elif act == "sifre_maili":
            if not S.RESEND_API_KEY:
                raise HTTPException(503, "E-posta gönderimi yapılandırılmamış")
            await S._issue_password_reset(u)
            summary = f"{label}: şifre sıfırlama e-postası istendi"
        elif act == "dogrulama_maili":
            if not S._email_pending(u):
                raise HTTPException(400, "E-posta zaten doğrulanmış")
            if not S.RESEND_API_KEY:
                raise HTTPException(503, "E-posta gönderimi yapılandırılmamış")
            await S._issue_email_verification(uid, u["email"], u.get("language", "tr"))
            summary = f"{label}: doğrulama e-postası istendi"
        elif act == "eposta_onayla":
            await db.users.update_one({"user_id": uid}, {"$set": {"email_verified": True}})
            summary = f"{label}: e-posta elle onaylandı"
        else:
            # pw_changed_at'ten önce verilmiş tüm oturumlar (Claude bağlantıları dahil) düşer.
            await db.users.update_one({"user_id": uid}, {"$set": {"pw_changed_at": S._utc()}})
            summary = f"{label}: tüm oturumları kapatıldı"
        await S._admin_audit(user, "hesap", summary, uid, {"neden": payload.neden.strip()} if payload.neden.strip() else None)
        return {"ok": True, "mesaj": summary}

    @router.put("/admin/firms/{uid}/note")
    async def admin_firm_note(uid: str, payload: NoteIn, user=Depends(admin_user)):
        await owner_or_404(uid)
        await db.users.update_one({"user_id": uid}, {"$set": {"admin_note": payload.note.strip()}})
        await S._admin_audit(user, "not", f"{await S._account_label(uid)}: yönetici notu güncellendi", uid)
        return {"ok": True}

    # ---------------- Ödemeler ----------------
    # token ve checkout_form_content ödeme oturumuna aittir, dışarı verilmez.
    PAY_FIELDS = {"_id": 0, "user_id": 1, "plan": 1, "amount": 1, "currency": 1, "status": 1,
                  "recurring": 1, "sandbox": 1, "created_at": 1, "payment_id": 1, "yontem": 1, "havale_kodu": 1}

    def pay_out(p: Dict[str, Any]) -> Dict[str, Any]:
        sb = p.get("sandbox")
        return {"user_id": p.get("user_id"), "plan": p.get("plan"), "tutar": p.get("amount"), "para": p.get("currency") or "TRY",
                "durum": p.get("status"), "otomatik": bool(p.get("recurring")), "tarih": _iso(p.get("created_at")),
                "odemeNo": p.get("payment_id"), "havaleKodu": p.get("havale_kodu"), "tur": "bilinmiyor" if sb is None else ("test" if sb else "gercek")}

    @router.get("/admin/payments")
    async def admin_payments(user=Depends(admin_user), limit: int = Query(300, ge=1, le=1000)):
        rows = await db.subscription_payments.find({}, PAY_FIELDS).sort("created_at", -1).to_list(limit)
        ids = list({r.get("user_id") for r in rows})
        names = {u["user_id"]: u.get("email", "") async for u in db.users.find({"user_id": {"$in": ids}}, {"_id": 0, "user_id": 1, "email": 1})}
        comps = {c["userId"]: c.get("sirketAdi", "") async for c in db.companies.find({"userId": {"$in": ids}}, {"_id": 0, "userId": 1, "sirketAdi": 1})}
        return {"testModu": "sandbox" in S.IYZICO_BASE_URL,
                "odemeler": [{**pay_out(r), "firma": comps.get(r.get("user_id")) or names.get(r.get("user_id")) or "Silinmiş hesap"} for r in rows]}

    # ---------------- Havale / EFT ----------------
    @router.get("/admin/havale")
    async def admin_havale(user=Depends(admin_user)):
        d = await db.app_settings.find_one({"_id": "havale"}) or {}
        rows = await db.subscription_payments.find({"status": {"$in": [S.HAVALE_BEKLIYOR, "havale_isleniyor"]}}, {"_id": 0}).sort("created_at", 1).to_list(300)
        out = []
        for r in rows:
            c = await db.companies.find_one({"id": r["company_id"]} if r["company_id"] else {"userId": r["user_id"]}, {"_id": 0, "sirketAdi": 1}) or {}
            u = await db.users.find_one({"user_id": r["user_id"]}, {"_id": 0, "email": 1, "phone": 1}) or {}
            out.append({"kod": r["havale_kodu"], "user_id": r["user_id"], "firma": c.get("sirketAdi") or u.get("email") or "", "email": u.get("email", ""),
                        "telefon": u.get("phone") or "", "moduller": [S.MODUL_ADLARI[m] for m in r["sepet"]], "donem": r["donem"],
                        "tutar": r["amount"], "para": r["currency"], "tarih": _iso(r["created_at"]), "fatura": r.get("fatura") or {}})
        return {"hesap": {"hesaplar": S.havale_hesaplari(d), "unvan": d.get("unvan", ""), "aktif": bool(d.get("aktif"))}, "talepler": out}

    @router.put("/admin/havale")
    async def admin_havale_hesap(payload: HavaleHesapIn, user=Depends(admin_user)):
        hesaplar = []
        for i, x in enumerate(payload.hesaplar, 1):
            iban, swift = (re.sub(r"\s", "", v).upper() for v in (x.iban, x.swift))
            if not S.iban_gecerli(iban):
                raise HTTPException(422, f"{i}. hesabın IBAN'ı hatalı. TR ile başlayan 26 haneyi kontrol edin.")
            if swift and not re.fullmatch(r"[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?", swift):
                raise HTTPException(422, f"{i}. hesabın SWIFT kodu 8 ya da 11 karakter olmalı")
            hesaplar.append({"para": x.para, "iban": iban, "banka": x.banka.strip(), "swift": swift})
        if len({h["iban"] for h in hesaplar}) != len(hesaplar):
            raise HTTPException(422, "Aynı IBAN iki kez yazılmış")
        if payload.aktif and not (hesaplar and payload.unvan.strip()):
            raise HTTPException(422, "Açmak için en az bir IBAN ve alıcı unvanı gerekli")
        await db.app_settings.update_one({"_id": "havale"}, {
            "$set": {"hesaplar": hesaplar, "unvan": payload.unvan.strip(), "aktif": payload.aktif},
            "$unset": {"iban": "", "banka": ""}}, upsert=True)
        sonlar = ", ".join(f"{h['para']} {h['iban'][-4:]}" for h in hesaplar) or "yok"
        await S._admin_audit(user, "odeme", f"Havale hesapları kaydedildi ({sonlar}), seçenek {'açık' if payload.aktif else 'kapalı'}")
        return {"ok": True}

    @router.post("/admin/havale/{kod}")
    async def admin_havale_karar(kod: str, payload: HavaleKararIn, user=Depends(admin_user)):
        t = await db.subscription_payments.find_one({"havale_kodu": kod}, {"_id": 0})
        if not t:
            raise HTTPException(404, "Talep bulunamadı")
        token, uid = t["token"], t["user_id"]
        modul = " + ".join(S.MODUL_ADLARI[m] for m in t["sepet"])
        # Sabit $/€ abonelik: müşteri Türkçe bilmeyebilir, bildirim kendi dilinde gider.
        abone = t["plan"] != S.MODUL_PLAN
        dil = ((await db.users.find_one({"user_id": uid}, {"_id": 0, "language": 1}) or {}).get("language") or "tr") if abone else "tr"
        ek_not = payload.neden.strip()
        if payload.islem == "reddet":
            r = await db.subscription_payments.update_one({"token": token, "status": S.HAVALE_BEKLIYOR}, {
                "$set": {"status": "reddedildi", "red_nedeni": payload.neden.strip(), "karar_at": S.utc_now_iso()}, "$unset": {"acik_talep": ""}})
            if not r.modified_count:
                raise HTTPException(409, "Bu talep artık beklemiyor. Sayfayı yenileyin.")
            baslik, mesaj = {
                "de": ("Überweisung nicht bestätigt", f"Die Zahlungsanfrage {kod} wurde nicht bestätigt. {ek_not or 'Bei Fragen schreiben Sie uns bitte.'}"),
                "en": ("Bank transfer not confirmed", f"Payment request {kod} was not confirmed. {ek_not or 'Please contact us for details.'}"),
            }.get(dil, ("Havale talebi onaylanmadı", f"{kod} kodlu ödeme talebi onaylanmadı. {ek_not or 'Ayrıntı için bize yazın.'}"))
            S._bg(S._notify_user(uid, f"{token}:red", "olay", baslik, mesaj, "/subscription" if abone else "/moduller", kind="abonelik"))
            await S._admin_audit(user, "odeme", f"{await S._account_label(uid)}: {kod} havale talebi reddedildi", uid, {"neden": payload.neden.strip()})
            return {"ok": True}
        if (t["company_id"] and not await db.companies.find_one({"id": t["company_id"]}, {"_id": 1})) or not await db.users.find_one({"user_id": uid}, {"_id": 1}):
            raise HTTPException(409, "Firma ya da hesap silinmiş, modül açılamaz")
        # Önce kilitlenir (müşteri o anda iptal edemesin). Yarıda kalan onay yeniden
        # denenebilir: _modul_haklarini_uzat aynı token için ikinci kez süre eklemez.
        r = await db.subscription_payments.update_one({"token": token, "status": {"$in": [S.HAVALE_BEKLIYOR, "havale_isleniyor"]}}, {"$set": {"status": "havale_isleniyor"}})
        if not r.matched_count:
            raise HTTPException(409, "Bu talep artık beklemiyor. Sayfayı yenileyin.")
        await S._modul_odemesini_isle(t, kod)
        await db.subscription_payments.update_one({"token": token}, {"$set": {"onaylayan": user.get("email", ""), "karar_at": S.utc_now_iso()}, "$unset": {"acik_talep": ""}})
        baslik, mesaj = {
            "de": ("Ihr Abonnement ist aktiv", "Ihre Zahlung ist eingegangen. Ihr Jahresabonnement ist freigeschaltet."),
            "en": ("Your subscription is active", "Your payment has arrived. Your annual subscription is now active."),
        }.get(dil, ("Modülünüz açıldı", f"Ödemeniz ulaştı. {modul} {'1 yıl' if t['donem'] == 'yillik' else '1 ay'} açık."))
        S._bg(S._notify_user(uid, f"{token}:onay", "olay", baslik, mesaj, "/subscription" if abone else "/moduller", kind="abonelik"))
        await S._admin_audit(user, "odeme", f"{await S._account_label(uid)}: {kod} havalesi onaylandı, {modul} açıldı ({t['amount']:.2f} {'TL' if t['currency'] == 'TRY' else t['currency']})", uid)
        return {"ok": True}

    # ---------------- Kodlar ve kampanyalar ----------------
    @router.delete("/admin/promo-codes/{code}")
    async def admin_delete_promo(code: str, user=Depends(admin_user)):
        r = await db.promo_codes.delete_one({"code": code.upper(), "used": False})
        if not r.deleted_count:
            raise HTTPException(404, "Kullanılmamış böyle bir kod yok")
        await S._admin_audit(user, "kod", f"{code.upper()} kodu iptal edildi")
        return {"ok": True}

    @router.get("/admin/campaigns")
    async def admin_campaigns(user=Depends(admin_user)):
        rows = {c: {**v, "active": True} for c, v in S.CAMPAIGN_PROMO_CODES.items()}
        async for d in db.promo_campaigns.find({}):
            rows[d.pop("_id")] = {k: d[k] for k in ("duration_days", "max_uses", "active")}
        return [{"code": c, **v, "used": await db.promo_redemptions.count_documents({"code": c})} for c, v in sorted(rows.items())]

    @router.put("/admin/campaigns/{code}")
    async def admin_put_campaign(code: str, payload: CampaignIn, user=Depends(admin_user)):
        code = code.strip().upper().replace("İ", "I")
        if not re.fullmatch(r"[A-Z0-9]{4,20}", code):
            raise HTTPException(422, "Kod 4-20 karakter, yalnız İngilizce harf ve rakam olmalı")
        if await db.promo_codes.find_one({"code": code}, {"_id": 1}):
            raise HTTPException(409, "Bu kod tek kullanımlık hediye kodu olarak kullanılıyor")
        await db.promo_campaigns.update_one({"_id": code}, {"$set": payload.model_dump()}, upsert=True)
        await S._admin_audit(user, "kod", f"{code} kampanyası: {payload.duration_days} gün, {payload.max_uses} kişi, {'açık' if payload.active else 'kapalı'}")
        return {"ok": True}

    # ---------------- Sistem ve kayıtlar ----------------
    @router.get("/admin/system")
    async def admin_system(user=Depends(admin_user)):
        week = (S.utc_now() - timedelta(days=7)).isoformat()
        errs = await db.notify_log.find({"durum": {"$regex": "^hata"}, "createdAt": {"$gte": week}},
                                        {"_id": 0, "tip": 1, "kanal": 1, "durum": 1, "createdAt": 1}).sort("createdAt", -1).to_list(30)
        sandbox = "sandbox" in S.IYZICO_BASE_URL
        pay_ok = bool(S.IYZICO_API_KEY and S.IYZICO_SECRET_KEY)
        return {
            "servisler": [
                {"ad": "Ödeme (iyzico)", "durum": "kapali" if not pay_ok else ("test" if sandbox else "acik")},
                {"ad": "Otomatik yenilenen abonelik", "durum": "acik" if S.IYZICO_SUB_PLANS else "kapali"},
                {"ad": "E-posta (Resend)", "durum": "acik" if S.RESEND_API_KEY else "kapali"},
                {"ad": "WhatsApp / SMS (Twilio)", "durum": "acik" if S.TWILIO_ACCOUNT_SID and S.TWILIO_AUTH_TOKEN else "kapali"},
                {"ad": "Yapay zekâ (Anthropic)", "durum": "acik" if S.ANTHROPIC_API_KEY else "kapali"},
                {"ad": "Google ile giriş", "durum": "acik" if S.GOOGLE_ENABLED else "kapali"},
                {"ad": "Tarayıcı bildirimi", "durum": "acik" if S.VAPID_PUBLIC_KEY and S.VAPID_PRIVATE_KEY else "kapali"},
                {"ad": "Gecelik yedek", "durum": "acik" if S._backup_s3()[0] else "kapali"},
            ],
            "hatalar": errs,
        }

    @router.get("/admin/audit")
    async def admin_audit(user=Depends(admin_user), limit: int = Query(200, ge=1, le=500)):
        return await db.admin_audit.find({}, {"_id": 0, "detail": 0}).sort("at", -1).to_list(limit)
