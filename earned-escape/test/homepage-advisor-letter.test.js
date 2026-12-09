'use strict';
// Homepage redesign, direction A "Advisor's letter" (locked by Chuck, Dec 7, 2026).
// Order: advisor's letter (portrait + first-person note), one trip photo,
// "What are you planning?" stacked rows, cabin notes, "One advisor who stays with you."
// Every /plan link on the homepage and every page's nav button reads
// "Find the Right Ship & Cabin". Footer /plan links are a follow-up.
process.env.NODE_ENV = 'production';
const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app');

const PLAN_LABEL = 'Find the Right Ship &amp; Cabin';
const FEE_LINE = 'Trips booked through my suppliers are planned at no extra fee.';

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

function mainOf(html) {
  const start = html.indexOf('<main');
  const end = html.indexOf('</main>');
  assert.ok(start !== -1 && end !== -1, 'main element present');
  return html.slice(start, end);
}

function planLinks(html) {
  return [...html.matchAll(/<a\b[^>]*href="(?:\/plan|\{\{[^"]*\}\})"[^>]*>([\s\S]*?)<\/a>/g)]
    .map((m) => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
}

test('homepage sections run letter, trip photo, planning rows, cabin notes, trust', async () => {
  const { res, body } = await get('/');
  assert.equal(res.status, 200);
  const main = mainOf(body);
  const marks = [
    ['letter', 'class="hero__letter"'],
    ['trip photo', 'class="hero__scene"'],
    ['planning rows', 'id="pathways"'],
    ['cabin notes', 'id="about"'],
    ['trust', 'id="why-book"'],
  ].map(([name, marker]) => [name, main.indexOf(marker)]);
  for (const [name, idx] of marks) assert.ok(idx !== -1, `${name} present`);
  for (let i = 1; i < marks.length; i++) {
    assert.ok(marks[i - 1][1] < marks[i][1], `${marks[i - 1][0]} comes before ${marks[i][0]}`);
  }
  // The letter comes before the photo, and the H1 lives in the letter.
  assert.ok(main.indexOf('class="hero__portrait"') < main.indexOf('class="hero__scene"'));
  assert.ok(main.indexOf('id="hero-heading"') < main.indexOf('class="hero__scene"'));
});

test('homepage keeps the H1, portrait, trip photo, affiliation and fee line', async () => {
  const { body } = await get('/');
  assert.match(body, /<h1 class="hero__headline" id="hero-heading">Trips planned around how you travel<\/h1>/);
  assert.match(body, /<h2 class="hero__name">I'm Chuck\.<\/h2>/);
  assert.match(body, /src="\/images\/photos\/chuck-cruise-portrait\.webp"/);
  assert.match(body, /utopia-home-2000\.jpg/);
  assert.match(body, /Utopia of the Seas in Nassau\. A photo from my own trip\./);
  assert.match(body, /class="hero__affiliation">Chuck \(Charles Betancourt\), Independent Advisor, affiliate of /);
  assert.ok(body.includes(FEE_LINE));
});

test('homepage body /plan links all read the one label, with no duplicates in the rows', async () => {
  const { body } = await get('/');
  const main = mainOf(body);
  const labels = planLinks(main);
  assert.equal(labels.length, 2, `letter + closing button, got ${JSON.stringify(labels)}`);
  for (const l of labels) assert.equal(l, PLAN_LABEL);
  assert.doesNotMatch(main, /Plan my first cruise|Plan a family cruise|Plan a special trip|Talk through your cabin options/);
});

test('nav planning button reads the one label on every page', async () => {
  for (const p of ['/', '/about', '/royal-caribbean', '/theme-parks', '/china', '/guide']) {
    const { body } = await get(p);
    const m = body.match(/<a\b[^>]*class="btn btn--gold btn--sm nav-cta"[^>]*>([\s\S]*?)<\/a>/);
    assert.ok(m, `nav CTA on ${p}`);
    assert.equal(m[1].replace(/\s+/g, ' ').trim(), PLAN_LABEL, `nav CTA label on ${p}`);
  }
});

test('planning rows are stacked rows with small theme park and China text links, no Disney', async () => {
  const { body } = await get('/');
  const main = mainOf(body);
  assert.match(main, /class="pathways__rows"/);
  assert.doesNotMatch(main, /pathways__grid/);
  for (const t of ['Your first cruise', 'Bringing the family together', 'A milestone or a cabin upgrade']) {
    assert.ok(main.includes(t), t);
  }
  assert.match(main, /<a href="\/theme-parks" class="pathways__more-link">Theme parks<\/a>/);
  assert.match(main, /<a href="\/china" class="pathways__more-link">China<\/a>/);
  assert.doesNotMatch(main, /disney/i);
});

test('homepage CSS drops the tinted text box, photo overlay and stray greens', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const cssDir = path.join(__dirname, '..', 'public', 'css');
  const hero = fs.readFileSync(path.join(cssDir, '_hero.css'), 'utf8');
  const rows = fs.readFileSync(path.join(cssDir, '_pathways.css'), 'utf8');
  const about = fs.readFileSync(path.join(cssDir, '_about.css'), 'utf8');
  const trust = fs.readFileSync(path.join(cssDir, '_trust.css'), 'utf8');
  assert.doesNotMatch(hero, /rgba\(20, 16, 36/);
  assert.doesNotMatch(hero, /\.hero__scene::after/);
  assert.doesNotMatch(hero, /hero__answer\s*\{[^}]*background/);
  for (const [name, css] of Object.entries({ hero, rows, about, trust })) {
    assert.doesNotMatch(css, /#eef3f2|#243332|#39766f|#4f625e|#52635f|#244f49|#d9e1df|#315b79|rgba\(13, 28, 36/i, name);
  }
});
