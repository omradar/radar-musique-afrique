"use strict";

const I18N = {
  fr: {
    title: "Africa Music Radar",
    tagline: "Actus, business et industrie de la musique africaine. Mise à jour toutes les 6 heures.",
    skip: "Aller au contenu",
    nav: { home: "À la une", newsletters: "Newsletters", sources: "Sources" },
    hero: "À la une",
    fil: "Le fil",
    all: "Tout le fil",
    seeAll: "Tout voir",
    section: "Rubrique",
    nlKicker: "La newsletter · chaque vendredi",
    nlRead: "Lire l'édition",
    fresh: "Nouveau",
    ticker: "Dernières 6 h",
    search: "Rechercher un titre, un artiste, une source...",
    allCategories: "Toutes les catégories",
    allLangs: "Toutes les langues",
    allKinds: "Tous les types de source",
    kinds: { primary: "Sources primaires", secondary: "Presse qui relaie" },
    langs: { fr: "Français", en: "English", pt: "Português", sw: "Kiswahili" },
    periods: { 7: "7 derniers jours", 30: "30 derniers jours", 90: "90 derniers jours" },
    hide: "Masquer les non confirmés",
    categories: { business: "Business", streaming: "Streaming", droits: "Droits d'auteur", live: "Live et festivals", actus: "Actus" },
    primary: "Source primaire",
    unconfirmed: "Non confirmé : source à recouper",
    unconfirmedShort: "Non confirmé",
    confirmed: "Recoupé",
    via: "via",
    count: (n) => `${n} article${n > 1 ? "s" : ""}`,
    more: "Voir plus",
    updated: "Dernière mise à jour",
    never: "Pas encore de données : le premier passage du collecteur n'a pas eu lieu.",
    noNewsletters: "Aucune newsletter publiée pour le moment.",
    readNl: "Lire",
    srcIntro: "État de chaque source au dernier passage. Le premier chiffre est le nombre d'articles gardés, le second le nombre d'articles lus dans le flux (le reste est écarté : hors sujet, sans date ou trop ancien).",
    relay: "relais Google News",
    items: "articles",
    ok: "OK",
    ko: "Erreur",
    footer: "Titres, extraits courts et liens vers les sources d'origine. Les contenus appartiennent à leurs éditeurs.",
  },
  en: {
    title: "Africa Music Radar",
    tagline: "News, business and industry of African music. Updated every 6 hours.",
    skip: "Skip to content",
    nav: { home: "Top stories", newsletters: "Newsletters", sources: "Sources" },
    hero: "Top stories",
    fil: "The feed",
    all: "Full feed",
    seeAll: "See all",
    section: "Section",
    nlKicker: "The newsletter · every Friday",
    nlRead: "Read the issue",
    fresh: "New",
    ticker: "Last 6 h",
    search: "Search a title, an artist, a source...",
    allCategories: "All categories",
    allLangs: "All languages",
    allKinds: "All source types",
    kinds: { primary: "Primary sources", secondary: "Press relaying" },
    langs: { fr: "Français", en: "English", pt: "Português", sw: "Kiswahili" },
    periods: { 7: "Last 7 days", 30: "Last 30 days", 90: "Last 90 days" },
    hide: "Hide unconfirmed",
    categories: { business: "Business", streaming: "Streaming", droits: "Rights", live: "Live and festivals", actus: "News" },
    primary: "Primary source",
    unconfirmed: "Unconfirmed: source to cross-check",
    unconfirmedShort: "Unconfirmed",
    confirmed: "Cross-checked",
    via: "via",
    count: (n) => `${n} article${n > 1 ? "s" : ""}`,
    more: "Show more",
    updated: "Last update",
    never: "No data yet: the collector has not run for the first time.",
    noNewsletters: "No newsletter published yet.",
    readNl: "Read",
    srcIntro: "Status of each source at the last run. The first number is the articles kept, the second the articles read from the feed (the rest is dropped: off topic, undated or too old).",
    relay: "Google News relay",
    items: "articles",
    ok: "OK",
    ko: "Error",
    footer: "Headlines, short excerpts and links to the original sources. Content belongs to its publishers.",
  },
};

