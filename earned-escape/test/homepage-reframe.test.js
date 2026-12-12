'use strict';
// Homepage reframe (Chuck approved Sat Dec 12, 2026, 8:55 AM ET, via Primary).
// Replaces the Dec 7 "Advisor's letter" order. Seven blocks in this order:
// hero, scenes, what I handle and what you choose, one decision walked
// through, your guide, closing call, footer. Design reference is the paper
// itinerary folder: no eyebrows, chips or 01/02 numbering, and text-wrap
// balance on headings and pretty on body copy.
process.env.NODE_ENV = 'production';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app');

const CTA = 'Tell me about your trip';
const FEE_LINE = 'Trips booked through my suppliers are planned at no extra fee.';
const LEAVE_ROOM = 'I handle the parts that need handling, and you choose.';
const CSS_DIR = path.join(__dirname, '..', 'public', 'css');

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
const text = (s) => s.replace(/<\/(?:p|h\d|div|li|figcaption|span|header)>/g, ' ').replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

function sectionById(main, id) {
  const start = main.indexOf(`id="${id}"`);
  assert.ok(start !== -1, `section #${id} present`);
  return main.slice(start, main.indexOf('</section>', start));
}

function planLinks(html) {
  return [...html.matchAll(/<a\b[^>]*href="\/plan"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => text(m[1]));
}

test('homepage runs hero, scenes, handoff, one decision, your guide, closing call, then the footer', async () => {
  const { res, body } = await get('/');
  assert.equal(res.status, 200);
  const order = [
    ['hero', 'id="hero"'],
    ['scenes', 'id="scenes"'],
    ['what I handle, what you choose', 'id="handoff"'],
    ['one decision', 'id="decision"'],
    ['your guide', 'id="your-guide"'],
    ['closing call', 'id="closing"'],
    ['footer', '<footer class="site-footer"'],
  ].map(([name, marker]) => [name, body.indexOf(marker)]);
  for (const [name, idx] of order) assert.ok(idx !== -1, `${name} present`);
  for (let i = 1; i < order.length; i++) {
    assert.ok(order[i - 1][1] < order[i][1], `${order[i - 1][0]} comes before ${order[i][0]}`);
  }
  const h2s = [...mainOf(body).matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => text(m[1]));
  assert.deepEqual(h2s, [
    'What this looks like',
    LEAVE_ROOM,
    'One decision, so you can see how it works',
    'Your guide',
    'Ready to talk it through?',
  ]);
  assert.equal((body.match(/<h1\b/g) || []).length, 1, 'one h1');
});

test('hero opens on the client, with the fee line, one CTA and the ship-and-sea photo', async () => {
  const hero = sectionById(mainOf((await get('/')).body), 'hero');
  assert.match(hero, /<h1 class="home-hero__headline" id="hero-heading">Show up with nothing left to figure out\.<\/h1>/);
  assert.ok(hero.includes('Tell me who is going and how you want the trip to feel. ' + LEAVE_ROOM));
  assert.ok(hero.includes(FEE_LINE));
  assert.ok(hero.includes('A 30 minute call. No pressure.'));
  assert.deepEqual(planLinks(hero), [CTA]);
  assert.match(hero, /utopia-home-2000\.jpg/);
  assert.match(hero, /<figcaption class="home-hero__caption">A photo from my own trip\.<\/figcaption>/);
  const alt = /<img[^>]*alt="([^"]*)"/.exec(hero)[1];
  assert.doesNotMatch(alt + text(hero), /utopia|of the seas|royal caribbean|nassau/i, 'no ship or supplier name in alt or caption');
  assert.doesNotMatch(hero, /chuck-cruise-portrait|I'm Chuck|affiliate of|Castle Dreams/);
});

