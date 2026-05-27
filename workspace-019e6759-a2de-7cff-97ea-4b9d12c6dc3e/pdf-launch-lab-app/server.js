const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
};

const marketMap = {
  global: { hl: 'en', gl: 'US', ceid: 'US:en', reddit: 'all', trendsGeo: 'US' },
  fr: { hl: 'fr', gl: 'FR', ceid: 'FR:fr', reddit: 'france', trendsGeo: 'FR' },
  us: { hl: 'en', gl: 'US', ceid: 'US:en', reddit: 'Entrepreneur', trendsGeo: 'US' },
  ca: { hl: 'en', gl: 'CA', ceid: 'CA:en', reddit: 'PersonalFinanceCanada', trendsGeo: 'CA' },
  uk: { hl: 'en', gl: 'GB', ceid: 'GB:en', reddit: 'AskUK', trendsGeo: 'GB' },
  jm: { hl: 'en', gl: 'JM', ceid: 'JM:en', reddit: 'Jamaica', trendsGeo: 'US' }
};

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(payload, null, 2));
}

function cleanText(str = '') {
  return String(str)
    .replace(/<!\[CDATA\[(.*?)\]\]>/gs, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchWithTimeout(url, options = {}, ms = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'PDF-Idea-Lab/1.0 (+local research app)',
        'Accept': options.accept || '*/*',
        ...(options.headers || {})
      }
    });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    return response;
  } finally {
    clearTimeout(timer);
  }
}

async function googleSuggestions(query, cfg, ds = '') {
  const url = new URL('https://suggestqueries.google.com/complete/search');
  url.searchParams.set('client', 'firefox');
  url.searchParams.set('hl', cfg.hl);
  url.searchParams.set('gl', cfg.gl);
  url.searchParams.set('q', query);
  if (ds) url.searchParams.set('ds', ds);
  const response = await fetchWithTimeout(url.toString(), { headers: { Accept: 'application/json' } });
  const json = await response.json();
  return Array.isArray(json?.[1]) ? json[1] : [];
}

async function redditSearch(query, cfg) {
  // Reddit bloque souvent l'API JSON sans OAuth. Le flux RSS public est plus stable pour un MVP local.
  const subreddit = cfg.reddit || 'all';
  const base = subreddit === 'all' ? 'https://www.reddit.com/search.rss' : `https://www.reddit.com/r/${subreddit}/search.rss`;
  const url = new URL(base);
  url.searchParams.set('q', query);
  if (subreddit !== 'all') url.searchParams.set('restrict_sr', 'on');
  url.searchParams.set('sort', 'relevance');
  url.searchParams.set('t', 'month');
  const response = await fetchWithTimeout(url.toString(), { headers: { Accept: 'application/rss+xml,application/atom+xml,text/xml' } }, 8000);
  const xml = await response.text();
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 12);
  return entries.map((match, i) => {
    const block = match[1];
    const title = cleanText((block.match(/<title[^>]*>([\s\S]*?)<\/title>/) || [])[1]);
    const linkMatch = block.match(/<link[^>]*href="([^"]+)"/);
    const updated = cleanText((block.match(/<updated>([\s\S]*?)<\/updated>/) || [])[1]);
    return { title, url: linkMatch ? linkMatch[1] : '', score: 67 - i, meta: updated ? new Date(updated).toLocaleDateString('fr-FR') : '' };
  }).filter(x => x.title);
}

