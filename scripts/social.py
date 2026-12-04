#!/usr/bin/env python3
"""Daily "research worth citing" posts for Facebook and Instagram.

Every day one Scopus-indexed work from data/curated.json is featured, with an
image card and a caption that invites researchers to cite it. Each work has
three angles (why cite it / a method to borrow / an open question), so the
queue runs 3 x <number of Scopus works> days before it repeats.

Commands
  python scripts/social.py build            render social/cards/*.jpg and social/queue.json
  python scripts/social.py today [--date D] print the post due on a date (default: today, UTC)
  python scripts/social.py post [--dry-run] [--force]
                                            publish today's post to the Facebook Page and
                                            Instagram account (needs the secrets below)

Environment for `post` (GitHub repository secrets):
  META_PAGE_ID        Facebook Page ID
  META_PAGE_TOKEN     long-lived Page access token (pages_manage_posts, instagram_content_publish)
  IG_USER_ID          Instagram professional account ID linked to that Page
  GRAPH_VERSION       optional, default v23.0
  SITE_URL            optional, default https://ahmed.ameen.qalampk.nl

Rules the captions follow: professional tone, no mention of any institutional
affiliation, a full APA reference with DOI in every post.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CURATED = ROOT / "data" / "curated.json"
OUT = ROOT / "social"
CARDS = OUT / "cards"
QUEUE = OUT / "queue.json"
LOG = OUT / "log.json"

SITE_URL = os.environ.get("SITE_URL", "https://ahmed.ameen.qalampk.nl").rstrip("/")
SITE_HOST = re.sub(r"^https?://", "", SITE_URL)
START = dt.date(2026, 12, 5)          # day 0 of the rotation
ANGLES = ("cite", "method", "question")
FORBIDDEN = re.compile(r"sharjah|\bUoS\b|university of|faculty member|department of", re.I)

THEME = {
    "Architecture": ("architectural history and built heritage", ["#ArchitecturalHistory", "#BuiltHeritage"]),
    "Epigraphy": ("Islamic epigraphy and inscriptions", ["#IslamicEpigraphy", "#IslamicArt"]),
    "Waqf": ("waqf, patronage and Islamic urban history", ["#Waqf", "#IslamicHistory"]),
    "Heritage Science": ("heritage science and manuscript studies", ["#HeritageScience", "#Conservation"]),
    "History & Sources": ("Islamic history and its sources", ["#IslamicHistory", "#HistoricalSources"]),
    "Other": ("heritage, tourism and technology", ["#HeritageTourism", "#SmartTourism"]),
}
REGION = {"Greece/Balkans": "Greece and the Balkans", "Egypt": "Egypt", "UAE/Gulf": "the Gulf",
          "China": "China", "Iran/Central Asia": "Iran and Central Asia", "Middle East": "the Middle East"}
COMMON_TAGS = ["#Archaeology", "#CulturalHeritage", "#AcademicResearch", "#Scopus", "#PeerReviewed"]

# ----------------------------------------------------------------- data
ARABIC = re.compile(r"[\u0600-\u06FF]")


PARTICLES = re.compile(r"^(al|el|abd|abdel|abu|ibn|bin|bint|de|del|da|di|van|von|le)$", re.I)
NAME_FORMS = json.loads(CURATED.read_text(encoding="utf-8")).get("nameForms", {})


def name_parts(n: str) -> tuple[str, str]:
    """Same rule as nameParts() in assets/app.js."""
    o = NAME_FORMS.get(n)
    if isinstance(o, dict) and o.get("family"):
        return o["family"], o.get("given", "")
    if "," in n:
        fam, giv = [x.strip() for x in n.split(",", 1)]
        return fam, giv
    w = n.split()
    fam = w.pop()
    while len(w) > 1 and PARTICLES.match(w[-1]):
        fam = w.pop() + " " + fam
    return fam, " ".join(w)


def initials(given: str) -> str:
    return " ".join("-".join(s[0].upper() + "." for s in tok.split("-") if s)
                    for tok in given.split() if tok[:1].isupper())


def apa(p: dict) -> str:
    """Same APA style as the site's 'Cite' dialog (assets/app.js)."""
    def fmt(n: str) -> str:
        if ARABIC.search(n):
            return n
        fam, giv = name_parts(n)
        return f"{fam}, {initials(giv)}".rstrip(", ")
    a = [fmt(x.strip()) for x in (p.get("authors") or "").split(";") if x.strip()]
    au = (", ".join(a[:-1]) + ", & " + a[-1]) if len(a) > 1 else (a[0] if a else "")
    title = p["title"] if p["title"][-1:] in ".?!" else p["title"] + "."
    pages = f", {p['pages']}" if p.get("pages") else ""
    doi = f" https://doi.org/{p['doi']}" if p.get("doi") else ""
    return f"{au} ({p.get('year') or 'n.d.'}). {title} {p.get('venue', '')}{pages}.{doi}"