// Ordre des rubriques : le business d'abord, c'est l'angle d'AMR
const CATS = ["business", "streaming", "droits", "live", "actus"];
const PAGE = 40;
const FRESH_MS = 6 * 36e5;

const state = { lang: "fr", view: "home", shown: PAGE, articles: [], updated: null, newsletters: [], health: [] };
const $ = (id) => document.getElementById(id);
const t = () => I18N[state.lang];

function el(tag, opts = {}, children = []) {
  const node = document.createElement(tag);
  if (opts.cls) node.className = opts.cls;
  if (opts.text !== undefined) node.textContent = opts.text;
  if (opts.href && /^https?:\/\//i.test(opts.href)) {
    node.href = opts.href; node.target = "_blank"; node.rel = "noopener noreferrer";
  } else if (opts.href) {
    node.href = opts.href;
  }
  children.forEach((c) => c && node.appendChild(c));
  return node;
}

const ts = (a) => new Date(a.published).getTime();
const byRecent = (x, y) => ts(y) - ts(x);

function isFresh(a) {
  const age = Date.now() - ts(a);
  return age >= 0 && age < FRESH_MS;
}

// Le mot « Radar » du nom passe en rouge (charte graphique)
function wordmark(text) {
  const nodes = [];
  text.split(" ").forEach((word, i) => {
    if (i) nodes.push(document.createTextNode(" "));
    nodes.push(word.toLowerCase() === "radar" ? el("span", { cls: "accent", text: word.toUpperCase() }) : document.createTextNode(word));
  });
  return nodes;
}

function fmtDate(iso) {
  return new Intl.DateTimeFormat(state.lang, { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}

// « il y a 3 h » pendant 24 h, puis la date
function fmtAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 0 || diff >= 864e5) return fmtDate(iso);
  const rtf = new Intl.RelativeTimeFormat(state.lang, { numeric: "auto", style: "short" });
  const min = Math.round(diff / 6e4);
  return min < 60 ? rtf.format(-Math.max(min, 1), "minute") : rtf.format(-Math.round(min / 60), "hour");
}

async function loadJson(path, fallback) {
  try {
    const r = await fetch(path + "?v=" + Date.now());
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } catch (e) { return fallback; }
}

function fillSelect(sel, entries, current) {
  sel.replaceChildren(...entries.map(([value, label]) => {
    const o = el("option", { text: label }); o.value = value; return o;
  }));
  sel.value = current;
}

/* ---------- Petits blocs réutilisables ---------- */

function freshTag() {
  const dot = el("span", { cls: "ping" });
  dot.setAttribute("aria-hidden", "true");
  return el("span", { cls: "fresh" }, [dot, el("span", { text: t().fresh })]);
}

function kicker(a) {
  return el("p", { cls: "kicker" }, [
    isFresh(a) ? freshTag() : null,
    el("span", { text: t().categories[a.category] || a.category }),
  ]);
}

function shortMeta(a) {
  return el("div", { cls: "meta" }, [
    el("span", { cls: "src", text: a.source }),
    el("span", { text: fmtAgo(a.published) }),
    a.status === "unconfirmed" ? el("span", { cls: "badge warn", text: t().unconfirmedShort }) : null,
  ]);
}

function headline(tag, a) {
  return el(tag, { cls: "hl" }, [el("a", { text: a.title, href: a.url })]);
}

/* ---------- Accueil : une, secondaires, fil numéroté, rails ---------- */

// Choix de la une : article recoupé ou source primaire, avec chapô, des dernières 48 h,
// en privilégiant les rubriques business, streaming et droits
function pickLead(pool) {
  const recent = pool.filter((a) => Date.now() - ts(a) < 2 * 864e5 && a.status !== "unconfirmed" && a.summary);
  const score = (a) => (a.kind === "primary" ? 2 : 0) + (["business", "streaming", "droits"].includes(a.category) ? 2 : 0) + (a.tier === 1 ? 1 : 0);
  const ranked = (recent.length ? recent : pool).slice().sort((x, y) => score(y) - score(x) || byRecent(x, y));
  return ranked[0];
}