test('scenes are five plain itinerary entries with sports, China and theme park links', async () => {
  const s = sectionById(mainOf((await get('/')).body), 'scenes');
  const leads = [...s.matchAll(/<h3 class="entry__lead">([^<]*)<\/h3>/g)].map((m) => m[1]);
  assert.deepEqual(leads, ['The family trip', 'The honeymoon', 'The milestone', 'The event weekend', 'The far-off trip']);
  assert.ok(s.includes('These are pictures of what the trip can be, not client stories.'));
  assert.match(s, /<a href="\/sports" class="home-link">Sports events<\/a>/);
  assert.match(s, /<a href="\/china" class="home-link">China<\/a>/);
  assert.match(s, /<a href="\/theme-parks" class="home-link">theme park trips<\/a>/);
  assert.ok(text(s).includes('Not on the list? Tell me about it. I plan family trips, theme park trips, cruises, event weekends, Europe and Asia.'));
});

test('handoff section carries the Leave Room lines, the fee line and the price watch', async () => {
  const s = text(sectionById(mainOf((await get('/')).body), 'handoff'));
  for (const line of [
    LEAVE_ROOM,
    'You make the call.',
    FEE_LINE + " For a cruise, I book at the cruise line's own fare.",
    'I can watch for price changes that qualify and tell you what is worth changing before you sail.',
  ]) assert.ok(s.includes(line), line);
});

test('one decision keeps the two cabin facts without ship, cabin category or supplier names', async () => {
  const s = text(sectionById(mainOf((await get('/')).body), 'decision'));
  assert.ok(s.includes('Does everyone need a balcony?'));
  assert.ok(s.includes("two linked cabins with windows that looked over the ship's indoor park"));
  assert.ok(s.includes('You decide whether a balcony, more space or a linked cabin is worth it for your group.'));
  assert.doesNotMatch(s, /Allure|Utopia|Central Park|Royal Caribbean/);
});

test('your guide holds the on-deck portrait, the story and the Independent Advisor line', async () => {
  const s = sectionById(mainOf((await get('/')).body), 'your-guide');
  assert.match(s, /src="\/images\/photos\/chuck-cruise-deck\.webp"/);
  assert.match(s, /<figcaption>Out on deck on one of my cruises\.<\/figcaption>/);
  assert.ok(text(s).includes("I'm Chuck. I have traveled alone, with my wife, and with my family."));
  assert.match(s, /<p class="home-guide__credit">Chuck Betancourt, Independent Advisor, Earned Escape<\/p>/);
  assert.match(s, /<a href="\/about" class="home-link home-guide__more">More about Chuck<\/a>/);
});

test('every homepage /plan link reads the one CTA label: nav, hero, closing, footer', async () => {
  const { body } = await get('/');
  assert.deepEqual(planLinks(mainOf(body)), [CTA, CTA]);
  assert.deepEqual(planLinks(slice(body, '<nav', '</nav>')), [CTA]);
  assert.deepEqual(planLinks(slice(body, '<footer', '</footer>')), [CTA, CTA]);
  assert.doesNotMatch(body, /Find the Right Ship/);
});

test('nav planning button reads the one label on every page', async () => {
  for (const p of ['/', '/about', '/royal-caribbean', '/theme-parks', '/china', '/guide']) {
    const { body } = await get(p);
    const m = body.match(/<a\b[^>]*class="btn btn--gold btn--sm nav-cta"[^>]*>([\s\S]*?)<\/a>/);
    assert.ok(m, `nav CTA on ${p}`);
    assert.equal(text(m[1]), CTA, `nav CTA label on ${p}`);
  }
});

test('nav and footer list Trips with Cruises still pointing at /royal-caribbean', async () => {
  for (const p of ['/', '/royal-caribbean', '/compliance']) {
    const { body } = await get(p);
    const nav = slice(body, '<nav', '</nav>');
    const footer = slice(body, '<footer', '</footer>');
    assert.match(nav, />Trips <span class="nav-caret">/);
    assert.ok(nav.indexOf('>Trips ') < nav.indexOf('>About<'), 'Trips before About');
    for (const zone of [nav, footer]) {
      assert.match(zone, /<a href="\/royal-caribbean" class="(?:nav|footer)-link">Cruises<\/a>/);
      assert.match(zone, /<a href="\/theme-parks" class="(?:nav|footer)-link">Theme parks<\/a>/);
      assert.match(zone, /<a href="\/sports" class="(?:nav|footer)-link">Sports events<\/a>/);
      assert.match(zone, /<a href="\/china" class="(?:nav|footer)-link">Asia<\/a>/);
      assert.doesNotMatch(zone, />Royal Caribbean</, `no Royal Caribbean label on ${p}`);
    }
    assert.match(footer, /<h4 class="footer-col__heading">Trips<\/h4>/);
  }
  const { res } = await get('/royal-caribbean');
  assert.equal(res.status, 200, '/royal-caribbean URL unchanged');
});

