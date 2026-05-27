const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

const state = {
  ideas: [],
  selectedId: null,
  lastInputs: null,
  liveSignals: [],
  liveCounts: {},
  activeIdea: null,
};

const nicheKnowledge = {
  "ia": {
    aliases: ["ai", "chatgpt", "intelligence artificielle", "ia"],
    topics: ["prompts", "automatisation", "création de contenu", "business IA", "productivité", "agents IA", "ebooks", "templates"],
    pains: [
      "ne sait pas quels prompts utiliser",
      "perd du temps sur des tâches répétitives",
      "veut créer un produit digital mais ne sait pas par où commencer",
      "a peur que l'IA donne un résultat générique",
      "ne sait pas vendre un service basé sur l'IA"
    ],
    buyers: ["freelances", "créateurs de contenu", "débutants", "petites entreprises", "coachs"]
  },
  "business": {
    aliases: ["business", "entrepreneur", "ecommerce", "argent", "side hustle", "revenu"],
    topics: ["produits digitaux", "vente en ligne", "Shopify", "Etsy", "marketing", "offre", "audience", "emailing"],
    pains: [
      "veut gagner de l'argent en ligne sans idée claire",
      "n'arrive pas à trouver une niche rentable",
      "a peu de budget pour démarrer",
      "ne sait pas comment obtenir ses premiers clients",
      "a déjà essayé mais n'a pas vendu"
    ],
    buyers: ["salariés", "étudiants", "parents", "débutants", "créateurs"]
  },
  "fitness": {
    aliases: ["fitness", "perte de poids", "musculation", "nutrition", "sport", "maigrir"],
    topics: ["menus", "entraînement maison", "perte de gras", "habitudes", "protéines", "programme 30 jours"],
    pains: [
      "n'arrive pas à rester régulier",
      "ne sait pas quoi manger pour perdre du poids",
      "manque de temps pour s'entraîner",
      "reprend du poids après un régime",
      "ne veut pas aller à la salle"
    ],
    buyers: ["débutants", "mamans occupées", "hommes 30+", "personnes sédentaires", "étudiants"]
  },
  "beaute": {
    aliases: ["beauté", "cheveux", "skincare", "soins", "maquillage", "cheveux crépus"],
    topics: ["routine cheveux", "soins peau", "produits naturels", "calendrier de soins", "diagnostic", "budget beauté"],
    pains: [
      "ne comprend pas sa routine actuelle",
      "dépense trop en produits inutiles",
      "n'arrive pas à avoir des résultats constants",
      "a les cheveux cassants ou secs",
      "ne sait pas identifier son type de peau"
    ],
    buyers: ["femmes actives", "ados", "débutantes", "cheveux naturels", "peaux sensibles"]
  },
  "parentalite": {
    aliases: ["parent", "maman", "bébé", "enfant", "parentalité", "famille"],
    topics: ["organisation familiale", "repas enfants", "sommeil bébé", "éducation positive", "budget famille", "routines"],
    pains: [
      "se sent débordé au quotidien",
      "cherche une routine simple pour la maison",
      "a du mal avec le sommeil de l'enfant",
      "veut réduire les conflits familiaux",
      "manque d'idées d'activités éducatives"
    ],
    buyers: ["jeunes parents", "mamans solo", "parents occupés", "familles nombreuses", "parents d'enfants 3-8 ans"]
  },
  "animaux": {
    aliases: ["chien", "chat", "animaux", "pets", "dressage", "chiot"],
    topics: ["dressage", "alimentation", "anxiété", "propreté", "soins", "routine"],
    pains: [
      "son chien tire en laisse",
      "son chiot n'est pas propre",
      "son animal est anxieux quand il reste seul",
      "ne sait pas quelle nourriture choisir",
      "veut comprendre les comportements de son animal"
    ],
    buyers: ["nouveaux propriétaires", "familles", "propriétaires de chiots", "amoureux des chats", "personnes en appartement"]
  },
  "immobilier": {
    aliases: ["immobilier", "airbnb", "location", "investissement locatif", "maison"],
    topics: ["premier achat", "Airbnb", "cashflow", "rénovation", "crédit", "analyse de bien"],
    pains: [
      "ne sait pas calculer la rentabilité",
      "a peur d'acheter le mauvais bien",
      "ne comprend pas les étapes d'un achat",
      "veut lancer Airbnb sans erreurs",
      "manque de checklist avant visite"
    ],
    buyers: ["primo-investisseurs", "salariés", "expatriés", "propriétaires", "débutants"]
  }
};

const baseProblemTemplates = [
  "Comment {audience} peuvent {outcome} sans {barrier}",
  "Les erreurs qui empêchent {audience} de {outcome}",
  "Checklist rapide pour {outcome} quand on part de zéro",
  "Plan de 7 jours pour résoudre : {pain}",
  "Méthode simple pour transformer {topic} en résultat mesurable",
  "Guide débutant pour {outcome} avec peu de budget",
  "Système étape par étape pour arrêter de {painShort}",
  "Templates prêts à l'emploi pour {outcome}",
  "Le plan anti-confusion pour choisir quoi faire dans {niche}",
  "Mini-guide pour obtenir un premier résultat en 24 heures"
];

