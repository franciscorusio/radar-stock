#!/usr/bin/env python3
"""
StockRadar · Productos y videos virales por rubro (corre a diario en GitHub Actions).

Solo fuentes oficiales con acceso gratuito. Cada una se activa con secretos del repositorio:
  - YouTube Data API v3 ............ YOUTUBE_API_KEY
  - Mercado Libre Chile ............ ML_CLIENT_ID, ML_CLIENT_SECRET
  - AliExpress (afiliados) ......... ALI_APP_KEY, ALI_APP_SECRET, ALI_TRACKING_ID
TikTok y Amazon no ofrecen una API pública y gratuita de tendencias: se informan como no disponibles.

Escribe data/viral.json. Una fuente que falla guarda el motivo y conserva sus últimos datos buenos.
Nunca se escriben datos inventados.
"""
import hashlib
import hmac
import json
import os
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "data", "viral.json")
RUBROS = json.load(open(os.path.join(ROOT, "data", "rubros.json"), encoding="utf-8"))
UA = {"User-Agent": "Mozilla/5.0 (StockRadar viral bot)", "Accept": "application/json"}
NOW = datetime.now(timezone.utc)
iso = lambda d=None: (d or datetime.now(timezone.utc)).isoformat(timespec="seconds")


def get_json(url, data=None, headers=None):
    req = urllib.request.Request(url, data=data, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())


# Videos que no sirven para vender (música, juegos, noticias…): se descartan
NOISE = ["official music video", "video oficial", "lyrics", "letra", "trailer", "gameplay", "capitulo", "episodio", "noticias", "en vivo", "karaoke", "remix"]


def norm(s):
    return unicodedata.normalize("NFD", str(s or "").lower()).encode("ascii", "ignore").decode()


# ---------------------------------------------------------------- YouTube
def youtube(key):
    base = "https://www.googleapis.com/youtube/v3"
    after = (NOW - timedelta(days=14)).strftime("%Y-%m-%dT%H:%M:%SZ")

    def stats(ids):
        if not ids:
            return []
        q = urllib.parse.urlencode({"part": "snippet,statistics", "id": ",".join(ids), "key": key})
        out = []
        for v in get_json(f"{base}/videos?{q}").get("items", []):
            sn, st = v["snippet"], v.get("statistics", {})
            pub = datetime.fromisoformat(sn["publishedAt"].replace("Z", "+00:00"))
            days = max((NOW - pub).total_seconds() / 86400, 0.5)
            views = int(st.get("viewCount", 0))
            out.append({
                "title": sn["title"], "channel": sn["channelTitle"], "url": f"https://www.youtube.com/watch?v={v['id']}",
                "thumb": (sn.get("thumbnails", {}).get("medium") or {}).get("url", ""),
                "views": views, "likes": int(st.get("likeCount", 0)) if "likeCount" in st else None,
                "publishedAt": sn["publishedAt"], "viewsPerDay": round(views / days),
            })
        return sorted(out, key=lambda x: x["viewsPerDay"], reverse=True)

    by_rubro, errors = {}, []
    for r in RUBROS:  # search.list cuesta 100 unidades; 15 rubros ≈ 1.500 de las 10.000 diarias gratis
        try:
            q = urllib.parse.urlencode({"part": "id", "type": "video", "q": r["yt_q"], "order": "viewCount", "publishedAfter": after,
                                        "regionCode": "CL", "relevanceLanguage": "es", "maxResults": 15, "key": key})
            ids = [i["id"]["videoId"] for i in get_json(f"{base}/search?{q}").get("items", [])]
            vids = [v for v in stats(ids) if not any(n in norm(v["title"]) for n in NOISE)]
            by_rubro[r["id"]] = vids[:10]
        except Exception as e:  # noqa: BLE001
            errors.append(f"youtube {r['id']}: {e}")
    general = {}
    for region in ("CL", "US"):
        try:
            q = urllib.parse.urlencode({"part": "id", "chart": "mostPopular", "regionCode": region, "maxResults": 25, "key": key})
            ids = [i["id"] for i in get_json(f"{base}/videos?{q}").get("items", [])]
            general[region] = stats(ids)
        except Exception as e:  # noqa: BLE001
            errors.append(f"youtube mostPopular {region}: {e}")
    return {"byRubro": by_rubro, "general": general}, errors


