"""Write data/visitors.json from GoatCounter: total visits, visits per country, and institutions.

Institutions are GoatCounter events whose path is  inst/<country code>/<institution name>
(sent by assets/readers.js). Needs the GOATCOUNTER_TOKEN secret (an API key with
"Read statistics" permission) and optionally GOATCOUNTER_CODE (default: ahmedameen).
Without a token it does nothing.
"""
import datetime as dt
import json
import os
import sys
import time
import urllib.parse
import urllib.request

CODE = os.environ.get("GOATCOUNTER_CODE") or "ahmedameen"
TOKEN = os.environ.get("GOATCOUNTER_TOKEN", "").strip()
API = f"https://{CODE}.goatcounter.com/api/v0"
START = "2026-01-01"
OUT = os.path.join(os.path.dirname(__file__), "..", "data", "visitors.json")


def get(path, **params):
    params.setdefault("start", START)
    params.setdefault("end", (dt.date.today() + dt.timedelta(days=1)).isoformat())
    url = f"{API}{path}?{urllib.parse.urlencode(params, doseq=True)}"
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 3:      # rate limited: wait and retry
                time.sleep(5 * (attempt + 1))
                continue
            body = e.read().decode("utf-8", "replace")[:300]
            if e.code == 404:                      # no statistics recorded yet
                print(f"404 for {path}: {body}")
                return {}
            print(f"HTTP {e.code} for {path}: {body}")
            raise


def main():
    if not TOKEN:
        print("GOATCOUNTER_TOKEN not set; nothing to do.")
        return 0

    total = get("/stats/total")
    visits = total.get("total", 0)

    countries = []
    for s in get("/stats/locations", limit=200).get("stats", []):
        if s.get("id") and s.get("count"):
            countries.append({"code": s["id"][:2].upper(), "name": s.get("name") or s["id"], "count": s["count"]})
    merged = {}
    for c in countries:                       # regions (e.g. "EG-C") fold into their country
        m = merged.setdefault(c["code"], {**c, "count": 0})
        m["count"] += c["count"]
    countries = sorted(merged.values(), key=lambda c: -c["count"])

    institutions, seen, exclude = {}, set(), []
    while True:
        page = get("/stats/hits", limit=100, exclude_paths=exclude)
        for h in page.get("hits", []):
            exclude.append(h.get("path_id") or h.get("id"))
            p = h.get("path", "")
            if h.get("event") and p.startswith("inst/"):
                _, cc, name = (p.split("/", 2) + ["", ""])[:3]
                if not name:
                    continue
                key = name.lower()
                i = institutions.setdefault(key, {"name": name, "country": cc if cc != "--" else "", "count": 0})
                i["count"] += h.get("count", 0)
        if not page.get("more") or len(exclude) in seen:
            break
        seen.add(len(exclude))

    data = {
        "updated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "visits": visits,
        "countries": countries,
        "institutions": sorted(institutions.values(), key=lambda i: (-i["count"], i["name"])),
    }
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print(f"visits={visits} countries={len(countries)} institutions={len(institutions)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