test('host agency is gone from the hero, process and top footer blurb; bottom legal line and /compliance stay', async () => {
  const { body } = await get('/');
  assert.doesNotMatch(mainOf(body), /Castle Dreams|affiliate of/);
  const footer = slice(body, '<footer', '</footer>');
  assert.match(footer, /<p class="footer-desc">Trips planned by Chuck Betancourt, Independent Advisor, Earned Escape\.<\/p>/);
  assert.doesNotMatch(footer.slice(0, footer.indexOf('footer-copy')), /Castle Dreams|affiliate of/);
  assert.match(footer, /<span class="footer-bottom__copy">&copy; 2026 COTIB Adventures LLC &middot; Charles Betancourt, Independent Advisor, affiliate of Castle Dreams Travel<\/span>/);
  assert.match(footer, /href="\/compliance" class="footer-link">Compliance & Disclosures</);
  const compliance = await get('/compliance');
  assert.equal(compliance.res.status, 200);
  assert.match(compliance.body, /id="affiliate-disclosure"/);
  assert.match(compliance.body, /Earned Escape: Charles Betancourt, Independent Advisor, affiliate of Castle Dreams Travel\./);
});

test('homepage has no eyebrows, chips, 01/02 numbering, supplier names, dashes or banned fee phrases', async () => {
  const { body } = await get('/');
  const main = mainOf(body);
  assert.doesNotMatch(main, /eyebrow|kicker|chip|badge|tag-pill/i);
  assert.doesNotMatch(main, /From my own family cruises<\/p>|What happens when you book with me/);
  assert.doesNotMatch(text(main), /(^|\s)0?[1-9]\s*[\/.]\s*0?[1-9](\s|$)|\b0[1-9]\b/);
  assert.doesNotMatch(main, /<ol\b/);
  assert.doesNotMatch(text(main), /Royal Caribbean|Disney|Universal|Roadtrips|Carnival|Norwegian|Celebrity|Utopia|Allure|of the Seas/i);
  assert.doesNotMatch(body, /[\u2013\u2014]/);
  assert.doesNotMatch(text(body), /\blands\b|costs nothing|zero planning fee/i);
  assert.ok(body.includes(FEE_LINE));
});

test('homepage CSS sets text-wrap, keeps the plum and cream look, and avoids the never-dos', () => {
  const css = fs.readFileSync(path.join(CSS_DIR, '_home.css'), 'utf8');
  const bundle = fs.readFileSync(path.join(CSS_DIR, 'main.bundle.css'), 'utf8');
  assert.ok(bundle.includes(css.trim()), 'bundle carries _home.css');
  assert.match(css, /\.home h1, \.home h2, \.home h3 \{ text-wrap: balance; \}/);
  assert.match(css, /\.home main p \{ text-wrap: pretty; \}/);
  assert.match(css, /var\(--warm-bg\)/);
  assert.match(css, /var\(--navy-deep\)/);
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(rules, /gradient|box-shadow|backdrop-filter|border-radius|eyebrow/);
  assert.doesNotMatch(css, /#eef3f2|#243332|#39766f|#4f625e|#52635f|#244f49|#d9e1df|#315b79|rgba\(13, 28, 36/i);
  for (const old of ['_hero.css', '_pathways.css', '_about.css', '_trust.css']) {
    assert.ok(!fs.existsSync(path.join(CSS_DIR, old)), `${old} removed`);
  }
});