def short_authors(p: dict) -> str:
    a = [x.strip() for x in (p.get("authors") or "").split(";") if x.strip()]
    if len(a) == 1:
        return a[0]
    if len(a) == 2:
        return f"{a[0]} & {a[1]}"
    return f"{a[0]} et al."


def slug(p: dict) -> str:
    base = p.get("doi") or p["title"]
    return re.sub(r"[^a-z0-9]+", "-", base.lower()).strip("-")[:60]


def scopus_works() -> list[dict]:
    data = json.loads(CURATED.read_text(encoding="utf-8"))
    works = [p for p in data["publications"] if p.get("scopus") and p.get("why") and p.get("doi")]
    # single-author works open the rotation, then the rest; newest first within each group
    works.sort(key=lambda p: (len([a for a in p["authors"].split(";") if a.strip()]) > 1,
                              -(p.get("year") or 0), p["title"]))
    return works


def sentence(s: str) -> str:
    s = s.strip()
    return s[0].upper() + s[1:] if s else s


# ----------------------------------------------------------------- captions
def hashtag(tag: str) -> str:
    plain = unicodedata.normalize("NFKD", tag).encode("ascii", "ignore").decode()
    words = re.findall(r"[A-Za-z0-9]+", plain)
    return "#" + "".join(w[:1].upper() + w[1:] for w in words) if words else ""


def caption(p: dict, angle: str, platform: str) -> str:
    topic, tags = THEME.get(p.get("theme"), THEME["Other"])
    if REGION.get(p.get("region")):
        topic += f" in {REGION[p['region']]}"
    tags = [hashtag(t) for t in p.get("tags", [])[:3]] + tags
    why = p["why"]
    head = f"“{p['title']}”\n{p['venue']} ({p['year']})"
    ref = f"Reference (APA 7):\n{apa(p)}"
    if angle == "cite":
        body = (f"Working on {topic}? Here is a peer-reviewed, Scopus-indexed study you can build on.\n\n"
                f"{head}\n\n"
                f"Cite it for {why['cite'].rstrip('.')}.\n\n{ref}")
    elif angle == "method":
        body = (f"A method worth borrowing for research in {topic}.\n\n"
                f"{sentence(why['method']).rstrip('.')}.\n\n"
                f"Shown in practice in:\n{head}\n\n"
                f"If the approach helps your own work, please cite:\n{apa(p)}")
    else:
        body = (f"An open question in {topic}:\n\n"
                f"{why['question']}\n\n"
                f"A Scopus-indexed starting point:\n{head}\n\n"
                f"Building on it? Citing the study helps other researchers follow the trail.\n\n{ref}")
    if platform == "facebook":
        tail = f"\n\nMore works with ready-to-paste references: {SITE_URL}"
    else:
        tail = "\n\nFull list of works and ready-to-paste references: link in bio."
    hashtags = " ".join(dict.fromkeys(tags + COMMON_TAGS))
    text = f"{body}{tail}\n\n{hashtags}"
    if FORBIDDEN.search(text):
        raise SystemExit(f"Caption for {p['title'][:40]} mentions an affiliation: refusing.")
    return text


# ----------------------------------------------------------------- cards
FONT_DIRS = [Path("C:/Windows/Fonts"), Path("/usr/share/fonts/truetype/noto"),
             Path("/usr/share/fonts/noto"), Path("/usr/share/fonts/truetype/dejavu")]


def font(name: str, size: int):
    from PIL import ImageFont
    for d in FONT_DIRS:
        f = d / name
        if f.exists():
            return ImageFont.truetype(str(f), size)
    raise SystemExit(f"Font {name} not found (install fonts-noto-core).")


BG, INK, INK2, MUTED = "#f6f1e7", "#17213a", "#3d4760", "#6b7284"
LAPIS, LAPIS2, TURQ, CORAL, GOLD = "#1d3a6e", "#264a87", "#0e7c7b", "#b4442c", "#a87b23"
ANGLE_LABEL = {"cite": "WHY CITE IT", "method": "A METHOD TO BORROW", "question": "AN OPEN QUESTION"}


def wrap(draw, text, fnt, width):
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if draw.textlength(trial, font=fnt) <= width:
            line = trial
        else:
            if line:
                lines.append(line)
            line = word
    if line:
        lines.append(line)
    return lines


def star(draw, cx, cy, r, fill):
    import math
    pts = []
    for i in range(16):
        rad = r if i % 2 == 0 else r * 0.55
        a = math.pi / 8 * i - math.pi / 2
        pts.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))
    draw.polygon(pts, fill=fill)


