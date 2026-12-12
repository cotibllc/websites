// The /do-the-next-thing/restart page and the AI-search surfaces around it: the
// byline and JSON-LD on both DTNT pages, llms.txt, robots.txt and sitemap.xml.
// Approved by Chuck Dec 11, 2026 (restart-page-ai-search-drafts-2026-11-29.md).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const { startServer } = require('./harness');

const WWW = path.join(__dirname, '..', 'www');
const read = (f) => fs.readFileSync(path.join(WWW, f), 'utf8');
const RESTART_URL = 'https://www.cotib.com/do-the-next-thing/restart';
const BYLINE_TEXT = 'By Charles Betancourt, 25+ years in IT leadership';
const DASH = /[\u2013\u2014]|&mdash;|&ndash;|&#821[12];/;

const doc = (file) => new JSDOM(read(file)).window.document;
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();
function graph(file) {
  const blocks = [...doc(file).querySelectorAll('script[type="application/ld+json"]')];
  assert.equal(blocks.length, 1, `${file}: one JSON-LD block`);
  const parsed = JSON.parse(blocks[0].textContent); // throws if the markup is not valid JSON
  assert.equal(parsed['@context'], 'https://schema.org');
  return parsed['@graph'];
}
const byType = (nodes, type) => nodes.find((n) => n['@type'] === type);

