#!/usr/bin/env python3
"""
Profile sync agent for ahmed.ameen.qalampk.nl
=============================================

Reads   data/curated.json   (hand-edited: ids, text, annotated publications)
Writes  data/live.json      (machine-generated: metrics, per-paper citations,
                             newly discovered works, latest videos)

Sources
  ORCID            public API, no key                       -> works list
  OpenAlex         public API, no key                       -> metrics + works + per-paper citations
  Crossref         public API, no key                       -> per-DOI citations + metadata for new DOIs
  Google Scholar   public profile page (or SERPAPI_KEY)     -> metrics + per-title citations
  YouTube          public RSS feed, no key                  -> latest videos (YOUTUBE_API_KEY adds subscriber count)
  Scopus           needs SCOPUS_API_KEY (+ SCOPUS_INSTTOKEN) -> metrics + Scopus-indexed list
  Web of Science   needs WOS_API_KEY (Starter API)          -> documents + times cited
  ResearchGate / Academia.edu / LinkedIn: no public API, scraping forbidden by their
  terms -> values come from curated.json "manualMetrics".

Every source is isolated: if one fails, its previous value in live.json is kept and
marked "stale", so a blocked request never blanks the website.

Standard library only (Python 3.9+). Run:  python scripts/sync.py
"""
from __future__ import annotations

import html
import json
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CURATED = ROOT / "data" / "curated.json"
LIVE = ROOT / "data" / "live.json"

BROWSER_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/130.0 Safari/537.36")
API_UA = "academic-profile-sync/1.0 (+https://ahmed.ameen.qalampk.nl/)"
# OpenAlex/Crossref "polite pool": optional contact address, set as a repo secret if wanted.
CONTACT = os.environ.get("SYNC_CONTACT_EMAIL", "")


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def http(url: str, *, headers: dict | None = None, browser: bool = False, retries: int = 2) -> str:
    h = {"User-Agent": BROWSER_UA if browser else API_UA, "Accept-Language": "en-US,en;q=0.9"}
    h.update(headers or {})
    last = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers=h)
            with urllib.request.urlopen(req, timeout=40) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:  # noqa: BLE001
            last = e
            code = getattr(e, "code", None)
            if code in (400, 401, 403, 404):
                break
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"{url.split('?')[0]} -> {last}")


def jget(url: str, **kw):
    return json.loads(http(url, headers={"Accept": "application/json", **kw.pop("headers", {})}, **kw))


def norm_doi(d: str | None) -> str:
    if not d:
        return ""
    d = urllib.parse.unquote(d.strip().lower())
    return re.sub(r"^(https?://(dx\.)?doi\.org/|doi:\s*)", "", d)


def norm_title(t: str | None) -> str:
    if not t:
        return ""
    t = unicodedata.normalize("NFKD", html.unescape(t))
    t = "".join(c for c in t if not unicodedata.combining(c)).lower()
    t = t.replace("ـ", "")  # Arabic tatweel
    t = re.sub("[آأإ]", "ا", t).replace("ة", "ه").replace("ى", "ي")
    return re.sub(r"[\W_]+", " ", t).strip()


def title_key(t: str) -> str:
    """First 8 significant words — tolerant of subtitle / punctuation differences."""
    return " ".join(norm_title(t).split()[:8])


STOP = set("the a an of in on and for at to by from with its as study case light some new".split())


def words(t: str) -> set:
    return {w for w in norm_title(t).split() if len(w) > 2 and w not in STOP}


def similar(a: str, b: str, threshold: float = 0.6) -> bool:
    """Overlap coefficient on significant words: catches 'Küçük Cami of Athens' vs a longer variant."""
    wa, wb = words(a), words(b)
    if len(wa) < 3 or len(wb) < 3:
        return norm_title(a) == norm_title(b)
    return len(wa & wb) / min(len(wa), len(wb)) >= threshold


# --------------------------------------------------------------------------- sources

