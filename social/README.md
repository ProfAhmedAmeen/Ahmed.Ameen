# Daily "research worth citing" posts

Every day at 06:05 UTC (10:05 Gulf time) the workflow `.github/workflows/social-daily.yml`
publishes one image card and caption to the Facebook Page and the Instagram account.

- **What is posted:** the Scopus-indexed works in `data/curated.json` (`"scopus": true`), each
  from three angles: *why cite it*, *a method to borrow*, *an open question*. 18 works × 3 angles
  = a 54-day cycle before anything repeats.
- **Every post contains** the title, journal and year, a full APA 7 reference with DOI, and a link
  to the site (on Instagram: "link in bio"). No institutional affiliation is mentioned; the
  generator refuses to build a caption that names one.
- **Cards** are in `social/cards/` (1080 × 1350, the site's Iznik palette). They are rebuilt
  automatically whenever `data/curated.json` changes, so a newly added Scopus work joins the queue.
- **Log:** `social/log.json` records each real post (date, card, Facebook and Instagram post IDs).

## Current setup: Meta Business Suite (manual monthly top-up)

The Meta developer account could not be verified, so the API workflow below stays a dry run.
Posts are scheduled by hand in Meta Business Suite instead (Page "Prof. Ahmed Ameen" +
Instagram @ahmedameenf, 10:05 Gulf time, both platforms in one post). Business Suite only
schedules up to 29 days ahead, so once a month export the next batch and schedule it:

```
python scripts/social.py export --from 2027-01-03 --days 29 --to ../social-schedule
```

Each day gets `YYYY-MM-DD.jpg` and `YYYY-MM-DD.txt` (one caption for both platforms).
Scheduled so far: 5 Dec 2026 – 2 Jan 2027.

## Preview

```
python scripts/social.py today                   # today's post
python scripts/social.py today --date 2026-12-25 # any day
```

## Connect the accounts (one-time, about 20 minutes)

Instagram only allows automatic posting for **professional** accounts (Creator or Business)
that are **linked to a Facebook Page**.

1. **Facebook Page.** Create one (or use an existing one) for the research profile.
   Do not add an affiliation in the Page details if you want to keep it neutral.
2. **Instagram.** In the Instagram app: Settings → Account type and tools → Switch to professional
   account. Then link it to the Page: Page settings → Linked accounts → Instagram → Connect.
   Put `https://ahmed.ameen.qalampk.nl` in the Instagram bio (the captions say "link in bio").
3. **Meta app.** At <https://developers.facebook.com/apps> → Create app → type "Business".
   Add the products *Facebook Login for Business* and *Instagram* (Instagram API with
   Facebook Login).
4. **Token.** In Meta Business Settings → Users → System users, add a system user with
   *Admin* access, assign it the Page and the Instagram account, and generate a token for
   the app with these permissions: `pages_show_list`, `pages_read_engagement`,
   `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`, `business_management`.
   Choose "Never" as expiry. (A system-user token does not expire, so posting never stops.)
5. **IDs.** In the Graph API Explorer with that token:
   `GET me/accounts` gives the Page `id`;
   `GET {page-id}?fields=instagram_business_account` gives the Instagram user `id`.
6. **Secrets.** GitHub → repository *Settings → Secrets and variables → Actions → New repository
   secret*, add:

   | Name | Value |
   |---|---|
   | `META_PAGE_ID` | the Page id |
   | `META_PAGE_TOKEN` | the system-user token |
   | `IG_USER_ID` | the Instagram user id |

7. **Test.** Actions → *Daily research post* → *Run workflow* with "Dry run" ticked (prints the
   post), then once more with it unticked to publish today's post for real.

Until the secrets exist, the daily run is a dry run and publishes nothing.

## Pause or stop

Actions → *Daily research post* → "…" → **Disable workflow**. Enable it again the same way.