# ---------------------------------------------------------------- Mercado Libre
def mercadolibre(cid, secret):
    body = urllib.parse.urlencode({"grant_type": "client_credentials", "client_id": cid, "client_secret": secret}).encode()
    tok = get_json("https://api.mercadolibre.com/oauth/token", body, {"Content-Type": "application/x-www-form-urlencoded"})["access_token"]
    H = {"Authorization": f"Bearer {tok}"}
    api = lambda path: get_json(f"https://api.mercadolibre.com{path}", headers=H)
    wanted = [k for r in RUBROS for k in r["ml"]]
    cats = [c for c in api("/sites/MLC/categories") if any(k in norm(c["name"]) for k in wanted)]
    out, errors = [], []
    for c in cats:
        entry = {"id": c["id"], "name": c["name"], "best": [], "growing": [], "wanted": []}
        try:
            tr = api(f"/trends/MLC/{c['id']}")
            # Según la documentación de ML: los 10 primeros son las búsquedas de mayor crecimiento,
            # los 20 siguientes las más buscadas.
            entry["growing"] = [{"keyword": t["keyword"], "url": t.get("url", "")} for t in tr[:10]]
            entry["wanted"] = [{"keyword": t["keyword"], "url": t.get("url", "")} for t in tr[10:30]]
        except Exception as e:  # noqa: BLE001
            errors.append(f"ml trends {c['id']}: {e}")
        try:
            hl = api(f"/highlights/MLC/category/{c['id']}").get("content", [])[:10]
            items = [h for h in hl if h.get("type") == "ITEM"]
            prods = [h for h in hl if h.get("type") in ("PRODUCT", "USER_PRODUCT")]
            got = {}
            if items:
                for it in api("/items?ids=" + ",".join(h["id"] for h in items) + "&attributes=id,title,price,permalink,thumbnail"):
                    b = it.get("body", {})
                    if it.get("code") == 200:
                        got[b["id"]] = {"title": b.get("title"), "price": b.get("price"), "url": b.get("permalink"), "thumb": b.get("thumbnail")}
            for h in prods:
                try:
                    p = api(f"/products/{h['id']}") if h["type"] == "PRODUCT" else api(f"/user-products/{h['id']}")
                    bb = p.get("buy_box_winner") or {}
                    pics = p.get("pictures") or [{}]
                    got[h["id"]] = {"title": p.get("name"), "price": bb.get("price"), "url": p.get("permalink") or f"https://www.mercadolibre.cl/p/{h['id']}", "thumb": pics[0].get("url")}
                except Exception as e:  # noqa: BLE001
                    errors.append(f"ml product {h['id']}: {e}")
            entry["best"] = [{**got[h["id"]], "position": h.get("position")} for h in hl if h["id"] in got and got[h["id"]].get("title")]
        except Exception as e:  # noqa: BLE001
            errors.append(f"ml highlights {c['id']}: {e}")
        out.append(entry)
    return {"categories": out}, errors