def render(p: dict, angle: str, path: Path) -> None:
    from PIL import Image, ImageDraw
    W, H, M = 1080, 1350, 84
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)

    # header band with an eight-pointed-star lattice (Iznik palette, as on the site)
    d.rectangle([0, 0, W, 210], fill=LAPIS)
    for x in range(-40, W + 80, 120):
        for y in (40, 160):
            star(d, x + (60 if y == 160 else 0), y, 34, LAPIS2)
    d.text((M, 62), "RESEARCH WORTH CITING", font=font("NotoSans-Bold.ttf", 34), fill="#f3d9a4")
    d.text((M, 116), f"Scopus-indexed  ·  {p['year']}", font=font("NotoSans-Regular.ttf", 28), fill="#dfe6f3")
    d.rectangle([0, 210, W, 218], fill=GOLD)

    # frame
    d.rectangle([28, 246, W - 28, H - 28], outline=GOLD, width=2)

    y = 300
    d.text((M, y), ANGLE_LABEL[angle], font=font("NotoSans-Bold.ttf", 30), fill=CORAL)
    y += 62

    tw = W - 2 * M
    body_text = {"cite": "Cite it for " + p["why"]["cite"].rstrip(".") + ".",
                 "method": sentence(p["why"]["method"]),
                 "question": p["why"]["question"]}[angle]
    body_font = font("NotoSerif-Italic.ttf", 36)
    body_lines = wrap(d, body_text, body_font, tw)

    # title: largest size that fits the space left above the body and footer
    avail = (H - 360) - y - len(body_lines) * 50 - 60
    for size in range(58, 33, -2):
        tf = font("NotoSerif-Bold.ttf", size)
        tl = wrap(d, p["title"], tf, tw)
        if len(tl) * int(size * 1.25) <= avail:
            break
    for line in tl:
        d.text((M, y), line, font=tf, fill=INK)
        y += int(size * 1.25)
    y += 30
    d.rectangle([M, y, M + 90, y + 5], fill=TURQ)
    y += 38
    for line in body_lines:
        d.text((M, y), line, font=body_font, fill=INK2)
        y += 50

    # footer
    fy = H - 300
    if y > fy - 10:
        raise SystemExit(f"Card text overflows for {p['title'][:50]} ({angle}).")
    d.line([M, fy, W - M, fy], fill="#d8cbb0", width=2)
    small = font("NotoSans-Regular.ttf", 28)
    bold = font("NotoSans-Bold.ttf", 30)
    d.text((M, fy + 30), short_authors(p), font=bold, fill=INK)
    venue_lines = wrap(d, f"{p['venue']} ({p['year']})", small, tw)[:2]
    vy = fy + 76
    for line in venue_lines:
        d.text((M, vy), line, font=small, fill=MUTED)
        vy += 38
    d.text((M, vy + 6), f"doi.org/{p['doi']}", font=font("NotoSans-Bold.ttf", 28), fill=TURQ)
    d.text((M, H - 86), SITE_HOST, font=small, fill=LAPIS)
    note = "references ready to paste"
    d.text((W - M - d.textlength(note, font=small), H - 86), note, font=small, fill=MUTED)

    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, "JPEG", quality=90, optimize=True)


# ----------------------------------------------------------------- queue
def build(render_cards: bool = True) -> list[dict]:
    works = scopus_works()
    queue = []
    for k in range(len(works) * len(ANGLES)):
        p = works[k % len(works)]
        angle = ANGLES[(k // len(works)) % len(ANGLES)]
        key = f"{slug(p)}--{angle}"
        if render_cards:
            render(p, angle, CARDS / f"{key}.jpg")
        queue.append({
            "key": key, "doi": p["doi"], "title": p["title"], "angle": angle,
            "image": f"{SITE_URL}/social/cards/{key}.jpg",
            "facebook": caption(p, angle, "facebook"),
            "instagram": caption(p, angle, "instagram"),
        })
    OUT.mkdir(exist_ok=True)
    QUEUE.write_text(json.dumps({"start": START.isoformat(), "items": queue}, ensure_ascii=False, indent=1),
                     encoding="utf-8")
    keep = {f"{q['key']}.jpg" for q in queue}
    for f in CARDS.glob("*.jpg"):
        if f.name not in keep:
            f.unlink()
    return queue


def due(day: dt.date) -> dict:
    q = json.loads(QUEUE.read_text(encoding="utf-8"))
    items = q["items"]
    idx = (day - dt.date.fromisoformat(q["start"])).days % len(items)
    return items[idx]


# ----------------------------------------------------------------- Meta Graph API
def graph(path: str, params: dict) -> dict:
    ver = os.environ.get("GRAPH_VERSION", "v23.0")
    url = f"https://graph.facebook.com/{ver}/{path}"
    data = urllib.parse.urlencode(params).encode()
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=data), timeout=60) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            body = e.read().decode(errors="replace")
            if attempt == 2 or e.code < 500:
                raise SystemExit(f"Graph API error {e.code} on {path}: {body[:500]}")
        time.sleep(10 * (attempt + 1))
    return {}