def src_orcid(ids):
    orcid = ids["orcid"]
    data = jget(f"https://pub.orcid.org/v3.0/{orcid}/works")
    works = []
    for g in data.get("group", []):
        s = g["work-summary"][0]
        doi = ""
        for e in (s.get("external-ids") or {}).get("external-id", []):
            if e.get("external-id-type") == "doi":
                doi = norm_doi(e.get("external-id-value"))
        year = ((s.get("publication-date") or {}).get("year") or {}).get("value")
        works.append({
            "title": ((s.get("title") or {}).get("title") or {}).get("value", ""),
            "year": int(year) if year else None,
            "doi": doi,
            "type": s.get("type", ""),
            "venue": (s.get("journal-title") or {}).get("value", "") if s.get("journal-title") else "",
            "url": (s.get("url") or {}).get("value", "") if s.get("url") else "",
        })
    return {"works": works, "count": len(works)}


def src_openalex(ids):
    q = f"&mailto={urllib.parse.quote(CONTACT)}" if CONTACT else ""
    author_ref = ids.get("openalexAuthorId") or f"orcid:{ids['orcid']}"
    a = jget(f"https://api.openalex.org/authors/{author_ref}?{q.lstrip('&')}")
    aid = a["id"].rsplit("/", 1)[-1]
    works, cursor = [], "*"
    while cursor:
        page = jget(f"https://api.openalex.org/works?filter=author.id:{aid}&per-page=200&cursor={cursor}{q}")
        for w in page["results"]:
            loc = w.get("primary_location") or {}
            src = loc.get("source") or {}
            b = w.get("biblio") or {}
            pages = "–".join(p for p in [b.get("first_page"), b.get("last_page")] if p)
            vol = (b.get("volume") or "") + (f"({b['issue']})" if b.get("issue") else "")
            works.append({
                "title": w.get("display_name") or "",
                "year": w.get("publication_year"),
                "doi": norm_doi(w.get("doi")),
                "type": w.get("type", ""),
                "venue": " ".join(x for x in [src.get("display_name") or "", vol] if x),
                "pages": pages,
                "authors": "; ".join(au["author"]["display_name"] for au in w.get("authorships", [])),
                "citations": w.get("cited_by_count", 0),
                "url": loc.get("landing_page_url") or "",
            })
        cursor = page["meta"].get("next_cursor")
        if not page["results"]:
            break
    s = a.get("summary_stats") or {}
    return {
        "authorId": aid,
        "metrics": {"works": a.get("works_count"), "citations": a.get("cited_by_count"),
                    "hIndex": s.get("h_index"), "i10": s.get("i10_index")},
        "byYear": sorted(({"year": c["year"], "citations": c["cited_by_count"], "works": c["works_count"]}
                          for c in a.get("counts_by_year", [])), key=lambda c: c["year"]),
        "works": works,
    }


def src_crossref(dois):
    q = f"?mailto={urllib.parse.quote(CONTACT)}" if CONTACT else ""
    out = {}
    for d in dois:
        try:
            m = jget(f"https://api.crossref.org/works/{urllib.parse.quote(d)}{q}")["message"]
        except Exception:  # noqa: BLE001  (unregistered / non-Crossref DOI, e.g. Zenodo)
            continue
        issued = (m.get("issued") or {}).get("date-parts", [[None]])[0][0]
        vol = (m.get("volume") or "") + (f"({m['issue']})" if m.get("issue") else "")
        out[d] = {
            "citations": m.get("is-referenced-by-count", 0),
            "title": (m.get("title") or [""])[0],
            "venue": " ".join(x for x in [(m.get("container-title") or [""])[0], vol] if x),
            "pages": (m.get("page") or "").replace("-", "–"),
            "year": issued,
            "authors": "; ".join(" ".join(x for x in [a.get("given"), a.get("family")] if x)
                                 for a in m.get("author", [])),
            "type": m.get("type", ""),
        }
        time.sleep(0.15)
    return {"byDoi": out}


def src_scholar(ids):
    user = ids["googleScholarUser"]
    serp = (os.environ.get("SERPAPI_KEY") or "").strip().strip('"').strip("'")
    if serp:  # reliable route when Google blocks datacenter IPs (e.g. GitHub runners)
        try:
            return _scholar_serpapi(user, serp)
        except Exception as e:  # noqa: BLE001
            print(f"  scholar   SerpAPI failed ({e}); trying the profile page", file=sys.stderr)
    return _scholar_page(user)