# ---------------------------------------------------------------- AliExpress (programa de afiliados)
def aliexpress(app_key, secret, tracking):
    by_rubro, errors = {}, []
    for r in RUBROS:
        params = {
            "app_key": app_key, "method": "aliexpress.affiliate.hotproduct.query", "sign_method": "sha256",
            "timestamp": str(int(time.time() * 1000)), "keywords": r["ali_kw"], "target_currency": "USD",
            "target_language": "ES", "ship_to_country": "CL", "sort": "LAST_VOLUME_DESC", "page_size": "10",
            "tracking_id": tracking,
        }
        base = "".join(f"{k}{params[k]}" for k in sorted(params))
        params["sign"] = hmac.new(secret.encode(), base.encode(), hashlib.sha256).hexdigest().upper()
        try:
            data = get_json("https://api-sg.aliexpress.com/sync?" + urllib.parse.urlencode(params))
            res = data.get("aliexpress_affiliate_hotproduct_query_response", {}).get("resp_result", {})
            if res.get("resp_code") not in (200, "200"):
                raise RuntimeError(res.get("resp_msg") or json.dumps(data)[:200])
            prods = (res.get("result") or {}).get("products", {}).get("product", [])
            by_rubro[r["id"]] = [{
                "title": p.get("product_title"), "price": p.get("target_sale_price") or p.get("sale_price"),
                "currency": p.get("target_sale_price_currency") or "USD", "orders": p.get("lastest_volume"),
                "rating": p.get("evaluate_rate"), "url": p.get("promotion_link") or p.get("product_detail_url"),
                "thumb": p.get("product_main_image_url"),
            } for p in prods]
        except Exception as e:  # noqa: BLE001
            errors.append(f"aliexpress {r['id']}: {e}")
    return {"byRubro": by_rubro}, errors


def main():
    try:
        prev = json.load(open(OUT, encoding="utf-8"))
    except Exception:
        prev = {}
    srcs = prev.get("sources", {})
    errors = []

    def run(name, label, url, fn, env_keys, how):
        vals = [os.environ.get(k) for k in env_keys]
        old = srcs.get(name, {})
        if not all(vals):
            srcs[name] = {**old, "label": label, "url": url, "note": f"Fuente no conectada: agrega los secretos {', '.join(env_keys)} al repositorio. {how}"} if not old.get("fetchedAt") \
                else {**old, "label": label, "url": url}
            return
        try:
            data, errs = fn(*vals)
            errors.extend(errs)
            srcs[name] = {"label": label, "url": url, "fetchedAt": iso(), **data, **({"partialErrors": len(errs)} if errs else {})}
        except Exception as e:  # noqa: BLE001
            errors.append(f"{name}: {e}")
            srcs[name] = {**old, "label": label, "url": url, "note": f"Última actualización fallida ({iso()[:10]}): {e}"}

    run("youtube", "YouTube", "https://www.youtube.com", youtube, ["YOUTUBE_API_KEY"], "Clave gratis en console.cloud.google.com (YouTube Data API v3).")
    run("ml", "Mercado Libre Chile", "https://www.mercadolibre.cl", mercadolibre, ["ML_CLIENT_ID", "ML_CLIENT_SECRET"], "App gratis en developers.mercadolibre.cl.")
    run("aliexpress", "AliExpress", "https://www.aliexpress.com", aliexpress, ["ALI_APP_KEY", "ALI_APP_SECRET", "ALI_TRACKING_ID"], "Cuenta gratis en portals.aliexpress.com y app en openservice.aliexpress.com.")
    srcs["tiktok"] = {"label": "TikTok", "url": "https://ads.tiktok.com/business/creativecenter", "unavailable": True,
                      "note": "TikTok no ofrece una API pública y gratuita de productos en tendencia. Puedes revisarlos a mano en TikTok Creative Center (enlace)."}
    srcs["amazon"] = {"label": "Amazon", "url": "https://www.amazon.com/gp/bestsellers", "unavailable": True,
                      "note": "Amazon no ofrece una API gratuita de más vendidos (su API exige ser afiliado con ventas). Puedes revisar la lista Best Sellers a mano (enlace)."}

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"updatedAt": iso(), "sources": srcs, "errors": errors[:50]}, f, ensure_ascii=False, indent=1)
    print("OK" if not errors else f"Con {len(errors)} errores:\n" + "\n".join(errors[:20]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
