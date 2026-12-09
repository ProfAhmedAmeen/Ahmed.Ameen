/* Readers worldwide — visitor counter (visits, countries, institutions).
   Counting: GoatCounter (no cookies). Once per browser per month the visit's network name is looked up
   and, only when it is a university / research / cultural institution, sent to GoatCounter as an event.
   Display: data/visitors.json, written daily by .github/workflows/visitors.yml (scripts/visitors.py). */
(() => {
  "use strict";
  const GC_CODE = "ahmedameen";                       // GoatCounter site code: https://ahmedameen.goatcounter.com
  const LOCAL = /^(localhost|127\.|\[::1\])/.test(location.hostname);

  const STR = {
    en: { rd_title: "Readers worldwide", rd_visits: "Visits", rd_countries: "Countries", rd_inst: "Institutions",
      rd_top_c: "Top countries", rd_top_i: "Institutions reading this work", rd_updated: "Updated {d}",
      rd_note: "Anonymous count with no cookies. Institutions are inferred from the network a visit comes from (universities and research bodies only), so the list is indicative." },
    ar: { rd_title: "القراء حول العالم", rd_visits: "زيارة", rd_countries: "دولة", rd_inst: "مؤسسة",
      rd_top_c: "أكثر الدول زيارة", rd_top_i: "مؤسسات يزور منها القراء", rd_updated: "آخر تحديث {d}",
      rd_note: "إحصاء مجهول الهوية بلا ملفات تعريف ارتباط. تُستنتج المؤسسات من الشبكة التي تأتي منها الزيارة (الجامعات والمؤسسات البحثية فقط)، لذا فالقائمة تقريبية." },
    el: { rd_title: "Αναγνώστες παγκοσμίως", rd_visits: "Επισκέψεις", rd_countries: "Χώρες", rd_inst: "Ιδρύματα",
      rd_top_c: "Κορυφαίες χώρες", rd_top_i: "Ιδρύματα από τα οποία διαβάζουν", rd_updated: "Ενημέρωση {d}",
      rd_note: "Ανώνυμη καταμέτρηση χωρίς cookies. Τα ιδρύματα συνάγονται από το δίκτυο της επίσκεψης (μόνο πανεπιστήμια και ερευνητικοί φορείς), άρα η λίστα είναι ενδεικτική." }
  };
  const site = () => window.SITE;
  const lang = () => site()?.lang || "en";
  const T = (k) => STR[lang()]?.[k] ?? STR.en[k];

  // ------------------------------------------------------------ counting
  function loadCounter() {
    if (LOCAL || !GC_CODE) return;
    const s = document.createElement("script");
    s.async = true; s.src = "https://gc.zgo.at/count.js";
    s.dataset.goatcounter = `https://${GC_CODE}.goatcounter.com/count`;
    s.onload = sendInstitution;
    document.head.appendChild(s);
  }
  const INST = /(univ|universit|college|colleg|institut|academ|school|research|scien|ministry|library|librar|museum|archive|hospital|council|centre for|center for|polytech|faculty|\bcnrs\b|max.planck|fraunhofer|smithsonian|unesco|jami|جامعة|معهد|أكاديمية|كلية|مكتبة|متحف)/i;
  const ISP = /(telecom|mobile|broadband|cable|wireless|internet|communications?|networks? ltd|vodafone|orange|etisalat|\bdu\b|emirates integrated|\bstc\b|zain|ooredoo|we data|te data|cosmote|turk telekom|google|amazon|microsoft|cloud|hosting|datacenter|data center|digitalocean|ovh|hetzner|akamai|fastly|cloudflare|apple|meta platforms|facebook)/i;
  async function lookup() {
    try { const j = await (await fetch("https://ipapi.co/json/")).json(); if (j.org) return { org: j.org, cc: j.country_code }; } catch {}
    try { const j = await (await fetch("https://ipwho.is/")).json(); if (j.connection?.org) return { org: j.connection.org, cc: j.country_code }; } catch {}
    return null;
  }
  async function sendInstitution() {
    const month = new Date().toISOString().slice(0, 7), key = "aa_inst_" + GC_CODE;
    try { if (localStorage.getItem(key) === month) return; localStorage.setItem(key, month); } catch { return; }
    const r = await lookup();
    if (!r) return;
    const org = r.org.replace(/^AS\d+\s+/, "").replace(/\s+/g, " ").trim();
    if (!INST.test(org) || ISP.test(org) || org.length > 120) return;
    const send = () => window.goatcounter?.count?.({ path: `inst/${r.cc || "--"}/${org}`, title: org, event: true });
    if (window.goatcounter?.count) send(); else setTimeout(send, 1500);
  }

  // ------------------------------------------------------------ display
  let DATA = null;
  const fmt = (n) => Number(n || 0).toLocaleString(lang() === "ar" ? "ar-EG-u-nu-latn" : lang());
  const country = (cc, fallback) => { try { return new Intl.DisplayNames([lang()], { type: "region" }).of(cc) || fallback; } catch { return fallback || cc; } };
  function render() {
    const box = document.getElementById("readers"); if (!box) return;
    if (!DATA || !DATA.visits) { box.hidden = true; return; }
    const esc = site().esc, max = Math.max(...DATA.countries.map((c) => c.count), 1);
    const d = DATA.updated ? new Date(DATA.updated).toLocaleDateString(lang() === "ar" ? "ar-EG-u-nu-latn" : lang(), { year: "numeric", month: "long", day: "numeric" }) : "";
    box.hidden = false;
    box.innerHTML = `
      <h3 class="readers__h">${esc(T("rd_title"))}</h3>
      <div class="readers__stats">
        <div class="readers__stat"><b>${fmt(DATA.visits)}</b><span>${esc(T("rd_visits"))}</span></div>
        <div class="readers__stat"><b>${fmt(DATA.countries.length)}</b><span>${esc(T("rd_countries"))}</span></div>
        <div class="readers__stat"><b>${fmt(DATA.institutions.length)}</b><span>${esc(T("rd_inst"))}</span></div>
      </div>
      <div class="readers__cols">
        <div><h4>${esc(T("rd_top_c"))}</h4><ol class="readers__bars">${DATA.countries.slice(0, 10).map((c) => `
          <li><span class="readers__name">${esc(country(c.code, c.name))}</span><span class="readers__bar"><i style="width:${Math.max(4, (100 * c.count) / max).toFixed(1)}%"></i></span><span class="readers__n">${fmt(c.count)}</span></li>`).join("")}</ol></div>
        ${DATA.institutions.length ? `<div><h4>${esc(T("rd_top_i"))}</h4><ul class="readers__inst">${DATA.institutions.slice(0, 15).map((i) => `
          <li dir="auto">${esc(i.name)}${i.country ? ` <span class="muted">· ${esc(country(i.country, i.country))}</span>` : ""}</li>`).join("")}</ul></div>` : ""}
      </div>
      <p class="muted small readers__note">${esc(T("rd_note"))}${d ? " · " + esc(T("rd_updated").replace("{d}", d)) : ""}</p>`;
  }

  site()?.addStrings?.(STR);
  document.addEventListener("site:render", () => { site()?.addStrings?.(STR); render(); });
  fetch("data/visitors.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((j) => { DATA = j; render(); });
  loadCounter();
})();