async function googleNews(query, cfg) {
  const url = new URL('https://news.google.com/rss/search');
  url.searchParams.set('q', query);
  url.searchParams.set('hl', cfg.hl);
  url.searchParams.set('gl', cfg.gl);
  url.searchParams.set('ceid', cfg.ceid);
  const response = await fetchWithTimeout(url.toString(), { headers: { Accept: 'application/rss+xml,text/xml' } }, 8000);
  const xml = await response.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 12);
  return items.map(match => {
    const block = match[1];
    const title = cleanText((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
    const link = cleanText((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1]);
    const pubDate = cleanText((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1]);
    return { title, link, pubDate };
  }).filter(x => x.title);
}

async function dailyTrends(cfg) {
  const url = new URL('https://trends.google.com/trending/rss');
  url.searchParams.set('geo', cfg.trendsGeo || cfg.gl || 'US');
  const response = await fetchWithTimeout(url.toString(), { headers: { Accept: 'application/rss+xml,text/xml' } }, 8000);
  const xml = await response.text();
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 10);
  return items.map(match => {
    const block = match[1];
    return cleanText((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
  }).filter(Boolean);
}

function addSignal(list, signal) {
  if (!signal.title || signal.title.length < 4) return;
  list.push({
    source: signal.source,
    type: signal.type || 'signal',
    title: cleanText(signal.title),
    url: signal.url || '',
    score: signal.score || 50,
    meta: signal.meta || ''
  });
}

async function buildSignals(query, market) {
  const cfg = marketMap[market] || marketMap.global;
  const signals = [];
  const errors = [];
  const expansions = [query, `comment ${query}`, `${query} guide`, `${query} problème`, `${query} template`, `${query} débutant`];

  await Promise.allSettled([
    (async () => {
      for (const q of expansions.slice(0, 4)) {
        try {
          const suggestions = await googleSuggestions(q, cfg);
          suggestions.slice(0, 8).forEach((title, i) => addSignal(signals, { source: 'Google', type: 'autocomplete', title, score: 86 - i }));
        } catch (err) { errors.push(`Google suggestions: ${err.message}`); }
      }
    })(),
    (async () => {
      try {
        const suggestions = await googleSuggestions(query, cfg, 'yt');
        suggestions.slice(0, 10).forEach((title, i) => addSignal(signals, { source: 'YouTube', type: 'youtube_suggest', title, score: 82 - i }));
      } catch (err) { errors.push(`YouTube suggestions: ${err.message}`); }
    })(),
    (async () => {
      try {
        const posts = await redditSearch(query, cfg);
        posts.forEach((post, i) => addSignal(signals, {
          source: 'Reddit',
          type: 'discussion',
          title: post.title,
          url: post.url || '',
          score: post.score || (67 - i),
          meta: post.meta || 'discussion récente'
        }));
      } catch (err) { errors.push(`Reddit: ${err.message}`); }
    })(),
    (async () => {
      try {
        const news = await googleNews(query, cfg);
        news.forEach((item, i) => addSignal(signals, { source: 'News', type: 'news', title: item.title, url: item.link, score: 72 - i, meta: item.pubDate }));
      } catch (err) { errors.push(`Google News: ${err.message}`); }
    })(),
    (async () => {
      try {
        const trends = await dailyTrends(cfg);
        trends.forEach((title, i) => addSignal(signals, { source: 'Trends', type: 'daily_trend', title, score: 74 - i }));
      } catch (err) { errors.push(`Google Trends RSS: ${err.message}`); }
    })()
  ]);

  const seen = new Set();
  const unique = signals
    .filter(s => {
      const key = s.title.toLowerCase().replace(/[^a-z0-9àâäéèêëîïôöùûüçñ ]/gi, '').trim();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 60);

  const counts = unique.reduce((acc, s) => {
    acc[s.source] = (acc[s.source] || 0) + 1;
    return acc;
  }, {});

  return { ok: true, query, market, generatedAt: new Date().toISOString(), counts, signals: unique, errors };
}

function serveStatic(req, res) {
  const parsed = new URL(req.url, `http://${req.headers.host}`);
  let filePath = decodeURIComponent(parsed.pathname);
  if (filePath === '/') filePath = '/index.html';
  const safePath = path.normalize(filePath).replace(/^([.][.][/\\])+/, '');
  const fullPath = path.join(ROOT, safePath);
  if (!fullPath.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': mime[path.extname(fullPath)] || 'application/octet-stream' });
    res.end(data);
  });
}


function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1_000_000) {
        req.destroy();
        reject(new Error('Body too large'));
      }
    });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch (err) { reject(new Error('Invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

async function callFreeLLM(prompt) {
  const cleanPrompt = String(prompt || '').slice(0, 18000);
  // Pollinations.ai propose un endpoint texte gratuit et sans clé. On essaie d'abord le mode OpenAI-compatible.
  try {
    const response = await fetchWithTimeout('https://text.pollinations.ai/openai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        model: 'openai',
        messages: [
          { role: 'system', content: 'Tu es un expert francophone en recherche marché, produits digitaux et rédaction de guides PDF. Réponds exactement au format demandé.' },
          { role: 'user', content: cleanPrompt }
        ],
        temperature: 0.75
      })
    }, 45000);
    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content || data?.text || '';
    if (text) return text;
  } catch (err) {
    // Fallback GET simple ci-dessous.
  }

  const url = `https://text.pollinations.ai/${encodeURIComponent(cleanPrompt)}?model=openai&private=true`;
  const response = await fetchWithTimeout(url, { headers: { Accept: 'text/plain' } }, 45000);
  return await response.text();
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === '/api/health') return sendJson(res, 200, { ok: true, date: new Date().toISOString() });
  if (url.pathname === '/api/llm' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      if (!body.prompt) return sendJson(res, 400, { ok: false, error: 'Missing prompt' });
      const text = await callFreeLLM(body.prompt);
      return sendJson(res, 200, { ok: true, provider: 'pollinations.ai', text });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }
  if (url.pathname === '/api/signals') {
    const query = (url.searchParams.get('query') || '').trim();
    const market = url.searchParams.get('market') || 'global';
    if (!query) return sendJson(res, 400, { ok: false, error: 'Missing query parameter' });
    try {
      const payload = await buildSignals(query, market);
      return sendJson(res, 200, payload);
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }
  return serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`PDF Idea Lab running on http://localhost:${PORT}`);
});
