'use strict';
// Theme parks hub reframe and Disney adjacency cleanup (Chuck approved Option A
// and all defaults, Sat Dec 12, 2026, 9:59 AM ET, via Primary). /theme-parks
// becomes a supplier-free page about the client's park days. /universal,
// /disney-world and /disney-cruise-line stay live at their own URLs and link
// back to the hub. Disney never sits next to another supplier (Castle Dreams
// policy; Chuck's Oct 12 ruling covers every adjacency and counts
// "Lightning Lane" as Disney's name).
process.env.NODE_ENV = 'production';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app');

const ROOT = path.join(__dirname, '..');
const CTA = 'Tell me about your trip';
const FEE_LINE = 'Trips booked through my suppliers are planned at no extra fee.';
const LEAVE_ROOM = 'I handle the parts that need handling, and you choose.';
const SUPPLIER_PAGES = ['/universal', '/disney-world', '/disney-cruise-line'];
// Every supplier the site can name. Disney may not sit next to any other.
const DISNEY = /disney|lightning lane/i;
const OTHER_SUPPLIER = /universal|epic universe|royal caribbean|roadtrips/i;

let server;
let base;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

async function get(pathname) {
  const res = await fetch(base + pathname);
  return { res, body: await res.text() };
}

function slice(html, open, close) {
  const start = html.indexOf(open);
  const end = html.indexOf(close, start);
  assert.ok(start !== -1 && end !== -1, `${open} present`);
  return html.slice(start, end);
}

const mainOf = (html) => slice(html, '<main', '</main>');
const text = (s) => s.replace(/<\/(?:p|h\d|div|li|figcaption|span|header|a)>/g, ' ').replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const planLinks = (html) => [...html.matchAll(/<a\b[^>]*href="\/plan"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => text(m[1]));

function sectionById(main, id) {
  const start = main.indexOf(`id="${id}"`);
  assert.ok(start !== -1, `section #${id} present`);
  return main.slice(start, main.indexOf('</section>', start));
}

// Fails if a Disney item sits directly next to another supplier's item.
function assertNoDisneyAdjacency(items, where) {
  for (let i = 1; i < items.length; i++) {
    const [a, b] = [items[i - 1], items[i]];
    const bad = (DISNEY.test(a) && OTHER_SUPPLIER.test(b)) || (OTHER_SUPPLIER.test(a) && DISNEY.test(b));
    assert.ok(!bad, `${where}: Disney next to another supplier: "${a}" / "${b}"`);
  }
}

test('the adjacency check itself catches Disney next to another supplier', () => {
  assert.throws(() => assertNoDisneyAdjacency(['/universal', '/disney-world'], 'probe'));
  assert.throws(() => assertNoDisneyAdjacency(['Lightning Lane', 'Royal Caribbean'], 'probe'));
  assert.doesNotThrow(() => assertNoDisneyAdjacency(['/universal', '/sports', '/disney-world'], 'probe'));
});

test('/theme-parks names no supplier or park and links to no supplier page', async () => {
  const { res, body } = await get('/theme-parks');
  assert.equal(res.status, 200);
  // Everything a visitor sees (title, meta, nav, page, footer). The shared
  // site-wide JSON-LD in head.njk is out of scope for this page change.
  const head = slice(body, '<head', '</head>');
  const seen = /<title>[^<]*<\/title>/.exec(head)[0] + /<meta\s+name="description"[^>]*>/.exec(head)[0] + body.slice(body.indexOf('<body'));
  assert.doesNotMatch(seen, /Disney|Universal|Lightning Lane|Epic Universe|Royal Caribbean/i);
  assert.doesNotMatch(body, /Magic Kingdom|EPCOT|Hollywood Studios|Animal Kingdom|Islands of Adventure|Volcano Bay|Hogwarts|Castaway Cay/i);
  assert.doesNotMatch(body, /href="[^"]*\/(?:universal|disney-world|disney-cruise-line)\b/);
});

test('/theme-parks runs hero, scenes, handoff, one decision, your guide, closing call, then the footer', async () => {
  const { body } = await get('/theme-parks');
  const order = ['id="hero"', 'id="scenes"', 'id="handoff"', 'id="decision"', 'id="your-guide"', 'id="closing"', '<footer class="site-footer"']
    .map((m) => [m, body.indexOf(m)]);
  for (const [m, idx] of order) assert.ok(idx !== -1, `${m} present`);
  for (let i = 1; i < order.length; i++) assert.ok(order[i - 1][1] < order[i][1], `${order[i - 1][0]} before ${order[i][0]}`);
  const main = mainOf(body);
  assert.equal((body.match(/<h1\b/g) || []).length, 1, 'one h1');
  assert.equal(text(/<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(main)[1]), 'Show up at the park with nothing left to figure out.');
  const h2s = [...main.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => text(m[1]));
  assert.deepEqual(h2s, ['What this looks like', LEAVE_ROOM, 'One decision, so you can see how it works', 'Your guide', 'Ready to talk it through?']);
});