def post(dry: bool, force: bool) -> None:
    today = dt.datetime.now(dt.timezone.utc).date()
    item = due(today)
    log = json.loads(LOG.read_text(encoding="utf-8")) if LOG.exists() else []
    if not force and any(e.get("date") == today.isoformat() and not e.get("dry") for e in log):
        print("Already posted today; nothing to do.")
        return
    page, token, ig = (os.environ.get(k, "") for k in ("META_PAGE_ID", "META_PAGE_TOKEN", "IG_USER_ID"))
    if not (page and token):
        dry = True
        print("No META_PAGE_ID / META_PAGE_TOKEN secrets yet: dry run.")
    print(f"Due {today}: {item['key']}\nImage: {item['image']}\n\n--- Facebook ---\n{item['facebook']}\n"
          f"\n--- Instagram ---\n{item['instagram']}\n")
    entry = {"date": today.isoformat(), "key": item["key"], "dry": dry}
    if not dry:
        fb = graph(f"{page}/photos", {"url": item["image"], "caption": item["facebook"], "access_token": token})
        entry["facebook"] = fb.get("post_id") or fb.get("id")
        print("Facebook:", entry["facebook"])
        if ig:
            c = graph(f"{ig}/media", {"image_url": item["image"], "caption": item["instagram"], "access_token": token})
            for _ in range(12):     # wait until Instagram has fetched the image
                st = urllib.request.urlopen(
                    f"https://graph.facebook.com/{os.environ.get('GRAPH_VERSION', 'v23.0')}/{c['id']}"
                    f"?fields=status_code&access_token={urllib.parse.quote(token)}", timeout=60)
                if json.loads(st.read()).get("status_code") == "FINISHED":
                    break
                time.sleep(10)
            pub = graph(f"{ig}/media_publish", {"creation_id": c["id"], "access_token": token})
            entry["instagram"] = pub.get("id")
            print("Instagram:", entry["instagram"])
        else:
            print("No IG_USER_ID secret: Instagram skipped.")
    if not dry:                  # dry runs leave no trace, so they never create commits
        log.append(entry)
        LOG.write_text(json.dumps(log[-400:], indent=1), encoding="utf-8")


def export(first: dt.date, days: int, dest: Path) -> None:
    """Dated copies for manual scheduling (Meta Business Suite): YYYY-MM-DD.jpg + .txt.

    One caption works on both Facebook and Instagram: it names the site as plain text.
    """
    import shutil
    dest.mkdir(parents=True, exist_ok=True)
    for n in range(days):
        day = first + dt.timedelta(days=n)
        it = due(day)
        text = it["instagram"].replace(
            "Full list of works and ready-to-paste references: link in bio.",
            f"Full list of works and ready-to-paste references: {SITE_HOST} (link in bio)")
        shutil.copy(CARDS / f"{it['key']}.jpg", dest / f"{day}.jpg")
        (dest / f"{day}.txt").write_text(text, encoding="utf-8")
    print(f"Exported {days} posts from {first} to {dest}")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("build")
    b.add_argument("--no-images", action="store_true", help="only rebuild queue.json")
    t = sub.add_parser("today")
    t.add_argument("--date", help="YYYY-MM-DD")
    e = sub.add_parser("export")
    e.add_argument("--from", dest="first", required=True, help="YYYY-MM-DD")
    e.add_argument("--days", type=int, default=30)
    e.add_argument("--to", dest="dest", required=True)
    p = sub.add_parser("post")
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--force", action="store_true", help="post even if today was already posted")
    a = ap.parse_args()
    if a.cmd == "build":
        q = build(not a.no_images)
        print(f"{len(q)} posts in the queue ({len(q) // len(ANGLES)} Scopus works x {len(ANGLES)} angles).")
    elif a.cmd == "today":
        day = dt.date.fromisoformat(a.date) if a.date else dt.datetime.now(dt.timezone.utc).date()
        it = due(day)
        print(f"{day}: {it['key']}\n{it['image']}\n\n{it['facebook']}\n\n---\n\n{it['instagram']}")
    elif a.cmd == "export":
        export(dt.date.fromisoformat(a.first), a.days, Path(a.dest))
    else:
        post(a.dry_run, a.force)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