let server, base;
test.before(async () => { server = await startServer(); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());

test('/do-the-next-thing/restart answers 200 as HTML through cleanUrls', async () => {
  const res = await fetch(base + '/do-the-next-thing/restart');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  const h1 = new JSDOM(await res.text()).window.document.querySelector('h1');
  assert.equal(text(h1), "Missed a few days? Here's a 10-minute way back in.");
  assert.equal((await fetch(base + '/do-the-next-thing/restart', { method: 'HEAD' })).status, 200);
});

test('restart page: approved head tags, canonical, og and twitter, within the 60 and 160 limits', () => {
  const d = doc('do-the-next-thing/restart.html');
  const content = (sel) => d.querySelector(sel).getAttribute('content');
  const title = d.querySelector('title').textContent;
  const description = content('meta[name="description"]');
  assert.equal(title, 'Missed a few days? A 10-minute way back in | COTIB LLC');
  assert.ok(title.length <= 60, String(title.length));
  assert.equal(description, "Missed a few days? Don't make up the gap. Paste one line into any AI chat, get one 10-minute move, and you're back in. No streak to lose.");
  assert.ok(description.length <= 160, String(description.length));
  assert.equal(d.querySelector('link[rel="canonical"]').getAttribute('href'), RESTART_URL);
  assert.equal(content('meta[property="og:url"]'), RESTART_URL);
  assert.equal(content('meta[property="og:title"]'), 'Missed a few days? A 10-minute way back in (no streak to lose)');
  assert.equal(content('meta[name="twitter:title"]'), 'Missed a few days? A 10-minute way back in (no streak to lose)');
  assert.equal(content('meta[property="og:description"]'), description);
  assert.equal(content('meta[property="og:type"]'), 'article');
  assert.equal(content('meta[name="robots"]'), 'index,follow');
});

test('restart page: one h1, no skipped heading level, one main landmark, skip link, and the approved copy in order', () => {
  const d = doc('do-the-next-thing/restart.html');
  assert.equal(d.querySelectorAll('h1').length, 1);
  assert.equal(d.querySelectorAll('main').length, 1);
  assert.ok(d.querySelector('a.skip[href="#main"]') && d.querySelector('main#main'));
  let prev = 0;
  for (const h of d.querySelectorAll('main h1, main h2, main h3')) {
    const level = Number(h.tagName[1]);
    assert.ok(level <= prev + 1, `heading jump to ${h.tagName} "${text(h)}"`);
    prev = level;
  }
  assert.deepEqual([...d.querySelectorAll('main h2')].map(text), [
    'The line to paste', 'What it looks like', 'If the answer comes back too big', 'Then do it',
    "Why there's no streak here", 'Questions', 'Get the way back in by email', 'About the author',
  ]);
  assert.equal(text(d.querySelector('.hero .sub')), 'No streak to lose. Nothing to catch up on.');
  assert.equal(text(d.querySelector('blockquote.prompt')),
    "I'm back on [the thing] after [gap] and I don't feel ready. Give me the lowest-bar version of today's work that still counts as real progress, doable in under 10 minutes. Tell me the move and the one thing I'll have when it's done.");
  assert.equal(text(d.querySelector('.tip-prompt')), 'Too big. Smaller. One move, under 10 minutes, no research.');
  assert.equal(text(d.querySelector('.example-label')), 'Example (illustrative, not a customer result)');
  assert.equal(text(d.querySelector('.example-task')), 'You type: "I\'m back on my portfolio site after two weeks and I don\'t feel ready."');
  assert.deepEqual([...d.querySelectorAll('.restart-steps li')].map(text), [
    'Paste the line and fill in the brackets.', 'Start a 10-minute timer.', 'Do the one move.', 'Stop when the timer ends, even if you want to keep going.',
  ]);
  assert.match(text(d.querySelector('.restart-fine')), /^Not medical, mental-health, or financial advice\. Not affiliated with or endorsed by OpenAI, Anthropic, or Google\.$/);
});

test('restart page: the signup button points at the existing form on /do-the-next-thing and adds no form of its own', () => {
  const d = doc('do-the-next-thing/restart.html');
  const cta = d.querySelector('.restart-cta a.btn-primary');
  assert.equal(text(cta), 'Send me the way back in (free)');
  assert.equal(cta.getAttribute('href'), '/do-the-next-thing#free');
  assert.ok(doc('do-the-next-thing.html').querySelector('section#free'), 'the target section exists');
  assert.equal(d.querySelectorAll('form, input, script[src*="turnstile"]').length, 0);
});

test('byline is visible on /restart (under the subhead, and again in the author note) and on /do-the-next-thing (under the eyebrow)', () => {
  const r = doc('do-the-next-thing/restart.html');
  assert.equal(text(r.querySelector('.hero .byline')), BYLINE_TEXT);
  assert.equal(r.querySelector('.hero .byline a').getAttribute('href'), '/about');
  assert.ok(r.querySelector('.hero .sub').compareDocumentPosition(r.querySelector('.hero .byline')) & 4, 'byline follows the subhead');
  assert.equal(text(r.querySelector('.author-bio')), 'Charles Betancourt, 25+ years in IT leadership. He spent his career leading enterprise technology teams and now runs his own businesses with AI. Do the Next Thing is a COTIB LLC product.');
  assert.match(text(r.querySelector('.updated')), /^Updated December 11, 2026$/);
  assert.equal(r.querySelector('.updated time').getAttribute('datetime'), '2026-12-11');

  const l = doc('do-the-next-thing.html');
  assert.equal(text(l.querySelector('.hero .byline')), BYLINE_TEXT);
  assert.ok(l.querySelector('.hero .eyebrow + .byline'), 'byline sits directly under the eyebrow');
  for (const f of ['do-the-next-thing/restart.html', 'do-the-next-thing.html']) assert.doesNotMatch(read(f), /Synergy/i, f);
});

test('restart JSON-LD parses and is Article + FAQPage + Person + Organization, with the FAQ matching the visible Questions word for word', () => {
  const nodes = graph('do-the-next-thing/restart.html');
  assert.deepEqual(nodes.map((n) => n['@type']), ['Article', 'FAQPage', 'Person', 'Organization']);
  const article = byType(nodes, 'Article');
  assert.equal(article['@id'], RESTART_URL + '#article');
  assert.equal(article.headline, 'Missed a few days? A 10-minute way back in (no streak to lose)');
  assert.equal(article.datePublished, '2026-12-11');
  assert.equal(article.dateModified, '2026-12-11');
  assert.deepEqual(article.author, { '@id': 'https://www.cotib.com/about#charles' });
  assert.deepEqual(article.publisher, { '@id': 'https://www.cotib.com/#org' });
  assert.deepEqual(article.isPartOf, { '@id': 'https://www.cotib.com/do-the-next-thing#webpage' });

  const ids = new Set(nodes.map((n) => n['@id']));
  assert.ok(ids.has(article.author['@id']) && ids.has(article.publisher['@id']), 'author and publisher resolve inside the graph');
  const person = byType(nodes, 'Person');
  assert.equal(person.name, 'Charles Betancourt');
  assert.deepEqual(person.sameAs, ['https://www.linkedin.com/in/charles-b-technologist/', 'https://techleadshift.substack.com', 'https://www.youtube.com/@theitxp']);
  assert.ok(ids.has(person.worksFor['@id']));

  const visible = [...doc('do-the-next-thing/restart.html').querySelectorAll('.qa-item')].map((i) => ({ q: text(i.querySelector('h3')), a: text(i.querySelector('p')) }));
  const markup = byType(nodes, 'FAQPage').mainEntity.map((e) => ({ q: e.name, a: e.acceptedAnswer.text }));
  assert.equal(visible.length, 5);
  assert.deepEqual(markup, visible);
});

test('/do-the-next-thing JSON-LD parses and is WebPage + Service + Person + Organization, with one free $0 offer and nothing for the unsold paid versions', () => {
  const nodes = graph('do-the-next-thing.html');
  assert.deepEqual(nodes.map((n) => n['@type']), ['WebPage', 'Service', 'Person', 'Organization']);
  const webpage = byType(nodes, 'WebPage');
  assert.equal(webpage['@id'], 'https://www.cotib.com/do-the-next-thing#webpage');
  assert.deepEqual(webpage.hasPart, { '@id': RESTART_URL + '#article' });
  assert.deepEqual(webpage.about, { '@id': 'https://www.cotib.com/do-the-next-thing#tips' });
  const service = byType(nodes, 'Service');
  assert.equal(service['@id'], 'https://www.cotib.com/do-the-next-thing#tips');
  assert.deepEqual(service.offers, { '@type': 'Offer', price: '0', priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: 'https://www.cotib.com/do-the-next-thing#free' });
  assert.doesNotMatch(JSON.stringify(nodes), /Product|AggregateRating|Review|"24"|"37"|[$]24|[$]37/);
  // the two pages' Person and Organization nodes are identical, so crawlers merge them
  const restartNodes = graph('do-the-next-thing/restart.html');
  assert.deepEqual(byType(nodes, 'Person'), byType(restartNodes, 'Person'));
  assert.deepEqual(byType(nodes, 'Organization'), byType(restartNodes, 'Organization'));
});

test('restart page copy has no em or en dash and never uses the word "lands"', () => {
  assert.doesNotMatch(read('do-the-next-thing/restart.html'), DASH);
  assert.doesNotMatch(text(doc('do-the-next-thing/restart.html').body), /\blands?\b/i);
  assert.doesNotMatch(read('llms.txt'), DASH);
  assert.doesNotMatch(read('robots.txt'), DASH);
});

test('llms.txt has the Do the Next Thing section between Businesses Run With AI and Media Ventures, with www links', () => {
  const txt = read('llms.txt');
  const heads = [...txt.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(heads.slice(heads.indexOf('Businesses Run With AI')), ['Businesses Run With AI', 'Do the Next Thing (a COTIB LLC product)', 'Media Ventures']);
  const section = txt.split('## Do the Next Thing (a COTIB LLC product)')[1].split('## Media Ventures')[0];
  assert.match(section, /Free email coaching tips for people who know their next step and stall anyway/);
  assert.match(section, /Paid versions are not on sale yet\. Not medical, mental-health, or financial advice\./);
  assert.match(section, /^- \[Do the Next Thing\]\(https:\/\/www\.cotib\.com\/do-the-next-thing\): /m);
  assert.match(section, /^- \[Missed a few days\? A 10-minute way back in\]\(https:\/\/www\.cotib\.com\/do-the-next-thing\/restart\): /m);
  assert.doesNotMatch(section, /[$]\d|25\+ years/);
});

test('robots.txt allows Google-Extended, keeps the other training crawlers blocked, and names the www sitemap', () => {
  const groups = read('robots.txt').split(/\n\s*\n/).map((g) => g.split('\n').filter((l) => !l.startsWith('#')));
  const rules = (agent) => groups.filter((g) => g.includes(`User-agent: ${agent}`)).flatMap((g) => g.filter((l) => /^(Allow|Disallow):/.test(l)));
  assert.deepEqual(rules('Google-Extended'), ['Allow: /']);
  for (const agent of ['GPTBot', 'ClaudeBot', 'Applebot-Extended', 'CCBot', 'Bytespider', 'meta-externalagent']) assert.deepEqual(rules(agent), ['Disallow: /'], agent);
  for (const agent of ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'ChatGPT-User']) assert.deepEqual(rules(agent), ['Allow: /'], agent);
  assert.match(read('robots.txt'), /^Sitemap: https:\/\/www\.cotib\.com\/sitemap\.xml$/m);
  assert.equal((read('robots.txt').match(/^Sitemap:/gm) || []).length, 1);
});

test('sitemap.xml lists only www.cotib.com URLs, includes /do-the-next-thing/restart once, and every entry has a lastmod', () => {
  const xml = read('sitemap.xml');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.every((l) => l.startsWith('https://www.cotib.com/')), locs.filter((l) => !l.startsWith('https://www.cotib.com/')).join(', '));
  assert.equal(locs.filter((l) => l === RESTART_URL).length, 1);
  assert.equal(new Set(locs).size, locs.length, 'no duplicate URLs');
  assert.ok(locs.includes('https://www.cotib.com/'));
  const entry = xml.split('<url>').find((u) => u.includes(RESTART_URL));
  assert.match(entry, /<lastmod>2026-12-11<\/lastmod>\s*<changefreq>monthly<\/changefreq>\s*<priority>0\.7<\/priority>/);
  assert.equal((xml.match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g) || []).length, locs.length);
  assert.match(xml.split('<url>').find((u) => u.includes('<loc>https://www.cotib.com/do-the-next-thing</loc>')), /<lastmod>2026-12-11<\/lastmod>/);
});

test('byline link has a hover state: .byline a:hover sets color cyan and a thicker underline (VE F1)', () => {
  const css = read('dtnt/dtnt.css');
  assert.match(css, /--cyan-400:\s*#[0-9a-f]{6};/i);
  const rule = css.match(/\.byline a:hover\s*\{([^}]*)\}/);
  assert.ok(rule, '.byline a:hover rule is present');
  assert.match(rule[1], /color:\s*var\(--cyan-400\)\s*;/);
  assert.match(rule[1], /text-decoration-thickness:\s*2px\s*;/);
  assert.ok(css.indexOf('.byline a {') < rule.index, 'hover rule comes after the resting .byline a rule');
  for (const f of ['do-the-next-thing/restart.html', 'do-the-next-thing.html']) assert.match(read(f), /<p class="byline">By <a href="\/about">Charles Betancourt<\/a>/, f);
});