test('/theme-parks carries the approved copy: hero, four plain scenes, handoff, hotel-first decision, guide', async () => {
  const main = mainOf((await get('/theme-parks')).body);
  const hero = text(sectionById(main, 'hero'));
  for (const line of ['Tell me who is coming and what kind of days you want. ' + LEAVE_ROOM, FEE_LINE, 'A 30 minute call. No pressure.']) {
    assert.ok(hero.includes(line), line);
  }
  const scenes = sectionById(main, 'scenes');
  const leads = [...scenes.matchAll(/<h3 class="entry__lead">([^<]*)<\/h3>/g)].map((m) => m[1]);
  assert.deepEqual(leads, ['The first trip with little kids', 'The ride-first group', 'Three generations together', 'The slower day']);
  assert.ok(text(scenes).includes('These are pictures of what the trip can be, not client stories.'));
  assert.ok(text(scenes).includes('Not sure which parks fit your group? Tell me who is going. Working that out is part of the plan.'));
  const handoff = text(sectionById(main, 'handoff'));
  for (const line of ['You make the call.', FEE_LINE, 'a backup for a rain day or a tired kid']) assert.ok(handoff.includes(line), line);
  const decision = text(sectionById(main, 'decision'));
  assert.ok(decision.includes('Hotel first, or tickets first? I start with where you stay.'));
  assert.ok(decision.includes('Two or three hotel options, each with the price and the trade-off. You pick.'));
  const guide = sectionById(main, 'your-guide');
  assert.match(guide, /great-wall-smiling-story\.jpg/, "Chuck's /about photo");
  assert.ok(text(guide).includes('I have taken my own family to the parks more than once, with different ages, group sizes and budgets.'));
  assert.match(guide, /<p class="home-guide__credit">Chuck Betancourt, Independent Advisor, Earned Escape<\/p>/);
  assert.match(guide, /<a href="\/about" class="home-link home-guide__more">More about Chuck<\/a>/);
});

test('/theme-parks: every /plan link reads the one CTA label in main, nav and footer', async () => {
  const { body } = await get('/theme-parks');
  assert.deepEqual(planLinks(mainOf(body)), [CTA, CTA]);
  assert.deepEqual(planLinks(slice(body, '<nav', '</nav>')), [CTA]);
  assert.deepEqual(planLinks(slice(body, '<footer', '</footer>')), [CTA, CTA]);
  assert.doesNotMatch(body, /Start Your Escape|Reserve a Planning Call|Find the Right Ship/);
});

test('/theme-parks: footer follows the homepage disclosure rules and /compliance stays', async () => {
  const footer = slice((await get('/theme-parks')).body, '<footer', '</footer>');
  assert.match(footer, /<p class="footer-desc">Trips planned by Chuck Betancourt, Independent Advisor, Earned Escape\.<\/p>/);
  assert.match(footer, /COTIB Adventures LLC/);
  assert.match(footer, /href="\/compliance" class="footer-link">Compliance & Disclosures</);
});

test('/theme-parks title and meta fit House Rule 37 and carry the fee line', async () => {
  const { body } = await get('/theme-parks');
  const title = /<title>([^<]*)<\/title>/.exec(body)[1];
  const desc = /<meta\s+name="description"\s+content="([^"]*)"/.exec(body)[1];
  assert.equal(title, 'Theme Park Trips | Show up with nothing left to figure out');
  assert.equal(desc, 'Theme park trips planned so your family shows up with nothing left to figure out. ' + FEE_LINE);
  assert.ok(title.length <= 60 && desc.length <= 160);
});

test('/theme-parks has no eyebrows, chips, 01/02 numbering, dashes, "lands" or banned fee phrases', async () => {
  const { body } = await get('/theme-parks');
  const main = mainOf(body);
  assert.doesNotMatch(main, /eyebrow|kicker|chip|badge|pill/i);
  assert.doesNotMatch(main, /<ol\b/);
  assert.doesNotMatch(text(main), /(^|\s)0?[1-9]\s*[\/.]\s*0?[1-9](\s|$)|\b0[1-9]\b/);
  assert.doesNotMatch(text(body), /\blands\b|costs nothing|zero planning fee/i);
});