def _scholar_serpapi(user, serp):
    if True:
        d = jget(f"https://serpapi.com/search.json?engine=google_scholar_author&author_id={user}"
                 f"&num=100&sort=pubdate&api_key={serp}")
        tbl = {k: v for row in d.get("cited_by", {}).get("table", []) for k, v in row.items()}
        arts = [{"title": a.get("title", ""), "year": int(a["year"]) if str(a.get("year", "")).isdigit() else None,
                 "citations": (a.get("cited_by") or {}).get("value") or 0, "venue": a.get("publication", "")}
                for a in d.get("articles", [])]
        return {"metrics": {"citations": tbl.get("citations", {}).get("all"),
                            "hIndex": tbl.get("h_index", {}).get("all"),
                            "i10": tbl.get("i10_index", {}).get("all")},
                "works": arts, "via": "serpapi"}


def _scholar_page(user):
    page = http(f"https://scholar.google.com/citations?user={user}&hl=en&cstart=0&pagesize=100&sortby=pubdate",
                browser=True)
    nums = re.findall(r'class="gsc_rsb_std">(\d+)<', page)
    if len(nums) < 6:
        raise RuntimeError("Scholar returned a CAPTCHA / unexpected page (set SERPAPI_KEY to avoid this)")
    works = []
    for row in re.findall(r'<tr class="gsc_a_tr">(.*?)</tr>', page, re.S):
        t = re.search(r'class="gsc_a_at"[^>]*>(.*?)</a>', row, re.S)
        c = re.search(r'class="gsc_a_ac gs_ibl"[^>]*>(\d*)<', row)
        y = re.search(r'class="gsc_a_h gsc_a_hc gs_ibl">(\d{4})<', row)
        grey = re.findall(r'<div class="gs_gray">(.*?)</div>', row, re.S)
        if t:
            works.append({"title": html.unescape(re.sub("<.*?>", "", t.group(1))).strip(),
                          "citations": int(c.group(1)) if c and c.group(1) else 0,
                          "year": int(y.group(1)) if y else None,
                          "venue": html.unescape(re.sub("<.*?>", "", grey[1])).strip() if len(grey) > 1 else ""})
    return {"metrics": {"citations": int(nums[0]), "citationsSince": int(nums[1]),
                        "hIndex": int(nums[2]), "i10": int(nums[4])},
            "works": works, "via": "profile page"}


