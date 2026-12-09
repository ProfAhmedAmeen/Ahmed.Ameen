/* Ahmed Ameen — research site.
   Content: data/curated.json (hand-edited) + data/live.json (written monthly by scripts/sync.py). */
(() => {
  "use strict";

  // ---------------------------------------------------------------- helpers
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const isArabic = (s) => /[؀-ۿ]/.test(s || "");
  const normDoi = (d) => (d || "").trim().toLowerCase().replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/, "");
  const normTitle = (t) => (t || "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/ـ/g, "").replace(/[آأإ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const titleKey = (t) => normTitle(t).split(" ").slice(0, 8).join(" ");
  const pubKey = (p) => normDoi(p.doi) || "t:" + titleKey(p.title);
  const fmtN = (n) => (n == null || n === "" ? "—" : Number(n).toLocaleString("en-US"));

  // UI strings that are not in curated.json (curated values override these)
  const DEFAULTS = {
    en: {
      chart_cites: "Citations per year", chart_pubs: "Publications per year", chart_src_cites: "Source: OpenAlex",
      chart_src_pubs: "Source: list below", src_profile: "open the profile for current figures",
      hero_cites: "Citations", hero_src: "Google Scholar", works_listed: "works listed", idx_new: "New",
      why_only: "With “Why cite” note", views: "views", any: "All",
      all_themes: "All themes", all_regions: "All regions", all_evidence: "All evidence types", all_types: "All document types",
      not_listed: "not linked yet", updated: "updated", sources_label: "Sources", m_recent: "Recent videos", m_citing: "Citing articles", m_citing_docs: "Citing documents"
    },
    ar: {
      chart_cites: "الاستشهادات سنويًا", chart_pubs: "المنشورات سنويًا", chart_src_cites: "المصدر: OpenAlex",
      chart_src_pubs: "المصدر: القائمة أدناه", src_profile: "افتح الملف للاطلاع على الأرقام الحالية",
      hero_cites: "استشهادًا", hero_src: "Google Scholar", works_listed: "عملًا منشورًا", idx_new: "جديد",
      why_only: "مع ملاحظة «لماذا يُستشهد به»", views: "مشاهدة", any: "الكل",
      all_themes: "كل المحاور", all_regions: "كل المناطق", all_evidence: "كل أنواع الأدلة", all_types: "كل أنواع الوثائق",
      not_listed: "غير مرتبط بعد", updated: "حُدِّث", sources_label: "المصادر", m_recent: "فيديوهات حديثة", m_citing: "المقالات المستشهِدة", m_citing_docs: "الوثائق المستشهِدة"
    },
    el: {
      chart_cites: "Αναφορές ανά έτος", chart_pubs: "Δημοσιεύσεις ανά έτος", chart_src_cites: "Πηγή: OpenAlex",
      chart_src_pubs: "Πηγή: η παρακάτω λίστα", src_profile: "ανοίξτε το προφίλ για τα τρέχοντα στοιχεία",
      hero_cites: "Αναφορές", hero_src: "Google Scholar", works_listed: "καταγεγραμμένες εργασίες", idx_new: "Νέες",
      why_only: "Με σημείωση «Γιατί να την παραθέσετε»", views: "προβολές", any: "Όλα",
      all_themes: "Όλα τα πεδία", all_regions: "Όλες οι περιοχές", all_evidence: "Όλα τα είδη τεκμηρίων", all_types: "Όλα τα είδη δημοσιεύσεων",
      not_listed: "δεν έχει συνδεθεί ακόμη", updated: "ενημερώθηκε", sources_label: "Πηγές", m_recent: "Πρόσφατα βίντεο", m_citing: "Άρθρα που παραθέτουν", m_citing_docs: "Τεκμήρια που παραθέτουν"
    }
  };
  const LABELS_EL = {
    "Architecture": "Αρχιτεκτονική", "Epigraphy": "Επιγραφική", "Waqf": "Βακούφια & μεντρεσέδες", "Heritage Science": "Επιστήμη πολιτιστικής κληρονομιάς",
    "History & Sources": "Ιστορία & πηγές", "Other": "Άλλο",
    "Greece/Balkans": "Ελλάδα & Βαλκάνια", "Egypt": "Αίγυπτος", "UAE/Gulf": "ΗΑΕ & Κόλπος", "China": "Κίνα",
    "Iran/Central Asia": "Ιράν & Κεντρική Ασία", "Islamic world": "Ισλαμικός κόσμος", "Middle East": "Μέση Ανατολή",
    "Africa/Europe": "Αφρική & Ευρώπη", "Global": "Παγκόσμια", "Libya": "Λιβύη", "Syria/Levant": "Συρία & Λεβάντε",
    "Article": "Άρθρο", "Book": "Βιβλίο", "Book chapter": "Κεφάλαιο βιβλίου", "Conference paper": "Ανακοίνωση συνεδρίου",
    "Magazine article": "Άρθρο σε περιοδικό ευρείας κυκλοφορίας", "Other publication": "Άλλη δημοσίευση", "Report": "Έκθεση",
    "Translation": "Μετάφραση", "Thesis": "Διατριβή",
    "Architectural survey": "Αρχιτεκτονική αποτύπωση", "Archival/waqf": "Αρχεία & βακουφνάμες", "Case study": "Μελέτη περίπτωσης",
    "Excavation": "Ανασκαφή", "Inscriptions": "Επιγραφές", "Language teaching": "Διδασκαλία γλώσσας", "Manuscripts": "Χειρόγραφα",
    "Material analysis": "Ανάλυση υλικών", "Numismatics": "Νομισματική", "Policy/legal": "Πολιτική & δίκαιο", "Quantitative": "Ποσοτική μελέτη",
    "Technology": "Τεχνολογία", "Textual sources": "Γραπτές πηγές", "Travellers' accounts": "Περιηγητικές μαρτυρίες"
  };
  const LABELS_AR = {
    "Architecture": "العمارة", "Epigraphy": "النقوش", "Waqf": "الوقف والمدارس", "Heritage Science": "علوم التراث",
    "History & Sources": "التاريخ والمصادر", "Other": "أخرى",
    "Greece/Balkans": "اليونان والبلقان", "Egypt": "مصر", "UAE/Gulf": "الإمارات والخليج", "China": "الصين",
    "Iran/Central Asia": "إيران وآسيا الوسطى", "Islamic world": "العالم الإسلامي", "Middle East": "الشرق الأوسط",
    "Africa/Europe": "أفريقيا وأوروبا", "Global": "عالمي", "Libya": "ليبيا", "Syria/Levant": "سوريا والشام",
    "Article": "مقالة", "Book": "كتاب", "Book chapter": "فصل في كتاب", "Conference paper": "ورقة مؤتمر",
    "Magazine article": "مقالة في مجلة ثقافية", "Other publication": "منشور آخر", "Report": "تقرير", "Translation": "ترجمة", "Thesis": "رسالة علمية",
    "Architectural survey": "مسح معماري", "Archival/waqf": "وثائق ووقفيات", "Case study": "دراسة حالة", "Excavation": "حفائر",
    "Inscriptions": "نقوش", "Language teaching": "تعليم اللغة", "Manuscripts": "مخطوطات", "Material analysis": "تحليل المواد",
    "Numismatics": "مسكوكات", "Policy/legal": "سياسات وقوانين", "Quantitative": "دراسة كمية", "Technology": "تقنية",
    "Textual sources": "مصادر نصية", "Travellers' accounts": "كتب الرحالة"
  };
  const PLATFORMS = {
    scopus: { name: "Scopus", c: "#e9711c", ab: "Sc" },
    wos: { name: "Web of Science", c: "#5e33bf", ab: "WoS" },
    scholar: { name: "Google Scholar", c: "#4285f4", ab: "GS" },
    openalex: { name: "OpenAlex", c: "#c2410c", ab: "OA" },
    orcid: { name: "ORCID", c: "#a6ce39", ab: "iD" },
    crossref: { name: "Crossref", c: "#3eb1c8", ab: "CR" },
    researchGate: { name: "ResearchGate", c: "#00ccbb", ab: "RG" },
    academia: { name: "Academia.edu", c: "#41454a", ab: "Ac" },
    linkedin: { name: "LinkedIn", c: "#0a66c2", ab: "in" },
    youtube: { name: "YouTube", c: "#e62117", ab: "▶" },
    facebook: { name: "Facebook", c: "#1877f2", ab: "f" },
    instagram: { name: "Instagram", c: "#d62976", ab: "IG" }
  };
  const THEME_COLORS = { "Architecture": "var(--turq)", "Epigraphy": "var(--coral)", "Waqf": "var(--gold)", "Heritage Science": "var(--lapis)" };

  // ---------------------------------------------------------------- state
  let C, L, PUBS = [];
  const S = { lang: document.documentElement.lang || "en", q: "", index: "all", theme: "", region: "", evidence: "", type: "", sort: "year", whyOnly: false };
  const t = (k) => (C?.i18n?.[S.lang]?.[k]) ?? DEFAULTS[S.lang]?.[k] ?? C?.i18n?.en?.[k] ?? DEFAULTS.en[k] ?? k;
  const LANGS = ["en", "ar", "el"];
  const LOCALES = { en: "en-GB", ar: "ar-u-nu-latn", el: "el-GR" };
  const label = (v) => ({ ar: LABELS_AR, el: LABELS_EL }[S.lang]?.[v]) || v;
  const dateFmt = (iso, opts = { year: "numeric", month: "short", day: "numeric" }) => {
    if (!iso) return "";
    try { return new Intl.DateTimeFormat(LOCALES[S.lang] || "en-GB", opts).format(new Date(iso)); } catch { return iso.slice(0, 10); }
  };

  // ---------------------------------------------------------------- data
  async function load() {
    const get = (u) => fetch(u, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    [C, L] = await Promise.all([get("data/curated.json"), get("data/live.json")]);
    if (!C) { $("#pubs").innerHTML = `<li class="empty">Could not load data/curated.json</li>`; return; }
    L = L || { metrics: {}, citations: {}, discovered: [], videos: [], sources: {} };
    const scopusSet = new Set(L.scopusIndexed || []);
    PUBS = [...C.publications.map((p) => ({ ...p })), ...(L.discovered || []).map((p) => ({ ...p }))].map((p) => {
      const key = pubKey(p);
      const cites = { ...(p.citations || {}), ...(L.citations?.[key] || {}) };
      const vals = Object.values(cites).filter((v) => typeof v === "number");
      return { ...p, key, scopus: p.scopus || scopusSet.has(key), cites, citeMax: vals.length ? Math.max(...vals) : 0,
        _hay: normTitle([p.title, p.authors, p.venue, p.doi, (p.tags || []).join(" "), p.theme, p.region].join(" ")) };
    });
    renderAll();
  }

  // ---------------------------------------------------------------- i18n
  function applyI18n() {
    const html = document.documentElement;
    html.lang = S.lang; html.dir = S.lang === "ar" ? "rtl" : "ltr";
    $$("[data-i18n]").forEach((el) => { const v = t(el.dataset.i18n); if (v) el.textContent = v; });
    $("#q").placeholder = t("search_ph");
    $$("#langSwitch [data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === S.lang)));
    document.title = `${t("name")} — ${t("nav_pubs")}`;
  }

  // ---------------------------------------------------------------- hero / about
  function renderHero() {
    const gs = L.metrics?.scholar, fb = C.fallbackMetrics || {};
    const cites = gs?.citations ?? fb.googleScholar?.citations;
    const h = gs?.hIndex ?? L.metrics?.openalex?.hIndex;
    $("#heroStats").innerHTML = `
      <span class="big">${fmtN(cites)}</span>
      <span class="lbl">${esc(t("hero_cites"))}<br>${esc(t("hero_src"))}</span>
      <span class="sub">${h != null ? `${esc(t("m_hindex"))} ${h} · ` : ""}${PUBS.length} ${esc(t("works_listed"))}</span>`;
    const ids = C.ids, Lk = C.links;
    $("#heroIds").innerHTML = [
      ids.orcid && `<a href="${esc(Lk.orcid)}" target="_blank" rel="noopener"><svg width="14" height="14" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#a6ce39"/><text x="12" y="16" font-size="10" text-anchor="middle" fill="#fff" font-family="Arial" font-weight="700">iD</text></svg>${esc(ids.orcid)}</a>`,
      ids.scopusAuthorId && `<a href="${esc(Lk.scopus)}" target="_blank" rel="noopener">Scopus ID ${esc(ids.scopusAuthorId)}</a>`,
      ids.wosResearcherId && `<a href="${esc(Lk.webOfScience)}" target="_blank" rel="noopener">ResearcherID ${esc(ids.wosResearcherId)}</a>`
    ].filter(Boolean).join("");
    $("#pills").innerHTML = ["pill_arch", "pill_ottoman", "pill_epi", "pill_waqf", "pill_hs"].map((k) => `<span class="pill">${esc(t(k))}</span>`).join("");
  }

  function renderProfiles() {
    const Lk = C.links, M = L.metrics || {}, man = C.manualMetrics || {};
    const rows = [
      ["scopus", Lk.scopus, (() => { const s = M.scopus || C.fallbackMetrics?.scopus; return s
        ? `${fmtN(s.documents)} ${t("m_docs")} · ${fmtN(s.citations)} ${t("m_citations")}${s.hIndex != null ? ` · ${t("m_hindex")} ${s.hIndex}` : ""}`
        : "Author ID " + C.ids.scopusAuthorId; })()],
      ["wos", Lk.webOfScience, (() => { const s = M.wos || C.fallbackMetrics?.webOfScience; return s
        ? `${fmtN(s.documents)} ${t("m_docs")} · ${fmtN(s.citations)} ${t("m_citations")}${s.hIndex != null ? ` · ${t("m_hindex")} ${s.hIndex}` : ""}`
        : "ResearcherID " + C.ids.wosResearcherId; })()],
      ["scholar", Lk.googleScholar, M.scholar ? `${fmtN(M.scholar.citations)} ${t("m_citations")} · ${t("m_hindex")} ${M.scholar.hIndex}` : ""],
      ["orcid", Lk.orcid, C.ids.orcid],
      ["researchGate", Lk.researchGate, man.researchGate?.reads ? `${fmtN(man.researchGate.reads)} ${t("m_reads")}` : ""],
      ["academia", Lk.academia, (Lk.academia || "").replace(/^https?:\/\//, "").replace(/\/$/, "")],
      ["linkedin", Lk.linkedin, man.linkedin?.followers ? `${fmtN(man.linkedin.followers)} ${t("m_followers")}` : ""],
      ["youtube", Lk.youtube, "@AhmadAmeenDr"],
      ["facebook", Lk.facebook, "Prof. Ahmed Ameen · Research Page"],
      ["instagram", Lk.instagram, (Lk.instagram || "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "@").replace(/\/$/, "")]
    ].filter(([k, href]) => href || !["facebook", "instagram"].includes(k));
    $("#profiles").innerHTML = rows.map(([k, href, meta]) => {
      const P = PLATFORMS[k];
      return `<li><a href="${esc(href || "#")}" ${href ? 'target="_blank" rel="noopener"' : 'class="is-empty" aria-disabled="true"'}>
        <span class="logo" style="background:${P.c}">${P.ab}</span>
        <span>${esc(P.name)}<span class="meta">${esc(href ? meta : t("not_listed"))}</span></span>
        <span class="arrow" aria-hidden="true">→</span></a></li>`;
    }).join("");
    $("#ytAll").href = Lk.youtube;
  }

  // ---------------------------------------------------------------- metrics
  function statusLine(name, kind) {
    const s = L.sources?.[name] || {};
    if (kind === "manual") return `<span class="status status--manual">${esc(t("src_manual"))}${kind.asOf ? " · " + esc(kind.asOf) : ""}</span>`;
    if (s.status === "live") return `<span class="status status--live">${esc(t("src_live"))} · ${esc(t("updated"))} ${esc(dateFmt(s.at))}</span>`;
    if (s.status === "stale") return `<span class="status status--stale">${esc(t("src_stale"))}${s.at ? " · " + esc(dateFmt(s.at)) : ""}</span>`;
    if (kind === "fallback") return `<span class="status status--fallback">${esc(t("src_fallback"))} · ${esc(C.fallbackMetrics?.asOf || "")}</span>`;
    return `<span class="status">${esc(t("src_profile"))}</span>`;
  }

  function renderMetrics() {
    const M = L.metrics || {}, fb = C.fallbackMetrics || {}, man = C.manualMetrics || {}, Lk = C.links;
    const cards = [];
    const card = (k, href, nums, status) => {
      const P = PLATFORMS[k];
      cards.push(`<article class="card metric">
        <div class="metric__head"><span class="logo" style="background:${P.c}">${P.ab}</span><strong>${esc(P.name)}</strong></div>
        <div class="metric__nums">${nums.map(([v, l]) => `<div><span class="n">${fmtN(v)}</span><span class="l">${esc(t(l))}</span></div>`).join("")}</div>
        ${status}${href ? `<a href="${esc(href)}" target="_blank" rel="noopener" aria-label="${esc(P.name)} — ${esc(t("open_profile"))}"></a>` : ""}</article>`);
    };
    const sc = M.scopus || fb.scopus;
    card("scopus", Lk.scopus, [[sc?.documents, "m_docs"], [sc?.citations, "m_citations"], ...(sc?.hIndex != null ? [[sc.hIndex, "m_hindex"]] : []),
      ...((sc?.citedByDocuments ?? sc?.citedBy) != null ? [[sc.citedByDocuments ?? sc.citedBy, "m_citing_docs"]] : [])],
      M.scopus ? statusLine("scopus") : fb.scopus
        ? `<span class="status status--fallback">${esc(t("src_fallback"))} · ${esc(fb.scopus.asOf || fb.asOf || "")}</span>`
        : statusLine("scopus"));
    const gs = M.scholar || fb.googleScholar;
    card("scholar", Lk.googleScholar, [[gs?.citations, "m_citations"], ...(M.scholar ? [[M.scholar.hIndex, "m_hindex"], [M.scholar.i10, "m_i10"]] : [])],
      statusLine("scholar", M.scholar ? null : "fallback"));
    const ws = M.wos || fb.webOfScience;
    card("wos", Lk.webOfScience, [[ws?.documents, "m_docs"], [ws?.citations, "m_citations"], [ws?.hIndex, "m_hindex"],
      ...(ws?.citingArticles != null ? [[ws.citingArticles, "m_citing"]] : [])],
      M.wos ? statusLine("wos") : fb.webOfScience
        ? `<span class="status status--fallback">${esc(t("src_fallback"))} · ${esc(fb.webOfScience.asOf || fb.asOf || "")}</span>`
        : statusLine("wos"));
    card("openalex", L.sources?.openalex && L._raw?.openalex?.authorId ? `https://openalex.org/authors/${L._raw.openalex.authorId}` : null,
      [[M.openalex?.works, "m_works"], [M.openalex?.citations, "m_citations"], [M.openalex?.hIndex, "m_hindex"]], statusLine("openalex"));
    card("orcid", Lk.orcid, [[M.orcid?.works, "m_works"]], statusLine("orcid"));
    const yt = M.youtube || {};
    card("youtube", Lk.youtube, [yt.videos != null ? [yt.videos, "m_videos"] : [yt.recentVideos, "m_recent"], ...(yt.subscribers != null ? [[yt.subscribers, "m_subs"]] : [])], statusLine("youtube"));
    const rg = man.researchGate || {};
    if (rg.reads != null || rg.citations != null)
      card("researchGate", Lk.researchGate, [[rg.reads, "m_reads"], [rg.citations, "m_citations"], [rg.followers, "m_followers"]].filter((x) => x[0] != null),
        `<span class="status status--manual">${esc(t("src_manual"))}${rg.asOf ? " · " + esc(rg.asOf) : ""}</span>`);
    const ac = man.academia || {};
    if (ac.followers != null || ac.views != null)
      card("academia", Lk.academia, [[ac.views, "views"], [ac.followers, "m_followers"]].filter((x) => x[0] != null),
        `<span class="status status--manual">${esc(t("src_manual"))}${ac.asOf ? " · " + esc(ac.asOf) : ""}</span>`);
    const li = man.linkedin || {};
    if (li.followers != null)
      card("linkedin", Lk.linkedin, [[li.followers, "m_followers"]], `<span class="status status--manual">${esc(t("src_manual"))}${li.asOf ? " · " + esc(li.asOf) : ""}</span>`);
    $("#metrics").innerHTML = cards.join("");

    // charts
    const thisYear = new Date().getFullYear();
    const cy = (L.citationsByYear || []).filter((d) => d.year >= thisYear - 9);
    bars("#chart", cy.map((d) => [d.year, d.citations]));
    $("#chartTitle").textContent = t("chart_cites"); $("#chartSrc").textContent = t("chart_src_cites");
    $("#chartCard").hidden = !cy.length;
    const py = {};
    PUBS.forEach((p) => { if (p.year >= thisYear - 11 && p.year <= thisYear) py[p.year] = (py[p.year] || 0) + 1; });
    const years = []; for (let y = thisYear - 11; y <= thisYear; y++) years.push([y, py[y] || 0]);
    bars("#chart2", years);
    $("#chart2Title").textContent = t("chart_pubs"); $("#chart2Src").textContent = t("chart_src_pubs");
    $("#syncNote").textContent = L.generatedAt ? `${t("last_sync")}: ${dateFmt(L.generatedAt, { dateStyle: "long", timeStyle: "short" })}` : "";
  }

  function bars(sel, data) {
    const max = Math.max(1, ...data.map((d) => d[1]));
    $(sel).innerHTML = data.map(([y, v]) => `<div class="bar" title="${y}: ${v}">
      <span class="bar__val">${v || ""}</span><span class="bar__fill" style="height:${(v / max) * 100}%"></span>
      <span class="bar__yr">'${String(y).slice(2)}</span></div>`).join("");
  }

  // ---------------------------------------------------------------- themes & why
  const THEMES = [["t1", "Architecture"], ["t2", "Epigraphy"], ["t3", "Waqf"], ["t4", "Heritage Science"]];
  function renderThemes() {
    $("#themeCards").innerHTML = THEMES.map(([k, theme]) => {
      const n = PUBS.filter((p) => p.theme === theme).length;
      return `<button class="card theme" type="button" data-theme="${esc(theme)}" style="--c:${THEME_COLORS[theme]}">
        <h3>${esc(t(k).replace(/^\d\)\s*/, ""))}</h3>
        <ul>${["a", "b", "c"].map((s) => `<li>${esc(t(k + s))}</li>`).join("")}</ul>
        <span class="count">${n} ${esc(t("publications"))} →</span></button>`;
    }).join("");
    $$("#themeCards .theme").forEach((b) => b.addEventListener("click", () => jumpTo({ theme: b.dataset.theme })));

    const WHY = { q1: { region: "Greece/Balkans" }, q2: { evidence: "Inscriptions" }, q3: { q: "colors" }, q4: { theme: "Waqf" },
      q5: { theme: "Heritage Science" }, q6: { whyOnly: true }, q8: { theme: "History & Sources" } };
    $("#whyCards").innerHTML = Object.keys(WHY).filter((k) => C.i18n.en[k]).map((k) =>
      `<button class="card whyq" type="button" data-q="${k}"><span class="q">?</span><span>${esc(t(k))}</span></button>`).join("");
    $$("#whyCards .whyq").forEach((b) => b.addEventListener("click", () => jumpTo(WHY[b.dataset.q])));
  }

  function jumpTo(f) {
    Object.assign(S, { q: "", index: "all", theme: "", region: "", evidence: "", type: "", whyOnly: false }, f);
    $("#q").value = S.q;
    renderFilters(); renderPubs();
    $("#publications").scrollIntoView();
  }

  // ---------------------------------------------------------------- filters
  function renderFilters() {
    const opts = (sel, field, allKey) => {
      const counts = {};
      PUBS.forEach((p) => { if (p[field] && p[field] !== "—") counts[p[field]] = (counts[p[field]] || 0) + 1; });
      const vals = Object.keys(counts).sort((a, b) => label(a).localeCompare(label(b), S.lang));
      $(sel).innerHTML = `<option value="">${esc(t(allKey))}</option>` +
        vals.map((v) => `<option value="${esc(v)}" ${S[field] === v ? "selected" : ""}>${esc(label(v))} (${counts[v]})</option>`).join("");
      $(sel).setAttribute("aria-label", t("f_" + field));
    };
    opts("#fTheme", "theme", "all_themes"); opts("#fRegion", "region", "all_regions");
    opts("#fEvidence", "evidence", "all_evidence"); opts("#fType", "type", "all_types");
    $("#sort").innerHTML = ["year", "cites", "title"].map((v) => `<option value="${v}" ${S.sort === v ? "selected" : ""}>${esc(t("sort_" + v))}</option>`).join("");
    const nNew = PUBS.filter((p) => p.auto).length;
    const segs = [["all", t("idx_all"), PUBS.length], ["scopus", t("idx_sc"), PUBS.filter((p) => p.scopus).length],
      ["other", t("idx_non"), PUBS.filter((p) => !p.scopus).length], ...(nNew ? [["new", t("idx_new"), nNew]] : [])];
    $("#indexSeg").innerHTML = segs.map(([v, l, n]) => `<button type="button" role="tab" data-v="${v}" aria-selected="${S.index === v}">${esc(l)}<span class="n">${n}</span></button>`).join("");
    $$("#indexSeg button").forEach((b) => b.addEventListener("click", () => { S.index = b.dataset.v; renderFilters(); renderPubs(); }));
  }

  function filtered() {
    const words = normTitle(S.q).split(" ").filter(Boolean);
    let list = PUBS.filter((p) =>
      (S.index === "all" || (S.index === "scopus" && p.scopus) || (S.index === "other" && !p.scopus) || (S.index === "new" && p.auto)) &&
      (!S.theme || p.theme === S.theme) && (!S.region || p.region === S.region) &&
      (!S.evidence || p.evidence === S.evidence) && (!S.type || p.type === S.type) &&
      (!S.whyOnly || p.why) && words.every((w) => p._hay.includes(w)));
    const by = { year: (a, b) => (b.year || 0) - (a.year || 0) || b.citeMax - a.citeMax,
      cites: (a, b) => b.citeMax - a.citeMax || (b.year || 0) - (a.year || 0),
      title: (a, b) => a.title.localeCompare(b.title) };
    return list.sort(by[S.sort]);
  }

  // ---------------------------------------------------------------- publications
  const ME = /(Ahmed\s+Ameen|Ameen,?\s+A(hmed|\.)?|أحمد\s+أمين)/gi;
  function hl(text) {
    let out = esc(text);
    normTitle(S.q).split(" ").filter((w) => w.length > 2).forEach((w) => {
      out = out.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"), "<mark>$1</mark>");
    });
    return out;
  }

  function citeChip(p) {
    const parts = Object.entries(p.cites).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    if (!parts.length) return "";
    return `<span class="cites" title="${esc(parts.map(([k, v]) => `${PLATFORMS[k]?.name || k}: ${v}`).join(" · "))}">${esc(t("cited_by"))} <b>${p.citeMax}</b>
      <span class="muted">· ${parts.map(([k, v]) => `${esc(PLATFORMS[k]?.name.replace("Google ", "") || k)} ${v}`).join(" · ")}</span></span>`;
  }

  function renderPubs() {
    const list = filtered();
    $("#count").textContent = `${t("showing")} ${list.length} ${t("of")} ${PUBS.length} ${t("publications")}`;
    if (!list.length) { $("#pubs").innerHTML = `<li class="empty">${esc(t("no_results"))}</li>`; return; }
    $("#pubs").innerHTML = list.map((p, i) => {
      const ar = isArabic(p.title);
      const link = p.doi ? `https://doi.org/${p.doi}` : p.url;
      return `<li class="card pub" id="pub-${i}">
        <div class="pub__year">${esc(p.year || "")}</div>
        <div>
          <h3 class="pub__title" ${ar ? 'dir="rtl"' : 'dir="auto"'}>${link ? `<a href="${esc(link)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">${hl(p.title)}</a>` : hl(p.title)}</h3>
          ${p.authors ? `<p class="pub__authors" dir="auto">${esc(p.authors).replace(ME, "<b>$1</b>")}</p>` : ""}
          ${p.venue || p.pages ? `<p class="pub__venue" dir="auto">${esc(p.venue)}${p.pages ? " · " + esc(p.pages) : ""}</p>` : ""}
          <div class="pub__meta">
            ${p.scopus ? `<span class="pill pill--sm pill--scopus">Scopus</span>` : ""}
            ${p.auto ? `<span class="pill pill--sm pill--new" title="${esc((p.sources || []).map((s) => PLATFORMS[s]?.name || s).join(", "))}">${esc(t("new_badge"))}</span>` : ""}
            <span class="pill pill--sm">${esc(label(p.type))}</span>
            ${p.theme && p.theme !== "Other" ? `<span class="pill pill--sm pill--theme">${esc(label(p.theme))}</span>` : ""}
            ${p.region && p.region !== "—" ? `<span class="pill pill--sm">${esc(label(p.region))}</span>` : ""}
            ${citeChip(p)}
          </div>
          ${p.doi ? `<div class="pub__doi" style="margin-top:8px">DOI: <a href="https://doi.org/${esc(p.doi)}" target="_blank" rel="noopener">${esc(p.doi)}</a></div>` : ""}
          <div class="pub__actions">
            <button class="btn btn--sm btn--primary" type="button" data-cite="${i}">${esc(t("cite_title"))}</button>
            ${p.why ? `<button class="btn btn--sm" type="button" data-why="${i}" aria-expanded="false">${esc(t("why_btn"))}</button>` : ""}
          </div>
          ${p.why ? `<dl class="why-note" id="why-${i}" hidden>
            <dt>${esc(t("lbl_cite"))}</dt><dd>${esc(p.why.cite)}</dd>
            <dt>${esc(t("lbl_method"))}</dt><dd>${esc(p.why.method)}</dd>
            <dt>${esc(t("lbl_q"))}</dt><dd>${esc(p.why.question)}</dd></dl>` : ""}
        </div></li>`;
    }).join("");
    $$("[data-cite]").forEach((b) => b.addEventListener("click", () => openCite(list[+b.dataset.cite])));
    $$("[data-why]").forEach((b) => b.addEventListener("click", () => {
      const el = $("#why-" + b.dataset.why); el.hidden = !el.hidden; b.setAttribute("aria-expanded", String(!el.hidden));
    }));
  }

  // ---------------------------------------------------------------- citations
  const splitAuthors = (s) => (s || "").split(/;\s*/).map((a) => a.trim()).filter(Boolean);
  const PARTICLES = /^(al|el|abd|abdel|abu|ibn|bin|bint|de|del|da|di|van|von|le)$/i;
  const nameParts = (n) => {
    const o = C?.nameForms?.[n]; if (o && o.family) return { family: o.family, given: o.given || "" };
    if (n.includes(",")) { const [f, g] = n.split(",").map((x) => x.trim()); return { family: f, given: g || "" }; }
    const w = n.split(/\s+/); let family = w.pop();
    while (w.length > 1 && PARTICLES.test(w[w.length - 1])) family = w.pop() + " " + family;   // "Al Zoubi", "Abd El-Latif"
    return { family, given: w.join(" ") };
  };
  // initials of capitalised given names only ("Abd al-Sattār" -> "A."); hyphenated names keep the hyphen ("J.-P.")
  const initials = (g) => g.split(/\s+/).filter((x) => /^\p{Lu}/u.test(x)).map((x) => x.split("-").filter(Boolean).map((s) => s[0].toUpperCase() + ".").join("-")).join(" ");
  const endP = (s) => (/[.?!]$/.test(s) ? s : s + ".");
  const doiUrl = (p) => (p.doi ? `https://doi.org/${p.doi}` : p.url || "");
  const pagesClean = (p) => (p.pages || "").replace(/[–—]/g, "-");

  const FORMATS = {
    APA: (p) => {
      const a = splitAuthors(p.authors).map((n) => { if (isArabic(n)) return n; const { family, given } = nameParts(n); return `${family}, ${initials(given)}`.trim().replace(/,\s*$/, ""); });
      const au = a.length > 1 ? a.slice(0, -1).join(", ") + ", & " + a.at(-1) : a[0] || "";
      return `${au} (${p.year || "n.d."}). ${endP(p.title)} ${p.venue ? `${p.venue}` : ""}${p.pages ? `, ${p.pages}` : ""}.${doiUrl(p) ? " " + doiUrl(p) : ""}`;
    },
    MLA: (p) => {
      const a = splitAuthors(p.authors);
      const first = a[0] ? (() => { const { family, given } = nameParts(a[0]); return isArabic(a[0]) ? a[0] : `${family}, ${given}`; })() : "";
      const au = a.length > 2 ? `${first}, et al.` : a.length === 2 ? `${first}, and ${a[1]}` : first;
      return `${au}. “${endP(p.title)}” ${p.venue ? `${p.venue}, ` : ""}${p.year || ""}${p.pages ? `, pp. ${p.pages}` : ""}.${doiUrl(p) ? " " + doiUrl(p).replace(/^https?:\/\//, "") + "." : ""}`;
    },
    Chicago: (p) => {
      const a = splitAuthors(p.authors);
      const fmt = a.map((n, i) => (i === 0 && !isArabic(n) ? (() => { const { family, given } = nameParts(n); return `${family}, ${given}`; })() : n));
      const au = fmt.length > 1 ? fmt.slice(0, -1).join(", ") + ", and " + fmt.at(-1) : fmt[0] || "";
      return `${au}. “${endP(p.title)}” ${p.venue || ""} (${p.year || "n.d."})${p.pages ? `: ${p.pages}` : ""}.${doiUrl(p) ? " " + doiUrl(p) + "." : ""}`;
    },
    BibTeX: (p) => {
      const first = nameParts(splitAuthors(p.authors)[0] || "anon").family.replace(/[^\p{L}]/gu, "").toLowerCase();
      const word = normTitle(p.title).split(" ").find((w) => w.length > 3) || "work";
      const key = `${first}${p.year || ""}${word}`;
      const kind = { "Book": "book", "Book chapter": "incollection", "Conference paper": "inproceedings", "Thesis": "mastersthesis" }[p.type] || "article";
      const venueField = { book: "publisher", incollection: "booktitle", inproceedings: "booktitle", mastersthesis: "school" }[kind] || "journal";
      const f = [["author", splitAuthors(p.authors).join(" and ")], ["title", `{${p.title}}`], [venueField, p.venue], ["year", p.year],
        ["pages", pagesClean(p).replace("-", "--")], ["doi", p.doi], ["url", !p.doi && p.url]].filter(([, v]) => v);
      return `@${kind}{${key},\n${f.map(([k, v]) => `  ${k} = {${v}}`).join(",\n")}\n}`;
    },
    RIS: (p) => {
      const ty = { "Book": "BOOK", "Book chapter": "CHAP", "Conference paper": "CONF", "Magazine article": "MGZN", "Report": "RPRT", "Thesis": "THES" }[p.type] || "JOUR";
      const [sp, ep] = pagesClean(p).split("-");
      const lines = [["TY", ty], ...splitAuthors(p.authors).map((a) => ["AU", a]), ["TI", p.title], [ty === "JOUR" ? "JO" : "T2", p.venue],
        ["PY", p.year], ["SP", sp], ["EP", ep], ["DO", p.doi], ["UR", doiUrl(p)], ["ER", ""]];
      return lines.filter(([k, v]) => v || k === "ER").map(([k, v]) => `${k}  - ${v ?? ""}`).join("\n");
    }
  };
  let citeWork = null, citeFmt = "APA";
  function openCite(p) {
    citeWork = p;
    $("#citeWork").textContent = p.title;
    $("#citeWork").dir = "auto";
    $("#citeTabs").innerHTML = Object.keys(FORMATS).map((f) => `<button type="button" data-f="${f}" aria-selected="${f === citeFmt}">${f}</button>`).join("");
    $$("#citeTabs button").forEach((b) => b.addEventListener("click", () => { citeFmt = b.dataset.f; openCite(p); }));
    $("#citeText").textContent = FORMATS[citeFmt](p);
    const link = doiUrl(p); $("#citeDoi").hidden = !link; if (link) $("#citeDoi").href = link;
    if (!$("#citeModal").open) $("#citeModal").showModal();
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); } catch {
      const ta = Object.assign(document.createElement("textarea"), { value: text }); document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    toast(t("copied"));
  }
  function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("is-on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("is-on"), 1800); }
  function download(name, text, type) {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------------------------------------------------------------- videos & footer
  function renderVideos() {
    const vids = (L.videos || []).slice(0, 6);
    $("#videos").hidden = !vids.length;
    $("#videoGrid").innerHTML = vids.map((v) => `<a class="card video" href="https://www.youtube.com/watch?v=${esc(v.id)}" target="_blank" rel="noopener">
      <div class="video__thumb"><img src="${esc(v.thumb)}" alt="" loading="lazy" width="480" height="270"></div>
      <div class="video__body"><p class="video__title" dir="auto">${esc(v.title)}</p>
      <span class="video__meta">${esc(dateFmt(v.published))}${v.views != null ? ` · ${fmtN(v.views)} ${esc(t("views"))}` : ""}</span></div></a>`).join("");
  }
  function renderFooter() {
    const src = L.sources || {};
    $("#sourceStatus").innerHTML = `<span class="muted small">${esc(t("sources_label"))}:</span>` +
      ["orcid", "openalex", "crossref", "scholar", "scopus", "wos", "youtube"].map((k) => {
        const s = src[k]?.status || "not-configured";
        const cls = s === "live" ? "status--live" : s === "stale" ? "status--stale" : "";
        return `<span class="status ${cls}" title="${esc(s)}">${esc(PLATFORMS[k].name)}</span>`;
      }).join("");
  }

  // ---------------------------------------------------------------- wiring
  function renderAll() {
    applyI18n(); renderHero(); renderProfiles(); renderMetrics(); renderThemes(); renderFilters(); renderPubs(); renderVideos(); renderFooter();
    document.dispatchEvent(new CustomEvent("site:render"));
  }

  function wire() {
    $$("#langSwitch [data-lang]").forEach((b) => b.addEventListener("click", () => {
      S.lang = LANGS.includes(b.dataset.lang) ? b.dataset.lang : "en"; localStorage.setItem("lang", S.lang); renderAll();
    }));
    $("#themeBtn").addEventListener("click", () => {
      const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.dataset.theme = dark ? "light" : "dark"; localStorage.setItem("theme", document.documentElement.dataset.theme);
    });
    $("#menuBtn").addEventListener("click", () => {
      const open = $("#navLinks").classList.toggle("is-open"); $("#menuBtn").setAttribute("aria-expanded", String(open));
    });
    $$("#navLinks a").forEach((a) => a.addEventListener("click", () => $("#navLinks").classList.remove("is-open")));
    let deb;
    $("#q").addEventListener("input", (e) => { clearTimeout(deb); deb = setTimeout(() => { S.q = e.target.value; renderPubs(); }, 120); });
    [["#fTheme", "theme"], ["#fRegion", "region"], ["#fEvidence", "evidence"], ["#fType", "type"], ["#sort", "sort"]].forEach(([sel, k]) =>
      $(sel).addEventListener("change", (e) => { S[k] = e.target.value; renderPubs(); }));
    $("#reset").addEventListener("click", () => jumpTo({}));
    $("#citeCopy").addEventListener("click", () => citeWork && copy(FORMATS[citeFmt](citeWork)));
    $("#dlBib").addEventListener("click", () => download("ahmed-ameen-publications.bib", filtered().map(FORMATS.BibTeX).join("\n\n"), "application/x-bibtex"));
    $("#dlRis").addEventListener("click", () => download("ahmed-ameen-publications.ris", filtered().map(FORMATS.RIS).join("\n\n"), "application/x-research-info-systems"));
    addEventListener("scroll", () => $("#nav").classList.toggle("is-scrolled", scrollY > 10), { passive: true });
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) $$("#navLinks a").forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === "#" + e.target.id));
    }), { rootMargin: "-45% 0px -50% 0px" });
    $$("main section[id]").forEach((s) => io.observe(s));
  }

  // shared with assets/finder.js (Citation Finder)
  window.SITE = {
    get C() { return C; }, get PUBS() { return PUBS; }, get lang() { return S.lang; },
    t, esc, isArabic, nameParts, FORMATS, copy, toast, download, openCite,
    addStrings(o) { for (const l in o) Object.assign(DEFAULTS[l] || (DEFAULTS[l] = {}), o[l]); if (C) applyI18n(); }
  };

  wire();
  load();
})();