function renderHome() {
  const L = t();
  const pool = state.articles.slice().sort(byRecent);
  const used = new Set();
  const take = (list, n) => {
    const out = [];
    for (const a of list) { if (out.length >= n) break; if (!used.has(a.id)) { out.push(a); used.add(a.id); } }
    return out;
  };

  $("hero-label").textContent = L.hero;
  $("fil-label").textContent = L.fil;
  $("all-label").textContent = L.all;

  const lead = pickLead(pool);
  if (!lead) { $("lead").replaceChildren(el("p", { cls: "muted", text: L.never })); return; }
  used.add(lead.id);
  $("lead").replaceChildren(el("article", { cls: "lead" }, [
    kicker(lead),
    headline("h2", lead),
    lead.summary ? el("p", { text: lead.summary }) : null,
    shortMeta(lead),
  ]));

  // Deux secondaires, de rubriques différentes de la une si possible
  const seconds = take(pool.filter((a) => a.status !== "unconfirmed" && a.category !== lead.category), 2);
  $("seconds").replaceChildren(...seconds.map((a) => el("article", { cls: "second" }, [kicker(a), headline("h3", a), shortMeta(a)])));

  // Le fil : les 6 plus récents
  $("fil").replaceChildren(...take(pool, 6).map((a) => el("li", {}, [
    el("div", {}, [headline("h3", a), shortMeta(a)]),
  ])));

  // Rails : 4 articles par rubrique
  $("rails").replaceChildren(...CATS.map((cat) => {
    const items = take(pool.filter((a) => a.category === cat), 4);
    if (!items.length) return null;
    return el("section", { cls: "rail" }, [
      el("div", { cls: "rail-head" }, [
        el("h2", { text: L.categories[cat] }),
        el("a", { cls: "see-all", href: "#" + cat }, [document.createTextNode(L.seeAll + " "), el("span", { text: "→" })]),
      ]),
      el("div", { cls: "tiles" }, items.map((a) => el("article", { cls: "tile" }, [
        el("p", { cls: "kicker" }, [isFresh(a) ? freshTag() : null, el("span", { text: a.lang.toUpperCase() })]),
        headline("h3", a),
        shortMeta(a),
      ]))),
    ]);
  }).filter(Boolean));

  // Bandeau newsletter : dernière édition dans la langue choisie
  const nl = state.newsletters.slice().sort((x, y) => y.date.localeCompare(x.date));
  const lastDate = nl[0] && nl[0].date;
  const pick = nl.find((n) => n.date === lastDate && n.lang === state.lang) || nl[0];
  $("nl-band").hidden = !pick;
  if (pick) {
    $("nl-band-kicker").textContent = L.nlKicker;
    $("nl-band-title").textContent = pick.title;
    $("nl-band-date").textContent = fmtDate(pick.date);
    const link = $("nl-band-link");
    link.textContent = L.nlRead;
    link.href = new URL(pick.html, location.href).href;
  }
}

/* ---------- Fil complet ---------- */

function filtered() {
  const q = $("f-search").value.trim().toLowerCase();
  const cat = CATS.includes(state.view) ? state.view : $("f-category").value;
  const lang = $("f-lang").value, kind = $("f-kind").value;
  const days = parseInt($("f-period").value || "30", 10);
  const hide = $("f-hide").checked;
  const cutoff = Date.now() - days * 864e5;
  return state.articles.filter((a) =>
    ts(a) >= cutoff &&
    (!cat || a.category === cat) && (!lang || a.lang === lang) && (!kind || a.kind === kind) &&
    (!hide || a.status !== "unconfirmed") &&
    (!q || (a.title + " " + a.source + " " + (a.summary || "")).toLowerCase().includes(q))
  ).sort(byRecent);
}