def src_youtube(ids):
    cid = ids["youtubeChannelId"]
    xml = http(f"https://www.youtube.com/feeds/videos.xml?channel_id={cid}")
    ns = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015",
          "m": "http://search.yahoo.com/mrss/"}
    root = ET.fromstring(xml)
    vids = []
    for e in root.findall("a:entry", ns):
        vid = e.findtext("yt:videoId", namespaces=ns)
        stats = e.find("m:group/m:community/m:statistics", ns)
        vids.append({"id": vid, "title": e.findtext("a:title", namespaces=ns),
                     "published": e.findtext("a:published", namespaces=ns),
                     "views": int(stats.get("views")) if stats is not None and stats.get("views") else None,
                     "thumb": f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"})
    out = {"channelTitle": root.findtext("a:title", namespaces=ns), "videos": vids, "metrics": {}}
    key = os.environ.get("YOUTUBE_API_KEY")
    if key:
        st = jget(f"https://www.googleapis.com/youtube/v3/channels?part=statistics&id={cid}&key={key}")
        s = st["items"][0]["statistics"]
        out["metrics"] = {"subscribers": None if s.get("hiddenSubscriberCount") else int(s["subscriberCount"]),
                          "videos": int(s["videoCount"]), "views": int(s["viewCount"])}
    else:
        out["metrics"] = {"videos": None}
    return out


def src_scopus(ids):
    key = os.environ.get("SCOPUS_API_KEY")
    if not key:
        return None  # not configured -> skipped (site falls back to curated values)
    h = {"X-ELS-APIKey": key}
    if os.environ.get("SCOPUS_INSTTOKEN"):
        h["X-ELS-Insttoken"] = os.environ["SCOPUS_INSTTOKEN"]
    aid = ids["scopusAuthorId"]
    a = jget(f"https://api.elsevier.com/content/author/author_id/{aid}?view=METRICS", headers=h)
    core = a["author-retrieval-response"][0]
    cd = core.get("coredata", {})
    metrics = {"documents": int(cd.get("document-count", 0)), "citations": int(cd.get("citation-count", 0)),
               "citedBy": int(cd.get("cited-by-count", 0)), "hIndex": int(core.get("h-index", 0) or 0)}
    works, start = [], 0
    while True:
        r = jget(f"https://api.elsevier.com/content/search/scopus?query=AU-ID({aid})&count=25&start={start}",
                 headers=h)["search-results"]
        for e in r.get("entry", []):
            if "error" in e:
                continue
            works.append({"title": e.get("dc:title", ""), "doi": norm_doi(e.get("prism:doi")),
                          "year": int(e["prism:coverDate"][:4]) if e.get("prism:coverDate") else None,
                          "venue": e.get("prism:publicationName", ""),
                          "citations": int(e.get("citedby-count", 0) or 0),
                          "type": e.get("subtypeDescription", "")})
        start += 25
        if start >= int(r.get("opensearch:totalResults", 0)):
            break
    return {"metrics": metrics, "works": works}


def src_wos(ids):
    key = os.environ.get("WOS_API_KEY")
    if not key:
        return None
    rid = ids["wosResearcherId"]
    works, page = [], 1
    while True:
        d = jget(f"https://api.clarivate.com/apis/wos-starter/v1/documents?db=WOS&q=AI%3D({rid})"
                 f"&limit=50&page={page}", headers={"X-ApiKey": key})
        for h in d.get("hits", []):
            cites = sum(c.get("count", 0) for c in h.get("citations", []) if c.get("db") == "WOS")
            works.append({"title": h.get("title", ""), "doi": norm_doi((h.get("identifiers") or {}).get("doi")),
                          "year": (h.get("source") or {}).get("publishYear"),
                          "venue": (h.get("source") or {}).get("sourceTitle", ""), "citations": cites})
        total = d.get("metadata", {}).get("total", 0)
        if page * 50 >= total:
            break
        page += 1
    cites = sorted((w["citations"] for w in works), reverse=True)
    h_index = sum(1 for i, c in enumerate(cites, 1) if c >= i)
    return {"metrics": {"documents": len(works), "citations": sum(cites), "hIndex": h_index}, "works": works}


# --------------------------------------------------------------------------- merge

THEME_RULES = [
    ("Heritage Science", r"manuscript|spectro|raman|ftir|conservation|pigment|analytical|ترميم|مخطوط"),
    ("Epigraphy", r"inscription|epigraph|calligraph|qur.?anic quot|نقوش|نقش|كتابات"),
    ("Waqf", r"waqf|madrasa|endow|وقف|الوقف|مدارس|المدارس"),
    ("Architecture", r"mosque|architect|bedesten|minaret|monument|building|bath|hammam|complex|"
                     r"جامع|مسجد|عمار|عمائر|كنائس|الکنائس|مباني"),
    ("History & Sources", r"histor|chronicle|numismat|coin|dinar|travell|source|"
                          r"تاريخ|نقود|رحالة|الرحالة|سياحتنامه|وثائق"),
]
REGION_RULES = [
    ("Greece/Balkans", r"greece|greek|balkan|crete|thrace|serres|didymo|rhodes|athens|"
                       r"اليونان|أثينا|اثينا|دراما|البلقان"),
    ("Egypt", r"cairo|egypt|alexandria|fayoum|mamluk|القاهرة|مصر|الإسكندرية"),
    ("UAE/Gulf", r"uae|emirates|sharjah|gulf|arabian|الإمارات|الخليج|الشارقة"),
    ("Syria/Levant", r"damascus|syria|levant|دمشق|سوريا|الشام"),
    ("China", r"china|quanzhou|الصين"),
    ("Iran/Central Asia", r"nishapur|central asia|khan|iran|persia|إيران|الإيرانية|الإيلخان"),
]
TYPE_MAP = {"journal-article": "Article", "article": "Article", "book": "Book", "book-chapter": "Book chapter",
            "conference-paper": "Conference paper", "proceedings-article": "Conference paper",
            "magazine-article": "Magazine article", "report": "Report", "translation": "Translation",
            "Article": "Article", "Conference Paper": "Conference paper", "Review": "Article"}


def guess(rules, text, default):
    for label, rx in rules:
        if re.search(rx, text, re.I):
            return label
    return default


def build(curated, prev, results, errors):
    live = {"generatedAt": now_iso(), "sources": {}, "metrics": {}, "citations": {}, "discovered": [],
            "videos": [], "errors": errors}

    def take(name):
        """Fresh result if we have one, else previous (marked stale)."""
        if results.get(name) is not None:
            live["sources"][name] = {"status": "live", "at": live["generatedAt"]}
            return results[name]
        p = (prev.get("_raw") or {}).get(name)
        if p is not None:
            was = (prev.get("sources") or {}).get(name, {})
            live["sources"][name] = {"status": "stale", "at": was.get("at")}
            return p
        live["sources"][name] = {"status": "unavailable" if name in errors else "not-configured"}
        return None

    raw = {n: take(n) for n in ["orcid", "openalex", "crossref", "scholar", "youtube", "scopus", "wos"]}
    live["_raw"] = {k: v for k, v in raw.items() if v is not None}

    for n in ["openalex", "scholar", "scopus", "wos", "youtube"]:
        if raw.get(n) and raw[n].get("metrics"):
            live["metrics"][n] = raw[n]["metrics"]
    if raw.get("openalex"):
        live["citationsByYear"] = raw["openalex"].get("byYear", [])
    if raw.get("orcid"):
        live["metrics"]["orcid"] = {"works": raw["orcid"]["count"]}
    if raw.get("youtube"):
        live["videos"] = raw["youtube"]["videos"][:12]
        if live["metrics"].get("youtube", {}).get("videos") is None:
            live["metrics"].setdefault("youtube", {})["recentVideos"] = len(raw["youtube"]["videos"])

    # ---- known publications (by DOI and by title)
    pubs = curated["publications"]
    known_doi = {norm_doi(p["doi"]): p for p in pubs if p.get("doi")}
    known_title = {title_key(p["title"]): p for p in pubs}

    def pub_key(doi, title):
        d = norm_doi(doi)
        if d and d in known_doi:
            return norm_doi(known_doi[d]["doi"])
        k = title_key(title)
        p = known_title.get(k) if k else None
        if p is None and title:
            p = next((q for q in pubs if similar(title, q["title"], 0.75)), None)
        if p is not None:
            return norm_doi(p["doi"]) or "t:" + title_key(p["title"])
        return None

    # ---- per-paper citations, per source
    def add_cites(src, works):
        for w in works or []:
            k = pub_key(w.get("doi"), w.get("title"))
            if k and w.get("citations") is not None:
                cur = live["citations"].setdefault(k, {})
                cur[src] = max(cur.get(src, 0), int(w["citations"] or 0))

    add_cites("openalex", (raw.get("openalex") or {}).get("works"))
    add_cites("scholar", (raw.get("scholar") or {}).get("works"))
    add_cites("scopus", (raw.get("scopus") or {}).get("works"))
    add_cites("wos", (raw.get("wos") or {}).get("works"))
    for d, m in ((raw.get("crossref") or {}).get("byDoi") or {}).items():
        k = pub_key(d, m.get("title"))
        if k:
            live["citations"].setdefault(k, {})["crossref"] = m.get("citations", 0)

    # Scopus membership (auto-flags papers as Scopus-indexed)
    live["scopusIndexed"] = sorted({pub_key(w.get("doi"), w.get("title")) or norm_doi(w.get("doi"))
                                    for w in (raw.get("scopus") or {}).get("works", []) if w.get("doi") or w.get("title")})

    # ---- discover works not yet on the site
    found = {}
    order = ["scopus", "wos", "openalex", "orcid", "scholar"]
    for src in order:
        for w in (raw.get(src) or {}).get("works", []) or []:
            if not w.get("title") or pub_key(w.get("doi"), w.get("title")):
                continue
            k = norm_doi(w.get("doi")) or "t:" + title_key(w["title"])
            e = found.setdefault(k, {"sources": []})
            e["sources"].append(src)
            for f in ["title", "year", "doi", "venue", "pages", "authors", "type", "url"]:
                if w.get(f) and not e.get(f):
                    e[f] = w[f]
            if w.get("citations") is not None:
                e.setdefault("citations", {})[src] = w["citations"]

    # merge DOI-less Scholar/ORCID duplicates into DOI entries with the same title
    groups = {}
    for e in found.values():
        gk = next((k for k, items in groups.items() if similar(e["title"], items[0]["title"])), None)
        groups.setdefault(gk or title_key(e["title"]), []).append(e)
    merged = {}
    for tk, items in groups.items():
        items.sort(key=lambda e: 0 if e.get("doi") else 1)  # entry with a DOI wins
        keep = items[0]
        for other in items[1:]:
            keep["sources"] = keep["sources"] + other["sources"]
            for s, c in other.get("citations", {}).items():
                keep.setdefault("citations", {})[s] = max(c, keep.get("citations", {}).get(s, 0))
            for f, v in other.items():
                if v and not keep.get(f):
                    keep[f] = v
        keep["sources"] = sorted(set(keep["sources"]))
        merged[tk] = keep
    found = merged

    # Owner can suppress auto-found items (duplicates, theses, reviews…) via curated.ignore
    ignore = curated.get("ignore", [])
    found = {k: e for k, e in found.items()
             if not any((norm_doi(i) and norm_doi(i) == norm_doi(e.get("doi"))) or similar(i, e["title"], 0.8)
                        for i in ignore)}

    crossref = (raw.get("crossref") or {}).get("byDoi") or {}
    scopus_dois = {norm_doi(w.get("doi")) for w in (raw.get("scopus") or {}).get("works", [])}
    for k, e in found.items():
        cr = crossref.get(norm_doi(e.get("doi")))
        if cr:
            for f in ["authors", "venue", "pages", "year"]:
                if cr.get(f) and not e.get(f):
                    e[f] = cr[f]
        text = f"{e.get('title','')} {e.get('venue','')}"
        live["discovered"].append({
            "year": e.get("year"), "title": e["title"], "authors": e.get("authors", ""),
            "venue": e.get("venue", ""), "pages": e.get("pages", ""), "doi": e.get("doi", ""), "url": e.get("url", ""),
            "type": TYPE_MAP.get(e.get("type", ""), "Article"),
            "theme": guess(THEME_RULES, text, "Other"), "region": guess(REGION_RULES, text, "—"),
            "evidence": "—", "tags": [], "scopus": bool(e.get("doi")) and norm_doi(e["doi"]) in scopus_dois,
            "sources": e["sources"], "citations": e.get("citations", {}), "auto": True,
        })
    live["discovered"].sort(key=lambda w: (-(w["year"] or 0), w["title"]))
    return live


def main():
    curated = json.loads(CURATED.read_text("utf-8"))
    prev = json.loads(LIVE.read_text("utf-8")) if LIVE.exists() else {}
    ids = curated["ids"]
    results, errors = {}, {}

    def run(name, fn, *args):
        try:
            t = time.time()
            results[name] = fn(*args)
            status = "skipped (no API key)" if results[name] is None else f"ok in {time.time() - t:.1f}s"
            print(f"  {name:9s} {status}")
        except Exception as e:  # noqa: BLE001
            results[name] = None
            errors[name] = str(e)[:300]
            print(f"  {name:9s} FAILED: {errors[name]}", file=sys.stderr)

    print("Syncing profiles…")
    run("orcid", src_orcid, ids)
    run("openalex", src_openalex, ids)
    run("scholar", src_scholar, ids)
    run("youtube", src_youtube, ids)
    run("scopus", src_scopus, ids)
    run("wos", src_wos, ids)

    dois = {norm_doi(p["doi"]) for p in curated["publications"] if p.get("doi")}
    for src in ["orcid", "openalex", "scopus", "wos"]:
        dois |= {w["doi"] for w in (results.get(src) or {}).get("works", []) if w.get("doi")}
    run("crossref", src_crossref, sorted(d for d in dois if d))

    live = build(curated, prev, results, errors)

    # Only touch the file when content (not the timestamp) changed -> no empty commits.
    def strip(d):
        return {k: v for k, v in d.items() if k not in ("generatedAt", "sources")}
    if prev and strip(prev) == strip(live):
        live["generatedAt"] = now_iso()
    LIVE.write_text(json.dumps(live, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(f"Wrote {LIVE.relative_to(ROOT)} — {len(live['discovered'])} new work(s) found, "
          f"{len(live['videos'])} videos, failures: {list(errors) or 'none'}")
    # Fail the run only if *everything* failed (likely a network outage).
    if len(errors) == len([r for r in results.values()]) and errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