test('hub styles set text-wrap balance and pretty and the hub uses the folder layout', () => {
  const css = fs.readFileSync(path.join(ROOT, 'public/css/_home.css'), 'utf8');
  assert.match(css, /\.home h1, \.home h2, \.home h3 \{ text-wrap: balance; \}/);
  assert.match(css, /\.home main p \{ text-wrap: pretty; \}/);
  assert.match(css, /\.home-hero--text \.home-hero__inner/);
  const routes = fs.readFileSync(path.join(ROOT, 'routes/index.js'), 'utf8');
  assert.match(routes, /pages\/theme-parks\.njk'[\s\S]{0,80}bodyClass: 'home theme-parks-page'/);
});

test('/theme-parks, /universal, /disney-world and /disney-cruise-line render with zero em or en dashes', async () => {
  for (const p of ['/theme-parks', ...SUPPLIER_PAGES]) {
    const { res, body } = await get(p);
    assert.equal(res.status, 200, p);
    assert.doesNotMatch(body, /[\u2013\u2014]|&mdash;|&ndash;|&#821[12];/, p);
  }
});

for (const p of SUPPLIER_PAGES) {
  test(`${p} stays live at its URL and links back to the hub once, at the bottom`, async () => {
    const { res, body } = await get(p);
    assert.equal(res.status, 200);
    const links = [...body.matchAll(/<a href="\/theme-parks" class="supplier-backlink__link">([^<]*)<\/a>/g)];
    assert.equal(links.length, 1);
    assert.equal(links[0][1], 'How I plan theme park trips');
    const main = mainOf(body);
    assert.ok(main.indexOf('supplier-backlink') > main.indexOf('id="start-planning"'), 'back-link sits after the CTA strip');
    assert.ok(!/<section|<h2/.test(main.slice(main.indexOf('supplier-backlink'))), 'nothing after the back-link');
  });
}

// Page content only: the shared site-wide JSON-LD in head.njk is out of scope here.
test('/universal does not name Disney and the Disney pages do not name Universal in their content', async () => {
  assert.doesNotMatch(mainOf((await get('/universal')).body), DISNEY);
  for (const p of ['/disney-world', '/disney-cruise-line']) {
    assert.doesNotMatch(mainOf((await get(p)).body), /Universal|Epic Universe/i, p);
  }
});

test('sitemap.xml and its generator never put a Disney URL next to /universal or /royal-caribbean', async () => {
  const { body } = await get('/sitemap.xml');
  const locs = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  assert.ok(locs.includes('/theme-parks') && locs.includes('/universal') && locs.includes('/disney-world'));
  const slug = (l) => l.replace('/royal-caribbean', 'Royal Caribbean').replace('/universal', 'Universal');
  assertNoDisneyAdjacency(locs.map(slug), 'sitemap.xml');
  const gen = fs.readFileSync(path.join(ROOT, 'scripts/generate-sitemap.js'), 'utf8');
  const genLocs = [...gen.matchAll(/loc: '([^']+)'/g)].map((m) => slug(m[1]));
  assert.deepEqual(genLocs.map((l) => l), locs.map(slug), 'generator order matches the committed sitemap');
  assertNoDisneyAdjacency(genLocs, 'generate-sitemap.js');
});

test('llms.txt gives Universal and Disney their own headings, not next to each other, and the hub names no supplier', async () => {
  const { res, body } = await get('/llms.txt');
  assert.equal(res.status, 200);
  const hub = body.split('\n').find((l) => l.startsWith('- [Theme parks (/theme-parks)]'));
  assert.equal(hub, '- [Theme parks (/theme-parks)](https://earnedescape.agency/theme-parks): Theme park trips planned so your family shows up with nothing left to figure out. ' + FEE_LINE);
  const headings = body.split('\n').filter((l) => l.startsWith('### '));
  assert.ok(headings.includes('### Universal Orlando') && headings.includes('### Disney'));
  // Section by section: a section is a heading and its entries.
  const sections = body.split(/\n(?=#{2,3} )/).map((s) => s.trim());
  for (const s of sections) {
    assert.ok(!(DISNEY.test(s) && /universal|epic universe/i.test(s)), `one section names Disney and Universal: ${s.slice(0, 60)}`);
  }
  assertNoDisneyAdjacency(sections.filter((s) => s.startsWith('### ')).map((s) => s.split('\n')[0] + ' ' + s), 'llms.txt sections');
});

test('/links uses neutral Cruises and Theme parks buttons with no supplier names or Disney group', async () => {
  const { res, body } = await get('/links');
  assert.equal(res.status, 200);
  assert.match(body, /<a href="\/royal-caribbean" class="link-card">\s*Cruises\s*<\/a>/);
  assert.match(body, /<a href="\/theme-parks" class="link-card">\s*Theme parks\s*<\/a>/);
  assert.doesNotMatch(body, /Royal Caribbean Cruises|links-group-label|>\s*Disney|href="\/disney-cruise-line"/);
  const labels = [...body.matchAll(/class="link-card[^"]*">\s*([^<]*?)\s*<\/a>/g)].map((m) => m[1]);
  assertNoDisneyAdjacency(labels, '/links');
});

test('the orphan destinations partial and the stale universalLink fallback are gone', () => {
  assert.ok(!fs.existsSync(path.join(ROOT, 'views/partials/destinations.njk')));
  const site = require('../config/site');
  assert.equal(site.links.universalLink, undefined);
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'config/site.js'), 'utf8'), /tab=parks|universalLink/);
});
