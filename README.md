# ahmed.ameen.qalampk.nl: self-updating research site

A static site (GitHub Pages, no build step) that refreshes itself on the 1st of every month from your research profiles.

```
index.html            page layout (EN/AR, light/dark)
assets/app.js         rendering, search, filters, citation export (APA/MLA/Chicago/BibTeX/RIS)
assets/style.css      design (Iznik palette, RTL-aware)
data/curated.json     ← YOU edit this: bio text, publications, "why cite" notes, profile links
data/live.json        ← the BOT writes this: metrics, citations per paper, new works, videos
scripts/sync.py       the sync agent (Python standard library only)
.github/workflows/sync-profiles.yml   runs the agent on the 1st of each month + on demand
.claude/agents/site-curator.md        AI curator agent: files new papers with theme + "why cite"
```

## What updates automatically

| Platform | How | Needs a key? | What appears on the site |
|---|---|---|---|
| ORCID | public API | no | works count, new works |
| OpenAlex | public API | no | works, citations, h-index, citations-per-year chart, per-paper citations |
| Crossref | public API | no | per-DOI citations, metadata for new DOIs |
| Google Scholar | public profile page | no (optional `SERPAPI_KEY`) | citations, h-index, i10, per-paper citations |
| YouTube | channel RSS feed | no (optional `YOUTUBE_API_KEY` adds subscribers) | latest 6 videos |
| Scopus | Elsevier API | `SCOPUS_API_KEY` (+ `SCOPUS_INSTTOKEN` off-campus) | documents, citations, h-index, auto "Scopus" badges |
| Web of Science | Clarivate WoS Starter API | `WOS_API_KEY` | documents, times cited, h-index |
| ResearchGate, Academia.edu, LinkedIn | **no public API, and their terms forbid scraping** | n/a | link + numbers you type into `manualMetrics` in `curated.json` |

If a source fails in a given month (Google sometimes blocks GitHub's servers), the site keeps the last good
value and labels it "last known value". It never shows blanks.

Works found on your profiles that aren't on the site yet are added automatically with a
**"New — added automatically"** badge and a best-guess theme/region. To file them properly, see the curator below.

## One-time setup

1. **Upload the files** to the GitHub repository that currently serves `ahmed.ameen.qalampk.nl`
   (replace the old `index.html`; keep `CNAME`). Do not upload `_original/` or `tools/` (migration only).
2. In the repo go to **Settings → Actions → General → Workflow permissions** and choose
   **Read and write permissions** so the bot can commit `data/live.json`.
3. Optional keys go under **Settings → Secrets and variables → Actions → New repository secret**:
   - `SCOPUS_API_KEY`: free at https://dev.elsevier.com (institutional access needed; ask Fayoum/Sharjah library for an `SCOPUS_INSTTOKEN` if requests return 401).
   - `WOS_API_KEY`: free "Starter API" plan at https://developer.clarivate.com.
   - `SERPAPI_KEY`: only if Scholar keeps getting blocked (https://serpapi.com, free tier).
   - `YOUTUBE_API_KEY`: Google Cloud console → YouTube Data API v3 (for subscriber count).
   - `ANTHROPIC_API_KEY`: enables the AI curator (below).
4. Open the **Actions** tab → *Sync research profiles* → **Run workflow** to do the first sync.

## The AI curator agent

`.claude/agents/site-curator.md` is a Claude agent that reviews newly found works and, for each one, either
- adds it to `curated.json` with theme, region, evidence type, tags and a "why cite" note, or
- puts it on the `ignore` list (duplicates, Arabic/English double listings, theses already covered by a book).

It runs two ways:
- **Automatically**: if `ANTHROPIC_API_KEY` is set, the monthly workflow runs it whenever new works appear and
  opens a **pull request**. Nothing is published until you review and merge.
- **Locally in Claude Code**: open this folder and ask *"use the site-curator agent to file the new publications"*.

## Editing by hand

- Text (EN and AR): `curated.json` → `i18n.en` / `i18n.ar`.
- Fix a paper's theme or add a "why cite" note: edit its entry in `curated.json` → `publications`.
- Hide an auto-found item: add its title or DOI to `curated.json` → `ignore`.
- Academia.edu link: fill `links.academia` (currently empty, so it shows as "not linked yet").

## Preview locally

```powershell
python -m http.server 8765 --directory site-redesign
```
then open http://localhost:8765. (Opening `index.html` directly from disk won't load the data.)

```powershell
python site-redesign/scripts/sync.py
```
runs a sync on your own machine.