function card(a) {
  const L = t();
  const meta = el("div", { cls: "meta" }, [
    isFresh(a) ? freshTag() : null,
    el("span", { cls: "src", text: a.source }),
    el("span", { text: fmtAgo(a.published) }),
    el("span", { cls: "badge", text: L.categories[a.category] || a.category }),
    el("span", { cls: "badge", text: a.lang.toUpperCase() }),
    a.kind === "primary" ? el("span", { cls: "badge primary", text: L.primary }) : null,
    a.status === "unconfirmed" ? el("span", { cls: "badge warn", text: L.unconfirmed }) : null,
    a.status === "confirmed" ? el("span", { cls: "badge", text: L.confirmed }) : null,
    a.via ? el("span", { text: `${L.via} ${a.via}` }) : null,
  ]);
  return el("article", { cls: "card" }, [
    meta,
    headline("h2", a),
    a.summary ? el("p", { text: a.summary }) : null,
  ]);
}

function renderFeed() {
  const L = t();
  const list = filtered();
  $("count").textContent = state.updated
    ? `${L.count(list.length)} · ${L.updated} : ${new Date(state.updated).toLocaleString(state.lang, { dateStyle: "medium", timeStyle: "short" })}`
    : L.never;
  $("list").replaceChildren(...list.slice(0, state.shown).map(card));
  $("more").hidden = list.length <= state.shown;
  if (CATS.includes(state.view)) $("section-count").textContent = L.count(list.length);
}

/* ---------- Bandeau « Dernières 6 h » ---------- */

function renderTicker() {
  const latest = state.articles.filter(isFresh).sort(byRecent).slice(0, 6);
  $("ticker").hidden = latest.length === 0;
  $("ticker-list").replaceChildren(...latest.map((a) => el("li", {}, [el("a", { text: a.title, href: a.url })])));
}

/* ---------- Newsletters et sources ---------- */

function renderNewsletters() {
  const L = t();
  const root = $("nl-list");
  if (!state.newsletters.length) { root.replaceChildren(el("p", { cls: "muted", text: L.noNewsletters })); return; }
  const byDate = {};
  state.newsletters.forEach((n) => { (byDate[n.date] = byDate[n.date] || []).push(n); });
  root.replaceChildren(...Object.keys(byDate).sort().reverse().map((date) => {
    const items = byDate[date];
    const pick = items.find((i) => i.lang === state.lang) || items[0];
    const others = items.filter((i) => i !== pick);
    return el("article", { cls: "card" }, [
      el("div", { cls: "meta" }, [el("span", { cls: "src", text: fmtDate(date) })]),
      el("h2", { cls: "hl" }, [el("a", { text: pick.title, href: new URL(pick.html, location.href).href })]),
      el("div", { cls: "row" }, [
        el("span", {}, [el("a", { text: L.readNl + " (" + pick.lang.toUpperCase() + ")", href: new URL(pick.html, location.href).href }),
          ...others.map((o) => el("a", { text: " · " + o.lang.toUpperCase(), href: new URL(o.html, location.href).href }))]),
      ]),
    ]);
  }));
}

function renderSources() {
  const L = t();
  $("src-list").replaceChildren(...state.health.map((s) =>
    el("div", { cls: "card" }, [
      el("div", { cls: "row" }, [
        el("strong", { text: s.name }),
        el("span", { cls: s.ok ? "status-ok" : "status-ko", text: s.ok ? `${L.ok} · ${s.items}/${s.fetched === undefined ? "?" : s.fetched} ${L.items}${s.fallback ? " · " + L.relay : ""}` : `${L.ko} · ${s.error || ""}` }),
      ]),
    ])
  ));
}

/* ---------- Libellés, navigation, vues ---------- */

function renderNav() {
  const L = t();
  const link = (key, label) => {
    const a = el("a", { text: label, href: key === "home" ? "#" : "#" + key });
    if (state.view === key) a.setAttribute("aria-current", "page");
    return a;
  };
  const sep = el("span", { cls: "sep" });
  sep.setAttribute("aria-hidden", "true");
  $("nav").replaceChildren(
    link("home", L.nav.home),
    ...CATS.map((c) => link(c, L.categories[c])),
    sep,
    link("newsletters", L.nav.newsletters),
    link("sources", L.nav.sources),
  );
}

