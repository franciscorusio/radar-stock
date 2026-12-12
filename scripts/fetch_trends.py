#!/usr/bin/env python3
"""
StockRadar · Descarga de tendencias reales (se ejecuta a diario en GitHub Actions).

Fuentes:
  - Google Trends "Trending now" (RSS oficial público) para Chile y varios países.
  - Mercado Libre Chile: términos en tendencia (API oficial). Requiere los secretos
    ML_CLIENT_ID y ML_CLIENT_SECRET de una app gratuita en developers.mercadolibre.cl.

Escribe data/trends.json. Si una fuente falla, se guarda el motivo (nunca datos inventados)
y se conservan los últimos datos buenos de esa fuente.
"""
import json
import os
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

OUT = os.path.join(os.path.dirname(__file__), "..", "data", "trends.json")
UA = {"User-Agent": "Mozilla/5.0 (StockRadar trends bot)"}
HT = "{https://trends.google.com/trending/rss}"
WORLD = [("US", "EE.UU."), ("MX", "México"), ("ES", "España"), ("BR", "Brasil"), ("AR", "Argentina"), ("GB", "Reino Unido")]
now = lambda: datetime.now(timezone.utc).isoformat(timespec="seconds")


def get(url, data=None, headers=None):
    req = urllib.request.Request(url, data=data, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def google_rss(geo):
    root = ET.fromstring(get(f"https://trends.google.com/trending/rss?geo={geo}"))
    items = []
    for it in root.iter("item"):
        news = [
            {
                "title": (n.findtext(f"{HT}news_item_title") or "").strip(),
                "url": (n.findtext(f"{HT}news_item_url") or "").strip(),
                "source": (n.findtext(f"{HT}news_item_source") or "").strip(),
            }
            for n in it.findall(f"{HT}news_item")
        ]
        items.append({
            "title": (it.findtext("title") or "").strip(),
            "traffic": (it.findtext(f"{HT}approx_traffic") or "").strip(),
            "url": news[0]["url"] if news else f"https://trends.google.com/trending?geo={geo}",
            "news": news[:2],
        })
    return items


def parse_traffic(t):
    t = (t or "").replace("+", "").replace(",", "").strip().upper()
    mult = 1
    if t.endswith("K"):
        mult, t = 1_000, t[:-1]
    elif t.endswith("M"):
        mult, t = 1_000_000, t[:-1]
    try:
        return float(t) * mult
    except ValueError:
        return 0


def mercadolibre():
    cid, secret = os.environ.get("ML_CLIENT_ID"), os.environ.get("ML_CLIENT_SECRET")
    if not cid or not secret:
        return None, "Para ver tendencias de Mercado Libre Chile, agrega los secretos ML_CLIENT_ID y ML_CLIENT_SECRET al repositorio (ver README)."
    body = urllib.parse.urlencode({"grant_type": "client_credentials", "client_id": cid, "client_secret": secret}).encode()
    tok = json.loads(get("https://api.mercadolibre.com/oauth/token", body, {"Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json"}))["access_token"]
    data = json.loads(get("https://api.mercadolibre.com/trends/MLC", headers={"Authorization": f"Bearer {tok}"}))
    return [{"title": d.get("keyword", ""), "url": d.get("url", "")} for d in data if d.get("keyword")], None


def main():
    try:
        with open(OUT, encoding="utf-8") as f:
            prev = json.load(f)
    except Exception:
        prev = {"sources": {}}
    srcs = prev.get("sources", {})
    errors = []

    try:
        srcs["google_cl"] = {"label": "Google Trends · Chile", "url": "https://trends.google.com/trending?geo=CL", "fetchedAt": now(), "items": google_rss("CL")}
    except Exception as e:  # noqa: BLE001
        errors.append(f"google_cl: {e}")
        srcs.setdefault("google_cl", {})["note"] = f"Última actualización fallida: {e}"

    world, ok = [], 0
    for geo, name in WORLD:
        try:
            for it in google_rss(geo):
                world.append({**it, "geo": name})
            ok += 1
        except Exception as e:  # noqa: BLE001
            errors.append(f"google_{geo}: {e}")
    if ok:
        world.sort(key=lambda x: parse_traffic(x.get("traffic")), reverse=True)
        srcs["google_world"] = {"label": "Google Trends · " + ", ".join(n for _, n in WORLD), "url": "https://trends.google.com/trending", "fetchedAt": now(), "items": world[:40]}

    try:
        items, note = mercadolibre()
        if items is not None:
            srcs["ml_cl"] = {"label": "Mercado Libre Chile · tendencias", "url": "https://tendencias.mercadolibre.cl", "fetchedAt": now(), "items": items}
        else:
            srcs["ml_cl"] = {"label": "Mercado Libre Chile", "url": "https://tendencias.mercadolibre.cl", "note": note, "items": []}
    except Exception as e:  # noqa: BLE001
        errors.append(f"ml_cl: {e}")
        srcs.setdefault("ml_cl", {"label": "Mercado Libre Chile", "url": "https://tendencias.mercadolibre.cl", "items": []})["note"] = f"Última actualización fallida: {e}"

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"updatedAt": now(), "sources": srcs, "errors": errors}, f, ensure_ascii=False, indent=1)
    print("OK" if not errors else "Con errores:\n" + "\n".join(errors))
    return 0


if __name__ == "__main__":
    sys.exit(main())