const barriers = [
  "avoir une grosse audience",
  "dépenser beaucoup d'argent",
  "être expert technique",
  "y passer des semaines",
  "acheter une formation chère",
  "faire les erreurs classiques"
];

const urgencyWords = ["urgent", "facile", "rapide", "débutant", "checklist", "plan", "sans", "erreurs", "templates", "méthode", "étape", "problème", "solution"];
const moneyWords = ["argent", "vendre", "business", "client", "revenu", "profit", "prix", "offre", "ecommerce", "freelance", "shopify", "etsy"];
const evergreenWords = ["comment", "guide", "routine", "checklist", "plan", "méthode", "template", "débutant", "erreurs"];

function normalize(str) {
  return (str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function tokenize(text) {
  return normalize(text)
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter(w => w.length > 2 && !["les", "des", "pour", "avec", "sans", "une", "dans", "qui", "que", "sur", "aux", "comment", "faire", "avoir"].includes(w));
}

function getNichePack(nicheText) {
  const n = normalize(nicheText);
  const found = Object.entries(nicheKnowledge).find(([, pack]) => pack.aliases.some(alias => n.includes(normalize(alias))));
  if (found) return { key: found[0], ...found[1] };
  const tokens = tokenize(nicheText);
  return {
    key: tokens[0] || "general",
    aliases: [nicheText],
    topics: tokens.length ? tokens.concat(["checklist", "méthode", "routine", "plan d'action", "outils"]) : ["checklist", "méthode", "routine", "plan d'action"],
    pains: [
      `ne sait pas par où commencer avec ${nicheText}`,
      `perd du temps à chercher des informations sur ${nicheText}`,
      `veut obtenir un résultat concret dans ${nicheText}`,
      `a peur de faire les mauvaises étapes dans ${nicheText}`,
      `cherche une méthode simple pour ${nicheText}`
    ],
    buyers: ["débutants", "personnes occupées", "freelances", "créateurs", "particuliers"]
  };
}

function getOutcome(goal, niche, topic) {
  const map = {
    "solve": `résoudre un problème précis dans ${niche}`,
    "make-money": `monétiser ${topic} avec une offre simple`,
    "save-time": `gagner du temps avec ${topic}`,
    "learn": `maîtriser les bases de ${topic}`,
    "health": `améliorer leur routine grâce à ${topic}`
  };
  return map[goal] || map.solve;
}

function extractSignals(raw) {
  const lines = (raw || "").split(/\n+/).map(l => l.trim()).filter(Boolean);
  const words = tokenize(raw);
  const freq = {};
  words.forEach(w => freq[w] = (freq[w] || 0) + 1);
  const topTerms = Object.entries(freq).sort((a,b) => b[1] - a[1]).slice(0, 14).map(([word]) => word);
  return { lines, topTerms, words };
}

function seededRandom(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += h << 13; h ^= h >>> 7; h += h << 3; h ^= h >>> 17; h += h << 5;
    return ((h >>> 0) % 10000) / 10000;
  };
}

function pick(arr, rand) {
  return arr[Math.floor(rand() * arr.length)] || arr[0];
}

function scoreIdea({ title, pain, topic, signals, competition, goal }) {
  const text = normalize(`${title} ${pain} ${topic}`);
  const signalHits = signals.topTerms.filter(t => text.includes(t)).length;
  const urgencyHits = urgencyWords.filter(w => text.includes(w)).length;
  const moneyHits = moneyWords.filter(w => text.includes(w)).length;
  const evergreenHits = evergreenWords.filter(w => text.includes(w)).length;

  let demand = 48 + signalHits * 8 + urgencyHits * 3 + evergreenHits * 2;
  if (signals.lines.length > 5) demand += 8;
  if (signals.lines.length > 12) demand += 6;

  let profit = 45 + moneyHits * 8;
  if (goal === "make-money") profit += 14;
  if (["business", "ia", "immobilier"].some(w => text.includes(w))) profit += 8;

  let difficulty = 70;
  if (competition === "high") difficulty -= 16;
  if (competition === "low") difficulty += 10;
  if (title.length > 85) difficulty -= 5;
  if (text.includes("debutant") || text.includes("checklist") || text.includes("template")) difficulty += 8;

  let urgency = 44 + urgencyHits * 7;
  if (text.includes("erreur") || text.includes("sans") || text.includes("rapide")) urgency += 8;

  demand = clamp(demand, 25, 97);
  profit = clamp(profit, 25, 96);
  difficulty = clamp(difficulty, 20, 96);
  urgency = clamp(urgency, 25, 98);
  const score = Math.round(demand * .34 + profit * .24 + difficulty * .20 + urgency * .22);
  return { score, demand, profit, difficulty, urgency };
}

function clamp(n, min, max) { return Math.max(min, Math.min(max, Math.round(n))); }

function generateIdeas() {
  const niche = $("#nicheInput").value.trim() || "business digital";
  const audience = $("#audienceInput").value.trim() || "débutants";
  const market = $("#marketSelect").value;
  const goal = $("#goalSelect").value;
  const competition = $("#competitionSelect").value;
  const signalRaw = $("#signalInput").value;
  const signals = extractSignals(signalRaw);
  const pack = getNichePack(niche);
  const rand = seededRandom(`${niche}|${audience}|${goal}|${signalRaw}|${competition}`);

  const signalTopics = signals.topTerms.slice(0, 7);
  const topics = unique([...signalTopics, ...pack.topics]).slice(0, 18);
  const pains = unique([...signals.lines.slice(0, 8), ...pack.pains]).slice(0, 18);
  const buyers = unique([audience, ...pack.buyers]).filter(Boolean);

  const ideas = [];
  let count = signals.lines.length >= 6 ? 18 : 14;

  for (let i = 0; i < count; i++) {
    const topic = pick(topics, rand);
    const pain = pick(pains, rand);
    const buyer = pick(buyers, rand);
    const outcome = getOutcome(goal, niche, topic);
    const barrier = pick(barriers, rand);
    const template = pick(baseProblemTemplates, rand);
    const painShort = pain.replace(/^(comment|pourquoi|les|des)\s+/i, "").slice(0, 60);
    let rawTitle = template
      .replaceAll("{audience}", buyer)
      .replaceAll("{outcome}", outcome)
      .replaceAll("{barrier}", barrier)
      .replaceAll("{pain}", pain)
      .replaceAll("{painShort}", painShort)
      .replaceAll("{topic}", topic)
      .replaceAll("{niche}", niche);

    const guideTitle = makeGuideTitle(rawTitle, niche, topic, rand);
    const metrics = scoreIdea({ title: guideTitle, pain, topic, signals, competition, goal });
    const id = `idea-${Date.now()}-${i}-${Math.floor(rand() * 9999)}`;
    ideas.push({
      id,
      title: guideTitle,
      niche,
      topic,
      pain,
      audience: buyer,
      market,
      goal,
      competition,
      keywords: makeKeywords({ niche, topic, audience: buyer, signals, rand }),
      promise: makePromise({ topic, audience: buyer, goal, niche }),
      price: suggestPrice(metrics.score, goal),
      ...metrics
    });
  }

  state.ideas = dedupeIdeas(ideas).sort((a,b) => b.score - a.score);
  state.selectedId = state.ideas[0]?.id || null;
  state.lastInputs = { niche, audience, market, goal, competition, signalRaw };
  renderAll();
  if (state.selectedId) renderBrief(getSelectedIdea());
  toast(`${state.ideas.length} idées générées.`);
}

function unique(arr) {
  return [...new Set(arr.map(x => String(x || "").trim()).filter(Boolean))];
}

function dedupeIdeas(ideas) {
  const seen = new Set();
  return ideas.filter(idea => {
    const key = normalize(idea.title).slice(0, 75);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function makeGuideTitle(base, niche, topic, rand) {
  const prefixes = ["Le guide pratique", "La checklist", "Le plan d'action", "Le kit débutant", "La méthode simple"];
  const suffixes = ["en 7 jours", "sans confusion", "étape par étape", "avec modèles prêts à copier", "pour résultats rapides"];
  const cleaned = base.replace(/\s+/g, " ").trim();
  const style = Math.floor(rand() * 3);
  if (style === 0) return `${pick(prefixes, rand)} : ${cleaned}`;
  if (style === 1) return `${cleaned} — ${pick(suffixes, rand)}`;
  return `${pick(prefixes, rand)} ${topic} pour ${niche} — ${pick(suffixes, rand)}`;
}

function makePromise({ topic, audience, goal, niche }) {
  const promises = {
    "solve": `Aider ${audience} à transformer un problème flou en plan clair autour de ${topic}.`,
    "make-money": `Donner à ${audience} une méthode concrète pour monétiser ${topic} dans la niche ${niche}.`,
    "save-time": `Réduire les heures de recherche et fournir un système simple autour de ${topic}.`,
    "learn": `Permettre à ${audience} de comprendre et appliquer ${topic} sans jargon.`,
    "health": `Créer une routine réaliste et durable autour de ${topic}.`
  };
  return promises[goal] || promises.solve;
}

function makeKeywords({ niche, topic, audience, signals, rand }) {
  const starter = [niche, topic, audience, "guide pdf", "checklist", "plan d'action", "débutant", "template", "méthode"];
  return unique([...signals.topTerms.slice(0, 8), ...starter]).slice(0, 12);
}

function suggestPrice(score, goal) {
  let low = score > 78 ? 19 : 9;
  let high = score > 78 ? 49 : 27;
  if (goal === "make-money" || goal === "business") high += 20;
  return `$${low} – $${high}`;
}

function renderAll() {
  renderMetrics();
  renderIdeas();
  renderLiveSignals();
  renderSaved();
}

function renderMetrics() {
  $("#metricIdeas").textContent = state.ideas.length;
  $("#metricTopScore").textContent = state.ideas[0]?.score || 0;
  if ($("#metricSignals")) $("#metricSignals").textContent = state.liveSignals.length;
  $("#resultSubtitle").textContent = state.ideas.length
    ? `${state.ideas.length} opportunités classées par potentiel commercial.`
    : "Génère une recherche pour voir les opportunités.";
}


function setLiveStatus(message, type = "ready") {
  const el = $("#liveStatus");
  if (!el) return;
  el.textContent = message;
  el.classList.toggle("loading", type === "loading");
  el.classList.toggle("error", type === "error");
}

async function fetchLiveSignals() {
  const query = $("#nicheInput").value.trim();
  const market = $("#marketSelect").value || "global";
  if (!query) return toast("Entre une niche avant de scanner.");

  setLiveStatus("Scan en cours...", "loading");
  toast("Recherche des signaux live...");

  try {
    const response = await fetch(`/api/signals?query=${encodeURIComponent(query)}&market=${encodeURIComponent(market)}`);
    if (!response.ok) throw new Error(`Serveur indisponible (${response.status})`);
    const data = await response.json();
    if (!data.ok) throw new Error(data.error || "Erreur inconnue");

    state.liveSignals = data.signals || [];
    state.liveCounts = data.counts || {};

    const current = $("#signalInput").value.split(/\n+/).map(x => x.trim()).filter(Boolean);
    const additions = state.liveSignals.slice(0, 36).map(s => s.title);
    const merged = unique([...current, ...additions]).slice(0, 80);
    $("#signalInput").value = merged.join("\n");

    renderMetrics();
    renderLiveSignals();
    setLiveStatus(`${state.liveSignals.length} signaux`, "ready");
    toast(`${state.liveSignals.length} signaux live ajoutés.`);
    generateIdeas();
    location.hash = "#results";
  } catch (err) {
    console.error(err);
    setLiveStatus("Backend requis", "error");
    toast("Lance l'app avec : npm start");
  }
}

function renderLiveSignals() {
  const counts = state.liveCounts || {};
  const set = (id, value) => { const el = $(id); if (el) el.textContent = value || 0; };
  set("#googleCount", counts.Google || 0);
  set("#youtubeCount", counts.YouTube || 0);
  set("#redditCount", counts.Reddit || 0);
  set("#newsCount", (counts.News || 0) + (counts.Trends || 0));

  const feed = $("#trendFeed");
  if (!feed) return;
  if (!state.liveSignals.length) {
    feed.className = "trend-feed empty-feed";
    feed.innerHTML = `<p>Aucun signal chargé. Clique sur “Scanner les tendances”.</p>`;
    return;
  }
  feed.className = "trend-feed";
  feed.innerHTML = state.liveSignals.slice(0, 30).map(signal => `
    <div class="trend-item">
      <span class="trend-source">${escapeHtml(signal.source)}</span>
      <div>
        <p>${escapeHtml(signal.title)}</p>
        <small>${escapeHtml(signal.type || "signal")}${signal.meta ? " • " + escapeHtml(signal.meta) : ""}</small>
      </div>
      <span class="trend-score">${Math.round(signal.score || 50)}</span>
    </div>
  `).join("");
}

function renderIdeas() {
  const grid = $("#ideasGrid");
  const filter = normalize($("#filterInput").value);
  const sort = $("#sortSelect").value;
  let ideas = [...state.ideas];
  if (filter) ideas = ideas.filter(i => normalize(`${i.title} ${i.topic} ${i.pain} ${i.keywords.join(" ")}`).includes(filter));
  ideas.sort((a,b) => {
    if (sort === "demand") return b.demand - a.demand;
    if (sort === "profit") return b.profit - a.profit;
    if (sort === "difficulty") return b.difficulty - a.difficulty;
    return b.score - a.score;
  });

  if (!ideas.length) {
    grid.className = "ideas-grid empty-state";
    grid.innerHTML = `<div><h3>Aucun résultat</h3><p>Essaie une autre niche ou efface le filtre.</p></div>`;
    return;
  }

  grid.className = "ideas-grid";
  grid.innerHTML = ideas.map(idea => `
    <article class="idea-card ${idea.id === state.selectedId ? "selected" : ""}" data-id="${idea.id}">
      <div class="idea-top">
        <h4>${escapeHtml(idea.title)}</h4>
        <div class="score" style="--score:${idea.score}"><span>${idea.score}</span></div>
      </div>
      <p class="card-text"><strong>Douleur :</strong> ${escapeHtml(idea.pain)}</p>
      <div class="tags">
        <span class="tag">${escapeHtml(idea.topic)}</span>
        <span class="tag">${escapeHtml(idea.audience)}</span>
        <span class="tag">Prix ${idea.price}</span>
      </div>
      <div class="mini-stats">
        <div class="mini-stat"><strong>${idea.demand}</strong><small>Demande</small></div>
        <div class="mini-stat"><strong>${idea.profit}</strong><small>Profit</small></div>
        <div class="mini-stat"><strong>${idea.difficulty}</strong><small>Facilité</small></div>
        <div class="mini-stat"><strong>${idea.urgency}</strong><small>Urgence</small></div>
      </div>
      <div class="card-actions">
        <button data-action="select">Voir brief</button>
        <button data-action="save" class="primary">Sauver</button>
      </div>
    </article>
  `).join("");

  $$(".idea-card").forEach(card => {
    card.addEventListener("click", (e) => {
      const action = e.target?.dataset?.action;
      const id = card.dataset.id;
      const idea = state.ideas.find(i => i.id === id);
      if (!idea) return;
      if (action === "save") {
        saveIdea(idea);
        return;
      }
      state.selectedId = id;
      renderIdeas();
      renderBrief(idea);
      if (action === "select") location.hash = "#brief";
    });
  });
}

function getSelectedIdea() {
  return state.ideas.find(i => i.id === state.selectedId) || state.activeIdea || null;
}

function makeOutline(idea) {
  return [
    `Introduction : le problème exact que vit ${idea.audience}`,
    `Diagnostic rapide : savoir où tu bloques dans ${idea.topic}`,
    `Les 5 erreurs qui ralentissent les résultats`,
    `La méthode étape par étape pour appliquer ${idea.topic}`,
    `Templates, checklists et exemples prêts à copier`,
    `Plan d'action 7 jours pour obtenir un premier résultat`,
    `Ressources, outils et prochaines étapes`
  ];
}

function makeHooks(idea) {
  return [
    `Tu veux ${idea.promise.toLowerCase()} Ce guide te donne le plan sans blabla.`,
    `Si tu es ${idea.audience} et que tu bloques sur ${idea.topic}, commence ici.`,
    `Arrête de chercher partout : voici une checklist claire pour passer à l'action.`,
    `Le raccourci simple pour éviter les erreurs les plus coûteuses dans ${idea.niche}.`,
    `Transforme un problème confus en plan d'action concret en moins d'une heure.`
  ];
}

function makeOfferBullets(idea) {
  return [
    `Une méthode claire centrée sur : ${idea.topic}`,
    `Des checklists actionnables pour ${idea.audience}`,
    `Un plan de 7 jours facile à suivre`,
    `Des templates à copier/coller`,
    `Une section erreurs à éviter pour gagner du temps`
  ];
}

function makeChapterText(idea, chapterIndex, chapterTitle) {
  const audience = idea.audience;
  const topic = idea.topic;
  const niche = idea.niche;
  const pain = idea.pain;
  const base = [
    `L'objectif de cette partie est de rendre ${topic} simple, clair et directement applicable. Beaucoup de ${audience} restent bloqués parce qu'ils cherchent trop d'informations à la fois. Ici, on va réduire le sujet à des actions concrètes que tu peux appliquer immédiatement.`,
    `Commence par te concentrer sur un seul résultat : avancer dans ${niche} sans te disperser. Si tu essaies de tout faire en même temps, tu risques de rester dans la théorie. La meilleure approche est de choisir une action, la terminer, puis passer à l'étape suivante.`,
    `Garde en tête le problème principal : ${pain}. Ce guide est conçu pour t'aider à transformer ce problème en système simple, mesurable et répétable.`
  ];

  const actionBlocks = [
    [`Note ton objectif principal en une phrase.`, `Liste les trois obstacles qui t'empêchent d'avancer.`, `Choisis une action de 20 minutes à faire aujourd'hui.`],
    [`Crée une checklist simple liée à ${topic}.`, `Supprime tout ce qui n'aide pas directement ton objectif.`, `Teste ton approche sur un petit exemple avant de l'améliorer.`],
    [`Observe ce que font déjà les personnes qui réussissent dans ${niche}.`, `Repère les mots exacts utilisés par ton audience.`, `Transforme ces mots en titres, sections ou offres.`],
    [`Prépare un modèle réutilisable.`, `Ajoute un exemple rempli pour guider l'utilisateur.`, `Demande-toi si une personne débutante peut appliquer l'étape seule.`]
  ];
  const actions = actionBlocks[chapterIndex % actionBlocks.length];

  return {
    title: chapterTitle,
    paragraphs: base,
    actions,
    exercise: `Exercice : ouvre une note et écris “Mon prochain résultat avec ${topic} est…”. Complète la phrase, puis ajoute les 3 actions les plus simples pour y arriver cette semaine.`
  };
}

function generateFullPdfContent(idea) {
  if (!idea) return "";
  const outline = makeOutline(idea);
  const offer = makeOfferBullets(idea);
  const hooks = makeHooks(idea);
  const keywords = idea.keywords || [];
  const chapters = outline.map((title, index) => makeChapterText(idea, index, title));

  const lines = [];
  lines.push(`# ${idea.title}`);
  lines.push(`Sous-titre : ${idea.promise}`);
  lines.push(`Audience : ${idea.audience}`);
  lines.push(`Niche : ${idea.niche}`);
  lines.push(`Sujet principal : ${idea.topic}`);
  lines.push(`Prix conseillé si tu vends ce guide : ${idea.price}`);
  lines.push("");
  lines.push("---");
  lines.push("");
  lines.push("## Introduction");
  lines.push(`Si tu lis ce guide, c'est probablement parce que tu veux avancer dans ${idea.niche}, mais que tu es confronté à un problème précis : ${idea.pain}. Ce guide a été créé pour t'aider à passer de la confusion à l'action.`);
  lines.push(`L'objectif n'est pas de te donner plus d'informations inutiles. L'objectif est de te donner une méthode simple, claire et actionnable autour de ${idea.topic}. À la fin, tu auras un plan que tu peux appliquer immédiatement, même si tu pars de zéro.`);
  lines.push("");
  lines.push("## Ce que tu vas obtenir");
  offer.forEach(x => lines.push(`- ${x}`));
  lines.push("- Des exercices pratiques pour transformer la lecture en action");
  lines.push("- Un plan de 7 jours pour obtenir un premier résultat mesurable");
  lines.push("");
  lines.push("## Comment utiliser ce guide");
  lines.push("Lis d'abord l'ensemble du guide une fois rapidement. Ensuite, reviens au début et applique chaque exercice dans l'ordre. Ne cherche pas à tout perfectionner. Le but est de créer un premier résultat, puis d'améliorer ensuite.");
  lines.push("");

  chapters.forEach((chapter, index) => {
    lines.push(`## Chapitre ${index + 1} — ${chapter.title}`);
    chapter.paragraphs.forEach(p => lines.push(p));
    lines.push("");
    lines.push("### Actions à faire");
    chapter.actions.forEach(a => lines.push(`- ${a}`));
    lines.push("");
    lines.push(`### Exercice`);
    lines.push(chapter.exercise);
    lines.push("");
  });

  lines.push("## Checklist finale");
  lines.push(`- J'ai identifié le problème principal de mon audience : ${idea.pain}`);
  lines.push(`- J'ai choisi un angle clair autour de ${idea.topic}`);
  lines.push("- J'ai transformé l'idée en étapes simples");
  lines.push("- J'ai créé au moins un modèle, une checklist ou un exemple");
  lines.push("- J'ai préparé une action à faire dans les prochaines 24 heures");
  lines.push("");

  lines.push("## Plan d'action 7 jours");
  const days = [
    `Jour 1 : clarifie ton objectif principal dans ${idea.niche}.`,
    `Jour 2 : liste les problèmes exacts que rencontre ${idea.audience}.`,
    `Jour 3 : construis une checklist liée à ${idea.topic}.`,
    "Jour 4 : crée un exemple complet pour montrer le résultat attendu.",
    "Jour 5 : améliore la présentation et rends chaque étape facile à suivre.",
    "Jour 6 : teste le guide avec une personne réelle ou relis-le comme un débutant.",
    "Jour 7 : finalise, copie le texte dans ton outil préféré et prépare la mise en page."
  ];
  days.forEach(d => lines.push(`- ${d}`));
  lines.push("");

  lines.push("## Modèles prêts à copier");
  lines.push("### Modèle 1 — Objectif clair");
  lines.push(`Mon objectif avec ${idea.topic} est de __________________ afin de __________________.`);
  lines.push("");
  lines.push("### Modèle 2 — Diagnostic rapide");
  lines.push("Mon problème principal est : __________________. La cause probable est : __________________. La prochaine action simple est : __________________.");
  lines.push("");
  lines.push("### Modèle 3 — Plan d'exécution");
  lines.push("Aujourd'hui je vais : __________________. Temps prévu : ____ minutes. Résultat attendu : __________________.");
  lines.push("");

  lines.push("## FAQ");
  lines.push(`### Est-ce que ce guide est adapté aux débutants ?`);
  lines.push(`Oui. Il est conçu pour ${idea.audience}. Chaque section cherche à simplifier ${idea.topic} au lieu de le compliquer.`);
  lines.push("");
  lines.push("### Combien de temps faut-il pour voir un résultat ?");
  lines.push("Tu peux obtenir un premier résultat en quelques jours si tu appliques le plan d'action sans chercher la perfection.");
  lines.push("");
  lines.push("### Que faire si je suis bloqué ?");
  lines.push("Reviens à la checklist finale. Choisis l'action la plus simple et fais-la pendant 20 minutes. Le mouvement crée la clarté.");
  lines.push("");

  lines.push("## Conclusion");
  lines.push(`Tu n'as pas besoin de tout maîtriser pour commencer. Tu as besoin d'un système simple, d'une première action et d'un moyen de mesurer ton progrès. Utilise ce guide comme une feuille de route. Applique une section, observe le résultat, puis continue.`);
  lines.push(`Le plus important : ne laisse pas ${idea.pain} te bloquer. Transforme ce problème en plan, puis passe à l'exécution.`);
  lines.push("");
  lines.push("## Bonus : angles marketing si tu vends ce PDF");
  hooks.forEach(h => lines.push(`- ${h}`));
  lines.push("");
  lines.push("## Mots-clés utiles");
  lines.push(keywords.join(", "));
  lines.push("");
  lines.push("---");
  lines.push("Fin du guide.");
  return lines.join("\n");
}

function markdownToDocumentHtml(markdown) {
  const lines = markdown.split(/\n/);
  let html = "";
  let listType = null;
  const closeList = () => {
    if (listType) {
      html += `</${listType}>`;
      listType = null;
    }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { closeList(); continue; }
    if (line === "---") { closeList(); html += `<div class="doc-divider"></div>`; continue; }
    if (line.startsWith("# ")) { closeList(); html += `<h1>${escapeHtml(line.slice(2))}</h1>`; continue; }
    if (line.startsWith("## ")) { closeList(); html += `<h2>${escapeHtml(line.slice(3))}</h2>`; continue; }
    if (line.startsWith("### ")) { closeList(); html += `<h3>${escapeHtml(line.slice(4))}</h3>`; continue; }
    if (/^-\s+/.test(line)) {
      if (listType !== "ul") { closeList(); listType = "ul"; html += "<ul>"; }
      html += `<li>${escapeHtml(line.replace(/^-\s+/, ""))}</li>`;
      continue;
    }
    closeList();
    if (line.startsWith("Sous-titre :")) html += `<p class="doc-subtitle">${escapeHtml(line)}</p>`;
    else html += `<p>${escapeHtml(line)}</p>`;
  }
  closeList();
  return html;
}

function renderBrief(idea) {
  if (!idea) return;
  state.activeIdea = idea;
  state.selectedId = idea.id;
  $("#briefTitle").textContent = idea.title;
  $("#briefSubtitle").textContent = `${idea.promise} Score : ${idea.score}/100. Prix conseillé : ${idea.price}.`;
  const outline = makeOutline(idea);
  const hooks = makeHooks(idea);
  const offer = makeOfferBullets(idea);
  const fullText = generateFullPdfContent(idea);
  idea.fullPdfText = fullText;

  $("#briefContent").className = "brief-content";
  $("#briefContent").innerHTML = `
    <div class="brief-grid">
      <div class="brief-box">
        <h4>Résumé commercial</h4>
        <p><strong>Audience :</strong> ${escapeHtml(idea.audience)}</p>
        <p><strong>Problème :</strong> ${escapeHtml(idea.pain)}</p>
        <p><strong>Promesse :</strong> ${escapeHtml(idea.promise)}</p>
        <p><strong>Prix conseillé :</strong> ${idea.price}</p>
      </div>
      <div class="brief-box">
        <h4>Score marché</h4>
        <ul>
          <li>Demande : ${idea.demand}/100</li>
          <li>Profit : ${idea.profit}/100</li>
          <li>Facilité de création : ${idea.difficulty}/100</li>
          <li>Urgence du problème : ${idea.urgency}/100</li>
        </ul>
      </div>
      <div class="brief-box">
        <h4>Plan rapide</h4>
        <ol>${outline.map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ol>
      </div>
      <div class="brief-box">
        <h4>Hooks marketing</h4>
        <ul>${hooks.map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul>
      </div>
      <div class="brief-box">
        <h4>Ce que l'acheteur reçoit</h4>
        <ul>${offer.map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul>
      </div>
      <div class="brief-box">
        <h4>Mots-clés</h4>
        <div class="keyword-list">${idea.keywords.map(k => `<span class="keyword">${escapeHtml(k)}</span>`).join("")}</div>
      </div>
      <div class="pdf-preview-card">
        <aside class="pdf-cover-mini">
          <div>
            <span>Guide PDF</span>
            <h3>${escapeHtml(idea.title)}</h3>
            <p>${escapeHtml(idea.promise)}</p>
          </div>
          <p>Créé pour ${escapeHtml(idea.audience)}</p>
        </aside>
        <article class="pdf-document">${markdownToDocumentHtml(fullText)}</article>
      </div>
      <div class="raw-copy">
        <label>Texte complet à copier
          <textarea id="pdfTextOutput" readonly>${escapeHtml(fullText)}</textarea>
        </label>
      </div>
    </div>
  `;
}

function briefToMarkdown(idea) {
  if (!idea) return "";
  const outline = makeOutline(idea);
  const hooks = makeHooks(idea);
  const offer = makeOfferBullets(idea);
  return `# ${idea.title}\n\n` +
`## Positionnement\n- Audience : ${idea.audience}\n- Niche : ${idea.niche}\n- Sujet : ${idea.topic}\n- Problème : ${idea.pain}\n- Promesse : ${idea.promise}\n- Prix conseillé : ${idea.price}\n- Score : ${idea.score}/100\n\n` +
`## Score marché\n- Demande : ${idea.demand}/100\n- Profit : ${idea.profit}/100\n- Facilité : ${idea.difficulty}/100\n- Urgence : ${idea.urgency}/100\n\n` +
`## Plan du guide PDF\n${outline.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n\n` +
`## Ce que l'acheteur reçoit\n${offer.map(x => `- ${x}`).join("\n")}\n\n` +
`## Hooks marketing\n${hooks.map(x => `- ${x}`).join("\n")}\n\n` +
`## Mots-clés\n${idea.keywords.join(", ")}\n`;
}

function saveIdea(idea) {
  const saved = getSaved();
  const record = { ...idea, savedAt: new Date().toISOString() };
  const withoutDuplicate = saved.filter(x => normalize(x.title) !== normalize(idea.title));
  localStorage.setItem("pdfIdeaLabSaved", JSON.stringify([record, ...withoutDuplicate].slice(0, 40)));
  renderSaved();
  toast("Brief sauvegardé.");
}

function getSaved() {
  try { return JSON.parse(localStorage.getItem("pdfIdeaLabSaved") || "[]"); }
  catch { return []; }
}

function renderSaved() {
  const list = $("#savedList");
  const saved = getSaved();
  if (!saved.length) {
    list.innerHTML = `<p class="muted">Aucun brief sauvegardé pour l'instant.</p>`;
    return;
  }
  list.innerHTML = saved.map((item, index) => `
    <div class="saved-item">
      <div>
        <strong>${escapeHtml(item.title)}</strong>
        <small>${new Date(item.savedAt).toLocaleString("fr-FR")} • Score ${item.score}/100 • ${item.price}</small>
      </div>
      <div class="actions compact">
        <button data-load="${index}">Ouvrir</button>
        <button data-delete="${index}" class="danger">Supprimer</button>
      </div>
    </div>
  `).join("");

  $$('[data-load]').forEach(btn => btn.addEventListener('click', () => {
    const item = getSaved()[Number(btn.dataset.load)];
    if (!item) return;
    state.selectedId = item.id;
    renderBrief(item);
    location.hash = "#brief";
  }));
  $$('[data-delete]').forEach(btn => btn.addEventListener('click', () => {
    const index = Number(btn.dataset.delete);
    const updated = getSaved().filter((_, i) => i !== index);
    localStorage.setItem("pdfIdeaLabSaved", JSON.stringify(updated));
    renderSaved();
    toast("Brief supprimé.");
  }));
}

function exportCsv() {
  if (!state.ideas.length) return toast("Génère d'abord des idées.");
  const headers = ["Titre", "Niche", "Sujet", "Audience", "Problème", "Score", "Demande", "Profit", "Facilité", "Urgence", "Prix", "Mots-clés"];
  const rows = state.ideas.map(i => [i.title, i.niche, i.topic, i.audience, i.pain, i.score, i.demand, i.profit, i.difficulty, i.urgency, i.price, i.keywords.join(" | ")]);
  const csv = [headers, ...rows].map(row => row.map(cell => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `pdf-ideas-${Date.now()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast("CSV exporté.");
}

function loadSample() {
  $("#nicheInput").value = "création de produits digitaux avec IA";
  $("#audienceInput").value = "débutants sans audience";
  $("#goalSelect").value = "make-money";
  $("#competitionSelect").value = "medium";
  $("#signalInput").value = [
    "comment vendre des ebooks avec chatgpt",
    "créer un produit digital sans audience",
    "idées de guides pdf à vendre sur etsy",
    "prompts chatgpt pour créer un ebook",
    "comment trouver une niche rentable",
    "produit digital facile à créer en 2026",
    "comment vendre un pdf sur gumroad",
    "checklist lancement produit digital",
    "erreurs débutant vente ebook",
    "templates canva pour vendre des pdf"
  ].join("\n");
  generateIdeas();
}

function clearInputs() {
  $("#nicheInput").value = "";
  $("#audienceInput").value = "";
  $("#signalInput").value = "";
  state.ideas = [];
  state.selectedId = null;
  state.liveSignals = [];
  state.liveCounts = {};
  state.activeIdea = null;
  $("#briefTitle").textContent = "Sélectionne une idée";
  $("#briefSubtitle").textContent = "Le plan du PDF, l'offre et les hooks marketing apparaîtront ici.";
  $("#briefContent").className = "brief-content placeholder";
  $("#briefContent").innerHTML = `<p>Astuce : choisis une idée avec score supérieur à 70, une douleur claire et une promesse concrète.</p>`;
  renderAll();
}

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}

function escapeHtml(str) {
  return String(str || "").replace(/[&<>'"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]));
}


["#liveBtn", "#liveBtnSecondary", "#refreshLiveBtn"].forEach(selector => {
  const btn = $(selector);
  if (btn) btn.addEventListener("click", fetchLiveSignals);
});

$("#generateBtn").addEventListener("click", generateIdeas);
$("#sampleBtn").addEventListener("click", loadSample);
$("#clearBtn").addEventListener("click", clearInputs);
$("#filterInput").addEventListener("input", renderIdeas);
$("#sortSelect").addEventListener("change", renderIdeas);
$("#exportCsvBtn").addEventListener("click", exportCsv);
$("#copyBriefBtn").addEventListener("click", async () => {
  const idea = getSelectedIdea();
  if (!idea) return toast("Sélectionne une idée.");
  await navigator.clipboard.writeText(briefToMarkdown(idea));
  toast("Brief copié en Markdown.");
});
$("#saveBriefBtn").addEventListener("click", () => {
  const idea = getSelectedIdea();
  if (!idea) return toast("Sélectionne une idée.");
  saveIdea(idea);
});
$("#printBriefBtn").addEventListener("click", () => {
  const idea = getSelectedIdea();
  if (!idea) return toast("Sélectionne une idée.");
  window.print();
});

const copyFullPdfBtn = $("#copyFullPdfBtn");
if (copyFullPdfBtn) copyFullPdfBtn.addEventListener("click", async () => {
  const idea = getSelectedIdea();
  if (!idea) return toast("Sélectionne une idée.");
  const text = idea.fullPdfText || generateFullPdfContent(idea);
  await navigator.clipboard.writeText(text);
  toast("Contenu complet du PDF copié.");
});
const downloadTxtBtn = $("#downloadTxtBtn");
if (downloadTxtBtn) downloadTxtBtn.addEventListener("click", () => {
  const idea = getSelectedIdea();
  if (!idea) return toast("Sélectionne une idée.");
  const text = idea.fullPdfText || generateFullPdfContent(idea);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${normalize(idea.title).replace(/[^a-z0-9]+/g, "-").slice(0, 60) || "guide-pdf"}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast("Fichier texte téléchargé.");
});

$("#clearSavedBtn").addEventListener("click", () => {
  if (confirm("Supprimer toutes les sauvegardes ?")) {
    localStorage.removeItem("pdfIdeaLabSaved");
    renderSaved();
    toast("Sauvegardes supprimées.");
  }
});

renderAll();