function applyLabels() {
  const L = t();
  document.documentElement.lang = state.lang;
  $("skip").textContent = L.skip;
  $("logo").replaceChildren(...wordmark(L.title));
  $("foot-logo").replaceChildren(...wordmark(L.title));
  $("today").textContent = new Intl.DateTimeFormat(state.lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  $("ticker-label").textContent = L.ticker;
  $("footer").textContent = L.footer;
  $("f-search").placeholder = L.search;
  $("f-search").setAttribute("aria-label", L.search);
  $("l-hide").textContent = L.hide;
  $("more").textContent = L.more;
  $("src-intro").textContent = L.srcIntro;
  document.querySelectorAll(".lang button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === state.lang));
  fillSelect($("f-category"), [["", L.allCategories], ...CATS.map((c) => [c, L.categories[c]])], $("f-category").value || "");
  fillSelect($("f-lang"), [["", L.allLangs], ...Object.entries(L.langs)], $("f-lang").value || "");
  fillSelect($("f-kind"), [["", L.allKinds], ...Object.entries(L.kinds)], $("f-kind").value || "");
  fillSelect($("f-period"), Object.entries(L.periods), $("f-period").value || "30");
  ["f-category", "f-lang", "f-kind", "f-period"].forEach((id) => $(id).setAttribute("aria-label", $(id).options[0].text));
}

function applyView() {
  const L = t();
  const v = state.view;
  const isCat = CATS.includes(v);
  $("home").hidden = v !== "home";
  $("feed").hidden = !(v === "home" || isCat);
  $("tab-newsletters").hidden = v !== "newsletters";
  $("tab-sources").hidden = v !== "sources";
  $("section-head").hidden = v === "home";
  $("f-category").hidden = isCat;
  if (v !== "home") {
    $("section-kicker").textContent = isCat ? L.section : "Africa Music Radar";
    $("section-title").textContent = isCat ? L.categories[v] : L.nav[v];
    $("section-count").textContent = "";
  }
  document.title = v === "home" ? L.title : `${$("section-title").textContent} · ${L.title}`;
}

function renderAll() {
  applyLabels();
  renderNav();
  applyView();
  renderTicker();
  if (state.view === "home") renderHome();
  renderFeed();
  renderNewsletters();
  renderSources();
}

function viewFromHash() {
  const h = location.hash.replace("#", "");
  return CATS.includes(h) || h === "newsletters" || h === "sources" ? h : "home";
}

async function init() {
  try { const saved = localStorage.getItem("lang"); if (saved === "fr" || saved === "en") state.lang = saved; else if (navigator.language.startsWith("en")) state.lang = "en"; } catch (e) {}
  state.view = viewFromHash();
  const [articles, newsletters, health] = await Promise.all([
    loadJson("data/articles.json", { updated: null, articles: [] }),
    loadJson("data/newsletters.json", { items: [] }),
    loadJson("data/health.json", { sources: [] }),
  ]);
  state.articles = articles.articles; state.updated = articles.updated;
  state.newsletters = newsletters.items; state.health = health.sources;

  document.querySelectorAll(".lang button").forEach((b) => b.addEventListener("click", () => {
    state.lang = b.dataset.lang;
    try { localStorage.setItem("lang", state.lang); } catch (e) {}
    renderAll();
  }));
  $("logo").addEventListener("click", (e) => { e.preventDefault(); history.pushState(null, "", location.pathname); window.dispatchEvent(new Event("hashchange")); });
  window.addEventListener("hashchange", () => {
    state.view = viewFromHash();
    state.shown = PAGE;
    renderAll();
    window.scrollTo(0, 0);
  });
  ["f-search", "f-category", "f-lang", "f-kind", "f-period", "f-hide"].forEach((id) =>
    $(id).addEventListener("input", () => { state.shown = PAGE; renderFeed(); }));
  $("more").addEventListener("click", () => { state.shown += PAGE; renderFeed(); });
  renderAll();
}

init();
